
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

import { PokerEngine } from "./pokerEngine.js";
import { pokerAudio } from "./audio.js";
import {
  createScene,
  createTable,
  createCard,
  createChip,
  animateScene
} from "./scene.js";

// ======================================================
// CONFIGURAÇÕES
// ======================================================

const CONFIG = {
  startingStack: 5000,
  decisionTime: 25,
  animationSpeed: 1,
  botNames: ["Alex Morgan", "Daniel Carter", "Sofia Bennett"],
  suits: {
    hearts: "♥",
    diamonds: "♦",
    clubs: "♣",
    spades: "♠"
  }
};

const $ = (selector) => document.querySelector(selector);

const elements = {
  pot: $("#pot"),
  street: $("#street"),
  status: $("#status"),
  timer: $("#timer"),
  community: $("#community-cards"),
  players: $("#players"),
  playerCards: $("#player-cards"),
  fold: $("#btn-fold"),
  check: $("#btn-check"),
  call: $("#btn-call"),
  raise: $("#btn-raise"),
  raiseValue: $("#raise-value"),
  raiseAmount: $("#raise-amount"),
  message: $("#game-message"),
  start: $("#btn-start"),
  restart: $("#btn-restart"),
  sound: $("#btn-sound"),
  balance: $("#player-balance"),
  currentBet: $("#current-bet")
};

// ======================================================
// ESTADO
// ======================================================

let engine = null;
let scene = null;
let camera = null;
let renderer = null;
let tableGroup = null;

let gameStarted = false;
let timerInterval = null;
let remainingTime = CONFIG.decisionTime;
let lastState = null;
let sceneObjects = [];

let audioEnabled = true;

// ======================================================
// UTILITÁRIOS
// ======================================================

function formatMoney(value) {
  return Number(value || 0).toLocaleString("pt-BR");
}

function getCardLabel(card) {
  if (!card) return "";

  const rank = card.rank;
  const suit = card.suit;

  const rankLabel = {
    A: "A",
    K: "K",
    Q: "Q",
    J: "J",
    T: "10"
  }[rank] || rank;

  return `${rankLabel}${CONFIG.suits[suit] || suit}`;
}

function cardColor(card) {
  return card.suit === "hearts" || card.suit === "diamonds"
    ? "red"
    : "black";
}

function setMessage(message) {
  if (elements.message) {
    elements.message.textContent = message;
  }
}

function setButtonEnabled(button, enabled) {
  if (!button) return;
  button.disabled = !enabled;
}

function getPlayerById(state, id) {
  return state.players.find((player) => player.id === id);
}

function getHuman(state) {
  return state.players.find((player) => player.isHuman);
}

// ======================================================
// INICIALIZAÇÃO THREE.JS
// ======================================================

function initializeScene() {
  const canvas = $("#game-canvas");

  if (!canvas) {
    console.error("Canvas #game-canvas não encontrado.");
    return false;
  }

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080b12);
    scene.fog = new THREE.FogExp2(0x080b12, 0.035);

    camera = new THREE.PerspectiveCamera(
      42,
      canvas.clientWidth / canvas.clientHeight || window.innerWidth / window.innerHeight,
      0.1,
      100
    );

    camera.position.set(0, 7.2, 10.5);
    camera.lookAt(0, 0, 0);

    createEnvironment();
    createPokerTable();

    window.addEventListener("resize", resizeScene);

    return true;
  } catch (error) {
    console.error("Erro ao inicializar Three.js:", error);
    showWebGLFallback(error);
    return false;
  }
}

function createEnvironment() {
  const ambient = new THREE.AmbientLight(0x9baac7, 1.15);
  scene.add(ambient);

  const ceilingLight = new THREE.SpotLight(
    0xffe2b0,
    220,
    35,
    Math.PI / 4,
    0.65,
    1
  );

  ceilingLight.position.set(0, 11, 1);
  ceilingLight.castShadow = true;
  ceilingLight.shadow.mapSize.set(2048, 2048);
  scene.add(ceilingLight);

  const blueLight = new THREE.PointLight(0x315b91, 35, 18);
  blueLight.position.set(-7, 3, -4);
  scene.add(blueLight);

  const goldLight = new THREE.PointLight(0xc49b54, 28, 16);
  goldLight.position.set(7, 3, 3);
  scene.add(goldLight);

  const floorGeometry = new THREE.PlaneGeometry(200, 200);
  const floorMaterial = new THREE.MeshStandardMaterial({
    color: 0x10141b,
    roughness: 0.92,
    metalness: 0.08
  });

  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.8;
  floor.receiveShadow = true;
  scene.add(floor);

  const wallMaterial = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85,
    metalness: 0.15
  });

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(30, 12, 0.4),
    wallMaterial
  );

  backWall.position.set(0, 5, -9);
  scene.add(backWall);
}

function createPokerTable() {
  tableGroup = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(5.15, 5.15, 0.48, 96),
    new THREE.MeshStandardMaterial({
      color: 0x25170f,
      roughness: 0.38,
      metalness: 0.35
    })
  );

  base.scale.z = 0.63;
  base.position.y = 0;
  base.castShadow = true;
  base.receiveShadow = true;
  tableGroup.add(base);

  const goldRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.85, 0.075, 16, 100),
    new THREE.MeshStandardMaterial({
      color: 0xb78a42,
      metalness: 0.82,
      roughness: 0.23
    })
  );

  goldRing.rotation.x = Math.PI / 2;
  goldRing.scale.set(1, 0.63, 1);
  goldRing.position.y = 0.27;
  tableGroup.add(goldRing);

  const felt = new THREE.Mesh(
    new THREE.CylinderGeometry(4.72, 4.72, 0.12, 96),
    new THREE.MeshStandardMaterial({
      color: 0x07513d,
      roughness: 0.95,
      metalness: 0.02
    })
  );

  felt.scale.z = 0.63;
  felt.position.y = 0.29;
  felt.receiveShadow = true;
  tableGroup.add(felt);

  const centerMark = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.012, 8, 80),
    new THREE.MeshStandardMaterial({
      color: 0xb78a42,
      metalness: 0.75,
      roughness: 0.35
    })
  );

  centerMark.rotation.x = Math.PI / 2;
  centerMark.position.y = 0.36;
  tableGroup.add(centerMark);

  scene.add(tableGroup);
}

function resizeScene() {
  if (!renderer || !camera) return;

  const canvas = renderer.domElement;
  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;

  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function showWebGLFallback(error) {
  const canvas = $("#game-canvas");
  const fallback = $("#webgl-fallback");

  if (canvas) canvas.style.display = "none";
  if (fallback) {
    fallback.hidden = false;
    fallback.textContent =
      "O modo 3D não pôde ser inicializado neste navegador. " +
      "Verifique a compatibilidade com WebGL e tente novamente.";
  }

  console.error(error);
}

// ======================================================
// OBJETOS 3D
// ======================================================

function clearSceneObjects() {
  sceneObjects.forEach((object) => {
    if (object.parent) {
      object.parent.remove(object);
    }

    object.traverse?.((child) => {
      if (child.geometry) child.geometry.dispose();

      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((material) => material.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  });

  sceneObjects = [];
}

function addSceneObject(object) {
  if (!object) return;
  scene.add(object);
  sceneObjects.push(object);
}

function renderCommunityCards(cards) {
  if (!scene || !cards) return;

  const spacing = 0.92;
  const startX = -((cards.length - 1) * spacing) / 2;

  cards.forEach((card, index) => {
    const mesh = create3DCard(card, true);

    if (!mesh) return;

    mesh.position.set(
      startX + index * spacing,
      0.48,
      -0.15
    );

    mesh.rotation.x = -0.04;
    addSceneObject(mesh);
  });
}

function renderHumanCards(cards) {
  if (!scene || !cards) return;

  const spacing = 0.88;
  const startX = -((cards.length - 1) * spacing) / 2;

  cards.forEach((card, index) => {
    const mesh = create3DCard(card, true);

    if (!mesh) return;

    mesh.position.set(
      startX + index * spacing,
      0.52,
      2.35
    );

    mesh.rotation.x = -0.12;
    addSceneObject(mesh);
  });
}

function create3DCard(card, faceUp) {
  const group = new THREE.Group();

  const cardGeometry = new THREE.BoxGeometry(0.64, 0.035, 0.92);

  const backMaterial = new THREE.MeshStandardMaterial({
    color: 0x142b51,
    roughness: 0.48,
    metalness: 0.2
  });

  const frontMaterial = new THREE.MeshStandardMaterial({
    color: 0xf7f3e9,
    roughness: 0.72
  });

  const materials = [
    backMaterial,
    backMaterial,
    frontMaterial,
    backMaterial,
    backMaterial,
    backMaterial
  ];

  const mesh = new THREE.Mesh(cardGeometry, materials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  if (faceUp && card) {
    const label = getCardLabel(card);
    const color = cardColor(card);

    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 360;

    const context = canvas.getContext("2d");

    context.fillStyle = "#f7f3e9";
    context.fillRect(0, 0, 256, 360);

    context.fillStyle = color;
    context.font = "bold 76px Georgia";
    context.textAlign = "center";
    context.fillText(label, 128, 195);

    context.font = "bold 30px Georgia";
    context.fillText(label, 52, 54);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.60, 0.87),
      new THREE.MeshBasicMaterial({
        map: texture,
        side: THREE.DoubleSide
      })
    );

    face.position.y = 0.02;
    face.rotation.x = -Math.PI / 2;
    group.add(face);
  }

  return group;
}

function renderChips(amount) {
  if (!scene || amount <= 0) return;

  const colors = [0xd9d9d9, 0x2255aa, 0xb62d35, 0x252525];
  let remaining = amount;
  let offset = 0;

  while (remaining > 0 && offset < 16) {
    const value = remaining >= 1000 ? 1000 :
      remaining >= 500 ? 500 :
      remaining >= 100 ? 100 :
      remaining >= 50 ? 50 : 25;

    remaining -= value;

    const geometry = new THREE.CylinderGeometry(
      0.20,
      0.20,
      0.075,
      32
    );

    const material = new THREE.MeshStandardMaterial({
      color: colors[offset % colors.length],
      roughness: 0.38,
      metalness: 0.22
    });

    const chip = new THREE.Mesh(geometry, material);

    chip.position.set(
      (offset % 4 - 1.5) * 0.34,
      0.49 + Math.floor(offset / 4) * 0.08,
      -0.85
    );

    chip.castShadow = true;
    addSceneObject(chip);

    offset++;
  }
}

// ======================================================
// INTERFACE
// ======================================================

function renderCommunityUI(cards) {
  if (!elements.community) return;

  elements.community.innerHTML = "";

  cards.forEach((card) => {
    const item = document.createElement("div");
    item.className = `playing-card ${cardColor(card)}`;
    item.textContent = getCardLabel(card);
    elements.community.appendChild(item);
  });
}

function renderPlayerCards(cards) {
  if (!elements.playerCards) return;

  elements.playerCards.innerHTML = "";

  cards.forEach((card) => {
    const item = document.createElement("div");
    item.className = `playing-card ${cardColor(card)}`;
    item.textContent = getCardLabel(card);
    elements.playerCards.appendChild(item);
  });
}

function renderPlayers(state) {
  if (!elements.players) return;

  elements.players.innerHTML = "";

  state.players.forEach((player, index) => {
    const card = document.createElement("div");
    card.className = "player-seat";

    if (player.isHuman) card.classList.add("human");
    if (player.folded) card.classList.add("folded");
    if (player.allIn) card.classList.add("all-in");
    if (player.id === state.currentPlayerId) {
      card.classList.add("active");
    }

    const name = document.createElement("div");
    name.className = "player-name";
    name.textContent = player.name;

    const stack = document.createElement("div");
    stack.className = "player-stack";
    stack.textContent = `$${formatMoney(player.stack)}`;

    const bet = document.createElement("div");
    bet.className = "player-bet";
    bet.textContent = player.currentBet > 0
      ? `Aposta: $${formatMoney(player.currentBet)}`
      : "";

    const status = document.createElement("div");
    status.className = "player-status";

    if (player.folded) status.textContent = "FOLD";
    else if (player.allIn) status.textContent = "ALL-IN";
    else if (player.isHuman) status.textContent = "VOCÊ";
    else status.textContent = "";

    card.append(name, stack, bet, status);
    elements.players.appendChild(card);
  });
}

function renderState(state) {
  if (!state) return;

  lastState = state;

  if (elements.pot) {
    elements.pot.textContent = `$${formatMoney(state.pot)}`;
  }

  if (elements.street) {
    elements.street.textContent = getStreetLabel(state.street);
  }

  const human = getHuman(state);

  if (human) {
    if (elements.balance) {
      elements.balance.textContent = `$${formatMoney(human.stack)}`;
    }

    renderPlayerCards(human.cards || []);
  }

  renderCommunityUI(state.communityCards || []);
  renderPlayers(state);

  if (elements.currentBet) {
    elements.currentBet.textContent =
      `$${formatMoney(state.currentBet)}`;
  }

  updateActionButtons(state);
  update3DState(state);
}

function getStreetLabel(street) {
  const labels = {
    waiting: "AGUARDANDO",
    preflop: "PRÉ-FLOP",
    flop: "FLOP",
    turn: "TURN",
    river: "RIVER",
    showdown: "SHOWDOWN"
  };

  return labels[street] || street.toUpperCase();
}

function updateActionButtons(state) {
  const human = getHuman(state);
  const isHumanTurn =
    human &&
    state.currentPlayerId === human.id &&
    !human.folded &&
    !human.allIn;

  [
    elements.fold,
    elements.check,
    elements.call,
    elements.raise,
    elements.raiseValue
  ].forEach((button) => setButtonEnabled(button, Boolean(isHumanTurn)));

  if (!isHumanTurn) return;

  const amountToCall = Math.max(
    0,
    state.currentBet - human.currentBet
  );

  setButtonEnabled(elements.check, amountToCall === 0);
  setButtonEnabled(elements.call, amountToCall > 0);

  if (elements.call) {
    elements.call.textContent = amountToCall > 0
      ? `CALL $${formatMoney(amountToCall)}`
      : "CHECK";
  }

  if (elements.check) {
    elements.check.style.display = amountToCall > 0 ? "none" : "";
  }

  if (elements.raiseAmount) {
    elements.raiseAmount.textContent =
      `$${formatMoney(amountToCall)}`;
  }
}

function update3DState(state) {
  if (!scene) return;

  clearSceneObjects();

  renderCommunityCards(state.communityCards || []);

  const human = getHuman(state);

  if (human) {
    renderHumanCards(human.cards || []);
  }

  renderChips(state.pot || 0);
}

// ======================================================
// MOTOR DE JOGO
// ======================================================

function initializeEngine() {
  engine = new PokerEngine({
    onStateChange: (state) => {
      renderState(state);
    },

    onEvent: (event) => {
      handleGameEvent(event);
    }
  });
}

function handleGameEvent(event) {
  if (!event) return;

  switch (event.type) {
    case "hand_started":
      pokerAudio.shuffle();
      setMessage("Nova mão. Boa sorte!");
      break;

    case "card_dealt":
      pokerAudio.card();
      break;

    case "player_action":
      if (event.action === "raise" || event.action === "call") {
        pokerAudio.chips(2);
      } else {
        pokerAudio.click();
      }
      break;

    case "community_cards":
      pokerAudio.deal(event.cards?.length || 1);
      setMessage("Novas cartas na mesa.");
      break;

    case "winner":
      pokerAudio.win();
      setMessage(event.message || "Mão encerrada!");
      break;

    case "hand_lost":
      pokerAudio.lose();
      setMessage("Você perdeu esta mão.");
      break;

    case "showdown":
      setMessage("SHOWDOWN");
      break;

    default:
      break;
  }
}

// ======================================================
// AÇÕES DO JOGADOR
// ======================================================

function performAction(action, amount = 0) {
  if (!engine || !gameStarted) return;

  pokerAudio.init();
  stopTimer();

  try {
    engine.playerAction(action, amount);
    pokerAudio.confirm();
  } catch (error) {
    console.error("Erro ao executar ação:", error);
    setMessage(error.message || "Não foi possível executar a ação.");
  }

  startTimerIfHumanTurn();
}

function handleFold() {
  performAction("fold");
}

function handleCheck() {
  performAction("check");
}

function handleCall() {
  performAction("call");
}

function handleRaise() {
  if (!engine || !lastState) return;

  const human = getHuman(lastState);
  if (!human) return;

  const inputValue = Number(elements.raiseValue?.value || 0);

  if (!Number.isFinite(inputValue) || inputValue <= 0) {
    setMessage("Informe um valor válido para aumentar.");
    return;
  }

  const targetAmount = Math.max(
    inputValue,
    lastState.currentBet + 100
  );

  performAction("raise", targetAmount);
}

// ======================================================
// TEMPORIZADOR
// ======================================================

function startTimerIfHumanTurn() {
  if (!lastState || !gameStarted) return;

  const human = getHuman(lastState);

  if (!human || lastState.currentPlayerId !== human.id) {
    stopTimer();
    return;
  }

  startTimer();
}

function startTimer() {
  stopTimer();

  remainingTime = CONFIG.decisionTime;
  updateTimerDisplay();

  timerInterval = window.setInterval(() => {
    remainingTime--;
    updateTimerDisplay();

    if (remainingTime <= 0) {
      stopTimer();

      if (!lastState) return;

      const human = getHuman(lastState);
      if (!human || lastState.currentPlayerId !== human.id) return;

      const amountToCall = Math.max(
        0,
        lastState.currentBet - human.currentBet
      );

      if (amountToCall > 0) {
        performAction("fold");
      } else {
        performAction("check");
      }
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval !== null) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function updateTimerDisplay() {
  if (elements.timer) {
    elements.timer.textContent = `${remainingTime}s`;
    elements.timer.classList.toggle(
      "urgent",
      remainingTime <= 8
    );
  }
}

// ======================================================
// CONTROLES
// ======================================================

function setupControls() {
  elements.fold?.addEventListener("click", handleFold);
  elements.check?.addEventListener("click", handleCheck);
  elements.call?.addEventListener("click", handleCall);
  elements.raise?.addEventListener("click", handleRaise);

  elements.start?.addEventListener("click", () => {
    pokerAudio.init();
    startGame();
  });

  elements.restart?.addEventListener("click", () => {
    pokerAudio.init();
    restartGame();
  });

  elements.sound?.addEventListener("click", () => {
    audioEnabled = pokerAudio.toggle();

    elements.sound.textContent = audioEnabled
      ? "SOM: ON"
      : "SOM: OFF";

    if (audioEnabled) {
      pokerAudio.init();
      pokerAudio.click();
    }
  });

  elements.raiseValue?.addEventListener("input", () => {
    if (elements.raiseAmount) {
      elements.raiseAmount.textContent =
        `$${formatMoney(elements.raiseValue.value)}`;
    }
  });

  document.addEventListener("pointerdown", () => {
    if (!pokerAudio.initialized) {
      pokerAudio.init();
    }
  }, { once: true });
}

// ======================================================
// CICLO DE VIDA
// ======================================================

function startGame() {
  if (gameStarted) return;

  gameStarted = true;

  if (!engine) initializeEngine();

  setMessage("Preparando a mesa...");

  engine.startHand();

  if (elements.start) {
    elements.start.disabled = true;
    elements.start.textContent = "JOGO EM ANDAMENTO";
  }

  startTimerIfHumanTurn();
}

function restartGame() {
  stopTimer();

  gameStarted = false;

  if (engine?.restart) {
    engine.restart();
  }

  if (elements.start) {
    elements.start.disabled = false;
    elements.start.textContent = "INICIAR PARTIDA";
  }

  setMessage("Partida reiniciada. Pronto para jogar!");

  startGame();
}

// ======================================================
// ANIMAÇÃO
// ======================================================

function renderLoop() {
  requestAnimationFrame(renderLoop);

  if (!renderer || !scene || !camera) return;

  const time = performance.now() * 0.001;

  if (tableGroup) {
    tableGroup.rotation.y = Math.sin(time * 0.12) * 0.008;
  }

  renderer.render(scene, camera);
}

// ======================================================
// INICIALIZAÇÃO GERAL
// ======================================================

function boot() {
  const sceneReady = initializeScene();

  setupControls();
  initializeEngine();

  if (sceneReady) {
    renderLoop();
  }

  if (elements.start) {
    elements.start.disabled = false;
  }

  if (elements.status) {
    elements.status.textContent = sceneReady
      ? "MESA PRONTA"
      : "MODO 3D INDISPONÍVEL";
  }

  setMessage("Bem-vindo à mesa. Clique em Iniciar Partida.");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
