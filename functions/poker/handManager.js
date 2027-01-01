
/* =========================================================
   ROYAL FLUSH — HAND MANAGER
   Coordenador central do ciclo de vida da mão
   Texas Hold'em
   Executado exclusivamente no servidor
========================================================= */

const {
  initializeHand: initializeHandProcess
} = require("./handInitializer");

const {
  validateGameState
} = require("./gameState");

const {
  executePlayerAction
} = require("./actionManager");

const {
  advanceStreet,
  finishHand
} = require("./roundManager");

const {
  resolveShowdown,
  getEligiblePlayers,
  buildSidePots,
  distributeSidePots,
  calculateTotalPot
} = require("./showdownManager");

const {
  processUncalledBet
} = require("./uncalledBetManager");

const {
  settleShowdown
} = require("./settlementManager");


/* =========================================================
   01. VALIDAR ESTADO DA MÃO
========================================================= */

function validateHandManagerState(gameState) {
  validateGameState(gameState);

  if (
    gameState.status !== "active" &&
    gameState.status !== "showdown" &&
    gameState.status !== "finished"
  ) {
    throw new Error(
      "Status inválido para gerenciamento da mão."
    );
  }

  return true;
}


/* =========================================================
   02. CLONAR ESTADO COMPLETO
========================================================= */

function cloneGameState(gameState) {
  if (
    !gameState ||
    typeof gameState !== "object" ||
    Array.isArray(gameState)
  ) {
    throw new Error("Estado do jogo inválido.");
  }

  return structuredClone(gameState);
}


/* =========================================================
   03. COMMIT DO ESTADO
========================================================= */

function commitGameState(target, source) {
  if (
    !target ||
    typeof target !== "object" ||
    !source ||
    typeof source !== "object"
  ) {
    throw new Error(
      "Não foi possível confirmar o estado da mão."
    );
  }

  for (const key of Object.keys(target)) {
    delete target[key];
  }

  Object.assign(target, source);

  return target;
}


/* =========================================================
   04. INICIALIZAR NOVA MÃO
========================================================= */

function startHand({
  players,
  previousDealerSeat = null,
  handId,
  smallBlind = 100,
  bigBlind = 200
}) {
  const initialized = initializeHandProcess({
    players,
    previousDealerSeat,
    handId,
    smallBlind,
    bigBlind
  });

  validateHandManagerState(
    initialized.gameState
  );

  return initialized;
}


/* =========================================================
   05. EXECUTAR AÇÃO DE UM JOGADOR
========================================================= */

function performAction(
  gameState,
  uid,
  action,
  amount = 0
) {
  validateHandManagerState(gameState);

  if (gameState.status !== "active") {
    throw new Error(
      "Não é possível executar ações em uma mão inativa."
    );
  }

  const workingState = cloneGameState(gameState);

  const result = executePlayerAction(
    workingState,
    uid,
    action,
    amount
  );

  validateHandManagerState(
    result.gameState
  );

  commitGameState(
    gameState,
    result.gameState
  );

  return {
    gameState,

    actionResult: result.actionResult
  };
}


/* =========================================================
   06. AVANÇAR ETAPA DA MÃO
========================================================= */

function advanceHand(gameState) {
  validateHandManagerState(gameState);

  if (gameState.status !== "active") {
    throw new Error(
      "Somente uma mão ativa pode avançar de etapa."
    );
  }

  if (!gameState.bettingComplete) {
    throw new Error(
      "Não é possível avançar enquanto existirem apostas pendentes."
    );
  }

  const workingState = cloneGameState(gameState);

  const nextState = advanceStreet(
    workingState
  );

  validateHandManagerState(nextState);

  commitGameState(
    gameState,
    nextState
  );

  return {
    gameState,

    street: gameState.street,

    showdownReady:
      gameState.street === "showdown",

    bettingComplete:
      gameState.bettingComplete
  };
}


/* =========================================================
   07. RESOLVER MÃO SEM SHOWDOWN COMPLETO
   Caso especial: apenas um jogador permanece.
========================================================= */

function resolveUncontestedHand(gameState) {
  const eligiblePlayers = getEligiblePlayers(
    gameState.players
  );

  if (eligiblePlayers.length !== 1) {
    throw new Error(
      "A resolução sem showdown exige apenas um jogador elegível."
    );
  }

  const workingState = cloneGameState(
    gameState
  );

  /*
   * Devolver primeiro qualquer contribuição
   * que não tenha sido igualada.
   */

  const uncalledBet = processUncalledBet(
    workingState
  );

  /*
   * Recalcular o pote após a devolução.
   */

  const totalPot = calculateTotalPot(
    workingState.players
  );

  /*
   * Construir os potes e distribuir os valores.
   * Como existe apenas um jogador elegível,
   * ele recebe todos os potes correspondentes.
   */

  const sidePots = buildSidePots(
    workingState.players
  );

  const calculatedPot = sidePots.reduce(
    (total, pot) => total + pot.amount,
    0
  );

  if (calculatedPot !== totalPot) {
    throw new Error(
      "Distribuição inconsistente na mão sem showdown."
    );
  }

  const distribution = distributeSidePots(
    sidePots,
    workingState.players,
    {},
    workingState.dealerSeat
  );

  const winners = [
    eligiblePlayers[0].uid
  ];

  const distributedTotal = Object.values(
    distribution.payouts
  ).reduce(
    (total, amount) => total + amount,
    0
  );

  if (distributedTotal !== totalPot) {
    throw new Error(
      "O valor distribuído diverge do pote da mão."
    );
  }

  return {
    type: "uncontested",

    totalPot,

    uncalledBet,

    winners,

    evaluations: {},

    pots: distribution.pots,

    payouts: distribution.payouts,

    payoutPending: true
  };
}


/* =========================================================
   08. VALIDAR RESULTADO DO SHOWDOWN
========================================================= */

function validateHandResult(result) {
  if (
    !result ||
    typeof result !== "object" ||
    Array.isArray(result)
  ) {
    throw new Error(
      "Resultado da mão inválido."
    );
  }

  if (
    result.type !== "showdown" &&
    result.type !== "uncontested"
  ) {
    throw new Error(
      "Tipo de resultado da mão inválido."
    );
  }

  if (
    !Number.isSafeInteger(result.totalPot) ||
    result.totalPot < 0
  ) {
    throw new Error(
      "Valor total do pote inválido."
    );
  }

  if (
    !Array.isArray(result.winners) ||
    result.winners.length === 0
  ) {
    throw new Error(
      "A mão precisa possuir pelo menos um vencedor."
    );
  }

  if (
    !result.payouts ||
    typeof result.payouts !== "object" ||
    Array.isArray(result.payouts)
  ) {
    throw new Error(
      "Distribuição de pagamentos inválida."
    );
  }

  if (result.payoutPending !== true) {
    throw new Error(
      "O resultado não está aguardando liquidação."
    );
  }

  return true;
}


/* =========================================================
   09. RESOLVER, LIQUIDAR E FINALIZAR A MÃO
========================================================= */

function resolveHand(gameState) {
  validateHandManagerState(gameState);

  if (gameState.street !== "showdown") {
    throw new Error(
      "A mão precisa estar no showdown para ser resolvida."
    );
  }

  if (gameState.status !== "showdown") {
    throw new Error(
      "O estado da mão não está preparado para o showdown."
    );
  }

  const workingState = cloneGameState(
    gameState
  );

  /*
   * Identificar jogadores que ainda participam.
   */

  const eligiblePlayers = getEligiblePlayers(
    workingState.players
  );

  if (eligiblePlayers.length === 0) {
    throw new Error(
      "Não existem jogadores elegíveis para receber o pote."
    );
  }

  /*
   * Resolver a mão.
   *
   * Quando existe somente um jogador elegível,
   * não é necessário avaliar cinco cartas comunitárias.
   */

  let showdownResult;

  if (eligiblePlayers.length === 1) {
    showdownResult = resolveUncontestedHand(
      workingState
    );
  } else {
    showdownResult = resolveShowdown(
      workingState
    );
  }

  validateHandResult(
    showdownResult
  );

  /*
   * Aplicar a liquidação financeira.
   *
   * O Settlement Manager é responsável por
   * validar pagamentos, devoluções e saldos.
   */

  const settlementResult = settleShowdown(
    workingState,
    showdownResult
  );

  if (
    !settlementResult ||
    settlementResult.settled !== true
  ) {
    throw new Error(
      "A liquidação financeira não foi confirmada."
    );
  }

  /*
   * Finalizar a mão somente depois
   * da liquidação financeira.
   */

  const finalResult = {
    ...showdownResult,

    payoutPending: false,

    settlement: settlementResult
  };

  const finishedState = finishHand(
    workingState,
    finalResult
  );

  validateGameState(
    finishedState
  );

  /*
   * Confirmar todas as alterações de uma vez.
   */

  commitGameState(
    gameState,
    finishedState
  );

  return {
    gameState,

    showdownResult,

    settlementResult,

    finished: true
  };
}


/* =========================================================
   10. VERIFICAR SE A MÃO FOI FINALIZADA
========================================================= */

function isHandFinished(gameState) {
  validateHandManagerState(gameState);

  return (
    gameState.status === "finished" &&
    gameState.street === "finished"
  );
}


/* =========================================================
   11. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateHandManagerState,

  cloneGameState,
  commitGameState,

  startHand,

  performAction,

  advanceHand,

  resolveUncontestedHand,

  validateHandResult,

  resolveHand,

  isHandFinished
};
