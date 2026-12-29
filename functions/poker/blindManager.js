
/* =========================================================
   ROYAL FLUSH — BLIND MANAGER
   Integração dos blinds ao Betting Engine
   Texas Hold'em
   Executado exclusivamente no servidor
========================================================= */

const {
  validateState,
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
    throw new Error(
      "Os blinds precisam pertencer a jogadores diferentes."
    );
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

  validateState(state);
  validatePositions(state, positions);

  /*
   * O bringIn representa o valor nominal do
   * Big Blind, independentemente das fichas
   * efetivamente disponíveis para pagamento.
   *
   * Exemplo:
   * Big Blind nominal: 200
   * Fichas do jogador: 50
   * Bring-in: 200
   * Pagamento efetivo: 50
   */

  state.bringIn = bigBlind;

  state.currentBet = Math.max(
    state.currentBet,
    bigBlind
  );

  /*
   * O Betting Engine desconta somente
   * as fichas que cada jogador possui.
   */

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

  validateState(state);

  return {
    state,

    smallBlindPaid,
    bigBlindPaid,

    pot: state.pot,
    currentBet: state.currentBet,
    bringIn: state.bringIn,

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
