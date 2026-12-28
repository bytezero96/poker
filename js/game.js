
/* =========================================================
   ROYAL FLUSH — TEXAS HOLD'EM
   Jogo local contra cinco adversários controlados pelo computador.
   Firebase Authentication + Cloud Firestore
   ========================================================= */

import { auth } from "./firebase/firebaseConfig.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getPlayerProfile,
  beginTableSession,
  updateTableSessionStack,
  finishTableSession
} from "./firebase/profile.js";


document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  // =========================================================
  // CONFIGURAÇÕES
  // =========================================================

  const SMALL_BLIND = 100;
  const BIG_BLIND = 200;
  const TURN_SECONDS = 20;
  const NEXT_HAND_DELAY = 5000;
  const BOT_STARTING_STACK = 10000;

  const $ = selector => document.querySelector(selector);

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
  let dealer = -1;
  let handNumber = 0;

  let phase = "waiting";
  let handRunning = false;
  let showdownInProgress = false;

  let turnInterval = null;
  let turnTimeout = null;
  let botTimeout = null;

  let turnEndsAt = 0;
  let humanTurnActive = false;

  let accountProfile = null;
  let accountReady = false;

  let tableSession = null;
  let sessionId = null;
  let sessionFinishing = false;

  let handBalanceSaved = true;
  let balanceSaving = false;

  let initializationStarted = false;
  let statsRecordedForHand = false;

  const money = value =>
    Math.max(0, Math.floor(Number(value) || 0))
      .toLocaleString("pt-BR");

  // =========================================================
  // AUTENTICAÇÃO
  // =========================================================

  function waitForAuthenticatedUser() {
    return new Promise((resolve, reject) => {
      let unsubscribe = null;
      let completed = false;

      const finish = user => {
        if (completed) return;

        completed = true;

        if (unsubscribe) {
          unsubscribe();
          unsubscribe = null;
        }

        if (!user) {
          reject(
            new Error(
              "Usuário não autenticado. Faça login novamente."
            )
          );
          return;
        }

        resolve(user);
      };

      unsubscribe = onAuthStateChanged(
        auth,
        finish,
        error => {
          if (completed) return;

          completed = true;

          if (unsubscribe) {
            unsubscribe();
            unsubscribe = null;
          }

          reject(error);
        }
      );

      if (completed && unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    });
  }

  // =========================================================
  // CARREGAR PERFIL E SALDO
  // =========================================================

  async function initializePlayer() {
    if (initializationStarted) return;

    initializationStarted = true;

    try {
      if (elements.message) {
        elements.message.textContent = "Carregando seu perfil...";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent = "Conectando à conta...";
      }

      await waitForAuthenticatedUser();

      const params = new URLSearchParams(window.location.search);
      const room = params.get("room");
      const roomName = params.get("roomName") || "Mesa Royal Flush";
      const buyin = Number(params.get("buyin"));

      if (!room || !Number.isSafeInteger(buyin) || buyin <= 0) {
        throw new Error(
          "Dados da mesa inválidos. Volte ao lobby e entre novamente."
        );
      }

      tableSession = await beginTableSession({
        room,
        roomName,
        buyin
      });

      if (!tableSession || !tableSession.sessionId) {
        throw new Error("Não foi possível iniciar a sessão da mesa.");
      }

      sessionId = tableSession.sessionId;

      accountProfile = await getPlayerProfile();

      const balance = Number(accountProfile.chips);
      const tableStack = Number(tableSession.stack);

      if (
        !Number.isFinite(balance) || balance < 0 ||
        !Number.isFinite(tableStack) || tableStack < 0
      ) {
        throw new Error("Saldo da conta ou fichas da mesa inválidos.");
      }

      players[0].stack = Math.floor(tableStack);

      players.slice(1).forEach(player => {
        player.stack = BOT_STARTING_STACK;
      });

      players[0].name =
        accountProfile.displayName?.trim() || "Você";

      if (accountProfile.avatar) {
        const filename = String(accountProfile.avatar).split("/").pop();

        const validAvatars = [
          "cyberpremium.png",
          "beauty.png",
          "peaky.png",
          "cybergirl.png",
          "cyberman.png",
          "richman.png"
        ];

        if (validAvatars.includes(filename)) {
          players[0].avatar = `assets/avatars/${filename}`;
        }
      }

      accountReady = true;
      handBalanceSaved = true;

      dispatchBalanceUpdate(balance);
      updateInterface();

      if (elements.message) {
        elements.message.textContent = "Mesa preparada. Boa sorte!";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Preparando primeira mão...";
      }

      addMessage(
        `Bem-vindo, ${players[0].name}. Buy-in: ${money(buyin)} fichas. Stack da mesa: ${money(players[0].stack)} fichas.`,
        true
      );

      if (tableSession.resumed) {
        addMessage(
          "Sua sessão anterior foi recuperada. A partida continuará com as fichas salvas.",
          true
        );
      }

      startHand();

    } catch (error) {
      console.error("Erro ao inicializar jogador:", error);

      accountReady = false;
      initializationStarted = false;

      if (elements.message) {
        elements.message.textContent =
          error.message || "Não foi possível carregar sua conta.";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Verifique sua conexão, saldo e autenticação.";
      }

      addMessage(
        error.message || "Erro ao carregar seu perfil. A partida não foi iniciada.",
        true
      );

      if (
        error.message?.includes("não autenticado") ||
        error.message?.includes("Usuário não autenticado")
      ) {
        setTimeout(() => {
          window.location.href = "login.html";
        }, 1800);
      }
    }
  }

  // =========================================================
  // ATUALIZAÇÃO DO SALDO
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
        detail: { chips }
      })
    );
  }

  async function persistHandBalance() {
    if (handBalanceSaved) return true;
    if (balanceSaving) return false;
    if (!accountReady || !sessionId) return false;

    balanceSaving = true;

    const finalStack = Math.max(
      0,
      Math.floor(players[0].stack)
    );

    try {
      await updateTableSessionStack(sessionId, finalStack);

      handBalanceSaved = true;

      addMessage(
        `Fichas da mesa salvas: ${money(finalStack)}.`,
        true
      );

      return true;

    } catch (error) {
      console.error("Erro ao salvar fichas da mesa:", error);

      if (elements.message) {
        elements.message.textContent = "Erro ao salvar suas fichas.";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Partida pausada: falha ao salvar as fichas.";
      }

      addMessage(
        "Não foi possível salvar o stack da mesa. A próxima mão não será iniciada.",
        true
      );

      return false;

    } finally {
      balanceSaving = false;
    }
  }

  // =========================================================
  // ESTATÍSTICAS
  // =========================================================

  function recordHumanResult(won) {
    if (statsRecordedForHand) return;

    statsRecordedForHand = true;

    try {
      if (window.RoyalFlushProfile?.recordHand) {
        window.RoyalFlushProfile.recordHand(
          won ? "win" : "loss"
        );
      }
    } catch (error) {
      console.warn(
        "Não foi possível registrar as estatísticas da mão:",
        error
      );
    }
  }

  // =========================================================
  // SAÍDA DA MESA E DEVOLUÇÃO DAS FICHAS
  // =========================================================

  async function leaveTable(event) {
    if (event) event.preventDefault();

    if (sessionFinishing) return;

    if (!sessionId || !accountReady) {
      window.location.href = "lobby.html";
      return;
    }

    sessionFinishing = true;
    clearTimers();
    humanTurnActive = false;

    const exitLink = $(".lobby-button");

    if (exitLink) {
      exitLink.setAttribute("aria-disabled", "true");
      exitLink.style.pointerEvents = "none";
    }

    if (elements.message) {
      elements.message.textContent =
        "Salvando fichas e retornando ao lobby...";
    }

    try {
      const currentStack = Math.max(
        0,
        Math.floor(players[0].stack)
      );

      await updateTableSessionStack(sessionId, currentStack);

      await finishTableSession(sessionId);

      accountProfile = await getPlayerProfile();
      dispatchBalanceUpdate(accountProfile.chips);

      addMessage(
        `Sessão encerrada. Saldo da conta: ${money(accountProfile.chips)} fichas.`,
        true
      );

      window.location.href = "lobby.html";

    } catch (error) {
      console.error("Erro ao sair da mesa:", error);

      sessionFinishing = false;

      if (exitLink) {
        exitLink.removeAttribute("aria-disabled");
        exitLink.style.pointerEvents = "";
      }

      if (elements.message) {
        elements.message.textContent =
          "Não foi possível encerrar a mesa. Tente novamente.";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Suas fichas continuam protegidas na sessão.";
      }

      addMessage(
        "Falha ao devolver as fichas. Você permanece nesta mesa; tente sair novamente.",
        true
      );
    }
  }

  const lobbyExit = $(".lobby-button");

  if (lobbyExit) {
    lobbyExit.addEventListener("click", leaveTable);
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

  function randomIndex(max) {
    if (
      window.crypto &&
      window.crypto.getRandomValues
    ) {
      const limit =
        Math.floor(0x100000000 / max) * max;

      const array = new Uint32Array(1);
      let value;

      do {
        window.crypto.getRandomValues(array);
        value = array[0];
      } while (value >= limit);

      return value % max;
    }

    return Math.floor(Math.random() * max);
  }

  function shuffle(cards) {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1);

      [cards[i], cards[j]] =
        [cards[j], cards[i]];
    }

    return cards;
  }

  function drawCard() {
    if (!deck.length) {
      throw new Error("O baralho acabou.");
    }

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

      seat.classList.toggle("folded", player.folded);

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

    const minimumAllowed = Math.min(
      minimumTotal,
      maximumTotal
    );

    const suggested = Math.min(
      Math.max(
        minimumAllowed,
        currentBet + BIG_BLIND
      ),
      maximumTotal
    );

    elements.betAmount.min = minimumAllowed;
    elements.betAmount.max = maximumTotal;
    elements.betAmount.value = suggested;

    elements.betValue.textContent = money(suggested);

    elements.betMin.textContent =
      `Mín. ${money(minimumAllowed)}`;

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
          disabled ||= toCall === 0;
        }

        if (action === "raise") {
          disabled ||=
            human.acted ||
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
    for (let step = 1; step <= players.length; step++) {
      const index =
        (from + step + players.length) % players.length;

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
    for (let step = 1; step <= players.length; step++) {
      const index =
        (from + step + players.length) % players.length;

      if (
        players[index].stack > 0 &&
        !players[index].folded
      ) {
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

    player.lastAction = player.allIn
      ? "ALL-IN"
      : label.toUpperCase();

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
    if (
      !accountReady ||
      balanceSaving ||
      !handBalanceSaved ||
      handRunning
    ) {
      return;
    }

    clearTimers();

    const playersWithChips =
      players.filter(player => player.stack > 0);

    if (playersWithChips.length < 2) {
      if (elements.message) {
        elements.message.textContent = "Partida encerrada.";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Não há jogadores suficientes.";
      }

      handRunning = false;
      phase = "complete";

      updateInterface();
      return;
    }

    handBalanceSaved = false;
    statsRecordedForHand = false;

    handNumber++;

    handRunning = true;
    showdownInProgress = false;
    phase = "preflop";

    pot = 0;
    currentBet = 0;
    minRaise = BIG_BLIND;

    communityCards = [];
    deck = shuffle(createDeck());

    resetPlayerHand();

    players.forEach(player => {
      if (!player.folded) {
        player.cards = [
          drawCard(),
          drawCard()
        ];
      }
    });

    dealer = handNumber === 1
      ? nextOccupied(-1)
      : nextOccupied(dealer);

    const smallBlindIndex = nextOccupied(dealer);
    const bigBlindIndex = nextOccupied(smallBlindIndex);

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

    const able = playersAbleToAct();

    // Ninguém pode agir: revela as cartas restantes.
    if (able.length === 0) {
      runoutBoard();
      return;
    }

    // Se só existe um jogador capaz de agir, ele ainda
    // precisa poder pagar ou desistir de uma aposta pendente.
    if (able.length === 1) {
      const solePlayer = able[0];

      if (solePlayer.bet >= currentBet) {
        runoutBoard();
        return;
      }

      currentPlayer = solePlayer.id;
    }

    if (currentRoundComplete()) {
      advancePhase();
      return;
    }

    if (currentPlayer === -1) {
      currentPlayer = nextPlayer(dealer);
    }

    const player = players[currentPlayer];

    if (
      !player ||
      player.folded ||
      player.allIn ||
      player.stack <= 0
    ) {
      currentPlayer = nextPlayer(currentPlayer);

      if (currentPlayer === -1) {
        runoutBoard();
        return;
      }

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
        clearInterval(turnInterval);
        turnInterval = null;

        const toCall =
          currentBet - players[0].bet;

        humanTurnActive = true;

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

    const able = playersAbleToAct();

    if (able.length === 0) {
      runoutBoard();
      return;
    }

    // Um único jogador ainda pode precisar responder
    // a uma aposta feita por um adversário all-in.
    if (able.length === 1) {
      const solePlayer = able[0];

      if (solePlayer.bet >= currentBet) {
        runoutBoard();
        return;
      }

      currentPlayer = solePlayer.id;
      beginTurn();
      return;
    }

    if (currentRoundComplete()) {
      advancePhase();
      return;
    }

    currentPlayer = nextPlayer(currentPlayer);

    if (currentPlayer === -1) {
      runoutBoard();
      return;
    }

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
    if (
      !handRunning ||
      playerIndex !== currentPlayer
    ) {
      return;
    }

    if (
      playerIndex === 0 &&
      !humanTurnActive
    ) {
      return;
    }

    const player = players[playerIndex];

    if (
      !player ||
      player.folded ||
      player.allIn ||
      player.stack <= 0
    ) {
      return;
    }

    const toCall = Math.max(
      0,
      currentBet - player.bet
    );

    if (
      action === "check" &&
      toCall > 0
    ) {
      addMessage(
        "Não é possível dar check: existe uma aposta a pagar.",
        true
      );

      if (playerIndex === 0) {
        startHumanTimer();
      }

      return;
    }

    if (action === "raise") {
      const target = Math.floor(Number(raiseTotal));

      const maximum =
        player.bet + player.stack;

      const minimum = currentBet === 0
        ? BIG_BLIND
        : currentBet + minRaise;

      if (
        player.acted ||
        !Number.isFinite(target) ||
        target < minimum ||
        target > maximum ||
        target <= currentBet
      ) {
        addMessage(
          "Valor de aumento inválido ou aumento não permitido nesta rodada.",
          true
        );

        if (playerIndex === 0) {
          startHumanTimer();
        }

        return;
      }
    }

    if (
      !["fold", "check", "call", "raise", "allin"].includes(action)
    ) {
      return;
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
      const target = Math.floor(Number(raiseTotal));

      const raiseBy = target - currentBet;
      const paid = target - player.bet;

      pay(player, paid);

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

      if (target > previousBet) {
        currentBet = target;

        if (raiseBy >= minRaise) {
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
        }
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
        !player.acted &&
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

        if (
          raise > currentBet &&
          raise >= currentBet + minRaise
        ) {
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
      !player.acted &&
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

      if (
        raise > currentBet &&
        raise >= currentBet + minRaise
      ) {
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
      const solePlayer = playersAbleToAct()[0];

      if (
        !solePlayer ||
        solePlayer.bet >= currentBet
      ) {
        runoutBoard();
        return;
      }

      currentPlayer = solePlayer.id;
    }

    beginTurn();
  }

  function runoutBoard() {
    clearTimers();

    if (!handRunning) return;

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

    const remaining = activePlayers();

    if (remaining.length !== 1) return;

    const winner = remaining[0];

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

    if (winner.id === 0) {
      recordHumanResult(true);
    } else {
      recordHumanResult(false);
    }

    pot = 0;

    handRunning = false;
    phase = "complete";
    currentPlayer = -1;

    updateInterface();

    const saved = await persistHandBalance();

    updateInterface();

    if (saved) {
      scheduleNextHand();
    }
  }

  // =========================================================
  // AVALIAÇÃO DE MÃOS
  // =========================================================

  function combinations(items, size) {
    const result = [];

    function build(start, chosen) {
      if (chosen.length === size) {
        result.push(chosen);
        return;
      }

      for (let i = start; i < items.length; i++) {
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

  // =========================================================
  // NOMES DAS MÃOS
  // =========================================================

  function handName(rank) {
    if (!rank) return "Mão desconhecida";

    const category = rank[0];
    const highCard = rank[1];

    // Um straight flush com Ás como carta mais alta
    // é especificamente um Royal Flush.
    if (category === 8 && highCard === 14) {
      return "Royal Flush";
    }

    const names = [
      "Carta alta",
      "Um par",
      "Dois pares",
      "Trinca",
      "Sequência",
      "Flush",
      "Full house",
      "Quadra",
      "Straight flush"
    ];

    return names[category] || "Mão desconhecida";
  }

  // =========================================================
  // AJUSTE DE APOSTA NÃO IGUALADA
  // =========================================================

  function returnUncalledExcess() {
    const contributors = players
      .filter(player => player.totalBet > 0)
      .sort((a, b) => b.totalBet - a.totalBet);

    if (contributors.length < 2) return;

    const highest = contributors[0];
    const secondHighest = contributors[1];

    // O excesso de uma aposta all-in que ninguém conseguiu
    // igualar deve voltar ao jogador que a colocou.
    if (
      highest.allIn &&
      highest.totalBet > secondHighest.totalBet
    ) {
      const refund =
        highest.totalBet - secondHighest.totalBet;

      highest.totalBet -= refund;
      highest.bet = Math.max(0, highest.bet - refund);
      highest.stack += refund;
      highest.allIn = false;

      if (highest.lastAction === "ALL-IN") {
        highest.lastAction = "SHOWDOWN";
      }

      pot = Math.max(0, pot - refund);

      addMessage(
        `${highest.name recebeu de volta ${money(refund)} fichas de uma aposta não igualada.`,
        true
      );
    }
  }

  // =========================================================
  // SIDE POTS
  // =========================================================

  function buildSidePots() {
    const contributors = players.filter(
      player => player.totalBet > 0
    );

    const levels = [
      ...new Set(
        contributors.map(player => player.totalBet)
      )
    ].sort((a, b) => a - b);

    const sidePots = [];

    let previousLevel = 0;
    let unassignedAmount = 0;

    levels.forEach(level => {
      const contribution = level - previousLevel;

      const participating = contributors.filter(
        player => player.totalBet >= level
      );

      const amount =
        contribution * participating.length;

      const eligible = participating.filter(
        player => !player.folded
      );

      if (amount > 0) {
        if (eligible.length > 0) {
          sidePots.push({
            amount: amount + unassignedAmount,
            eligible
          });

          unassignedAmount = 0;

        } else {
          // Dinheiro colocado por jogadores que desistiram
          // não desaparece: ele é incorporado ao próximo
          // pote que tenha jogadores elegíveis.
          unassignedAmount += amount;
        }
      }

      previousLevel = level;
    });

    // Em uma mão válida com showdown, deve existir ao menos
    // um pote disputável pelos jogadores que continuam.
    if (unassignedAmount > 0) {
      if (sidePots.length > 0) {
        sidePots[sidePots.length - 1].amount +=
          unassignedAmount;
      } else {
        console.error(
          "Não foi possível encontrar jogadores elegíveis para o pote.",
          { unassignedAmount, contributors }
        );
      }
    }

    return sidePots;
  }

  function distributePot(sidePot) {
    const eligible = sidePot.eligible.filter(
      player => !player.folded
    );

    // Nunca atribui automaticamente um pote a todos os
    // jogadores ativos quando não há elegíveis.
    if (!eligible.length) {
      console.error(
        "Pote sem jogadores elegíveis:",
        sidePot
      );

      return [];
    }

    const bestRank = eligible.reduce(
      (best, player) =>
        !best ||
        compareRanks(player.handRank, best) > 0
          ? player.handRank
          : best,
      null
    );

    const winners = eligible.filter(player =>
      compareRanks(
        player.handRank,
        bestRank
      ) === 0
    );

    const prize = Math.floor(
      sidePot.amount / winners.length
    );

    let remainder =
      sidePot.amount - prize * winners.length;

    winners.forEach(winner => {
      winner.stack += prize;

      if (remainder > 0) {
        winner.stack++;
        remainder--;
      }
    });

    return winners;
  }

  // =========================================================
  // SHOWDOWN
  // =========================================================

  async function showdown() {
    clearTimers();

    if (
      showdownInProgress ||
      phase === "complete"
    ) {
      return;
    }

    showdownInProgress = true;
    phase = "showdown";
    handRunning = false;
    currentPlayer = -1;

    const contenders = activePlayers();

    if (contenders.length === 1) {
      showdownInProgress = false;
      handRunning = true;

      await awardUncontested();
      return;
    }

    if (!contenders.length) {
      console.error("Showdown sem jogadores ativos.");

      showdownInProgress = false;
      return;
    }

    // Devolve eventuais fichas de uma aposta all-in
    // que não encontrou correspondência.
    returnUncalledExcess();

    contenders.forEach(player => {
      player.handRank = evaluateHand(
        player.cards.concat(communityCards)
      );
    });

    const sidePots = buildSidePots();

    const totalDistributed = sidePots.reduce(
      (total, sidePot) =>
        total + sidePot.amount,
      0
    );

    if (totalDistributed !== pot) {
      console.error(
        "Divergência na distribuição dos potes:",
        {
          pot,
          totalDistributed,
          sidePots
        }
      );

      showdownInProgress = false;
      handRunning = false;

      if (elements.message) {
        elements.message.textContent =
          "Erro na distribuição do pote. A mão foi interrompida.";
      }

      if (elements.turnIndicator) {
        elements.turnIndicator.textContent =
          "Verifique o registro da partida.";
      }

      return;
    }

    // Calcula os resultados antes de modificar os stacks.
    const results = sidePots.map((sidePot, index) => {
      const eligible = sidePot.eligible;

      if (!eligible.length) {
        return {
          index,
          amount: sidePot.amount,
          winners: []
        };
      }

      const bestRank = eligible.reduce(
        (best, player) =>
          !best ||
          compareRanks(player.handRank, best) > 0
            ? player.handRank
            : best,
        null
      );

      const winners = eligible.filter(player =>
        compareRanks(
          player.handRank,
          bestRank
        ) === 0
      );

      return {
        index,
        amount: sidePot.amount,
        winners
      };
    });

    const invalidResult = results.some(
      result => result.winners.length === 0
    );

    if (invalidResult) {
      console.error(
        "Foi encontrado um pote sem vencedor elegível.",
        results
      );

      showdownInProgress = false;

      if (elements.message) {
        elements.message.textContent =
          "Erro ao determinar o vencedor do pote.";
      }

      return;
    }

    // Distribui cada pote entre os vencedores correspondentes.
    results.forEach(result => {
      const prize = Math.floor(
        result.amount / result.winners.length
      );

      let remainder =
        result.amount - prize * result.winners.length;

      result.winners.forEach(winner => {
        winner.stack += prize;

        if (remainder > 0) {
          winner.stack++;
          remainder--;
        }
      });
    });

    const winnerNames = [
      ...new Set(
        results.flatMap(result =>
          result.winners.map(winner => winner.name)
        )
      )
    ];

    const description = contenders
      .slice()
      .sort((a, b) =>
        compareRanks(b.handRank, a.handRank)
      )[0];

    const winningHand = handName(
      description.handRank
    );

    const humanWon = results.some(
      result =>
        result.winners.some(winner => winner.id === 0)
    );

    recordHumanResult(humanWon);

    if (elements.message) {
      elements.message.textContent =
        `${winnerNames.join(" e ")} venceu com ${winningHand}!`;
    }

    if (elements.turnIndicator) {
      elements.turnIndicator.textContent =
        `Vencedor: ${winnerNames.join(" e ")} · ${winningHand}`;
    }

    results.forEach(result => {
      const names = result.winners
        .map(winner => winner.name)
        .join(" e ");

      const label = result.index === 0
        ? "Pote principal"
        : `Pote secundário ${result.index}`;

      addMessage(
        `${label}: ${names} recebeu ${money(result.amount)} fichas.`,
        true
      );
    });

    addMessage(
      `${winnerNames.join(" e ")} venceu com ${winningHand}!`,
      true
    );

    pot = 0;

    handRunning = false;
    phase = "complete";

    updateInterface();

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

    if (
      !handBalanceSaved ||
      balanceSaving
    ) {
      return;
    }

    turnTimeout = setTimeout(() => {
      turnTimeout = null;

      if (!accountReady) return;

      if (
        players[0].stack > 0 &&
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
          players[0].stack <= 0
            ? "Você ficou sem fichas nesta mesa. Use o botão Lobby para retornar."
            : "Partida encerrada. Aguarde uma nova mesa.",
          true
        );
      }
    }, NEXT_HAND_DELAY);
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

  updateInterface();
  initializePlayer();

});
