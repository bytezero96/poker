
/* =========================================================
   ROYAL FLUSH — SHOWDOWN MANAGER
   Gerenciamento do Showdown
   Texas Hold'em
   Integrado ao Uncalled Bet Manager
   Executado exclusivamente no servidor
========================================================= */

const {
  evaluateBestHand,
  compareScores,
  validateCards
} = require("./handEvaluator");

const {
  processUncalledBet
} = require("./uncalledBetManager");


/* =========================================================
   01. VALIDAR ESTADO DO SHOWDOWN
========================================================= */

function validateShowdownState(gameState) {
  if (
    !gameState ||
    typeof gameState !== "object" ||
    Array.isArray(gameState)
  ) {
    throw new Error("Estado da partida inválido.");
  }

  if (gameState.street !== "showdown") {
    throw new Error(
      "A partida precisa estar no showdown."
    );
  }

  if (
    !Array.isArray(gameState.players) ||
    gameState.players.length < 2 ||
    gameState.players.length > 6
  ) {
    throw new Error("Lista de jogadores inválida.");
  }

  if (
    !Number.isInteger(gameState.dealerSeat) ||
    gameState.dealerSeat < 0 ||
    gameState.dealerSeat > 5
  ) {
    throw new Error("Posição do dealer inválida.");
  }

  if (
    !Array.isArray(gameState.communityCards) ||
    gameState.communityCards.length !== 5
  ) {
    throw new Error(
      "O showdown exige cinco cartas comunitárias."
    );
  }

  const uids = new Set();
  const seats = new Set();

  for (const player of gameState.players) {
    if (
      !player ||
      typeof player.uid !== "string" ||
      !player.uid.trim() ||
      !Number.isInteger(player.seat) ||
      player.seat < 0 ||
      player.seat > 5
    ) {
      throw new Error("Dados de jogador inválidos.");
    }

    if (
      uids.has(player.uid) ||
      seats.has(player.seat)
    ) {
      throw new Error(
        "Existem jogadores ou assentos duplicados."
      );
    }

    uids.add(player.uid);
    seats.add(player.seat);

    if (
      !Number.isSafeInteger(player.totalContribution) ||
      player.totalContribution < 0
    ) {
      throw new Error(
        `Contribuição inválida para ${player.uid}.`
      );
    }

    if (
      !Array.isArray(player.holeCards) ||
      player.holeCards.length !== 2
    ) {
      if (player.folded !== true) {
        throw new Error(
          `Cartas privadas inválidas para ${player.uid}.`
        );
      }
    }
  }

  return true;
}


/* =========================================================
   02. VALIDAR CARTAS DA PARTIDA
========================================================= */

function validateShowdownCards(gameState) {
  if (
    !gameState ||
    !Array.isArray(gameState.communityCards) ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Dados de cartas inválidos.");
  }

  if (gameState.communityCards.length !== 5) {
    throw new Error(
      "O showdown exige cinco cartas comunitárias."
    );
  }

  validateCards(gameState.communityCards);

  const allCards = [
    ...gameState.communityCards
  ];

  for (const player of gameState.players) {
    if (!player || !Array.isArray(player.holeCards)) {
      if (player?.folded === true) {
        continue;
      }

      throw new Error("Cartas privadas inválidas.");
    }

    if (player.holeCards.length !== 2) {
      if (player.folded === true) {
        continue;
      }

      throw new Error(
        `Cartas privadas inválidas para ${player.uid}.`
      );
    }

    validateCards([
      ...gameState.communityCards,
      ...player.holeCards
    ]);

    allCards.push(...player.holeCards);
  }

  const uniqueCards = new Set();

  for (const card of allCards) {
    if (
      !card ||
      typeof card !== "object" ||
      Array.isArray(card)
    ) {
      throw new Error("Carta inválida.");
    }

    const key = `${card.rank}_${card.suit}`;

    if (uniqueCards.has(key)) {
      throw new Error(
        "O baralho contém cartas duplicadas."
      );
    }

    uniqueCards.add(key);
  }

  return true;
}


/* =========================================================
   03. IDENTIFICAR JOGADORES ELEGÍVEIS
========================================================= */

function getEligiblePlayers(players) {
  if (!Array.isArray(players)) {
    throw new Error("Lista de jogadores inválida.");
  }

  return players.filter(player => {
    return (
      player &&
      player.folded !== true &&
      player.sittingOut !== true
    );
  });
}


/* =========================================================
   04. AVALIAR MÃOS DOS JOGADORES
========================================================= */

function evaluatePlayers(players, communityCards) {
  if (
    !Array.isArray(players) ||
    !Array.isArray(communityCards) ||
    communityCards.length !== 5
  ) {
    throw new Error(
      "Dados insuficientes para avaliar as mãos."
    );
  }

  validateCards(communityCards);

  const evaluations = {};

  for (const player of players) {
    if (
      player.folded === true ||
      player.sittingOut === true
    ) {
      continue;
    }

    if (
      typeof player.uid !== "string" ||
      !player.uid.trim()
    ) {
      throw new Error("Identificação de jogador inválida.");
    }

    if (
      !Array.isArray(player.holeCards) ||
      player.holeCards.length !== 2
    ) {
      throw new Error(
        `Cartas privadas inválidas para ${player.uid}.`
      );
    }

    if (
      Object.prototype.hasOwnProperty.call(
        evaluations,
        player.uid
      )
    ) {
      throw new Error(
        `Jogador duplicado: ${player.uid}.`
      );
    }

    const cards = [
      ...player.holeCards,
      ...communityCards
    ];

    validateCards(cards);

    const evaluation = evaluateBestHand(cards);

    evaluations[player.uid] = {
      uid: player.uid,
      category: evaluation.category,
      name: evaluation.name,
      score: [...evaluation.score],
      bestCards: [...evaluation.bestCards]
    };
  }

  return evaluations;
}


/* =========================================================
   05. IDENTIFICAR VENCEDORES
========================================================= */

function determineWinners(players, evaluations) {
  if (
    !Array.isArray(players) ||
    !evaluations ||
    typeof evaluations !== "object" ||
    Array.isArray(evaluations)
  ) {
    throw new Error(
      "Dados inválidos para identificar vencedores."
    );
  }

  if (players.length === 0) {
    throw new Error(
      "Nenhum jogador permanece na mão."
    );
  }

  let bestScore = null;
  let winners = [];

  for (const player of players) {
    if (!player || typeof player.uid !== "string") {
      throw new Error("Jogador inválido.");
    }

    const evaluation = evaluations[player.uid];

    if (!evaluation) {
      throw new Error(
        `Avaliação ausente para ${player.uid}.`
      );
    }

    if (!Array.isArray(evaluation.score)) {
      throw new Error(
        `Pontuação inválida para ${player.uid}.`
      );
    }

    const comparison =
      bestScore === null
        ? 1
        : compareScores(evaluation.score, bestScore);

    if (comparison > 0) {
      bestScore = evaluation.score;
      winners = [player.uid];
    } else if (comparison === 0) {
      winners.push(player.uid);
    }
  }

  return winners;
}


/* =========================================================
   06. ORDENAR VENCEDORES PELO ASSENTO
   Primeiro vencedor: primeiro assento à esquerda
   do dealer, seguindo o sentido horário.
========================================================= */

function orderWinnersBySeat(
  winners,
  players,
  dealerSeat
) {
  if (
    !Array.isArray(winners) ||
    !Array.isArray(players)
  ) {
    throw new Error(
      "Dados inválidos para ordenar vencedores."
    );
  }

  if (
    !Number.isInteger(dealerSeat) ||
    dealerSeat < 0 ||
    dealerSeat > 5
  ) {
    throw new Error("Posição do dealer inválida.");
  }

  const winnerSet = new Set(winners);

  if (winnerSet.size !== winners.length) {
    throw new Error("Existem vencedores duplicados.");
  }

  const winnerPlayers = players.filter(player => {
    return winnerSet.has(player.uid);
  });

  if (winnerPlayers.length !== winners.length) {
    throw new Error(
      "Um ou mais vencedores não pertencem à mesa."
    );
  }

  return winnerPlayers
    .sort((a, b) => {
      const distanceA =
        ((a.seat - dealerSeat + 6) % 6) || 6;

      const distanceB =
        ((b.seat - dealerSeat + 6) % 6) || 6;

      return distanceA - distanceB;
    })
    .map(player => player.uid);
}


/* =========================================================
   07. DIVIDIR VALOR ENTRE VENCEDORES
========================================================= */

function splitPot(
  amount,
  winners,
  players,
  dealerSeat
) {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0
  ) {
    throw new Error("Valor do pote inválido.");
  }

  if (
    !Array.isArray(winners) ||
    winners.length === 0
  ) {
    throw new Error(
      "Não existem vencedores para dividir o pote."
    );
  }

  const orderedWinners = orderWinnersBySeat(
    winners,
    players,
    dealerSeat
  );

  const baseShare = Math.floor(
    amount / orderedWinners.length
  );

  let remainder =
    amount % orderedWinners.length;

  const payouts = {};

  for (const uid of orderedWinners) {
    payouts[uid] = baseShare;
  }

  // Fichas indivisíveis: primeiro vencedor
  // elegível à esquerda do dealer recebe primeiro.
  for (const uid of orderedWinners) {
    if (remainder <= 0) {
      break;
    }

    payouts[uid] += 1;
    remainder--;
  }

  return payouts;
}


/* =========================================================
   08. CONSTRUIR POTES E POTES PARALELOS
========================================================= */

function buildSidePots(players) {
  if (
    !Array.isArray(players) ||
    players.length === 0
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
      throw new Error("Jogador inválido.");
    }

    if (uids.has(player.uid)) {
      throw new Error("Jogadores duplicados.");
    }

    uids.add(player.uid);

    if (
      !Number.isSafeInteger(player.totalContribution) ||
      player.totalContribution < 0
    ) {
      throw new Error(
        `Contribuição inválida para ${player.uid}.`
      );
    }
  }

  const contributionLevels = [
    ...new Set(
      players
        .map(player => player.totalContribution)
        .filter(amount => amount > 0)
    )
  ].sort((a, b) => a - b);

  const pots = [];
  let previousLevel = 0;

  for (const level of contributionLevels) {
    const contributors = players.filter(player => {
      return player.totalContribution >= level;
    });

    const eligiblePlayers = contributors.filter(player => {
      return (
        player.folded !== true &&
        player.sittingOut !== true
      );
    });

    const contributionPerPlayer =
      level - previousLevel;

    const amount =
      contributionPerPlayer * contributors.length;

    if (!Number.isSafeInteger(amount)) {
      throw new Error(
        "Valor do pote excede o limite seguro."
      );
    }

    if (amount > 0) {
      if (eligiblePlayers.length === 0) {
        throw new Error(
          "Pote sem jogadores elegíveis."
        );
      }

      pots.push({
        index: pots.length,
        amount,
        contributionLevel: level,
        eligiblePlayers: eligiblePlayers.map(
          player => player.uid
        )
      });
    }

    previousLevel = level;
  }

  return pots;
}


/* =========================================================
   09. CALCULAR DISTRIBUIÇÃO DOS POTES
========================================================= */

function distributeSidePots(
  pots,
  players,
  evaluations,
  dealerSeat
) {
  if (
    !Array.isArray(pots) ||
    !Array.isArray(players)
  ) {
    throw new Error(
      "Dados inválidos para distribuição dos potes."
    );
  }

  const payouts = {};

  for (const player of players) {
    payouts[player.uid] = 0;
  }

  const results = [];

  for (const pot of pots) {
    if (
      !pot ||
      !Number.isSafeInteger(pot.amount) ||
      pot.amount < 0 ||
      !Array.isArray(pot.eligiblePlayers)
    ) {
      throw new Error("Pote inválido.");
    }

    const eligiblePlayers = players.filter(player => {
      return pot.eligiblePlayers.includes(player.uid);
    });

    if (
      eligiblePlayers.length === 0 ||
      eligiblePlayers.length !== pot.eligiblePlayers.length
    ) {
      throw new Error(
        "Pote sem jogadores elegíveis ou com jogadores inválidos."
      );
    }

    let winners;

    if (eligiblePlayers.length === 1) {
      winners = [eligiblePlayers[0].uid];
    } else {
      winners = determineWinners(
        eligiblePlayers,
        evaluations
      );
    }

    const potPayouts = splitPot(
      pot.amount,
      winners,
      eligiblePlayers,
      dealerSeat
    );

    for (const [uid, amount] of Object.entries(
      potPayouts
    )) {
      payouts[uid] += amount;
    }

    results.push({
      index: pot.index,
      amount: pot.amount,
      eligiblePlayers: [...pot.eligiblePlayers],
      winners,
      payouts: potPayouts
    });
  }

  return {
    pots: results,
    payouts
  };
}


/* =========================================================
   10. CALCULAR VALOR TOTAL DO POTE
========================================================= */

function calculateTotalPot(players) {
  if (!Array.isArray(players)) {
    throw new Error("Lista de jogadores inválida.");
  }

  const total = players.reduce((sum, player) => {
    if (!player) {
      throw new Error("Jogador inválido.");
    }

    const contribution = player.totalContribution;

    if (
      !Number.isSafeInteger(contribution) ||
      contribution < 0
    ) {
      throw new Error(
        `Contribuição inválida para ${player.uid}.`
      );
    }

    const nextTotal = sum + contribution;

    if (!Number.isSafeInteger(nextTotal)) {
      throw new Error(
        "Valor total do pote excede o limite seguro."
      );
    }

    return nextTotal;
  }, 0);

  return total;
}


/* =========================================================
   11. CLONAR ESTADO PARA O SHOWDOWN
========================================================= */

function cloneShowdownState(gameState) {
  return {
    ...gameState,

    players: gameState.players.map(player => ({
      ...player,
      holeCards: Array.isArray(player.holeCards)
        ? [...player.holeCards]
        : player.holeCards
    })),

    communityCards: [
      ...gameState.communityCards
    ],

    betting: {
      ...gameState.betting,

      players: Object.fromEntries(
        Object.entries(gameState.betting.players).map(
          ([uid, player]) => [
            uid,
            { ...player }
          ]
        )
      )
    }
  };
}


/* =========================================================
   12. RESOLVER SHOWDOWN
========================================================= */

function resolveShowdown(gameState) {
  // Valida a estrutura original antes de qualquer operação.
  validateShowdownState(gameState);

  validateShowdownCards(gameState);

  // Trabalha em uma cópia para preservar o estado original.
  const workingState = cloneShowdownState(gameState);

  // Devolve primeiro qualquer aposta não igualada.
  const uncalledBet = processUncalledBet(workingState);

  // Os jogadores elegíveis são identificados depois
  // do processamento financeiro.
  const eligiblePlayers = getEligiblePlayers(
    workingState.players
  );

  if (eligiblePlayers.length === 0) {
    throw new Error(
      "Nenhum jogador permanece na mão."
    );
  }

  // Calcula o pote já descontando a devolução.
  const totalPot = calculateTotalPot(
    workingState.players
  );

  // Constrói os side pots usando as contribuições corrigidas.
  const sidePots = buildSidePots(
    workingState.players
  );

  const calculatedPot = sidePots.reduce(
    (total, pot) => total + pot.amount,
    0
  );

  if (
    !Number.isSafeInteger(calculatedPot) ||
    calculatedPot !== totalPot
  ) {
    throw new Error(
      "Distribuição dos potes inconsistente."
    );
  }

  let evaluations = {};

  if (eligiblePlayers.length > 1) {
    evaluations = evaluatePlayers(
      eligiblePlayers,
      workingState.communityCards
    );
  }

  const distribution = distributeSidePots(
    sidePots,
    workingState.players,
    evaluations,
    workingState.dealerSeat
  );

  const winners = [
    ...new Set(
      distribution.pots.flatMap(pot => pot.winners)
    )
  ];

  // Confirma que todas as fichas do pote foram distribuídas.
  const distributedTotal = Object.values(
    distribution.payouts
  ).reduce((total, amount) => total + amount, 0);

  if (
    !Number.isSafeInteger(distributedTotal) ||
    distributedTotal !== totalPot
  ) {
    throw new Error(
      "Valor distribuído diferente do pote total."
    );
  }

  return {
    type:
      eligiblePlayers.length === 1
        ? "uncontested"
        : "showdown",

    totalPot,

    uncalledBet,

    winners,

    evaluations,

    pots: distribution.pots,

    payouts: distribution.payouts,

    payoutPending: true
  };
}


/* =========================================================
   13. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateShowdownState,
  validateShowdownCards,

  getEligiblePlayers,

  evaluatePlayers,
  determineWinners,

  orderWinnersBySeat,
  splitPot,

  buildSidePots,
  distributeSidePots,

  calculateTotalPot,

  cloneShowdownState,

  resolveShowdown
};
