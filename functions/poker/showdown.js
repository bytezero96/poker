
/* =========================================================
   ROYAL FLUSH — SHOWDOWN
   Avaliação das mãos e distribuição dos potes
   Texas Hold'em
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
   01. VALIDAR JOGADORES
========================================================= */

function validateShowdownPlayers(players) {
  if (
    !Array.isArray(players) ||
    players.length < 2
  ) {
    throw new Error("Lista de jogadores inválida.");
  }

  const uids = new Set();

  for (const player of players) {
    if (
      !player ||
      typeof player.uid !== "string" ||
      !player.uid.trim()
    ) {
      throw new Error(
        "Jogador inválido no showdown."
      );
    }

    if (uids.has(player.uid)) {
      throw new Error(
        "Jogadores duplicados no showdown."
      );
    }

    uids.add(player.uid);
  }

  return true;
}


/* =========================================================
   02. AVALIAR A MÃO DE UM JOGADOR
========================================================= */

function evaluatePlayerHand(player, communityCards) {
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

  return {
    uid: player.uid,
    name: player.name || "Jogador",
    seat: player.seat,

    handName: hand.name,
    category: hand.category,
    score: hand.score,

    bestCards: hand.cards
  };
}


/* =========================================================
   03. IDENTIFICAR VENCEDORES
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
   04. AVALIAR SHOWDOWN GERAL
========================================================= */

function evaluateShowdown(players, communityCards) {
  validateShowdownPlayers(players);

  if (
    !Array.isArray(communityCards) ||
    communityCards.length !== 5
  ) {
    throw new Error(
      "O showdown exige cinco cartas comunitárias."
    );
  }

  const contenders = players.filter(player => {
    return player.folded !== true &&
      player.sittingOut !== true;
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
   05. ORDENAR ASSENTOS PARA FICHAS ÍMPARES
========================================================= */

// No Texas Hold'em, a ficha ímpar vai para
// o primeiro vencedor à esquerda do dealer.

function getSeatOrder(players, dealerSeat) {
  if (!Number.isSafeInteger(dealerSeat)) {
    throw new Error("Posição do dealer inválida.");
  }

  return [...players]
    .sort((a, b) => {
      const distanceA =
        (a.seat - dealerSeat + 6) % 6;

      const distanceB =
        (b.seat - dealerSeat + 6) % 6;

      return distanceA - distanceB;
    })
    .map(player => player.uid);
}


/* =========================================================
   06. CALCULAR CONTRIBUIÇÕES
========================================================= */

function getContributions(betting) {
  if (
    !betting ||
    !betting.players ||
    typeof betting.players !== "object"
  ) {
    throw new Error(
      "Estado financeiro inválido."
    );
  }

  const contributions = {};

  for (const [uid, player] of Object.entries(betting.players)) {
    const totalContribution =
      player.totalContribution || 0;

    const currentBet = player.bet || 0;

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

    contributions[uid] =
      totalContribution + currentBet;
  }

  return contributions;
}


/* =========================================================
   07. AVALIAR UM SIDE POT
========================================================= */

function evaluateSidePot(
  pot,
  evaluatedPlayers,
  seatOrder
) {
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
   08. DISTRIBUIR TODOS OS POTES
========================================================= */

function distributeAllPots(
  pots,
  evaluatedPlayers,
  seatOrder
) {
  if (!Array.isArray(pots)) {
    throw new Error("Lista de potes inválida.");
  }

  const payouts = {};

  let totalDistributed = 0;

  const distributions = pots.map(pot => {
    const result = evaluateSidePot(
      pot,
      evaluatedPlayers,
      seatOrder
    );

    for (const [uid, amount] of Object.entries(result.payouts)) {
      payouts[uid] = (payouts[uid] || 0) + amount;
    }

    totalDistributed += result.amount;

    return result;
  });

  const totalPots = pots.reduce(
    (total, pot) => total + pot.amount,
    0
  );

  if (totalDistributed !== totalPots) {
    throw new Error(
      "A distribuição dos potes não corresponde ao valor total."
    );
  }

  const totalPayouts = Object.values(payouts).reduce(
    (total, amount) => total + amount,
    0
  );

  if (totalPayouts !== totalPots) {
    throw new Error(
      "A soma dos pagamentos não corresponde ao pote."
    );
  }

  return {
    distributions,
    payouts,
    totalDistributed
  };
}


/* =========================================================
   09. RESOLVER SHOWDOWN COMPLETO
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

  // Avalia todas as mãos ainda elegíveis.
  const showdown = evaluateShowdown(
    gameState.players,
    gameState.communityCards
  );

  // Calcula o valor efetivamente contribuído
  // por cada jogador, incluindo eventuais apostas.
  const contributions = getContributions(
    gameState.betting
  );

  const totalPot = Object.values(contributions).reduce(
    (total, amount) => total + amount,
    0
  );

  if (totalPot !== gameState.betting.pot) {
    throw new Error(
      "O pote registrado não corresponde às contribuições."
    );
  }

  // Identifica jogadores que desistiram.
  const foldedPlayers = gameState.players
    .filter(player => {
      return player.folded === true ||
        player.sittingOut === true;
    })
    .map(player => player.uid);

  // Calcula pote principal e potes paralelos.
  const pots = calculateSidePots(
    contributions,
    foldedPlayers
  );

  // Define a ordem para distribuição de fichas ímpares.
  const seatOrder = getSeatOrder(
    gameState.players,
    gameState.dealerSeat
  );

  // Cada pote é avaliado separadamente.
  const distribution = distributeAllPots(
    pots,
    showdown.evaluatedPlayers,
    seatOrder
  );

  // Cria uma cópia do estado financeiro.
  const updatedBettingPlayers = {};

  for (const [uid, player] of Object.entries(
    gameState.betting.players
  )) {
    const payout = distribution.payouts[uid] || 0;

    updatedBettingPlayers[uid] = {
      ...player,

      chips: player.chips + payout,

      bet: 0,

      totalContribution: 0,

      acted: false,

      canRaise: false
    };
  }

  // Atualiza o estado financeiro oficial.
  const updatedGameState = {
    ...gameState,

    betting: {
      ...gameState.betting,

      players: updatedBettingPlayers,

      pot: 0,

      currentBet: 0,

      currentTurnUid: null,

      roundComplete: true
    },

    pot: 0,

    currentBet: 0,

    currentTurnUid: null,

    currentTurnSeat: null,

    bettingComplete: true,

    street: "finished"
  };

  // Sincroniza os saldos dos jogadores.
  syncFinancialState(updatedGameState);

  // Resultado final da mão.
  updatedGameState.result = {
    type: "showdown",

    winners: showdown.winners,

    winningHand: showdown.winningHand,

    evaluatedPlayers: showdown.evaluatedPlayers,

    pots: distribution.distributions,

    payouts: distribution.payouts,

    totalPot,

    totalDistributed: distribution.totalDistributed
  };

  validateGameState(updatedGameState);

  return updatedGameState;
}


/* =========================================================
   10. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateShowdownPlayers,

  evaluatePlayerHand,
  findWinners,
  evaluateShowdown,

  getSeatOrder,
  getContributions,

  evaluateSidePot,
  distributeAllPots,

  resolveShowdown
};
