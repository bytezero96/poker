/* =========================================================
   ROYAL FLUSH — HAND EQUITY CALCULATOR
   Cálculo de probabilidades no Texas Hold'em
   Utiliza o Hand Evaluator existente
   Executado exclusivamente no servidor
========================================================= */

const {
  RANK_VALUES,
  compareScores,
  evaluateBestHand
} = require("./handEvaluator");


/* =========================================================
   01. CONSTANTES
========================================================= */

const VALID_SUITS = [
  "clubs",
  "diamonds",
  "hearts",
  "spades"
];

const VALID_COMMUNITY_CARD_COUNTS = [
  0,
  3,
  4,
  5
];

const DEFAULT_ITERATIONS = 10000;
const MAX_ITERATIONS = 1000000;


/* =========================================================
   02. GERAR BARALHO COMPLETO
========================================================= */

function buildDeck() {
  const deck = [];

  for (const rank of Object.keys(RANK_VALUES)) {
    for (const suit of VALID_SUITS) {
      deck.push({
        rank,
        suit
      });
    }
  }

  return deck;
}


/* =========================================================
   03. VALIDAR UMA CARTA
========================================================= */

function validateEquityCard(card) {
  if (
    !card ||
    typeof card !== "object" ||
    Array.isArray(card) ||
    !Object.prototype.hasOwnProperty.call(
      RANK_VALUES,
      card.rank
    ) ||
    !VALID_SUITS.includes(card.suit)
  ) {
    throw new Error(
      "Carta inválida no cálculo de equity."
    );
  }

  return true;
}


/* =========================================================
   04. VALIDAR ENTRADA
========================================================= */

function validateEquityInput({
  players,
  communityCards,
  iterations,
  random
}) {
  if (!Array.isArray(players) || players.length < 2) {
    throw new Error(
      "O cálculo de equity exige pelo menos dois jogadores."
    );
  }

  if (!Array.isArray(communityCards)) {
    throw new Error(
      "Cartas comunitárias inválidas."
    );
  }

  if (
    !VALID_COMMUNITY_CARD_COUNTS.includes(
      communityCards.length
    )
  ) {
    throw new Error(
      "A quantidade de cartas comunitárias deve ser 0, 3, 4 ou 5."
    );
  }

  if (
    !Number.isSafeInteger(iterations) ||
    iterations < 1 ||
    iterations > MAX_ITERATIONS
  ) {
    throw new Error(
      "Quantidade de simulações inválida."
    );
  }

  if (typeof random !== "function") {
    throw new Error(
      "Gerador aleatório inválido."
    );
  }

  const usedCards = new Set();
  const usedUids = new Set();

  const allCards = [];

  for (const player of players) {
    if (
      !player ||
      typeof player !== "object" ||
      typeof player.uid !== "string" ||
      player.uid.trim().length === 0
    ) {
      throw new Error(
        "Jogador inválido no cálculo de equity."
      );
    }

    if (usedUids.has(player.uid)) {
      throw new Error(
        "Existem jogadores duplicados no cálculo de equity."
      );
    }

    usedUids.add(player.uid);

    if (
      !Array.isArray(player.holeCards) ||
      player.holeCards.length !== 2
    ) {
      throw new Error(
        "Cada jogador precisa possuir exatamente duas cartas privadas."
      );
    }

    for (const card of player.holeCards) {
      validateEquityCard(card);
      allCards.push(card);
    }
  }

  for (const card of communityCards) {
    validateEquityCard(card);
    allCards.push(card);
  }

  for (const card of allCards) {
    const key = `${card.rank}_${card.suit}`;

    if (usedCards.has(key)) {
      throw new Error(
        "Existem cartas duplicadas no cálculo de equity."
      );
    }

    usedCards.add(key);
  }

  if (allCards.length > 52) {
    throw new Error(
      "A quantidade de cartas ultrapassa o baralho."
    );
  }

  return true;
}


/* =========================================================
   05. CONSTRUIR BARALHO RESTANTE
========================================================= */

function buildRemainingDeck(players, communityCards) {
  const usedCards = new Set();

  for (const player of players) {
    for (const card of player.holeCards) {
      usedCards.add(
        `${card.rank}_${card.suit}`
      );
    }
  }

  for (const card of communityCards) {
    usedCards.add(
      `${card.rank}_${card.suit}`
    );
  }

  return buildDeck().filter(card => {
    return !usedCards.has(
      `${card.rank}_${card.suit}`
    );
  });
}


/* =========================================================
   06. SORTEAR CARTAS RESTANTES
========================================================= */

function drawRandomCards(deck, count, random) {
  if (
    !Array.isArray(deck) ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    count > deck.length
  ) {
    throw new Error(
      "Não existem cartas suficientes para completar a simulação."
    );
  }

  const available = [...deck];
  const drawn = [];

  for (let i = 0; i < count; i++) {
    const value = random();

    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value >= 1
    ) {
      throw new Error(
        "O gerador aleatório retornou um valor inválido."
      );
    }

    const index =
      i + Math.floor(
        value * (available.length - i)
      );

    const temporary = available[i];

    available[i] = available[index];
    available[index] = temporary;

    drawn.push(available[i]);
  }

  return drawn;
}


/* =========================================================
   07. AVALIAR JOGADORES
========================================================= */

function evaluatePlayers(players, communityCards) {
  return players.map(player => {
    const cards = [
      ...player.holeCards,
      ...communityCards
    ];

    const evaluation = evaluateBestHand(cards);

    return {
      uid: player.uid,
      score: evaluation.score,
      category: evaluation.category,
      handName: evaluation.name
    };
  });
}


/* =========================================================
   08. IDENTIFICAR VENCEDORES
========================================================= */

function determineWinners(evaluations) {
  if (
    !Array.isArray(evaluations) ||
    evaluations.length < 2
  ) {
    throw new Error(
      "Avaliações insuficientes para determinar vencedores."
    );
  }

  let bestScore = null;
  let winners = [];

  for (const evaluation of evaluations) {
    if (!bestScore) {
      bestScore = evaluation.score;
      winners = [evaluation.uid];
      continue;
    }

    const comparison = compareScores(
      evaluation.score,
      bestScore
    );

    if (comparison > 0) {
      bestScore = evaluation.score;
      winners = [evaluation.uid];
    } else if (comparison === 0) {
      winners.push(evaluation.uid);
    }
  }

  return winners;
}


/* =========================================================
   09. EXECUTAR UMA SIMULAÇÃO
========================================================= */

function simulateRunout(
  players,
  communityCards,
  remainingDeck,
  random
) {
  const cardsNeeded =
    5 - communityCards.length;

  const drawnCards = drawRandomCards(
    remainingDeck,
    cardsNeeded,
    random
  );

  const completedBoard = [
    ...communityCards,
    ...drawnCards
  ];

  const evaluations = evaluatePlayers(
    players,
    completedBoard
  );

  const winners = determineWinners(
    evaluations
  );

  return {
    winners,
    evaluations,
    communityCards: completedBoard
  };
}


/* =========================================================
   10. CRIAR CONTADORES
========================================================= */

function createPlayerCounters(players) {
  const counters = {};

  for (const player of players) {
    counters[player.uid] = {
      wins: 0,
      ties: 0,
      losses: 0,
      equity: 0
    };
  }

  return counters;
}


/* =========================================================
   11. REGISTRAR RESULTADO
========================================================= */

function recordSimulation(counters, winners) {
  const share = 1 / winners.length;

  for (const uid of Object.keys(counters)) {
    if (winners.length === 1 && winners[0] === uid) {
      counters[uid].wins++;
      counters[uid].equity += 1;
    } else if (winners.includes(uid)) {
      counters[uid].ties++;
      counters[uid].equity += share;
    } else {
      counters[uid].losses++;
    }
  }
}


/* =========================================================
   12. FORMATAR RESULTADOS
========================================================= */

function formatEquityResults(
  players,
  counters,
  totalSimulations
) {
  return players.map(player => {
    const counter = counters[player.uid];

    return {
      uid: player.uid,

      wins: counter.wins,
      ties: counter.ties,
      losses: counter.losses,

      winPercentage: Number(
        (counter.wins / totalSimulations * 100).toFixed(2)
      ),

      tiePercentage: Number(
        (counter.ties / totalSimulations * 100).toFixed(2)
      ),

      lossPercentage: Number(
        (counter.losses / totalSimulations * 100).toFixed(2)
      ),

      equity: Number(
        (counter.equity / totalSimulations * 100).toFixed(2)
      )
    };
  });
}


/* =========================================================
   13. CALCULAR EQUITY
========================================================= */

function calculateHandEquity({
  players,
  communityCards = [],
  iterations = DEFAULT_ITERATIONS,
  random = Math.random
} = {}) {
  validateEquityInput({
    players,
    communityCards,
    iterations,
    random
  });

  const remainingDeck = buildRemainingDeck(
    players,
    communityCards
  );

  const cardsNeeded =
    5 - communityCards.length;

  if (cardsNeeded > remainingDeck.length) {
    throw new Error(
      "Não existem cartas suficientes para completar a mão."
    );
  }

  // No river, todas as cartas já são conhecidas.
  const totalSimulations =
    cardsNeeded === 0 ? 1 : iterations;

  const counters = createPlayerCounters(
    players
  );

  let finalEvaluations = [];

  for (
    let i = 0;
    i < totalSimulations;
    i++
  ) {
    const result = simulateRunout(
      players,
      communityCards,
      remainingDeck,
      random
    );

    recordSimulation(
      counters,
      result.winners
    );

    finalEvaluations = result.evaluations;
  }

  return {
    totalSimulations,

    exact: cardsNeeded === 0,

    communityCardsRemaining: cardsNeeded,

    results: formatEquityResults(
      players,
      counters,
      totalSimulations
    ),

    finalEvaluations
  };
}


/* =========================================================
   14. EXPORTAÇÕES
========================================================= */

module.exports = {
  VALID_SUITS,
  VALID_COMMUNITY_CARD_COUNTS,

  DEFAULT_ITERATIONS,
  MAX_ITERATIONS,

  buildDeck,
  validateEquityCard,
  validateEquityInput,
  buildRemainingDeck,

  drawRandomCards,
  evaluatePlayers,
  determineWinners,
  simulateRunout,

  createPlayerCounters,
  recordSimulation,
  formatEquityResults,

  calculateHandEquity
};
