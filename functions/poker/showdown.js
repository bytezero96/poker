
/* =========================================================
   ROYAL FLUSH — SHOWDOWN
   Avaliação das mãos e distribuição dos potes
   Texas Hold'em
   Executado exclusivamente no servidor
========================================================= */

const {
  evaluateBestHand,
  compareScores
} = require("./handEvaluator");

const {
  calculateSidePots,
  distributePot
} = require("./sidePots");

const {
  syncFinancialState,
  validateGameState
} = require("./gameState");


/* =========================================================
   01. CONSTANTES
========================================================= */

const MAX_PLAYERS = 6;
const TABLE_SEATS = 6;


/* =========================================================
   02. VALIDAR JOGADORES
========================================================= */

function validateShowdownPlayers(players) {
  if (
    !Array.isArray(players) ||
    players.length < 2 ||
    players.length > MAX_PLAYERS
  ) {
    throw new Error(
      "Lista de jogadores inválida."
    );
  }

  const uids = new Set();
  const seats = new Set();

  for (const player of players) {
    if (
      !player ||
      typeof player !== "object" ||
      Array.isArray(player)
    ) {
      throw new Error(
        "Dados de jogador inválidos no showdown."
      );
    }

    if (
      typeof player.uid !== "string" ||
      !player.uid.trim()
    ) {
      throw new Error(
        "Jogador com identificador inválido."
      );
    }

    if (uids.has(player.uid)) {
      throw new Error(
        "Jogadores duplicados no showdown."
      );
    }

    if (
      !Number.isInteger(player.seat) ||
      player.seat < 0 ||
      player.seat >= TABLE_SEATS
    ) {
      throw new Error(
        "Assento inválido no showdown."
      );
    }

    if (seats.has(player.seat)) {
      throw new Error(
        "Existem jogadores no mesmo assento."
      );
    }

    if (
      typeof player.folded !== "boolean" ||
      typeof player.sittingOut !== "boolean"
    ) {
      throw new Error(
        "Estado de participação inválido."
      );
    }

    uids.add(player.uid);
    seats.add(player.seat);
  }

  return true;
}


/* =========================================================
   03. VALIDAR CARTAS COMUNITÁRIAS
========================================================= */

function validateCommunityCards(communityCards) {
  if (
    !Array.isArray(communityCards) ||
    communityCards.length !== 5
  ) {
    throw new Error(
      "O showdown exige cinco cartas comunitárias."
    );
  }

  return true;
}


/* =========================================================
   04. AVALIAR A MÃO DE UM JOGADOR
========================================================= */

function evaluatePlayerHand(player, communityCards) {
  if (
    !player ||
    typeof player.uid !== "string" ||
    !player.uid.trim()
  ) {
    throw new Error(
      "Jogador inválido para avaliação."
    );
  }

  if (
    !Array.isArray(player.holeCards) ||
    player.holeCards.length !== 2
  ) {
    throw new Error(
      `Cartas particulares inválidas para ${player.uid}.`
    );
  }

  const cards = [
    ...player.holeCards,
    ...communityCards
  ];

  const hand = evaluateBestHand(cards);

  if (
    !hand ||
    !Number.isInteger(hand.category) ||
    hand.category < 0 ||
    hand.category > 9 ||
    typeof hand.name !== "string" ||
    !Array.isArray(hand.score) ||
    !Array.isArray(hand.bestCards) ||
    hand.bestCards.length !== 5
  ) {
    throw new Error(
      `Resultado de avaliação inválido para ${player.uid}.`
    );
  }

  return {
    uid: player.uid,
    name: player.name || "Jogador",
    seat: player.seat,

    handName: hand.name,
    category: hand.category,
    score: [...hand.score],

    bestCards: [...hand.bestCards]
  };
}


/* =========================================================
   05. IDENTIFICAR VENCEDORES
========================================================= */

function findWinners(evaluatedPlayers) {
  if (
    !Array.isArray(evaluatedPlayers) ||
    evaluatedPlayers.length === 0
  ) {
    throw new Error(
      "Nenhuma mão disponível para comparação."
    );
  }

  let bestScore = evaluatedPlayers[0].score;

  for (const player of evaluatedPlayers.slice(1)) {
    if (
      compareScores(player.score, bestScore) > 0
    ) {
      bestScore = player.score;
    }
  }

  return evaluatedPlayers.filter(player => {
    return compareScores(
      player.score,
      bestScore
    ) === 0;
  });
}


/* =========================================================
   06. AVALIAR SHOWDOWN GERAL
========================================================= */

function evaluateShowdown(players, communityCards) {
  validateShowdownPlayers(players);
  validateCommunityCards(communityCards);

  const contenders = players.filter(player => {
    return (
      player.folded !== true &&
      player.sittingOut !== true
    );
  });

  if (contenders.length === 0) {
    throw new Error(
      "Nenhum jogador pode disputar o pote."
    );
  }

  const evaluatedPlayers = contenders.map(player => {
    return evaluatePlayerHand(
      player,
      communityCards
    );
  });

  const winners = findWinners(evaluatedPlayers);

  return {
    winners: winners.map(player => player.uid),

    winningHand: {
      name: winners[0].handName,
      category: winners[0].category,
      cards: winners[0].bestCards
    },

    evaluatedPlayers
  };
}


/* =========================================================
   07. ORDENAR ASSENTOS PARA FICHAS ÍMPARES
========================================================= */

// A distribuição começa pelo primeiro jogador
// à esquerda do dealer e segue em sentido horário.

function getSeatOrder(players, dealerSeat) {
  if (
    !Number.isInteger(dealerSeat) ||
    dealerSeat < 0 ||
    dealerSeat >= TABLE_SEATS
  ) {
    throw new Error(
      "Posição do dealer inválida."
    );
  }

  validateShowdownPlayers(players);

  return [...players]
    .sort((a, b) => {
      const distanceA =
        (a.seat - dealerSeat - 1 + TABLE_SEATS) %
        TABLE_SEATS;

      const distanceB =
        (b.seat - dealerSeat - 1 + TABLE_SEATS) %
        TABLE_SEATS;

      return distanceA - distanceB;
    })
    .map(player => player.uid);
}


/* =========================================================
   08. CALCULAR CONTRIBUIÇÕES
========================================================= */

function getContributions(betting) {
  if (
    !betting ||
    !betting.players ||
    typeof betting.players !== "object" ||
    Array.isArray(betting.players)
  ) {
    throw new Error(
      "Estado financeiro inválido."
    );
  }

  const contributions = {};

  for (const [uid, player] of Object.entries(
    betting.players
  )) {
    if (
      typeof uid !== "string" ||
      !uid.trim() ||
      !player ||
      typeof player !== "object"
    ) {
      throw new Error(
        "Registro financeiro de jogador inválido."
      );
    }

    const totalContribution =
      player.totalContribution;

    const currentBet = player.bet;

    if (
      !Number.isSafeInteger(totalContribution) ||
      totalContribution < 0 ||
      !Number.isSafeInteger(currentBet) ||
      currentBet < 0
    ) {
      throw new Error(
        `Contribuição inválida para ${uid}.`
      );
    }

    const contribution =
      totalContribution + currentBet;

    if (!Number.isSafeInteger(contribution)) {
      throw new Error(
        `Contribuição excede o limite seguro para ${uid}.`
      );
    }

    contributions[uid] = contribution;
  }

  return contributions;
}


/* =========================================================
   09. SOMAR VALORES FINANCEIROS
========================================================= */

function sumAmounts(values) {
  if (
    !values ||
    typeof values !== "object" ||
    Array.isArray(values)
  ) {
    throw new Error(
      "Valores financeiros inválidos."
    );
  }

  let total = 0;

  for (const amount of Object.values(values)) {
    if (
      !Number.isSafeInteger(amount) ||
      amount < 0
    ) {
      throw new Error(
        "Valor financeiro inválido."
      );
    }

    total += amount;

    if (!Number.isSafeInteger(total)) {
      throw new Error(
        "Total financeiro excede o limite seguro."
      );
    }
  }

  return total;
}


/* =========================================================
   10. IDENTIFICAR DEVOLUÇÕES NÃO CORRESPONDIDAS
========================================================= */

function calculateUncalledRefunds(contributions) {
  if (
    !contributions ||
    typeof contributions !== "object" ||
    Array.isArray(contributions)
  ) {
    throw new Error(
      "Contribuições inválidas para cálculo de devolução."
    );
  }

  const entries = Object.entries(contributions);

  for (const [uid, amount] of entries) {
    if (
      !uid.trim() ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    ) {
      throw new Error(
        "Contribuição inválida para cálculo de devolução."
      );
    }
  }

  entries.sort((a, b) => b[1] - a[1]);

  const refunds = {};

  if (entries.length === 0) {
    return refunds;
  }

  const [highestUid, highestAmount] = entries[0];

  const secondHighestAmount =
    entries.length > 1
      ? entries[1][1]
      : 0;

  /*
   * Se apenas um jogador possui a maior contribuição,
   * a diferença acima da segunda maior contribuição
   * não foi correspondida.
   *
   * Quando existe apenas um registro, a segunda
   * contribuição é considerada zero.
   */

  if (highestAmount > secondHighestAmount) {
    refunds[highestUid] =
      highestAmount - secondHighestAmount;
  }

  return refunds;
}


/* =========================================================
   11. AVALIAR UM SIDE POT
========================================================= */

function evaluateSidePot(
  pot,
  evaluatedPlayers,
  seatOrder
) {
  if (
    !pot ||
    typeof pot !== "object" ||
    !Number.isSafeInteger(pot.amount) ||
    pot.amount <= 0 ||
    !Array.isArray(pot.eligiblePlayers) ||
    pot.eligiblePlayers.length === 0
  ) {
    throw new Error(
      "Estrutura de side pot inválida."
    );
  }

  const eligiblePlayers = evaluatedPlayers.filter(
    player => pot.eligiblePlayers.includes(player.uid)
  );

  if (eligiblePlayers.length === 0) {
    throw new Error(
      `O pote ${pot.id} não possui jogadores elegíveis.`
    );
  }

  const winners = findWinners(eligiblePlayers);

  const distribution = distributePot(
    pot,
    winners.map(player => player.uid),
    seatOrder
  );

  if (
    !distribution ||
    !distribution.payouts ||
    distribution.amount !== pot.amount
  ) {
    throw new Error(
      `Distribuição inválida do pote ${pot.id}.`
    );
  }

  return {
    ...distribution,

    winningHand: {
      name: winners[0].handName,
      category: winners[0].category,
      cards: winners[0].bestCards
    }
  };
}


/* =========================================================
   12. DISTRIBUIR TODOS OS POTES E DEVOLUÇÕES
========================================================= */

function distributeAllPots(
  pots,
  evaluatedPlayers,
  seatOrder
) {
  if (!Array.isArray(pots)) {
    throw new Error(
      "Lista de potes inválida."
    );
  }

  const payouts = {};

  let totalPotDistributed = 0;

  const distributions = [];

  for (const pot of pots) {
    const result = evaluateSidePot(
      pot,
      evaluatedPlayers,
      seatOrder
    );

    const resultPayouts = result.payouts;

    if (
      !resultPayouts ||
      typeof resultPayouts !== "object" ||
      Array.isArray(resultPayouts)
    ) {
      throw new Error(
        "Pagamentos de side pot inválidos."
      );
    }

    if (
      sumAmounts(resultPayouts) !== pot.amount
    ) {
      throw new Error(
        `Pagamentos do pote ${pot.id} não correspondem ao seu valor.`
      );
    }

    for (const [uid, amount] of Object.entries(
      resultPayouts
    )) {
      payouts[uid] =
        (payouts[uid] || 0) + amount;

      if (!Number.isSafeInteger(payouts[uid])) {
        throw new Error(
          "Valor de pagamento excede o limite seguro."
        );
      }
    }

    totalPotDistributed += result.amount;

    if (!Number.isSafeInteger(totalPotDistributed)) {
      throw new Error(
        "Valor distribuído excede o limite seguro."
      );
    }

    distributions.push(result);
  }

  /*
   * O módulo sidePots.js anexa as devoluções
   * à lista de potes por meio de propriedades
   * não enumeráveis.
   */

  const refunds = pots.refunds || {};

  if (
    !refunds ||
    typeof refunds !== "object" ||
    Array.isArray(refunds)
  ) {
    throw new Error(
      "Estrutura de devoluções inválida."
    );
  }

  const totalPots = sumAmounts(
    Object.fromEntries(
      pots.map((pot, index) => [
        String(index),
        pot.amount
      ])
    )
  );

  const totalRefunded = sumAmounts(refunds);

  if (totalPotDistributed !== totalPots) {
    throw new Error(
      "A distribuição não corresponde ao valor dos potes."
    );
  }

  /*
   * Devoluções retornam ao saldo original,
   * inclusive quando o jogador não venceu.
   */

  for (const [uid, amount] of Object.entries(refunds)) {
    payouts[uid] =
      (payouts[uid] || 0) + amount;

    if (!Number.isSafeInteger(payouts[uid])) {
      throw new Error(
        "Valor de devolução excede o limite seguro."
      );
    }
  }

  const totalDistributed =
    totalPotDistributed + totalRefunded;

  if (!Number.isSafeInteger(totalDistributed)) {
    throw new Error(
      "Total distribuído excede o limite seguro."
    );
  }

  const totalPayouts = sumAmounts(payouts);

  if (totalPayouts !== totalDistributed) {
    throw new Error(
      "A soma dos pagamentos não corresponde aos potes e devoluções."
    );
  }

  if (
    pots.totalContributed !== undefined &&
    totalDistributed !== pots.totalContributed
  ) {
    throw new Error(
      "Potes e devoluções não correspondem ao total contribuído."
    );
  }

  return {
    distributions,
    payouts,
    refunds,

    totalPots,
    totalRefunded,

    totalPotDistributed,
    totalDistributed
  };
}


/* =========================================================
   13. PREPARAR ESTADO FINANCEIRO FINAL
========================================================= */

function createFinishedGameState(
  gameState,
  payouts,
  result
) {
  validateGameState(gameState);

  if (
    !payouts ||
    typeof payouts !== "object" ||
    Array.isArray(payouts)
  ) {
    throw new Error(
      "Pagamentos finais inválidos."
    );
  }

  if (
    !result ||
    typeof result !== "object" ||
    Array.isArray(result)
  ) {
    throw new Error(
      "Resultado final da mão inválido."
    );
  }

  const bettingPlayers = gameState.betting.players;

  const payoutTotal = sumAmounts(payouts);

  const originalPot = gameState.betting.pot;

  if (payoutTotal !== originalPot) {
    throw new Error(
      "Os pagamentos finais não correspondem ao pote original."
    );
  }

  const updatedBettingPlayers = {};

  for (const [uid, player] of Object.entries(
    bettingPlayers
  )) {
    const payout = payouts[uid] || 0;

    if (
      !Number.isSafeInteger(payout) ||
      payout < 0
    ) {
      throw new Error(
        `Pagamento inválido para ${uid}.`
      );
    }

    const chips = player.chips + payout;

    if (!Number.isSafeInteger(chips)) {
      throw new Error(
        `Saldo final inválido para ${uid}.`
      );
    }

    updatedBettingPlayers[uid] = {
      ...player,

      chips,

      bet: 0,

      totalContribution: 0,

      acted: false,

      canRaise: false
    };
  }

  // Impede pagamentos para jogadores inexistentes.
  for (const uid of Object.keys(payouts)) {
    if (!bettingPlayers[uid]) {
      throw new Error(
        `Pagamento destinado a jogador inexistente: ${uid}.`
      );
    }
  }

  const updatedGameState = {
    ...gameState,

    status: "finished",
    street: "finished",

    betting: {
      ...gameState.betting,

      players: updatedBettingPlayers,

      pot: 0,

      currentBet: 0,

      bringIn: 0,

      currentTurnUid: null,

      roundComplete: true
    },

    pot: 0,

    currentBet: 0,

    currentTurnUid: null,

    currentTurnSeat: null,

    bettingComplete: true,

    result
  };

  syncFinancialState(updatedGameState);

  validateGameState(updatedGameState);

  return updatedGameState;
}


/* =========================================================
   14. RESOLVER VITÓRIA POR DESISTÊNCIA
========================================================= */

function resolveUncontestedPot(gameState, winner) {
  validateGameState(gameState);

  if (
    !winner ||
    typeof winner.uid !== "string" ||
    !winner.uid.trim()
  ) {
    throw new Error(
      "Vencedor da mão não identificado."
    );
  }

  if (!gameState.betting.players[winner.uid]) {
    throw new Error(
      "O vencedor não pertence ao estado financeiro da partida."
    );
  }

  const contributions = getContributions(
    gameState.betting
  );

  const totalPot = sumAmounts(contributions);

  if (totalPot !== gameState.betting.pot) {
    throw new Error(
      "O pote registrado não corresponde às contribuições."
    );
  }

  /*
   * Uma aposta que não recebeu correspondência
   * precisa ser devolvida antes do pagamento.
   */

  const refunds = calculateUncalledRefunds(
    contributions
  );

  const totalRefunded = sumAmounts(refunds);

  const distributablePot =
    totalPot - totalRefunded;

  if (
    !Number.isSafeInteger(distributablePot) ||
    distributablePot < 0
  ) {
    throw new Error(
      "Valor disponível para distribuição inválido."
    );
  }

  const payouts = {
    [winner.uid]: distributablePot
  };

  for (const [uid, amount] of Object.entries(refunds)) {
    payouts[uid] =
      (payouts[uid] || 0) + amount;
  }

  const totalDistributed = sumAmounts(payouts);

  if (totalDistributed !== totalPot) {
    throw new Error(
      "A distribuição por desistência não corresponde ao pote."
    );
  }

  const result = {
    type: "uncontested",

    winners: [winner.uid],

    winningHand: null,

    evaluatedPlayers: [],

    pots: [
      {
        id: "uncontested",
        amount: distributablePot,
        winners: [winner.uid],
        payouts: {
          [winner.uid]: distributablePot
        }
      }
    ],

    refunds,

    payouts,

    totalPot,

    totalPots: distributablePot,

    totalRefunded,

    totalDistributed
  };

  return createFinishedGameState(
    gameState,
    payouts,
    result
  );
}


/* =========================================================
   15. RESOLVER SHOWDOWN COMPLETO
========================================================= */

function resolveShowdown(gameState) {
  validateGameState(gameState);

  if (gameState.street !== "showdown") {
    throw new Error(
      "A partida ainda não chegou ao showdown."
    );
  }

  if (gameState.bettingComplete !== true) {
    throw new Error(
      "A rodada de apostas ainda não foi encerrada."
    );
  }

  const contenders = gameState.players.filter(player => {
    return (
      player.folded !== true &&
      player.sittingOut !== true
    );
  });

  if (contenders.length === 0) {
    throw new Error(
      "Nenhum jogador permanece elegível para receber o pote."
    );
  }

  /*
   * Vitória por desistência.
   */

  if (contenders.length === 1) {
    return resolveUncontestedPot(
      gameState,
      contenders[0]
    );
  }

  /*
   * Showdown normal.
   */

  const showdown = evaluateShowdown(
    gameState.players,
    gameState.communityCards
  );

  const contributions = getContributions(
    gameState.betting
  );

  const totalPot = sumAmounts(contributions);

  if (totalPot !== gameState.betting.pot) {
    throw new Error(
      "O pote registrado não corresponde às contribuições."
    );
  }

  const foldedPlayers = gameState.players
    .filter(player => {
      return (
        player.folded === true ||
        player.sittingOut === true
      );
    })
    .map(player => player.uid);

  /*
   * O sidePots.js calcula os potes elegíveis
   * e registra eventuais devoluções.
   */

  const pots = calculateSidePots(
    contributions,
    foldedPlayers
  );

  if (!Array.isArray(pots)) {
    throw new Error(
      "O cálculo dos side pots retornou um resultado inválido."
    );
  }

  const seatOrder = getSeatOrder(
    gameState.players,
    gameState.dealerSeat
  );

  const distribution = distributeAllPots(
    pots,
    showdown.evaluatedPlayers,
    seatOrder
  );

  if (distribution.totalDistributed !== totalPot) {
    throw new Error(
      "Nem todo o valor contribuído foi distribuído ou devolvido."
    );
  }

  const result = {
    type: "showdown",

    winners: showdown.winners,

    winningHand: showdown.winningHand,

    evaluatedPlayers: showdown.evaluatedPlayers,

    pots: distribution.distributions,

    refunds: distribution.refunds,

    payouts: distribution.payouts,

    totalPot,

    totalPots: distribution.totalPots,

    totalRefunded: distribution.totalRefunded,

    totalDistributed: distribution.totalDistributed
  };

  return createFinishedGameState(
    gameState,
    distribution.payouts,
    result
  );
}


/* =========================================================
   16. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateShowdownPlayers,

  evaluatePlayerHand,
  findWinners,
  evaluateShowdown,

  getSeatOrder,
  getContributions,

  sumAmounts,
  calculateUncalledRefunds,

  evaluateSidePot,
  distributeAllPots,

  resolveUncontestedPot,
  resolveShowdown
};
