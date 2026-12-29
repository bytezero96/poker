
/* =========================================================
   ROYAL FLUSH — HAND INITIALIZER
   Inicialização completa de uma mão de poker
   Integração dos módulos do motor
   Executado exclusivamente no servidor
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
  if (
    !config ||
    typeof config !== "object" ||
    Array.isArray(config)
  ) {
    throw new Error(
      "Configuração da partida inválida."
    );
  }

  const smallBlind = config.smallBlind ?? 100;
  const bigBlind = config.bigBlind ?? 200;

  if (
    !Number.isSafeInteger(smallBlind) ||
    !Number.isSafeInteger(bigBlind) ||
    smallBlind <= 0 ||
    bigBlind <= smallBlind
  ) {
    throw new Error(
      "Valores dos blinds inválidos."
    );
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
  if (!handState || !Array.isArray(handState.players)) {
    throw new Error(
      "Estado da mão inválido ao identificar os blinds."
    );
  }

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

  const playerUids = new Set(
    handState.players.map(player => player.uid)
  );

  if (
    !playerUids.has(smallBlindUid) ||
    !playerUids.has(bigBlindUid)
  ) {
    throw new Error(
      "Um dos jogadores dos blinds não pertence à mão."
    );
  }

  return {
    smallBlind: smallBlindUid,
    bigBlind: bigBlindUid
  };
}


/* =========================================================
   04. VALIDAR RESULTADO DOS BLINDS
========================================================= */

function validateBlindResult(
  blindResult,
  gameState
) {
  if (
    !blindResult ||
    typeof blindResult !== "object"
  ) {
    throw new Error(
      "Resultado dos blinds inválido."
    );
  }

  const {
    smallBlindPaid,
    bigBlindPaid,
    roundComplete
  } = blindResult;

  if (
    !Number.isSafeInteger(smallBlindPaid) ||
    smallBlindPaid < 0 ||
    !Number.isSafeInteger(bigBlindPaid) ||
    bigBlindPaid < 0 ||
    typeof roundComplete !== "boolean"
  ) {
    throw new Error(
      "Valores pagos nos blinds são inválidos."
    );
  }

  if (
    !gameState.betting ||
    !gameState.betting.players
  ) {
    throw new Error(
      "Estado financeiro não foi inicializado."
    );
  }

  const totalBlindPaid =
    smallBlindPaid + bigBlindPaid;

  if (!Number.isSafeInteger(totalBlindPaid)) {
    throw new Error(
      "Total dos blinds excede o limite seguro."
    );
  }

  if (
    gameState.betting.pot !== totalBlindPaid
  ) {
    throw new Error(
      "O pote não corresponde aos blinds pagos."
    );
  }

  return true;
}


/* =========================================================
   05. CRIAR ESTADO INICIAL DA PARTIDA
========================================================= */

function initializeHand({
  players,
  previousDealerSeat = null,
  handId,
  smallBlind = 100,
  bigBlind = 200
}) {
  /*
   * 1. Validar configuração.
   */

  const config = validateConfiguration({
    smallBlind,
    bigBlind
  });

  /*
   * 2. Criar a mão.
   *
   * Calcula posições, embaralha o baralho
   * e distribui as cartas particulares.
   */

  const handState = createHandState({
    players,
    previousDealerSeat,
    handId
  });

  /*
   * 3. Criar estado financeiro.
   */

  const gameState = createGameState(
    handState,
    config.smallBlind,
    config.bigBlind
  );

  /*
   * 4. Identificar os jogadores dos blinds.
   */

  const blindPositions = getBlindPositions(
    handState
  );

  /*
   * 5. Processar os blinds.
   *
   * O pagamento é executado pelo Betting Engine.
   */

  const blindResult = postBlinds(
    gameState.betting,
    blindPositions,
    config.smallBlind,
    config.bigBlind
  );

  /*
   * 6. Validar os valores efetivamente pagos.
   */

  validateBlindResult(
    blindResult,
    gameState
  );

  /*
   * 7. Sincronizar estado financeiro.
   */

  syncFinancialState(gameState);

  /*
   * 8. Atualizar conclusão das apostas.
   */

  gameState.bettingComplete =
    blindResult.roundComplete;

  gameState.betting.roundComplete =
    blindResult.roundComplete;

  /*
   * 9. Definir primeiro turno.
   *
   * Pré-flop:
   * - Heads-up: dealer / small blind.
   * - Três ou mais jogadores: primeiro após o big blind.
   */

  const turnState = assignFirstTurn(gameState);

  if (
    !turnState ||
    typeof turnState !== "object"
  ) {
    throw new Error(
      "Não foi possível definir o primeiro turno."
    );
  }

  gameState.currentTurnUid =
    turnState.currentTurnUid;

  gameState.currentTurnSeat =
    turnState.currentTurnSeat;

  gameState.bettingComplete =
    turnState.bettingComplete;

  /*
   * 10. Sincronizar o turno com o Betting Engine.
   */

  gameState.betting.currentTurnUid =
    gameState.currentTurnUid;

  gameState.betting.roundComplete =
    gameState.bettingComplete;

  /*
   * 11. Validar estado final.
   */

  validateGameState(gameState);

  /*
   * 12. Retornar resultado.
   */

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
   06. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateConfiguration,
  getPositionUid,
  getBlindPositions,
  validateBlindResult,
  initializeHand
};
