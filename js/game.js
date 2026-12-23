
/* =========================================================
   ROYAL FLUSH — TEXAS HOLD'EM
   Jogo local contra cinco adversários controlados pelo computador.
   Firebase Authentication + Cloud Firestore
   ========================================================= */

import { auth } from "../firebase/firebaseConfig.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getPlayerProfile,
  addPlayerChips
} from "../firebase/profile.js";


document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  // =========================================================
  // CONFIGURAÇÕES
  // =========================================================

  const SMALL_BLIND = 100;
  const BIG_BLIND = 200;
  const TURN_SECONDS = 20;

  const $ = (selector) => document.querySelector(selector);

  const elements = {
    pot: $("#pot"),
    community: $("#communityCards"),
    message: $("#handMessage"),
    handNumber: $("#handNumber"),
    humanCards: $("#humanCards"),
    humanStack: $("#humanStack"),
    headerBalance: $("#headerBalance"),
    humanStatus: $("#humanStatus"),
    humanTimer: $("#humanTimer"),
    turnIndicator: $("#turnIndicator"),
    betAmount: $("#betAmount"),
    betValue: $("#betValue"),
    betMin: $("#betMin"),
    betMax: $("#betMax"),
    chatForm: $("#chatForm"),
    chatInput: $("#chatInput"),
    chatMessages: $("#chatMessages")
  };

  const avatarFiles = [
    "assets/avatars/cyberpremium.png",
    "assets/avatars/beauty.png",
    "assets/avatars/peaky.png",
    "assets/avatars/cybergirl.png",
    "assets/avatars/cyberman.png",
    "assets/avatars/richman.png"
  ];

  const playerNames = [
    "Você",
    "Elena",
    "Dmitri",
    "Sophia",
    "Kenji",
    "Marcus"
  ];

  // =========================================================
  // JOGADORES
  // =========================================================

  const players = playerNames.map((name, index) => ({
    id: index,
    name,
    avatar: avatarFiles[index],
    stack: 0,
    cards: [],
    bet: 0,
    totalBet: 0,
    folded: false,
    allIn: false,
    acted: false,
    lastAction: "",
    handRank: null
  }));

  // =========================================================
  // ESTADO DA PARTIDA
  // =========================================================

  let deck = [];
  let communityCards = [];

  let pot = 0;
  let currentBet = 0;
  let minRaise = BIG_BLIND;

  let currentPlayer = -1;
  let dealer = 0;
  let handNumber = 0;

  let phase = "waiting";
  let handRunning = false;

  let turnInterval = null;
  let turnTimeout = null;
  let botTimeout = null;

  let turnEndsAt = 0;
  let humanTurnActive = false;

  // =========================================================
  // ESTADO FINANCEIRO
  // =========================================================

  let accountProfile = null;
  let accountReady = false;

  // Saldo do jogador antes de começar a mão.
  let handStartingStack = 0;

  // Impede gravar o resultado da mesma mão duas vezes.
  let handBalanceSaved = true;

  // Impede iniciar outra mão enquanto a gravação estiver pendente.
  let balanceSaving = false;

  const money = (value) =>
    Math.max(0, Math.floor(Number(value) || 0))
      .toLocaleString("pt-BR");

  // =========================================================
  // AUTENTICAÇÃO
  // =========================================================

  function waitForAuthenticatedUser() {
    return new Promise((resolve, reject) => {
      let unsubscribe = null;
      let completed = false;

      const finish = (user) => {
        if (completed) return;

        completed = true;

        if (unsubscribe) {
          unsubscribe();
        }

        if (!user) {
          reject(new Error("Usuário não autenticado."));
          return;
        }

        resolve(user);
      };

      unsubscribe = onAuthStateChanged(
        auth,
        finish,
        reject
      );

      // Protege contra callback disparado antes da atribuição.
      if (completed && unsubscribe) {
        unsubscribe();
      }
    });
  }

  // =========================================================
  // CARREGAR PERFIL E SALDO
  // =========================================================

  async function initializePlayer() {
    try {
      if (elements.message) {
        elements.message.textContent =
          "Carregando seu perfil...";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Conectando à conta...";
      }

      await waitForAuthenticatedUser();

      accountProfile = await getPlayerProfile();

      const balance = Number(accountProfile.chips);

      if (!Number.isFinite(balance) || balance < 0) {
        throw new Error("Saldo da conta inválido.");
      }

      // O saldo persistente é o stack inicial da mesa.
      players[0].stack = Math.floor(balance);

      // Identidade do jogador.
      players[0].name =
        accountProfile.displayName?.trim() || "Você";

      if (accountProfile.avatar) {
        const filename = String(accountProfile.avatar)
          .split("/")
          .pop();

        const validAvatars = [
          "cyberpremium.png",
          "beauty.png",
          "peaky.png",
          "cybergirl.png",
          "cyberman.png",
          "richman.png"
        ];

        if (validAvatars.includes(filename)) {
          players[0].avatar =
            `assets/avatars/${filename}`;
        }
      }

      accountReady = true;

      updateInterface();

      if (elements.message) {
        elements.message.textContent =
          "Mesa preparada. Boa sorte!";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Preparando primeira mão...";
      }

      addMessage(
        `Bem-vindo, ${players[0].name}. Seu saldo é ${money(players[0].stack)} fichas.`,
        true
      );

      startHand();

    } catch (error) {
      console.error(
        "Erro ao inicializar jogador:",
        error
      );

      accountReady = false;

      if (elements.message) {
        elements.message.textContent =
          "Não foi possível carregar sua conta.";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Verifique sua conexão e autenticação.";
      }

      addMessage(
        "Erro ao carregar seu perfil. A partida não foi iniciada.",
        true
      );
    }
  }

  // =========================================================
  // ATUALIZAÇÃO DO SALDO DA CONTA
  // =========================================================

  function dispatchBalanceUpdate(balance) {
    const chips = Math.max(
      0,
      Math.floor(Number(balance) || 0)
    );

    if (elements.headerBalance) {
      elements.headerBalance.textContent = money(chips);
    }

    window.dispatchEvent(
      new CustomEvent("royalflush:balance-updated", {
        detail: {
          chips
        }
      })
    );
  }

  async function persistHandBalance() {
    if (handBalanceSaved) {
      return true;
    }

    if (balanceSaving) {
      return false;
    }

    if (!accountReady) {
      return false;
    }

    balanceSaving = true;

    const finalStack = Math.max(
      0,
      Math.floor(players[0].stack)
    );

    const difference = finalStack - handStartingStack;

    try {
      let updatedBalance = handStartingStack;

      // Só grava quando houve alteração financeira.
      if (difference !== 0) {
        updatedBalance = await addPlayerChips(difference);
      }

      updatedBalance = Math.max(
        0,
        Math.floor(Number(updatedBalance) || 0)
      );

      // Sincroniza o stack com o saldo efetivamente salvo.
      players[0].stack = updatedBalance;

      if (accountProfile) {
        accountProfile.chips = updatedBalance;
      }

      handBalanceSaved = true;

      dispatchBalanceUpdate(updatedBalance);

      addMessage(
        `Saldo atualizado: ${money(updatedBalance)} fichas.`,
        true
      );

      return true;

    } catch (error) {
      console.error(
        "Erro ao salvar saldo da mão:",
        error
      );

      if (elements.message) {
        elements.message.textContent =
          "Erro ao salvar seu saldo.";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Partida pausada: falha ao salvar saldo.";
      }

      addMessage(
        "Não foi possível salvar o resultado da mão. A próxima mão não será iniciada.",
        true
      );

      return false;

    } finally {
      balanceSaving = false;
    }
  }

  // =========================================================
  // CHAT
  // =========================================================

  function addMessage(message, system = false) {
    if (!elements.chatMessages) return;

    const paragraph = document.createElement("p");

    paragraph.textContent = message;

    if (system) {
      paragraph.classList.add("system-message");
    }

    elements.chatMessages.appendChild(paragraph);

    elements.chatMessages.scrollTop =
      elements.chatMessages.scrollHeight;
  }

  // =========================================================
  // BARALHO
  // =========================================================

  function createDeck() {
    const suits = ["♠", "♥", "♦", "♣"];

    const ranks = [
      { value: 2, label: "2" },
      { value: 3, label: "3" },
      { value: 4, label: "4" },
      { value: 5, label: "5" },
      { value: 6, label: "6" },
      { value: 7, label: "7" },
      { value: 8, label: "8" },
      { value: 9, label: "9" },
      { value: 10, label: "10" },
      { value: 11, label: "J" },
      { value: 12, label: "Q" },
      { value: 13, label: "K" },
      { value: 14, label: "A" }
    ];

    const cards = [];

    for (const suit of suits) {
      for (const rank of ranks) {
        cards.push({
          suit,
          value: rank.value,
          label: rank.label
        });
      }
    }

    return cards;
  }

  function shuffle(cards) {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));

      [cards[i], cards[j]] =
        [cards[j], cards[i]];
    }

    return cards;
  }

  function drawCard() {
    return deck.pop();
  }

  function cardHTML(card, hidden = false) {
    if (hidden) {
      return '<span class="card back">♠</span>';
    }

    const red =
      card.suit === "♥" ||
      card.suit === "♦";

    return `
      <span class="card ${red ? "red" : ""}">
        ${card.label}${card.suit}
      </span>
    `;
  }

  // =========================================================
  // RENDERIZAÇÃO DAS CARTAS
  // =========================================================

  function renderCards() {
    if (elements.community) {
      elements.community.innerHTML =
        communityCards
          .map(card => cardHTML(card))
          .join("");
    }

    if (elements.humanCards) {
      elements.humanCards.innerHTML =
        players[0].cards
          .map(card => cardHTML(card))
          .join("");
    }

    players.forEach((player, index) => {
      if (index === 0) return;

      const seat = $(`#seat-${index}`);

      if (!seat) return;

      const cardsContainer =
        seat.querySelector(".player-cards");

      if (!cardsContainer) return;

      if (
        phase === "showdown" ||
        phase === "complete"
      ) {
        cardsContainer.innerHTML = player.folded
          ? ""
          : player.cards
              .map(card => cardHTML(card))
              .join("");
      } else {
        cardsContainer.innerHTML =
          player.cards.length
            ? cardHTML(null, true) +
              cardHTML(null, true)
            : "";
      }
    });
  }

  // =========================================================
  // RENDERIZAÇÃO DOS JOGADORES
  // =========================================================

  function renderPlayers() {
    players.forEach((player, index) => {
      // Corrigido: o assento humano é #seat-0 diretamente.
      const seat = $(`#seat-${index}`);

      if (!seat) return;

      const stack = index === 0
        ? elements.humanStack
        : seat.querySelector(".player-stack");

      const status = index === 0
        ? elements.humanStatus
        : seat.querySelector(".player-status");

      const bet = seat.querySelector(".player-bet");

      if (stack) {
        stack.textContent = money(player.stack);
      }

      seat.classList.toggle(
        "active-turn",
        currentPlayer === index && handRunning
      );

      seat.classList.toggle(
        "folded",
        player.folded
      );

      seat.classList.toggle(
        "all-in-player",
        player.allIn
      );

      if (status) {
        status.textContent = player.folded
          ? "Desistiu"
          : player.allIn
            ? "ALL-IN"
            : player.lastAction;
      }

      if (bet) {
        bet.textContent = player.bet > 0
          ? `🪙 ${money(player.bet)}`
          : "";
      }
    });

    if (elements.pot) {
      elements.pot.textContent = money(pot);
    }

    // O stack do jogador representa o saldo disponível
    // nesta implementação de mesa.
    if (elements.headerBalance) {
      elements.headerBalance.textContent =
        accountReady
          ? money(players[0].stack)
          : "—";
    }
  }

  // =========================================================
  // CONTROLES DE APOSTA
  // =========================================================

  function renderBetControls() {
    const human = players[0];

    if (
      !elements.betAmount ||
      !elements.betValue ||
      !elements.betMin ||
      !elements.betMax
    ) {
      return;
    }

    const toCall = Math.max(
      0,
      currentBet - human.bet
    );

    const minimumTotal = currentBet === 0
      ? BIG_BLIND
      : currentBet + minRaise;

    const maximumTotal =
      human.bet + human.stack;

    const suggested = Math.min(
      Math.max(
        minimumTotal,
        human.bet + toCall + BIG_BLIND
      ),
      maximumTotal
    );

    elements.betAmount.min = Math.min(
      minimumTotal,
      maximumTotal
    );

    elements.betAmount.max = Math.max(
      minimumTotal,
      maximumTotal
    );

    elements.betAmount.value = suggested;

    elements.betValue.textContent =
      money(suggested);

    elements.betMin.textContent =
      `Mín. ${money(minimumTotal)}`;

    elements.betMax.textContent =
      `Máx. ${money(maximumTotal)}`;

    document.querySelectorAll("[data-action]")
      .forEach(button => {
        const action = button.dataset.action;

        let disabled =
          !humanTurnActive ||
          human.folded ||
          human.allIn ||
          !accountReady;

        if (action === "check") {
          disabled ||= toCall > 0;
        }

        if (action === "call") {
          disabled ||=
            toCall === 0 ||
            human.stack === 0;
        }

        if (action === "raise") {
          disabled ||=
            maximumTotal <= currentBet ||
            maximumTotal < minimumTotal;
        }

        if (action === "allin") {
          disabled ||= human.stack === 0;
        }

        button.disabled = disabled;
      });
  }

  function updateInterface() {
    renderPlayers();
    renderCards();
    renderBetControls();
  }

  // =========================================================
  // CONTROLE DE JOGADORES
  // =========================================================

  function activePlayers() {
    return players.filter(
      player => !player.folded
    );
  }

  function playersAbleToAct() {
    return players.filter(player =>
      !player.folded &&
      !player.allIn &&
      player.stack > 0
    );
  }

  function nextPlayer(from) {
    for (
      let step = 1;
      step <= players.length;
      step++
    ) {
      const index =
        (from + step) % players.length;

      const player = players[index];

      if (
        !player.folded &&
        !player.allIn &&
        player.stack > 0
      ) {
        return index;
      }
    }

    return -1;
  }

  function nextOccupied(from) {
    for (
      let step = 1;
      step <= players.length;
      step++
    ) {
      const index =
        (from + step) % players.length;

      if (players[index].stack > 0) {
        return index;
      }
    }

    return from;
  }

  // =========================================================
  // FICHAS E BLINDS
  // =========================================================

  function pay(player, amount) {
    const safeAmount = Math.max(
      0,
      Math.floor(Number(amount) || 0)
    );

    const paid = Math.min(
      safeAmount,
      player.stack
    );

    player.stack -= paid;
    player.bet += paid;
    player.totalBet += paid;

    pot += paid;

    if (player.stack === 0) {
      player.allIn = true;
      player.lastAction = "ALL-IN";
    }

    return paid;
  }

  function postBlind(player, amount, label) {
    const paid = pay(player, amount);

    player.lastAction = label;

    addMessage(
      `${player.name} pagou ${label}: ${money(paid)}.`
    );
  }

  function resetPlayerHand() {
    players.forEach(player => {
      player.cards = [];
      player.bet = 0;
      player.totalBet = 0;
      player.folded = player.stack <= 0;
      player.allIn = false;
      player.acted = false;
      player.lastAction = "";
      player.handRank = null;
    });
  }

  // =========================================================
  // INICIAR MÃO
  // =========================================================

  function startHand() {
    if (!accountReady || balanceSaving) return;

    clearTimers();

    if (
      players.filter(player => player.stack > 0).length < 2
    ) {
      if (elements.message) {
        elements.message.textContent =
          "Partida encerrada.";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Não há jogadores suficientes.";
      }

      addMessage(
        "Partida encerrada. Não há jogadores suficientes.",
        true
      );

      handRunning = false;
      phase = "complete";

      updateInterface();

      return;
    }

    // Salva o saldo antes de qualquer blind ou aposta.
    handStartingStack = players[0].stack;

    handBalanceSaved = false;

    handNumber++;

    handRunning = true;
    phase = "preflop";

    pot = 0;
    currentBet = 0;
    minRaise = BIG_BLIND;

    communityCards = [];
    deck = shuffle(createDeck());

    resetPlayerHand();

    for (let i = 0; i < players.length; i++) {
      if (!players[i].folded) {
        players[i].cards = [
          drawCard(),
          drawCard()
        ];
      }
    }

    dealer = handNumber === 1
      ? 0
      : nextOccupied(dealer);

    const smallBlindIndex =
      nextOccupied(dealer);

    const bigBlindIndex =
      nextOccupied(smallBlindIndex);

    postBlind(
      players[smallBlindIndex],
      SMALL_BLIND,
      "small blind"
    );

    postBlind(
      players[bigBlindIndex],
      BIG_BLIND,
      "big blind"
    );

    currentBet = Math.max(
      players[smallBlindIndex].bet,
      players[bigBlindIndex].bet
    );

    players.forEach(player => {
      player.acted =
        player.folded || player.allIn;
    });

    players[smallBlindIndex].acted = true;
    players[bigBlindIndex].acted = true;

    currentPlayer = nextPlayer(bigBlindIndex);

    if (elements.handNumber) {
      elements.handNumber.textContent =
        `MÃO #${handNumber}`;
    }

    if (elements.message) {
      elements.message.textContent = "Pré-flop";
    }

    if (elements.turnIndicator) {
      elements.turnIndicator.textContent =
        "Nova mão iniciada.";
    }

    addMessage(
      `Mão ${handNumber} iniciada. Blinds ${money(SMALL_BLIND)}/${money(BIG_BLIND)}.`,
      true
    );

    updateInterface();
    beginTurn();
  }

  // =========================================================
  // TEMPORIZADORES
  // =========================================================

  function clearTimers() {
    clearInterval(turnInterval);
    clearTimeout(turnTimeout);
    clearTimeout(botTimeout);

    turnInterval = null;
    turnTimeout = null;
    botTimeout = null;

    humanTurnActive = false;

    if (elements.humanTimer) {
      elements.humanTimer.style.setProperty(
        "--timer-progress",
        "0%"
      );
    }
  }

  // =========================================================
  // CONTROLE DE TURNOS
  // =========================================================

  function beginTurn() {
    clearTimers();

    if (!handRunning) return;

    if (activePlayers().length === 1) {
      awardUncontested();
      return;
    }

    if (
      currentPlayer === -1 ||
      playersAbleToAct().length === 0
    ) {
      runoutBoard();
      return;
    }

    const player = players[currentPlayer];

    if (currentRoundComplete()) {
      advancePhase();
      return;
    }

    if (
      player.folded ||
      player.allIn ||
      player.stack <= 0
    ) {
      currentPlayer = nextPlayer(currentPlayer);
      beginTurn();
      return;
    }

    updateInterface();

    if (currentPlayer === 0) {
      startHumanTimer();
      return;
    }

    if (elements.turnIndicator) {
      elements.turnIndicator.textContent =
        `Vez de ${player.name}...`;
    }

    botTimeout = setTimeout(
      () => botAction(player),
      1100 + Math.random() * 900
    );
  }

  function startHumanTimer() {
    humanTurnActive = true;

    turnEndsAt =
      Date.now() + TURN_SECONDS * 1000;

    if (elements.turnIndicator) {
      elements.turnIndicator.textContent =
        "Sua vez de jogar.";
    }

    updateInterface();

    turnInterval = setInterval(() => {
      const remaining = Math.max(
        0,
        turnEndsAt - Date.now()
      );

      const percentage =
        (remaining / (TURN_SECONDS * 1000)) * 100;

      const color = percentage > 55
        ? "#2dbb78"
        : percentage > 25
          ? "#e5b94f"
          : "#d94b52";

      if (elements.humanTimer) {
        elements.humanTimer.style.setProperty(
          "--timer-progress",
          `${percentage}%`
        );

        elements.humanTimer.style.setProperty(
          "--timer-color",
          color
        );
      }

      if (remaining <= 0) {
        clearTimers();

        const toCall =
          currentBet - players[0].bet;

        if (toCall === 0) {
          performAction(0, "check");
        } else {
          performAction(0, "fold");
        }
      }
    }, 100);
  }

  function currentRoundComplete() {
    const able = playersAbleToAct();

    if (able.length === 0) return true;

    return able.every(player =>
      player.acted &&
      player.bet === currentBet
    );
  }

  function moveToNextPlayer() {
    if (activePlayers().length === 1) {
      awardUncontested();
      return;
    }

    if (currentRoundComplete()) {
      advancePhase();
      return;
    }

    currentPlayer = nextPlayer(currentPlayer);

    beginTurn();
  }

  // =========================================================
  // AÇÕES DOS JOGADORES
  // =========================================================

  function performAction(
    playerIndex,
    action,
    raiseTotal = 0
  ) {
    if (!handRunning || playerIndex !== currentPlayer) {
      return;
    }

    if (
      playerIndex === 0 &&
      !humanTurnActive &&
      action !== "timeout"
    ) {
      return;
    }

    const player = players[playerIndex];

    const toCall = Math.max(
      0,
      currentBet - player.bet
    );

    // Valida check.
    if (action === "check" && toCall > 0) {
      addMessage(
        "Não é possível dar check: existe uma aposta a pagar.",
        true
      );

      if (playerIndex === 0) {
        startHumanTimer();
      }

      return;
    }

    // Valida aumento.
    if (action === "raise") {
      const target = Math.floor(
        Number(raiseTotal)
      );

      const maximum =
        player.bet + player.stack;

      const minimum = currentBet === 0
        ? BIG_BLIND
        : currentBet + minRaise;

      if (
        !Number.isFinite(target) ||
        target < minimum ||
        target > maximum ||
        target <= currentBet
      ) {
        addMessage(
          "Valor de aumento inválido.",
          true
        );

        if (playerIndex === 0) {
          startHumanTimer();
        }

        return;
      }
    }

    clearTimers();

    if (action === "fold") {
      player.folded = true;
      player.acted = true;
      player.lastAction = "FOLD";

      addMessage(`${player.name} desistiu.`);
    }

    if (action === "check") {
      player.acted = true;
      player.lastAction = "CHECK";

      addMessage(`${player.name} deu check.`);
    }

    if (action === "call") {
      const paid = pay(player, toCall);

      player.acted = true;

      player.lastAction = player.allIn
        ? "ALL-IN"
        : "CALL";

      addMessage(
        `${player.name} pagou ${money(paid)}.`
      );
    }

    if (action === "raise") {
      const target = Math.floor(
        Number(raiseTotal)
      );

      const raiseBy = target - currentBet;
      const paid = target - player.bet;

      pay(player, paid);

      currentBet = target;

      minRaise = Math.max(
        minRaise,
        raiseBy
      );

      players.forEach(other => {
        if (
          other.id !== playerIndex &&
          !other.folded &&
          !other.allIn
        ) {
          other.acted = false;
        }
      });

      player.acted = true;

      player.lastAction = player.allIn
        ? "ALL-IN"
        : "RAISE";

      addMessage(
        `${player.name} aumentou para ${money(target)}.`
      );
    }

    if (action === "allin") {
      const target =
        player.bet + player.stack;

      const previousBet = currentBet;

      const paid = pay(
        player,
        player.stack
      );

      const raiseBy = target - previousBet;

      // Um all-in curto não deve reabrir a ação
      // para jogadores que já haviam agido.
      if (
        target > previousBet &&
        raiseBy >= minRaise
      ) {
        currentBet = target;
        minRaise = raiseBy;

        players.forEach(other => {
          if (
            other.id !== playerIndex &&
            !other.folded &&
            !other.allIn
          ) {
            other.acted = false;
          }
        });
      } else if (target > previousBet) {
        currentBet = target;
      }

      player.acted = true;
      player.lastAction = "ALL-IN";

      addMessage(
        `${player.name} foi ALL-IN com ${money(paid)}.`
      );
    }

    updateInterface();

    if (activePlayers().length === 1) {
      awardUncontested();
      return;
    }

    currentPlayer = playerIndex;

    moveToNextPlayer();
  }

  // =========================================================
  // INTELIGÊNCIA ARTIFICIAL
  // =========================================================

  function botAction(player) {
    if (
      !handRunning ||
      players[currentPlayer] !== player
    ) {
      return;
    }

    const toCall = Math.max(
      0,
      currentBet - player.bet
    );

    const strength =
      estimateHandStrength(player);

    const potOdds =
      toCall / Math.max(1, pot + toCall);

    const random = Math.random();

    if (toCall === 0) {
      if (
        strength > 0.78 &&
        random > 0.45 &&
        player.stack > BIG_BLIND * 3
      ) {
        const raise = Math.min(
          player.bet + player.stack,
          Math.max(
            BIG_BLIND,
            currentBet + BIG_BLIND * 2
          )
        );

        if (raise > currentBet) {
          performAction(
            player.id,
            "raise",
            raise
          );

          return;
        }
      }

      performAction(player.id, "check");
      return;
    }

    if (
      strength < 0.22 &&
      random < 0.7
    ) {
      performAction(player.id, "fold");
      return;
    }

    if (
      strength > 0.84 &&
      random > 0.55 &&
      player.stack > toCall + BIG_BLIND
    ) {
      const raise = Math.min(
        player.bet + player.stack,
        currentBet + Math.max(
          minRaise,
          BIG_BLIND * 2
        )
      );

      if (raise > currentBet) {
        performAction(
          player.id,
          "raise",
          raise
        );

        return;
      }
    }

    if (
      potOdds < 0.35 ||
      strength > 0.45 ||
      random > 0.82
    ) {
      performAction(player.id, "call");
    } else {
      performAction(player.id, "fold");
    }
  }

  function estimateHandStrength(player) {
    const cards = player.cards;

    if (cards.length < 2) return 0.3;

    const [a, b] = cards;

    let score =
      (a.value + b.value) / 30;

    if (a.value === b.value) {
      score += 0.34;
    }

    if (a.suit === b.suit) {
      score += 0.08;
    }

    if (Math.abs(a.value - b.value) === 1) {
      score += 0.08;
    }

    if (Math.max(a.value, b.value) >= 13) {
      score += 0.08;
    }

    if (communityCards.length >= 3) {
      const rank = evaluateHand(
        cards.concat(communityCards)
      );

      score = Math.max(
        score,
        rank[0] / 9
      );
    }

    return Math.min(0.98, score);
  }

  // =========================================================
  // FASES DA PARTIDA
  // =========================================================

  function advancePhase() {
    clearTimers();

    players.forEach(player => {
      player.bet = 0;

      player.acted =
        player.folded || player.allIn;
    });

    currentBet = 0;
    minRaise = BIG_BLIND;

    if (phase === "preflop") {
      phase = "flop";

      communityCards.push(
        drawCard(),
        drawCard(),
        drawCard()
      );

    } else if (phase === "flop") {
      phase = "turn";

      communityCards.push(drawCard());

    } else if (phase === "turn") {
      phase = "river";

      communityCards.push(drawCard());

    } else if (phase === "river") {
      showdown();
      return;
    }

    if (elements.message) {
      elements.message.textContent =
        phase.toUpperCase();
    }

    addMessage(
      `Etapa ${phase.toUpperCase()}.`,
      true
    );

    currentPlayer = nextPlayer(dealer);

    updateInterface();

    if (playersAbleToAct().length <= 1) {
      runoutBoard();
      return;
    }

    beginTurn();
  }

  function runoutBoard() {
    clearTimers();

    while (communityCards.length < 5) {
      if (communityCards.length === 0) {
        communityCards.push(
          drawCard(),
          drawCard(),
          drawCard()
        );
      } else {
        communityCards.push(drawCard());
      }
    }

    phase = "showdown";

    updateInterface();

    showdown();
  }

  // =========================================================
  // VITÓRIA SEM SHOWDOWN
  // =========================================================

  async function awardUncontested() {
    clearTimers();

    if (!handRunning) return;

    const winner = activePlayers()[0];

    if (!winner) return;

    winner.stack += pot;

    addMessage(
      `${winner.name} venceu a mão e recebeu ${money(pot)}.`,
      true
    );

    if (elements.message) {
      elements.message.textContent =
        `${winner.name} venceu!`;
    }

    if (elements.turnIndicator) {
      elements.turnIndicator.textContent =
        `${winner.name} levou o pote.`;
    }

    pot = 0;

    handRunning = false;
    phase = "complete";

    updateInterface();

    // Grava o resultado líquido da mão.
    const saved = await persistHandBalance();

    updateInterface();

    if (saved) {
      scheduleNextHand();
    }
  }

  // =========================================================
  // AVALIAÇÃO DE MÃOS
  //
  // 8 Straight flush
  // 7 Quadra
  // 6 Full house
  // 5 Flush
  // 4 Sequência
  // 3 Trinca
  // 2 Dois pares
  // 1 Um par
  // 0 Carta alta
  // =========================================================

  function combinations(items, size) {
    const result = [];

    function build(start, chosen) {
      if (chosen.length === size) {
        result.push(chosen);
        return;
      }

      for (
        let i = start;
        i < items.length;
        i++
      ) {
        build(
          i + 1,
          chosen.concat(items[i])
        );
      }
    }

    build(0, []);

    return result;
  }

  function evaluateFive(cards) {
    const values = cards
      .map(card => card.value)
      .sort((a, b) => b - a);

    const counts = {};

    values.forEach(value => {
      counts[value] =
        (counts[value] || 0) + 1;
    });

    const groups = Object.entries(counts)
      .map(([value, count]) => ({
        value: Number(value),
        count
      }))
      .sort(
        (a, b) =>
          b.count - a.count ||
          b.value - a.value
      );

    const flush = cards.every(
      card => card.suit === cards[0].suit
    );

    const unique = [...new Set(values)]
      .sort((a, b) => b - a);

    let straightHigh = 0;

    if (unique.length === 5) {
      if (unique[0] - unique[4] === 4) {
        straightHigh = unique[0];

      } else if (
        unique.join(",") === "14,5,4,3,2"
      ) {
        straightHigh = 5;
      }
    }

    if (flush && straightHigh) {
      return [8, straightHigh];
    }

    if (groups[0].count === 4) {
      return [
        7,
        groups[0].value,
        groups[1].value
      ];
    }

    if (
      groups[0].count === 3 &&
      groups[1].count === 2
    ) {
      return [
        6,
        groups[0].value,
        groups[1].value
      ];
    }

    if (flush) {
      return [5, ...values];
    }

    if (straightHigh) {
      return [4, straightHigh];
    }

    if (groups[0].count === 3) {
      return [
        3,
        groups[0].value,
        ...groups
          .slice(1)
          .map(group => group.value)
      ];
    }

    if (
      groups[0].count === 2 &&
      groups[1].count === 2
    ) {
      const pairs = groups
        .filter(group => group.count === 2)
        .map(group => group.value)
        .sort((a, b) => b - a);

      const kicker = groups.find(
        group => group.count === 1
      ).value;

      return [
        2,
        ...pairs,
        kicker
      ];
    }

    if (groups[0].count === 2) {
      return [
        1,
        groups[0].value,
        ...groups
          .slice(1)
          .map(group => group.value)
      ];
    }

    return [0, ...values];
  }

  function compareRanks(a, b) {
    const length = Math.max(
      a.length,
      b.length
    );

    for (let i = 0; i < length; i++) {
      const difference =
        (a[i] || 0) - (b[i] || 0);

      if (difference !== 0) {
        return difference;
      }
    }

    return 0;
  }

  function evaluateHand(cards) {
    const fiveCardHands =
      combinations(cards, 5);

    let best = null;

    fiveCardHands.forEach(hand => {
      const rank = evaluateFive(hand);

      if (
        !best ||
        compareRanks(rank, best) > 0
      ) {
        best = rank;
      }
    });

    return best;
  }

  function handName(rank) {
    return [
      "Carta alta",
      "Um par",
      "Dois pares",
      "Trinca",
      "Sequência",
      "Flush",
      "Full house",
      "Quadra",
      "Straight flush"
    ][rank[0]];
  }

  // =========================================================
  // SHOWDOWN
  // =========================================================

  async function showdown() {
    clearTimers();

    if (phase === "complete") return;

    phase = "showdown";
    handRunning = false;

    const contenders = activePlayers();

    if (contenders.length === 1) {
      // A função de vitória sem showdown também grava
      // o resultado no Firestore.
      handRunning = true;

      await awardUncontested();

      return;
    }

    contenders.forEach(player => {
      player.handRank = evaluateHand(
        player.cards.concat(communityCards)
      );
    });

    contenders.sort((a, b) =>
      compareRanks(
        b.handRank,
        a.handRank
      )
    );

    const bestRank =
      contenders[0].handRank;

    const winners = contenders.filter(player =>
      compareRanks(
        player.handRank,
        bestRank
      ) === 0
    );

    const prize = Math.floor(
      pot / winners.length
    );

    let remainder =
      pot - prize * winners.length;

    winners.forEach(winner => {
      winner.stack +=
        prize + (remainder > 0 ? 1 : 0);

      if (remainder > 0) {
        remainder--;
      }
    });

    const winnerNames = winners
      .map(winner => winner.name)
      .join(" e ");

    const description = handName(bestRank);

    if (elements.message) {
      elements.message.textContent =
        `${winnerNames} venceu com ${description}!`;
    }

    if (elements.turnIndicator) {
      elements.turnIndicator.textContent =
        `Vencedor: ${winnerNames} · ${description}`;
    }

    addMessage(
      `${winnerNames} venceu com ${description}!`,
      true
    );

    pot = 0;

    updateInterface();

    // Grava o saldo após a distribuição do pote.
    const saved = await persistHandBalance();

    updateInterface();

    if (saved) {
      scheduleNextHand();
    }
  }

  // =========================================================
  // PRÓXIMA MÃO
  // =========================================================

  function scheduleNextHand() {
    clearTimers();

    if (!handBalanceSaved || balanceSaving) {
      return;
    }

    turnTimeout = setTimeout(() => {
      turnTimeout = null;

      if (!accountReady) return;

      if (
        players.filter(player => player.stack > 0).length >= 2
      ) {
        startHand();

      } else {
        if (elements.message) {
          elements.message.textContent =
            "Partida encerrada.";
        }

        if (elements.turnIndicator) {
          elements.turnIndicator.textContent =
            "Não há fichas suficientes para continuar.";
        }

        addMessage(
          "Partida encerrada. Aguarde uma nova mesa.",
          true
        );
      }
    }, 5000);
  }

  // =========================================================
  // AÇÕES DO JOGADOR HUMANO
  // =========================================================

  document.querySelectorAll("[data-action]")
    .forEach(button => {
      button.addEventListener("click", () => {
        if (
          !accountReady ||
          !humanTurnActive ||
          currentPlayer !== 0
        ) {
          return;
        }

        const action = button.dataset.action;

        const amount = elements.betAmount
          ? Number(elements.betAmount.value)
          : 0;

        performAction(
          0,
          action,
          amount
        );
      });
    });

  if (elements.betAmount) {
    elements.betAmount.addEventListener(
      "input",
      () => {
        if (elements.betValue) {
          elements.betValue.textContent =
            money(elements.betAmount.value);
        }
      }
    );
  }

  // =========================================================
  // CHAT LOCAL DA MESA
  // =========================================================

  if (elements.chatForm) {
    elements.chatForm.addEventListener(
      "submit",
      event => {
        event.preventDefault();

        if (!elements.chatInput) return;

        const message =
          elements.chatInput.value.trim();

        if (!message) return;

        addMessage(
          `${players[0].name}: ${message}`
        );

        elements.chatInput.value = "";
      }
    );
  }

  // =========================================================
  // INICIALIZAÇÃO
  // =========================================================

  addMessage(
    "Conectando à sua conta Royal Flush...",
    true
  );

  initializePlayer();

});
