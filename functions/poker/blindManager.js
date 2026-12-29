
/* =========================================================
   ROYAL FLUSH — BLIND MANAGER
   Integração dos blinds ao Betting Engine
   Texas Hold'em
========================================================= */

const {
  postBlind,
  getActivePlayers,
  isBettingRoundComplete
} = require("./betting");


/* =========================================================
   01. VALIDAR VALORES DOS BLINDS
========================================================= */

function validateBlindValues(smallBlind, bigBlind) {
  if (
    !Number.isSafeInteger(smallBlind) ||
    !Number.isSafeInteger(bigBlind) ||
    smallBlind <= 0 ||
    bigBlind <= smallBlind
  ) {
    throw new Error("Valores dos blinds inválidos.");
  }
}


/* =========================================================
   02. VALIDAR POSIÇÕES
========================================================= */

function validatePositions(state, positions) {
  if (!positions || typeof positions !== "object") {
    throw new Error("Posições dos blinds inválidas.");
  }

  const smallBlindPlayer = state.players[positions.smallBlind];
  const bigBlindPlayer = state.players[positions.bigBlind];

  if (!smallBlindPlayer || !bigBlindPlayer) {
    throw new Error("Jogadores dos blinds não encontrados.");
  }

  if (smallBlindPlayer.uid === bigBlindPlayer.uid) {
    throw new Error("Os blinds precisam pertencer a jogadores diferentes.");
  }

  return {
    smallBlindPlayer,
    bigBlindPlayer
  };
}


/* =========================================================
   03. DISTRIBUIR BLINDS
========================================================= */

function postBlinds(state, positions, smallBlind, bigBlind) {
  validateBlindValues(smallBlind, bigBlind);

  if (!state || !state.players) {
    throw new Error("Estado de apostas inválido.");
  }

  if (state.blindsPosted === true) {
    throw new Error("Os blinds desta mão já foram pagos.");
  }

  validatePositions(state, positions);

  // O Betting Engine realiza todos os descontos.
  // Não descontamos fichas manualmente neste módulo.
  const smallBlindPaid = postBlind(
    state,
    positions.smallBlind,
    smallBlind
  );

  const bigBlindPaid = postBlind(
    state,
    positions.bigBlind,
    bigBlind
  );

  state.blindsPosted = true;

  state.smallBlindAmount = smallBlind;
  state.bigBlindAmount = bigBlind;

  state.smallBlindPaid = smallBlindPaid;
  state.bigBlindPaid = bigBlindPaid;

  state.roundComplete = isBettingRoundComplete(state);

  return {
    state,

    smallBlindPaid,
    bigBlindPaid,

    pot: state.pot,
    currentBet: state.currentBet,

    activePlayers: getActivePlayers(state),

    roundComplete: state.roundComplete
  };
}


/* =========================================================
   04. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateBlindValues,
  validatePositions,
  postBlinds
};
