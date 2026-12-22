/* =========================================================
   ROYAL FLUSH — MAIN CONTROLLER
   Texas Hold'em 2D
   HTML + CSS + JavaScript ES Modules
   ========================================================= */

import { PokerEngine } from "./pokerEngine.js";
import { pokerAudio } from "./audio.js";
import {
  analyzeHand,
  formatProbability
} from "./handAssistant.js";


/* =========================================================
   CONFIGURATION
   ========================================================= */

const CONFIG = {
  startingStack: 5000,
  smallBlind: 50,
  bigBlind: 100,
  decisionTime: 20,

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
   AVATAR CONFIGURATION
   ========================================================= */

const AVATAR_STORAGE_KEY = "royal_flush_avatar";

const DEFAULT_AVATAR = "assets/avatars/beauty.png";

const AVATARS = [
  { file: "beauty.png", name: "Beauty" },
  { file: "byker.png", name: "Byker" },
  { file: "cowboy.png", name: "Cowboy" },
  { file: "cybergirl.png", name: "Cyber Girl" },
  { file: "cyberman.png", name: "Cyber Man" },
  { file: "cyberpremium.png", name: "Cyber Premium" },
  { file: "dealer.png", name: "Dealer" },
  { file: "dog.png", name: "Dog" },
  { file: "girlsun.png", name: "Girl Sun" },
  { file: "headphoneboy.png", name: "Headphone Boy" },
  { file: "peaky.png", name: "Peaky" },
  { file: "richman.png", name: "Rich Man" },
  { file: "vacationman.png", name: "Vacation Man" }
].map(avatar => ({
  ...avatar,
  path: `assets/avatars/${avatar.file}`
}));


/* =========================================================
   DOM
   ========================================================= */

const $ = selector => document.querySelector(selector);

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
  roundNumber: $("#roundNumber"),

  humanStackValue: $("#humanStackValue"),
  historyList: $("#historyList"),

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
  restartBtn: $("#restartBtn"),

  avatarBtn: $("#avatarBtn"),
  currentAvatar: $("#currentAvatar"),
  avatarOverlay: $("#avatarOverlay"),
  avatarGrid: $("#avatarGrid"),
  avatarPreview: $("#avatarPreview"),
  avatarPreviewName: $("#avatarPreviewName"),
  avatarSelectionStatus: $("#avatarSelectionStatus"),
  confirmAvatarBtn: $("#confirmAvatarBtn"),
  closeAvatarModal: $("#closeAvatarModal"),
  cancelAvatarBtn: $("#cancelAvatarBtn")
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
let resultShownForRound = -1;


/* =========================================================
   AVATAR STATE
   ========================================================= */

let selectedAvatar = DEFAULT_AVATAR;
let temporaryAvatar = DEFAULT_AVATAR;


/* =========================================================
   ASSISTANCE STATE
   ========================================================= */

let assistantPanel = null;
let assistantElements = null;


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

  return labels[normalized] ||
    String(street || "AGUARDANDO").toUpperCase();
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
  return state.players?.[getHumanIndex(state)] || null;
}


function getCallAmount(state) {
  const human = getHumanPlayer(state);

  if (!human) return 0;

  return Math.max(
    0,
    Math.min(
      Number(state.currentBet || 0) -
        Number(human.currentBet || 0),
      Number(human.stack || 0)
    )
  );
}


function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


/* =========================================================
   AVATAR SYSTEM
   ========================================================= */

function getAvatarByPath(path) {
  return AVATARS.find(avatar => avatar.path === path) || null;
}


function getAvatarName(path) {
  return getAvatarByPath(path)?.name || "Beauty";
}


function isValidAvatar(path) {
  return AVATARS.some(avatar => avatar.path === path);
}


function loadSavedAvatar() {
  try {
    const savedAvatar = localStorage.getItem(AVATAR_STORAGE_KEY);

    selectedAvatar = isValidAvatar(savedAvatar)
      ? savedAvatar
      : DEFAULT_AVATAR;

  } catch (error) {
    console.warn("Não foi possível carregar o avatar:", error);
    selectedAvatar = DEFAULT_AVATAR;
  }

  temporaryAvatar = selectedAvatar;

  updateProfileAvatar();
}


function saveSelectedAvatar() {
  try {
    localStorage.setItem(
      AVATAR_STORAGE_KEY,
      selectedAvatar
    );

    return true;

  } catch (error) {
    console.warn("Não foi possível salvar o avatar:", error);
    return false;
  }
}


function setImageWithFallback(image, path) {
  if (!image) return;

  image.onerror = () => {
    image.onerror = null;

    if (path !== DEFAULT_AVATAR) {
      image.src = DEFAULT_AVATAR;
    } else {
      image.style.display = "none";
    }
  };

  image.style.display = "";
  image.src = `./${path}`;
}


function updateProfileAvatar() {
  if (elements.currentAvatar) {
    setImageWithFallback(
      elements.currentAvatar,
      selectedAvatar
    );
  }

  if (currentState) {
    renderPlayers(currentState);
  }
}


function updateAvatarPreview(path) {
  temporaryAvatar = path;

  if (elements.avatarPreview) {
    setImageWithFallback(
      elements.avatarPreview,
      path
    );
  }

  if (elements.avatarPreviewName) {
    elements.avatarPreviewName.textContent =
      getAvatarName(path);
  }

  if (elements.avatarSelectionStatus) {
    elements.avatarSelectionStatus.textContent =
      path === selectedAvatar
        ? "Este é seu avatar atual."
        : "Nova imagem selecionada. Confirme para salvar.";
  }

  if (elements.confirmAvatarBtn) {
    elements.confirmAvatarBtn.disabled = false;
  }

  elements.avatarGrid?.querySelectorAll(".avatar-option").forEach(option => {
    const isSelected = option.dataset.avatar === path;

    option.classList.toggle("selected", isSelected);
    option.setAttribute(
      "aria-pressed",
      String(isSelected)
    );
  });
}


function renderAvatarGallery() {
  if (!elements.avatarGrid) return;

  elements.avatarGrid.innerHTML = "";

  AVATARS.forEach(avatar => {
    const option = document.createElement("button");

    option.type = "button";
    option.className = "avatar-option";
    option.dataset.avatar = avatar.path;
    option.setAttribute(
      "aria-label",
      `Selecionar avatar ${avatar.name}`
    );

    const image = document.createElement("img");

    image.src = `./${avatar.path}`;
    image.alt = avatar.name;
    image.loading = "lazy";

    image.onerror = () => {
      image.onerror = null;
      image.style.opacity = "0.25";
      option.classList.add("avatar-unavailable");
    };

    const label = document.createElement("span");

    label.textContent = avatar.name;

    option.append(image, label);

    option.addEventListener("click", () => {
      updateAvatarPreview(avatar.path);
      playSound("click");
    });

    elements.avatarGrid.appendChild(option);
  });

  updateAvatarPreview(selectedAvatar);
}


function openAvatarModal() {
  if (!elements.avatarOverlay) return;

  temporaryAvatar = selectedAvatar;

  renderAvatarGallery();
  updateAvatarPreview(selectedAvatar);

  elements.avatarOverlay.hidden = false;

  elements.closeAvatarModal?.focus();
}


function closeAvatarModal() {
  if (!elements.avatarOverlay) return;

  temporaryAvatar = selectedAvatar;
  elements.avatarOverlay.hidden = true;
}


function cancelAvatarSelection() {
  temporaryAvatar = selectedAvatar;

  closeAvatarModal();
}


function confirmAvatarSelection() {
  if (!isValidAvatar(temporaryAvatar)) {
    showToast("Selecione um avatar válido.");
    return;
  }

  selectedAvatar = temporaryAvatar;

  const saved = saveSelectedAvatar();

  updateProfileAvatar();
  closeAvatarModal();

  playSound("confirm");

  showToast(
    saved
      ? "Avatar atualizado com sucesso."
      : "Avatar atualizado nesta sessão."
  );
}


function setupAvatarControls() {
  loadSavedAvatar();

  renderAvatarGallery();

  elements.avatarBtn?.addEventListener(
    "click",
    openAvatarModal
  );

  elements.closeAvatarModal?.addEventListener(
    "click",
    cancelAvatarSelection
  );

  elements.cancelAvatarBtn?.addEventListener(
    "click",
    cancelAvatarSelection
  );

  elements.confirmAvatarBtn?.addEventListener(
    "click",
    confirmAvatarSelection
  );

  elements.avatarOverlay?.addEventListener("click", event => {
    if (event.target === elements.avatarOverlay) {
      cancelAvatarSelection();
    }
  });
}


/* =========================================================
   HAND ASSISTANT — INTERFACE
   ========================================================= */

function setupHandAssistant() {
  const handSection = $(".player-hand-section");

  if (!handSection || assistantPanel) return;

  assistantPanel = document.createElement("section");
  assistantPanel.id = "handAssistantPanel";
  assistantPanel.className = "assistant-panel";

  assistantPanel.innerHTML = `
    <div class="assistant-header">
      <div>
        <span class="assistant-eyebrow">ROYAL FLUSH</span>
        <h3>Assistência de jogo</h3>
      </div>
      <span class="assistant-status">ATIVA</span>
    </div>

    <div class="assistant-main">
      <div class="assistant-hand-info">
        <span class="assistant-label">SUA COMBINAÇÃO</span>
        <strong id="assistantHandName">Aguardando cartas</strong>
        <span id="assistantStrengthLabel">Análise indisponível</span>
      </div>

      <div class="assistant-guidance" id="assistantGuidance">
        A assistência será ativada quando suas cartas forem distribuídas.
      </div>
    </div>

    <div class="assistant-metrics">
      <div class="assistant-metric">
        <span>Cartas que melhoram</span>
        <strong id="assistantOuts">—</strong>
      </div>

      <div class="assistant-metric">
        <span>Melhoria até o river</span>
        <strong id="assistantProbability">—</strong>
      </div>

      <div class="assistant-metric">
        <span>Próxima carta</span>
        <strong id="assistantNextProbability">—</strong>
      </div>
    </div>

    <div class="assistant-draws" id="assistantDraws"></div>

    <div class="assistant-features" id="assistantFeatures"></div>

    <p class="assistant-disclaimer" id="assistantDisclaimer">
      As estimativas indicam melhoria da combinação, não garantia de vitória.
    </p>
  `;

  handSection.appendChild(assistantPanel);

  assistantElements = {
    handName: $("#assistantHandName"),
    strengthLabel: $("#assistantStrengthLabel"),
    guidance: $("#assistantGuidance"),
    outs: $("#assistantOuts"),
    probability: $("#assistantProbability"),
    nextProbability: $("#assistantNextProbability"),
    draws: $("#assistantDraws"),
    features: $("#assistantFeatures"),
    disclaimer: $("#assistantDisclaimer")
  };
}


function renderAssistantList(container, items, className) {
  if (!container) return;

  container.innerHTML = "";

  if (!Array.isArray(items) || !items.length) {
    return;
  }

  items.forEach(item => {
    const element = document.createElement("div");
    element.className = className;

    const title = document.createElement("strong");
    title.textContent = item.title || item;

    element.appendChild(title);

    if (item.description) {
      const description = document.createElement("span");
      description.textContent = item.description;
      element.appendChild(description);
    }

    container.appendChild(element);
  });
}


function renderHandAssistant(state) {
  if (!assistantElements || !state) return;

  const human = getHumanPlayer(state);

  if (!human || !Array.isArray(human.cards) || human.cards.length !== 2) {
    assistantElements.handName.textContent = "Aguardando cartas";
    assistantElements.strengthLabel.textContent = "Análise indisponível";
    assistantElements.guidance.textContent =
      "A assistência será ativada quando suas duas cartas forem distribuídas.";

    assistantElements.outs.textContent = "—";
    assistantElements.probability.textContent = "—";
    assistantElements.nextProbability.textContent = "—";

    assistantElements.draws.innerHTML = "";
    assistantElements.features.innerHTML = "";

    assistantElements.disclaimer.textContent =
      "A análise será atualizada automaticamente durante a rodada.";

    return;
  }

  const analysis = analyzeHand(
    human.cards,
    state.communityCards || []
  );

  if (!analysis) return;

  assistantElements.handName.textContent =
    analysis.handName || "Análise indisponível";

  assistantElements.strengthLabel.textContent =
    analysis.strengthLabel || "Indisponível";

  assistantElements.guidance.textContent =
    analysis.guidance || "";

  if (analysis.stage === "preflop") {
    assistantElements.outs.textContent = "—";
    assistantElements.probability.textContent = "—";
    assistantElements.nextProbability.textContent = "—";

    assistantElements.disclaimer.textContent =
      "Avaliação inicial heurística. Não representa uma probabilidade de vitória.";

  } else if (analysis.remainingCards === 0) {
    assistantElements.outs.textContent = "0";
    assistantElements.probability.textContent = "Mesa completa";
    assistantElements.nextProbability.textContent = "—";

    assistantElements.disclaimer.textContent =
      "A mesa está completa. A combinação final será comparada com as dos adversários no showdown.";

  } else {
    assistantElements.outs.textContent =
      String(analysis.outs ?? 0);

    assistantElements.probability.textContent =
      formatProbability(analysis.probability);

    assistantElements.nextProbability.textContent =
      formatProbability(analysis.nextCardProbability);

    assistantElements.disclaimer.textContent =
      "Estimativas de melhoria da combinação atual. Não garantem que sua mão vencerá os adversários.";
  }

  renderAssistantList(
    assistantElements.draws,
    analysis.draws,
    "assistant-draw"
  );

  renderAssistantList(
    assistantElements.features,
    analysis.features,
    "assistant-feature"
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
   PLAYER POSITIONS
   ========================================================= */

const VISUAL_SEAT_MAP = [0, 1, 2, 4, 5, 3];


function getPlayerStatus(player, isCurrentPlayer) {
  if (player.folded) return "Desistiu";
  if (player.allIn) return "ALL-IN";

  if (player.status === "thinking") return "Pensando...";
  if (player.status === "eliminated") return "Eliminado";

  if (isCurrentPlayer) return "Jogando";

  if (player.currentBet > 0) {
    return `Aposta ${formatMoney(player.currentBet)}`;
  }

  return "Na mesa";
}


function getInitials(name) {
  return String(name || "Jogador")
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();
}


function createPlayerSeat(player, index, state) {
  const humanIndex = getHumanIndex(state);
  const currentIndex = getCurrentPlayerIndex(state);

  const isHuman = index === humanIndex || player.isHuman;
  const isCurrent = index === currentIndex;

  const visualPosition = VISUAL_SEAT_MAP[index] ?? index;

  const seat = document.createElement("div");

  seat.className = `player-seat seat-${visualPosition}`;

  if (isHuman) {
    seat.classList.add("human-seat");
  }

  if (isCurrent && state.handActive) {
    seat.classList.add("active");
  }

  if (player.folded) {
    seat.classList.add("folded");
  }

  const winner = Array.isArray(state.winners) &&
    state.winners.some(item =>
      Number(item.player) === Number(player.id)
    );

  if (winner) {
    seat.classList.add("winner");
  }

  const status = getPlayerStatus(player, isCurrent);

  const avatar = document.createElement("div");
  avatar.className = "player-avatar";

  if (isHuman) {
    const avatarImage = document.createElement("img");

    avatarImage.className = "player-avatar-image";
    avatarImage.alt = "Seu avatar";
    avatarImage.draggable = false;

    setImageWithFallback(
      avatarImage,
      selectedAvatar
    );

    avatarImage.onerror = () => {
      avatarImage.onerror = null;
      avatarImage.remove();
      avatar.classList.remove("has-image");
      avatar.textContent = getInitials(player.name);
    };

    avatar.classList.add("has-image");
    avatar.appendChild(avatarImage);

  } else {
    avatar.textContent = getInitials(player.name);
  }

  const name = document.createElement("div");
  name.className = "player-name";
  name.textContent = player.name || "Jogador";

  const stack = document.createElement("div");
  stack.className = "player-stack";
  stack.textContent = formatMoney(player.stack);

  const playerStatus = document.createElement("div");
  playerStatus.className = "player-status";
  playerStatus.textContent = status;

  seat.append(avatar, name, stack, playerStatus);

  // Barra de tempo exibida somente no jogador da vez.
  if (
    isCurrent &&
    state.handActive &&
    !player.folded &&
    !player.allIn
  ) {
    const timer = document.createElement("div");
    timer.className = "player-timer";
    timer.setAttribute("aria-label", "Tempo para jogar");

    const fill = document.createElement("div");
    fill.className = "player-timer-fill";

    timer.appendChild(fill);
    seat.appendChild(timer);
  }

  if (index === Number(state.dealerIndex)) {
    const dealer = document.createElement("span");
    dealer.className = "dealer-button";
    dealer.textContent = "D";
    dealer.title = "Dealer";
    seat.appendChild(dealer);
  }

  if (Number(player.currentBet) > 0) {
    const bet = document.createElement("div");
    bet.className = "player-bet";
    bet.textContent = `Aposta: ${formatMoney(player.currentBet)}`;
    seat.appendChild(bet);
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

  // Reaplica o tempo atual depois de reconstruir os cartões.
  updateTimerDisplay();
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

  if (elements.handStrength) {
    elements.handStrength.textContent = handName;
  }

  renderHandAssistant(state);
}


/* =========================================================
   HEADER AND PLAYER BALANCE
   ========================================================= */

function renderHeader(state) {
  if (elements.streetLabel) {
    elements.streetLabel.textContent = formatStreet(state.street);
  }

  const pot = formatMoney(state.pot);

  if (elements.potValue) {
    elements.potValue.textContent = pot;
  }

  if (elements.potCenterValue) {
    elements.potCenterValue.textContent = pot;
  }

  if (elements.roundNumber) {
    elements.roundNumber.textContent =
      String(state.roundNumber || 0).padStart(2, "0");
  }

  const human = getHumanPlayer(state);

  if (human && elements.humanStackValue) {
    elements.humanStackValue.textContent =
      formatMoney(human.stack);
  }
}


/* =========================================================
   ACTION CONTROLS
   ========================================================= */

function setButtonState(button, enabled) {
  if (button) {
    button.disabled = !enabled;
  }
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
    !human.allIn &&
    state.canAct !== false;

  const callAmount = getCallAmount(state);
  const canCheck = callAmount === 0;

  if (elements.turnText) {
    elements.turnText.textContent = isHumanTurn
      ? "Sua vez de jogar"
      : state.handActive
        ? `Vez de ${state.players[currentIndex]?.name || "adversário"}`
        : "Aguardando próxima rodada";
  }

  setButtonState(elements.foldBtn, isHumanTurn);
  setButtonState(elements.checkBtn, isHumanTurn && canCheck);
  setButtonState(elements.callBtn, isHumanTurn && !canCheck);

  setButtonState(elements.raiseBtn, isHumanTurn);
  setButtonState(elements.allInBtn, isHumanTurn);

  if (elements.callBtnText) {
    elements.callBtnText.textContent = callAmount > 0
      ? `Pagar ${formatMoney(callAmount)}`
      : "Pagar";
  }

  const minimumRaise = Math.max(
    Number(state.currentBet || 0) +
      Number(state.minRaise || CONFIG.bigBlind),
    Number(human.currentBet || 0) + CONFIG.bigBlind
  );

  const maximumRaise =
    Number(human.currentBet || 0) + Number(human.stack || 0);

  if (elements.raiseSlider) {
    elements.raiseSlider.min = Math.min(
      minimumRaise,
      maximumRaise
    );

    elements.raiseSlider.max = Math.max(
      minimumRaise,
      maximumRaise
    );

    elements.raiseSlider.step = 50;

    const canRaise =
      isHumanTurn &&
      maximumRaise >= minimumRaise;

    elements.raiseSlider.disabled = !canRaise;

    setButtonState(elements.raiseBtn, canRaise);

    let sliderValue = Number(elements.raiseSlider.value);

    sliderValue = Math.max(
      Number(elements.raiseSlider.min),
      Math.min(sliderValue, Number(elements.raiseSlider.max))
    );

    elements.raiseSlider.value = sliderValue;

    if (elements.raiseValue) {
      elements.raiseValue.textContent = formatMoney(sliderValue);
    }
  }

  if (actionLocked) {
    [
      elements.foldBtn,
      elements.checkBtn,
      elements.callBtn,
      elements.raiseBtn,
      elements.allInBtn
    ].forEach(button => setButtonState(button, false));

    if (elements.raiseSlider) {
      elements.raiseSlider.disabled = true;
    }
  }
}


/* =========================================================
   TABLE MESSAGE
   ========================================================= */

function renderTableMessage(state) {
  if (!elements.tableMessage) return;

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
   HAND HISTORY
   ========================================================= */

function getHistoryDescription(item, players) {
  const player = players[item.player];
  const name = player?.name || "Jogador";

  const amount = formatMoney(item.amount);

  const descriptions = {
    blind: `${name} pagou blind: ${amount}`,
    fold: `${name} desistiu`,
    check: `${name} deu check`,
    call: `${name} pagou ${amount}`,
    raise: `${name} aumentou ${amount}`,
    allin: `${name} anunciou ALL-IN`,
    "new-hand": `Nova rodada #${item.round}`,
    "round-end": "Rodada finalizada"
  };

  if (item.type === "street") {
    const streetNames = {
      flop: "Flop",
      turn: "Turn",
      river: "River"
    };

    return streetNames[item.street] || item.street;
  }

  return descriptions[item.type] || `${name}: ${item.type}`;
}


function renderHistory(state) {
  if (!elements.historyList) return;

  const history = Array.isArray(state.history)
    ? state.history
    : [];

  if (!history.length) {
    elements.historyList.innerHTML = `
      <div class="history-empty">
        <span class="history-empty-icon">◷</span>
        <p>As ações da partida aparecerão aqui.</p>
      </div>
    `;

    return;
  }

  elements.historyList.innerHTML = "";

  history.slice(-30).reverse().forEach(item => {
    const entry = document.createElement("div");
    entry.className = "history-entry";

    const description = document.createElement("span");
    description.textContent = getHistoryDescription(
      item,
      state.players
    );

    entry.appendChild(description);
    elements.historyList.appendChild(entry);
  });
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
  renderHistory(state);

  if (!state.handActive && state.winners?.length) {
    showRoundResult(state);
  } else if (elements.resultBanner) {
    elements.resultBanner.hidden = true;
  }

  updateTimerForTurn(state);
}


/* =========================================================
   TIMER — 20 SEGUNDOS POR JOGADA
   ========================================================= */

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}


function updateTimerDisplay() {
  const percentage = Math.max(
    0,
    Math.min(100, (remainingTime / CONFIG.decisionTime) * 100)
  );

  // Contador numérico existente na interface.
  if (elements.timerText) {
    elements.timerText.textContent =
      remainingTime > 0
        ? `${Math.ceil(remainingTime)}s`
        : "0s";
  }

  // Barra de tempo existente no painel.
  if (elements.timerBar) {
    elements.timerBar.style.width = `${percentage}%`;

    const hue = Math.round(120 * (percentage / 100));

    elements.timerBar.style.background =
      `hsl(${hue}, 75%, 45%)`;
  }

  // Barra individual dentro do cartão do jogador ativo.
  document.querySelectorAll(".player-timer-fill").forEach(fill => {
    const hue = Math.round(120 * (percentage / 100));

    fill.style.width = `${percentage}%`;
    fill.style.background = `hsl(${hue}, 75%, 45%)`;
    fill.style.opacity = percentage > 0 ? "1" : "0";
  });
}


function startTimer() {
  stopTimer();

  remainingTime = CONFIG.decisionTime;

  const startedAt = Date.now();

  updateTimerDisplay();

  // Atualiza a barra continuamente para um esvaziamento suave.
  timerInterval = setInterval(() => {
    const elapsed = (Date.now() - startedAt) / 1000;

    remainingTime = Math.max(
      0,
      CONFIG.decisionTime - elapsed
    );

    updateTimerDisplay();

    if (remainingTime <= 0) {
      stopTimer();

      if (!currentState || actionLocked) return;

      const currentIndex = getCurrentPlayerIndex(currentState);
      const humanIndex = getHumanIndex(currentState);

      // O PokerEngine continua controlando as decisões dos bots.
      // O cronômetro não força ações automáticas neles.
      if (currentIndex !== humanIndex) return;

      const human = getHumanPlayer(currentState);

      if (!human) return;

      const callAmount = getCallAmount(currentState);

      // Regra automática para o jogador humano:
      // sem aposta a pagar = CHECK; com aposta = FOLD.
      if (callAmount > 0) {
        executeAction("fold");
      } else {
        executeAction("check");
      }
    }
  }, 100);
}


function updateTimerForTurn(state) {
  const currentIndex = getCurrentPlayerIndex(state);
  const currentPlayer = state.players?.[currentIndex];

  const hasActiveTurn =
    state.handActive &&
    currentIndex >= 0 &&
    currentPlayer &&
    !currentPlayer.folded &&
    !currentPlayer.allIn &&
    state.canAct !== false;

  if (!hasActiveTurn) {
    stopTimer();

    previousTurn = null;
    remainingTime = 0;

    if (elements.timerText) {
      elements.timerText.textContent = "--";
    }

    if (elements.timerBar) {
      elements.timerBar.style.width = "0%";
    }

    updateTimerDisplay();

    if (elements.timerText) {
      elements.timerText.textContent = "--";
    }

    return;
  }

  // Identifica uma jogada específica.
  // A contagem reinicia quando muda o jogador ou quando uma
  // nova ação/histórico indica que começou outro turno.
  const historyLength = Array.isArray(state.history)
    ? state.history.length
    : 0;

  const turnKey = [
    state.roundNumber ?? 0,
    state.street ?? "",
    currentIndex,
    historyLength
  ].join("|");

  if (previousTurn !== turnKey) {
    previousTurn = turnKey;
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

  // Faz a barra desaparecer imediatamente após a ação.
  remainingTime = 0;
  updateTimerDisplay();

  [
    elements.foldBtn,
    elements.checkBtn,
    elements.callBtn,
    elements.raiseBtn,
    elements.allInBtn
  ].forEach(button => setButtonState(button, false));

  try {
    const success = await engine.playerAction(action, amount);

    if (success) {
      playSound("chip");
    } else {
      showToast("Ação indisponível nesta situação.");

      // Se a ação não foi aceita, permite reiniciar o cronômetro.
      previousTurn = null;
    }

  } catch (error) {
    console.error("Erro ao executar ação:", error);
    showToast("Não foi possível executar essa ação.");

    previousTurn = null;

  } finally {
    actionLocked = false;

    if (engine) {
      renderState(engine.getState());
    }
  }
}


/* =========================================================
   RAISE SLIDER
   ========================================================= */

function updateRaiseValue() {
  if (!elements.raiseSlider || !elements.raiseValue) return;

  const value = Number(elements.raiseSlider.value);

  elements.raiseValue.textContent = formatMoney(value);
}


function setRaisePreset(type) {
  if (!currentState || !elements.raiseSlider) return;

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
      value = Math.max(
        minimum,
        currentState.currentBet + Math.ceil(pot / 2)
      );
      break;

    case "pot":
      value = Math.max(
        minimum,
        currentState.currentBet + pot
      );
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
   ROUND RESULT
   ========================================================= */

function getWinnerPlayers(state) {
  if (!Array.isArray(state.winners)) return [];

  return state.winners.map(winner => {
    const playerId = Number(winner.player);

    const player = state.players.find(
      item => Number(item.id) === playerId
    );

    if (!player) return null;

    return {
      ...player,
      resultName: winner.hand || player.handResult?.name || "",
      amountWon: winner.amount || 0
    };
  }).filter(Boolean);
}


function showRoundResult(state) {
  if (!state.winners?.length || !elements.resultBanner) return;

  if (resultShownForRound === state.roundNumber) return;

  resultShownForRound = state.roundNumber;

  const winners = getWinnerPlayers(state);

  if (!winners.length) return;

  const humanIndex = getHumanIndex(state);

  const humanWon = winners.some(
    winner => Number(winner.id) === humanIndex
  );

  const winnerNames = winners.map(
    winner => winner.name || "Jogador"
  );

  if (elements.resultTitle) {
    elements.resultTitle.textContent = humanWon
      ? "Você venceu!"
      : winners.length > 1
        ? "Empate na mesa"
        : `${winnerNames[0]} venceu`;
  }

  const descriptions = winners.map(winner => {
    const handName = winner.resultName;

    return handName
      ? `${winner.name}: ${handName} (+${formatMoney(winner.amountWon)})`
      : `${winner.name} (+${formatMoney(winner.amountWon)})`;
  });

  if (elements.resultDetail) {
    elements.resultDetail.textContent =
      `${descriptions.join(" · ")}. Pote: ${formatMoney(state.pot)} fichas.`;
  }

  elements.resultBanner.hidden = false;

  playSound(humanWon ? "win" : "lose");
}


/* =========================================================
   MENU
   ========================================================= */

function openMenu() {
  if (elements.menuOverlay) {
    elements.menuOverlay.hidden = false;
  }
}


function closeMenu() {
  if (elements.menuOverlay) {
    elements.menuOverlay.hidden = true;
  }
}


function restartGame() {
  if (!engine) return;

  closeMenu();

  if (elements.resultBanner) {
    elements.resultBanner.hidden = true;
  }

  stopTimer();

  actionLocked = false;
  previousTurn = null;
  resultShownForRound = -1;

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


function initializeAudio() {
  if (!pokerAudio) return;

  try {
    pokerAudio.init();
  } catch (error) {
    console.warn("Não foi possível inicializar o áudio:", error);
  }
}


function toggleSound() {
  soundEnabled = !soundEnabled;

  if (pokerAudio) {
    pokerAudio.setEnabled(soundEnabled);
  }

  if (elements.soundBtn) {
    elements.soundBtn.textContent = soundEnabled ? "♫" : "♪";

    elements.soundBtn.setAttribute(
      "aria-label",
      soundEnabled ? "Desativar som" : "Ativar som"
    );
  }

  if (soundEnabled) {
    initializeAudio();
    playSound("click");
  }
}


/* =========================================================
   TOAST
   ========================================================= */

function showToast(message) {
  if (!elements.toast) return;

  elements.toast.textContent = message;
  elements.toast.classList.add("visible");

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    elements.toast.classList.remove("visible");
  }, 2500);
}


/* =========================================================
   EVENT LISTENERS
   ========================================================= */

function setupControls() {
  elements.menuBtn?.addEventListener("click", openMenu);

  elements.closeMenu?.addEventListener("click", closeMenu);

  elements.closeMenuBottom?.addEventListener("click", closeMenu);

  elements.restartBtn?.addEventListener("click", restartGame);

  elements.soundBtn?.addEventListener("click", toggleSound);


  elements.foldBtn?.addEventListener("click", () => {
    executeAction("fold");
  });


  elements.checkBtn?.addEventListener("click", () => {
    executeAction("check");
  });


  elements.callBtn?.addEventListener("click", () => {
    executeAction("call");
  });


  elements.raiseBtn?.addEventListener("click", () => {
    const amount = Number(elements.raiseSlider?.value || 0);

    executeAction("raise", amount);
  });


  elements.allInBtn?.addEventListener("click", () => {
    executeAction("allin");
  });


  elements.raiseSlider?.addEventListener(
    "input",
    updateRaiseValue
  );


  document.querySelectorAll("[data-raise]").forEach(button => {
    button.addEventListener("click", () => {
      setRaisePreset(button.dataset.raise);
    });
  });


  elements.nextHandBtn?.addEventListener("click", () => {
    if (!engine) return;

    if (elements.resultBanner) {
      elements.resultBanner.hidden = true;
    }

    stopTimer();

    actionLocked = false;
    previousTurn = null;

    engine.nextHand();
  });


  elements.menuOverlay?.addEventListener("click", event => {
    if (event.target === elements.menuOverlay) {
      closeMenu();
    }
  });


  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeMenu();

      if (elements.avatarOverlay && !elements.avatarOverlay.hidden) {
        cancelAvatarSelection();
      }
    }
  });


  document.addEventListener(
    "pointerdown",
    initializeAudio,
    { once: true }
  );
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


  engine.onAction(action => {
    const state = engine.getState();

    renderState(state);

    if (
      action?.type === "call" ||
      action?.type === "raise" ||
      action?.type === "allin" ||
      action?.type === "blind"
    ) {
      playSound("chip");
    }

    if (action?.type === "street") {
      playSound("card");
    }

    if (action?.type === "new-hand") {
      playSound("shuffle");
    }
  });


  engine.onRoundEnd(() => {
    renderState(engine.getState());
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

  setupAvatarControls();

  setupHandAssistant();

  initializeEngine();

  console.log("Royal Flush — mesa iniciada.");
}


boot();
