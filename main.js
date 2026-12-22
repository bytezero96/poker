
/* =========================================================
   ROYAL FLUSH — MAIN CONTROLLER
   Texas Hold'em 2D
   HTML + CSS + JavaScript ES Modules
   ========================================================= */

import { PokerEngine } from "./pokerEngine.js";
import { pokerAudio } from "./audio.js";


/* =========================================================
   CONFIGURATION
   ========================================================= */

const CONFIG = {
  startingStack: 5000,
  smallBlind: 50,
  bigBlind: 100,
  decisionTime: 25,

  botNames: [
    "Alex Morgan",
    "Daniel Carter",
    "Sofia Bennett",
    "Lucas Bennett",
    "Olivia Parker"
  ],

  humanName: "Você"
};


/* =========================================================
   DOM
   ========================================================= */

const $ = (selector) => document.querySelector(selector);

const elements = {
  menuBtn: $("#menuBtn"),
  soundBtn: $("#soundBtn"),

  streetLabel: $("#streetLabel"),
  potValue: $("#potValue"),
  potCenterValue: $("#potCenterValue"),

  playerLayer: $("#playerLayer"),
  communityCards: $("#communityCards"),
  humanCards: $("#humanCards"),
  handStrength: $("#handStrength"),

  tableMessage: $("#tableMessage"),

  actionPanel: $("#actionPanel"),
  turnText: $("#turnText"),
  timerText: $("#timerText"),
  timerBar: $("#timerBar"),

  foldBtn: $("#foldBtn"),
  checkBtn: $("#checkBtn"),
  callBtn: $("#callBtn"),
  callBtnText: $("#callBtnText"),

  raiseSlider: $("#raiseSlider"),
  raiseValue: $("#raiseValue"),
  raiseBtn: $("#raiseBtn"),
  allInBtn: $("#allInBtn"),

  resultBanner: $("#resultBanner"),
  resultTitle: $("#resultTitle"),
  resultDetail: $("#resultDetail"),
  nextHandBtn: $("#nextHandBtn"),

  toast: $("#toast"),

  menuOverlay: $("#menuOverlay"),
  closeMenu: $("#closeMenu"),
  closeMenuBottom: $("#closeMenuBottom"),
  restartBtn: $("#restartBtn")
};


/* =========================================================
   GAME STATE
   ========================================================= */

let engine = null;
let currentState = null;

let timerInterval = null;
let toastTimeout = null;

let remainingTime = CONFIG.decisionTime;
let previousTurn = null;
let actionLocked = false;

let soundEnabled = true;


/* =========================================================
   FORMATTERS
   ========================================================= */

function formatMoney(value) {
  return Number(value || 0).toLocaleString("pt-BR");
}


function formatStreet(street) {
  const labels = {
    waiting: "AGUARDANDO",
    preflop: "PRÉ-FLOP",
    flop: "FLOP",
    turn: "TURN",
    river: "RIVER",
    showdown: "SHOWDOWN",
    finished: "FINALIZADO"
  };

  const normalized = String(street || "").toLowerCase();

  return labels[normalized] || String(street || "AGUARDANDO").toUpperCase();
}


function getHumanIndex(state) {
  if (Number.isInteger(state.humanPlayerIndex)) {
    return state.humanPlayerIndex;
  }

  if (Number.isInteger(state.humanIndex)) {
    return state.humanIndex;
  }

  return 5;
}


function getCurrentPlayerIndex(state) {
  if (Number.isInteger(state.currentPlayer)) {
    return state.currentPlayer;
  }

  if (
    state.currentPlayer &&
    Number.isInteger(state.currentPlayer.id)
  ) {
    return state.currentPlayer.id;
  }

  return -1;
}


function getHumanPlayer(state) {
  const index = getHumanIndex(state);
  return state.players?.[index] || null;
}


function getCallAmount(state) {
  const human = getHumanPlayer(state);

  if (!human) return 0;

  return Math.max(
    0,
    Math.min(
      Number(state.currentBet || 0) - Number(human.currentBet || 0),
      Number(human.stack || 0)
    )
  );
}


/* =========================================================
   CARD RENDERING
   ========================================================= */

function getSuitSymbol(suit) {
  const normalized = String(suit || "").toLowerCase();

  const suits = {
    hearts: "♥",
    heart: "♥",
    h: "♥",
    "♥": "♥",

    diamonds: "♦",
    diamond: "♦",
    d: "♦",
    "♦": "♦",

    clubs: "♣",
    club: "♣",
    c: "♣",
    "♣": "♣",

    spades: "♠",
    spade: "♠",
    s: "♠",
    "♠": "♠"
  };

  return suits[normalized] || "♠";
}


function getRankLabel(rank) {
  const labels = {
    14: "A",
    13: "K",
    12: "Q",
    11: "J",
    10: "10",
    9: "9",
    8: "8",
    7: "7",
    6: "6",
    5: "5",
    4: "4",
    3: "3",
    2: "2"
  };

  return labels[rank] || String(rank || "?");
}


function createCardElement(card, hidden = false) {
  const element = document.createElement("div");

  element.className = "playing-card";

  if (hidden || !card) {
    element.classList.add("card-placeholder");
    return element;
  }

  const suit = getSuitSymbol(card.suit);
  const rank = getRankLabel(card.rank);

  const isRed = suit === "♥" || suit === "♦";

  element.classList.add(isRed ? "red" : "black");

  element.innerHTML = `
    <span class="card-rank">${rank}</span>
    <span class="card-suit">${suit}</span>
    <span class="card-corner-suit">${suit}</span>
  `;

  return element;
}


function renderCards(container, cards, expectedCount, hidden = false) {
  if (!container) return;

  container.innerHTML = "";

  const visibleCards = Array.isArray(cards) ? cards : [];

  for (let i = 0; i < expectedCount; i++) {
    const card = visibleCards[i] || null;

    container.appendChild(
      createCardElement(card, hidden || !card)
    );
  }
}


/* =========================================================
   PLAYER RENDERING
   ========================================================= */

function getPlayerStatus(player, isCurrentPlayer) {
  if (player.folded) return "Desistiu";
  if (player.allIn) return "ALL-IN";

  if (isCurrentPlayer) return "Jogando";

  if (player.status) return player.status;

  if (player.currentBet > 0) {
    return `Aposta ${formatMoney(player.currentBet)}`;
  }

  return "Na mesa";
}


function createPlayerSeat(player, index, state) {
  const humanIndex = getHumanIndex(state);
  const currentIndex = getCurrentPlayerIndex(state);

  const isHuman = index === humanIndex || player.isHuman;
  const isCurrent = index === currentIndex;

  const seat = document.createElement("div");

  seat.className = `player-seat seat-${index}`;

  if (isHuman) {
    seat.classList.add("human-seat");
  }

  if (isCurrent && state.handActive) {
    seat.classList.add("active");
  }

  if (player.folded) {
    seat.classList.add("folded");
  }

  if (
    Array.isArray(state.winners) &&
    state.winners.some(winner =>
      winner === index ||
      winner?.id === player.id
    )
  ) {
    seat.classList.add("winner");
  }

  const initials = String(player.name || "Jogador")
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();

  const status = getPlayerStatus(player, isCurrent);

  const cards = document.createElement("div");
  cards.className = "player-cards";

  // As cartas dos adversários ficam ocultas.
  // As cartas do jogador humano são mostradas abaixo da mesa.
  renderCards(
    cards,
    isHuman ? player.cards : [],
    2,
    !isHuman
  );

  seat.innerHTML = `
    <div class="player-avatar">${initials}</div>

    <div class="player-name">
      ${escapeHTML(player.name || "Jogador")}
    </div>

    <div class="player-stack">
      ${formatMoney(player.stack)}
    </div>

    <div class="player-status">
      ${escapeHTML(status)}
    </div>
  `;

  if (Number(player.currentBet) > 0) {
    const bet = document.createElement("div");
    bet.className = "player-bet";
    bet.textContent = `Aposta: ${formatMoney(player.currentBet)}`;
    seat.appendChild(bet);
  }

  if (isHuman) {
    const cardsLabel = document.createElement("div");
    cardsLabel.className = "player-cards";
    cardsLabel.append(...cards.childNodes);
    seat.appendChild(cardsLabel);
  }

  return seat;
}


function renderPlayers(state) {
  if (!elements.playerLayer) return;

  elements.playerLayer.innerHTML = "";

  if (!Array.isArray(state.players)) return;

  state.players.forEach((player, index) => {
    elements.playerLayer.appendChild(
      createPlayerSeat(player, index, state)
    );
  });
}


/* =========================================================
   COMMUNITY CARDS
   ========================================================= */

function renderCommunityCards(state) {
  renderCards(
    elements.communityCards,
    state.communityCards,
    5
  );
}


/* =========================================================
   HUMAN HAND
   ========================================================= */

function renderHumanHand(state) {
  const human = getHumanPlayer(state);

  if (!human) return;

  renderCards(
    elements.humanCards,
    human.cards,
    2
  );

  let handName = "Aguardando cartas";

  if (human.handResult?.name) {
    handName = human.handResult.name;
  } else if (human.handResult?.label) {
    handName = human.handResult.label;
  } else if (human.handResult?.handName) {
    handName = human.handResult.handName;
  } else if (state.street === "preflop" && human.cards?.length) {
    handName = "Cartas iniciais";
  } else if (human.cards?.length) {
    handName = "Mão em formação";
  }

  elements.handStrength.textContent = handName;
}


/* =========================================================
   HEADER AND POT
   ========================================================= */

function renderHeader(state) {
  elements.streetLabel.textContent = formatStreet(state.street);

  const pot = formatMoney(state.pot);

  elements.potValue.textContent = pot;
  elements.potCenterValue.textContent = pot;
}


/* =========================================================
   ACTION CONTROLS
   ========================================================= */

function setButtonState(button, enabled) {
  if (button) button.disabled = !enabled;
}


function renderActions(state) {
  const human = getHumanPlayer(state);

  if (!human) return;

  const currentIndex = getCurrentPlayerIndex(state);
  const humanIndex = getHumanIndex(state);

  const isHumanTurn =
    state.handActive &&
    currentIndex === humanIndex &&
    !human.folded &&
    !human.allIn;

  const callAmount = getCallAmount(state);
  const canCheck = callAmount === 0;

  elements.turnText.textContent = isHumanTurn
    ? "Sua vez de jogar"
    : state.handActive
      ? `Vez de ${state.players[currentIndex]?.name || "adversário"}`
      : "Aguardando próxima rodada";

  setButtonState(elements.foldBtn, isHumanTurn);
  setButtonState(elements.checkBtn, isHumanTurn && canCheck);
  setButtonState(elements.callBtn, isHumanTurn && !canCheck);
  setButtonState(elements.raiseBtn, isHumanTurn);
  setButtonState(elements.allInBtn, isHumanTurn);

  elements.callBtnText.textContent = callAmount > 0
    ? `Pagar ${formatMoney(callAmount)}`
    : "Pagar";

  const minimumRaise = Math.max(
    Number(state.currentBet || 0) + Number(state.minRaise || CONFIG.bigBlind),
    Number(human.currentBet || 0) + CONFIG.bigBlind
  );

  const maximumRaise = Number(human.currentBet || 0) + Number(human.stack || 0);

  elements.raiseSlider.min = Math.min(minimumRaise, maximumRaise);
  elements.raiseSlider.max = Math.max(minimumRaise, maximumRaise);
  elements.raiseSlider.step = 50;

  if (!isHumanTurn || maximumRaise < minimumRaise) {
    elements.raiseSlider.disabled = true;
    elements.raiseBtn.disabled = true;
  } else {
    elements.raiseSlider.disabled = false;
  }

  let sliderValue = Number(elements.raiseSlider.value);

  sliderValue = Math.max(
    Number(elements.raiseSlider.min),
    Math.min(sliderValue, Number(elements.raiseSlider.max))
  );

  elements.raiseSlider.value = sliderValue;
  elements.raiseValue.textContent = formatMoney(sliderValue);

  if (actionLocked) {
    [
      elements.foldBtn,
      elements.checkBtn,
      elements.callBtn,
      elements.raiseBtn,
      elements.allInBtn
    ].forEach(button => setButtonState(button, false));
  }
}


/* =========================================================
   TABLE MESSAGE
   ========================================================= */

function renderTableMessage(state) {
  if (!state.handActive) {
    elements.tableMessage.textContent = "Aguardando próxima mão";
    return;
  }

  const street = formatStreet(state.street);

  if (street === "SHOWDOWN") {
    elements.tableMessage.textContent = "Showdown";
    return;
  }

  elements.tableMessage.textContent = street;
}


/* =========================================================
   COMPLETE RENDER
   ========================================================= */

function renderState(state) {
  if (!state || !Array.isArray(state.players)) return;

  currentState = state;

  renderHeader(state);
  renderPlayers(state);
  renderCommunityCards(state);
  renderHumanHand(state);
  renderActions(state);
  renderTableMessage(state);

  if (!state.handActive && state.winners?.length) {
    showRoundResult(state);
  } else {
    elements.resultBanner.hidden = true;
  }

  updateTimerForTurn(state);
}


/* =========================================================
   TIMER
   ========================================================= */

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}


function updateTimerDisplay() {
  elements.timerText.textContent = `${remainingTime}s`;

  const percentage =
    (remainingTime / CONFIG.decisionTime) * 100;

  elements.timerBar.style.width = `${percentage}%`;

  if (remainingTime <= 7) {
    elements.timerBar.style.background = "#D95757";
  } else {
    elements.timerBar.style.background = "#14B8A6";
  }
}


function startTimer() {
  stopTimer();

  remainingTime = CONFIG.decisionTime;
  updateTimerDisplay();

  timerInterval = setInterval(() => {
    remainingTime--;
    updateTimerDisplay();

    if (remainingTime <= 0) {
      stopTimer();

      if (!currentState || actionLocked) return;

      const human = getHumanPlayer(currentState);

      if (!human) return;

      const callAmount = getCallAmount(currentState);

      if (callAmount > 0) {
        executeAction("fold");
      } else {
        executeAction("check");
      }
    }
  }, 1000);
}


function updateTimerForTurn(state) {
  const currentIndex = getCurrentPlayerIndex(state);
  const humanIndex = getHumanIndex(state);

  const isHumanTurn =
    state.handActive &&
    currentIndex === humanIndex;

  if (!isHumanTurn) {
    stopTimer();
    elements.timerText.textContent = "--";
    elements.timerBar.style.width = "0%";
    return;
  }

  if (previousTurn !== currentIndex || !timerInterval) {
    previousTurn = currentIndex;
    startTimer();
  }
}


/* =========================================================
   ACTION EXECUTION
   ========================================================= */

async function executeAction(action, amount = 0) {
  if (!engine || actionLocked || !currentState) return;

  const human = getHumanPlayer(currentState);

  if (!human) return;

  if (
    !currentState.handActive ||
    getCurrentPlayerIndex(currentState) !== getHumanIndex(currentState)
  ) {
    return;
  }

  actionLocked = true;
  stopTimer();

  [
    elements.foldBtn,
    elements.checkBtn,
    elements.callBtn,
    elements.raiseBtn,
    elements.allInBtn
  ].forEach(button => setButtonState(button, false));

  try {
    await engine.playerAction(action, amount);

    playSound("chip");

  } catch (error) {
    console.error("Erro ao executar ação:", error);
    showToast("Não foi possível executar essa ação.");
  } finally {
    actionLocked = false;

    const updatedState = engine.getState();

    renderState(updatedState);
  }
}


/* =========================================================
   RAISE SLIDER
   ========================================================= */

function updateRaiseValue() {
  const value = Number(elements.raiseSlider.value);

  elements.raiseValue.textContent = formatMoney(value);
}


function setRaisePreset(type) {
  if (!currentState) return;

  const human = getHumanPlayer(currentState);

  if (!human) return;

  const minimum = Number(elements.raiseSlider.min);
  const maximum = Number(elements.raiseSlider.max);

  const pot = Number(currentState.pot || 0);

  let value = minimum;

  switch (type) {
    case "min":
      value = minimum;
      break;

    case "half":
      value = Math.max(minimum, currentState.currentBet + Math.ceil(pot / 2));
      break;

    case "pot":
      value = Math.max(minimum, currentState.currentBet + pot);
      break;

    case "max":
      value = maximum;
      break;
  }

  value = Math.max(minimum, Math.min(value, maximum));

  elements.raiseSlider.value = value;
  updateRaiseValue();
}


/* =========================================================
   RESULT
   ========================================================= */

function showRoundResult(state) {
  if (!state.winners || state.winners.length === 0) return;

  const winners = state.winners.map(winner => {
    if (typeof winner === "number") {
      return state.players[winner];
    }

    if (winner?.id !== undefined) {
      return state.players.find(player => player.id === winner.id) || winner;
    }

    return winner;
  }).filter(Boolean);

  const winnerNames = winners.map(winner => winner.name || "Jogador");

  const humanWon = winners.some(winner =>
    winner.isHuman ||
    winner.name === CONFIG.humanName
  );

  elements.resultTitle.textContent = humanWon
    ? "Você venceu!"
    : winners.length > 1
      ? "Empate na mesa"
      : `${winnerNames[0]} venceu`;

  const descriptions = winners.map(winner => {
    const handName =
      winner.handResult?.name ||
      winner.handResult?.label ||
      winner.handResult?.handName ||
      "";

    return handName
      ? `${winner.name}: ${handName}`
      : winner.name;
  });

  elements.resultDetail.textContent =
    `${descriptions.join(" · ")}. Pote: ${formatMoney(state.pot)} fichas.`;

  elements.resultBanner.hidden = false;

  if (humanWon) {
    playSound("win");
  } else {
    playSound("lose");
  }
}


/* =========================================================
   MENU
   ========================================================= */

function openMenu() {
  elements.menuOverlay.hidden = false;
}


function closeMenu() {
  elements.menuOverlay.hidden = true;
}


function restartGame() {
  closeMenu();

  elements.resultBanner.hidden = true;

  stopTimer();

  actionLocked = false;
  previousTurn = null;

  engine.restart();

  renderState(engine.getState());

  playSound("confirm");

  showToast("Partida reiniciada.");
}


/* =========================================================
   AUDIO
   ========================================================= */

function playSound(name) {
  if (!soundEnabled || !pokerAudio) return;

  try {
    pokerAudio.play(name);
  } catch (error) {
    console.warn("Áudio indisponível:", error);
  }
}


function toggleSound() {
  soundEnabled = !soundEnabled;

  if (pokerAudio) {
    pokerAudio.setEnabled(soundEnabled);
  }

  elements.soundBtn.innerHTML = soundEnabled ? "♫" : "♪";
  elements.soundBtn.setAttribute(
    "aria-label",
    soundEnabled ? "Desativar som" : "Ativar som"
  );

  if (soundEnabled) {
    try {
      pokerAudio.init();
      pokerAudio.play("click");
    } catch (error) {
      console.warn(error);
    }
  }
}


/* =========================================================
   TOAST
   ========================================================= */

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    elements.toast.classList.remove("visible");
  }, 2500);
}


/* =========================================================
   HTML ESCAPING
   ========================================================= */

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


/* =========================================================
   EVENT LISTENERS
   ========================================================= */

function setupControls() {

  elements.menuBtn.addEventListener("click", openMenu);

  elements.closeMenu.addEventListener("click", closeMenu);

  elements.closeMenuBottom.addEventListener("click", closeMenu);

  elements.restartBtn.addEventListener("click", restartGame);

  elements.soundBtn.addEventListener("click", toggleSound);


  elements.foldBtn.addEventListener("click", () => {
    executeAction("fold");
  });


  elements.checkBtn.addEventListener("click", () => {
    executeAction("check");
  });


  elements.callBtn.addEventListener("click", () => {
    executeAction("call");
  });


  elements.raiseBtn.addEventListener("click", () => {
    const amount = Number(elements.raiseSlider.value);

    executeAction("raise", amount);
  });


  elements.allInBtn.addEventListener("click", () => {
    executeAction("allin");
  });


  elements.raiseSlider.addEventListener("input", updateRaiseValue);


  document.querySelectorAll("[data-raise]").forEach(button => {
    button.addEventListener("click", () => {
      setRaisePreset(button.dataset.raise);
    });
  });


  elements.nextHandBtn.addEventListener("click", () => {
    elements.resultBanner.hidden = true;

    stopTimer();

    actionLocked = false;
    previousTurn = null;

    engine.nextHand();

    renderState(engine.getState());
  });


  elements.menuOverlay.addEventListener("click", event => {
    if (event.target === elements.menuOverlay) {
      closeMenu();
    }
  });


  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });

}


/* =========================================================
   ENGINE INITIALIZATION
   ========================================================= */

function initializeEngine() {

  engine = new PokerEngine({
    startingStack: CONFIG.startingStack,
    smallBlind: CONFIG.smallBlind,
    bigBlind: CONFIG.bigBlind,
    botNames: CONFIG.botNames,
    humanName: CONFIG.humanName
  });

  engine.onUpdate(state => {
    renderState(state || engine.getState());
  });

  engine.onAction(() => {
    const state = engine.getState();

    renderState(state);

    playSound("chip");
  });

  engine.onRoundEnd(state => {
    renderState(state || engine.getState());
  });

  renderState(engine.getState());

  engine.startHand();
}


/* =========================================================
   APPLICATION BOOT
   ========================================================= */

function boot() {

  console.log("Royal Flush — inicializando...");

  setupControls();

  initializeEngine();

  console.log("Royal Flush — mesa iniciada.");
}


boot();
