
/* =========================================================
   ROYAL FLUSH — BLIND MANAGER
   Gerenciamento dos blinds
   Integração com o Betting Engine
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

  return true;
}


/* =========================================================
   02. VALIDAR ESTADO DE APOSTAS
========================================================= */

function validateBlindState(state) {
  if (
    !state ||
    typeof state !== "object" ||
    Array.isArray(state) ||
    !state.players ||
    typeof state.players !== "object" ||
    Array.isArray(state.players)
  ) {
    throw new Error("Estado de apostas inválido.");
  }

  validateState(state);

  if (state.blindsPosted === true) {
    throw new Error("Os blinds desta mão já foram pagos.");
  }

  if (
    state.pot !== 0 ||
    state.currentBet !== 0 ||
    state.bringIn !== 0
  ) {
    throw new Error(
      "Os blinds só podem ser pagos no início das apostas."
    );
  }

  for (const player of Object.values(state.players)) {
    if (
      player.bet !== 0 ||
      player.totalContribution !== 0 ||
      player.acted === true
    ) {
      throw new Error(
        "Existem contribuições anteriores ao pagamento dos blinds."
      );
    }
  }

  return true;
}


/* =========================================================
   03. VALIDAR POSIÇÕES DOS BLINDS
========================================================= */

function validatePositions(state, positions) {
  if (
    !positions ||
    typeof positions !== "object" ||
    Array.isArray(positions)
  ) {
    throw new Error("Posições dos blinds inválidas.");
  }

  const smallBlindUid = positions.smallBlind;
  const bigBlindUid = positions.bigBlind;

  if (
    typeof smallBlindUid !== "string" ||
    typeof bigBlindUid !== "string" ||
    !smallBlindUid ||
    !bigBlindUid
  ) {
    throw new Error(
      "Identificadores dos jogadores dos blinds inválidos."
    );
  }

  const smallBlindPlayer = state.players[smallBlindUid];
  const bigBlindPlayer = state.players[bigBlindUid];

  if (!smallBlindPlayer || !bigBlindPlayer) {
    throw new Error(
      "Jogadores dos blinds não encontrados."
    );
  }

  if (smallBlindUid === bigBlindUid) {
    throw new Error(
      "Os blinds precisam pertencer a jogadores diferentes."
    );
  }

  if (
    smallBlindPlayer.folded ||
    smallBlindPlayer.sittingOut ||
    bigBlindPlayer.folded ||
    bigBlindPlayer.sittingOut
  ) {
    throw new Error(
      "Jogadores inativos não podem pagar os blinds."
    );
  }

  return {
    smallBlindPlayer,
    bigBlindPlayer
  };
}


/* =========================================================
   04. CRIAR CÓPIA TEMPORÁRIA DO ESTADO
========================================================= */

function cloneBettingState(state) {
  if (typeof structuredClone !== "function") {
    throw new Error(
      "O ambiente não oferece suporte a structuredClone."
    );
  }

  return structuredClone(state);
}


/* =========================================================
   05. CONFIRMAR ALTERAÇÕES
========================================================= */

function commitBettingState(originalState, updatedState) {
  for (const key of Object.keys(originalState)) {
    delete originalState[key];
  }

  Object.assign(originalState, updatedState);

  return originalState;
}


/* =========================================================
   06. PAGAR OS BLINDS
========================================================= */

function postBlinds(
  state,
  positions,
  smallBlind,
  bigBlind
) {
  validateBlindValues(smallBlind, bigBlind);

  validateBlindState(state);

  validatePositions(state, positions);

  // Todas as alterações são realizadas em uma cópia.
  const workingState = cloneBettingState(state);

  // O valor nominal do big blind define o bring-in.
  workingState.bringIn = bigBlind;

  workingState.currentBet = Math.max(
    workingState.currentBet,
    bigBlind
  );

  // Pagamento do small blind.
  const smallBlindPaid = postBlind(
    workingState,
    positions.smallBlind,
    smallBlind
  );

  // Pagamento do big blind.
  const bigBlindPaid = postBlind(
    workingState,
    positions.bigBlind,
    bigBlind
  );

  // Registrar a configuração dos blinds.
  workingState.blindsPosted = true;

  workingState.smallBlindAmount = smallBlind;
  workingState.bigBlindAmount = bigBlind;

  workingState.smallBlindPaid = smallBlindPaid;
  workingState.bigBlindPaid = bigBlindPaid;

  // Verificar se a rodada já está concluída.
  workingState.roundComplete =
    isBettingRoundComplete(workingState);

  // Validar o resultado antes de alterar o estado original.
  validateState(workingState);

  // Confirmar as alterações somente após todas as validações.
  commitBettingState(state, workingState);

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
   07. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateBlindValues,
  validateBlindState,
  validatePositions,
  postBlinds
};
