
/* =========================================================
   ROYAL FLUSH — HAND INITIALIZER
   Inicialização completa de uma mão de poker
   Integração dos módulos do motor
========================================================= */

const {
  createHandState
} = require("./handState");

const {
  createGameState,
  syncFinancialState,
  validateGameState
} = require("./gameState");

const {
  postBlinds
} = require("./blindManager");

const {
  assignFirstTurn
} = require("./turnManager");


/* =========================================================
   01. VALIDAR CONFIGURAÇÃO
========================================================= */

function validateConfiguration(config) {
  if (!config || typeof config !== "object") {
    throw new Error("Configuração da partida inválida.");
  }

  const smallBlind = config.smallBlind ?? 100;
  const bigBlind = config.bigBlind ?? 200;

  if (
    !Number.isSafeInteger(smallBlind) ||
    !Number.isSafeInteger(bigBlind) ||
    smallBlind <= 0 ||
    bigBlind <= smallBlind
  ) {
    throw new Error("Valores dos blinds inválidos.");
  }

  return {
    smallBlind,
    bigBlind
  };
}


/* =========================================================
   02. OBTER UID DAS POSIÇÕES
========================================================= */

function getPositionUid(position, label) {
  const uid = typeof position === "string"
    ? position
    : position?.uid;

  if (
    typeof uid !== "string" ||
    !uid.trim()
  ) {
    throw new Error(
      `Não foi possível identificar o jogador do ${label}.`
    );
  }

  return uid;
}


/* =========================================================
   03. VALIDAR POSIÇÕES DOS BLINDS
========================================================= */

function getBlindPositions(handState) {
  const smallBlindUid = getPositionUid(
    handState.smallBlind,
    "Small Blind"
  );

  const bigBlindUid = getPositionUid(
    handState.bigBlind,
    "Big Blind"
  );

  if (smallBlindUid === bigBlindUid) {
    throw new Error(
      "Small Blind e Big Blind precisam pertencer a jogadores diferentes."
    );
  }

  return {
    smallBlind: smallBlindUid,
    bigBlind: bigBlindUid
  };
}


/* =========================================================
   04. CRIAR ESTADO INICIAL DA PARTIDA
========================================================= */

function initializeHand({
  players,
  previousDealerSeat = null,
  handId,
  smallBlind = 100,
  bigBlind = 200
}) {
  const config = validateConfiguration({
    smallBlind,
    bigBlind
  });

  // Cria a mão, calcula as posições,
  // embaralha o baralho e distribui as cartas.
  const handState = createHandState({
    players,
    previousDealerSeat,
    handId
  });

  // Cria o estado financeiro integrado.
  const gameState = createGameState(
    handState,
    config.smallBlind,
    config.bigBlind
  );

  // Identifica os jogadores responsáveis pelos blinds.
  const blindPositions = getBlindPositions(handState);

  // Processa os blinds exclusivamente pelo Betting Engine.
  const blindResult = postBlinds(
    gameState.betting,
    blindPositions,
    config.smallBlind,
    config.bigBlind
  );

  // Sincroniza os saldos e apostas com os jogadores.
  syncFinancialState(gameState);

  // Atualiza o estado de conclusão das apostas.
  gameState.bettingComplete =
    blindResult.roundComplete;

  // Define o primeiro jogador a agir.
  const turnState = assignFirstTurn(gameState);

  gameState.currentTurnUid =
    turnState.currentTurnUid;

  gameState.currentTurnSeat =
    turnState.currentTurnSeat;

  gameState.bettingComplete =
    turnState.bettingComplete;

  // O Betting Engine também precisa conhecer
  // o jogador que possui o turno atual.
  gameState.betting.currentTurnUid =
    gameState.currentTurnUid;

  gameState.betting.roundComplete =
    gameState.bettingComplete;

  // Confere a consistência final.
  validateGameState(gameState);

  return {
    gameState,

    blindResult: {
      smallBlindPaid: blindResult.smallBlindPaid,
      bigBlindPaid: blindResult.bigBlindPaid
    },

    firstTurn: {
      uid: gameState.currentTurnUid,
      seat: gameState.currentTurnSeat
    }
  };
}


/* =========================================================
   05. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateConfiguration,
  getPositionUid,
  getBlindPositions,
  initializeHand
};
