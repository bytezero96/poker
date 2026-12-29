
/* =========================================================
   ROYAL FLUSH — HAND EVALUATOR
   Avaliação de mãos Texas Hold'em
   Servidor Node.js
========================================================= */

const RANK_VALUES = {
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  "10": 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14
};

const HAND_NAMES = {
  0: "Carta Alta",
  1: "Um Par",
  2: "Dois Pares",
  3: "Trinca",
  4: "Sequência",
  5: "Flush",
  6: "Full House",
  7: "Quadra",
  8: "Straight Flush",
  9: "Royal Flush"
};

const VALID_SUITS = [
  "clubs",
  "diamonds",
  "hearts",
  "spades"
];


/* =========================================================
   01. VALIDAR CARTAS
========================================================= */

function validateCards(cards) {
  if (
    !Array.isArray(cards) ||
    cards.length < 5 ||
    cards.length > 7
  ) {
    throw new Error(
      "A mão precisa conter entre 5 e 7 cartas."
    );
  }

  const uniqueCards = new Set();

  for (const card of cards) {
    if (
      !card ||
      !Object.prototype.hasOwnProperty.call(
        RANK_VALUES,
        card.rank
      ) ||
      !VALID_SUITS.includes(card.suit)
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
   02. IDENTIFICAR SEQUÊNCIA
========================================================= */

function getStraightHigh(ranks) {
  const uniqueRanks = [
    ...new Set(ranks)
  ].sort((a, b) => b - a);

  // O Ás também pode funcionar como valor 1.
  if (uniqueRanks.includes(14)) {
    uniqueRanks.push(1);
  }

  for (
    let i = 0;
    i <= uniqueRanks.length - 5;
    i++
  ) {
    const sequence = uniqueRanks.slice(
      i,
      i + 5
    );

    const isStraight = sequence.every(
      (rank, index) => {
        return index === 0 ||
          sequence[index - 1] - rank === 1;
      }
    );

    if (isStraight) {
      return sequence[0];
    }
  }

  return 0;
}


/* =========================================================
   03. AGRUPAR VALORES
========================================================= */

function groupRanks(ranks) {
  const groups = {};

  for (const rank of ranks) {
    groups[rank] = (groups[rank] || 0) + 1;
  }

  return Object.entries(groups)
    .map(([rank, count]) => ({
      rank: Number(rank),
      count
    }))
    .sort((a, b) => {
      return b.count - a.count ||
        b.rank - a.rank;
    });
}


/* =========================================================
   04. AVALIAR CINCO CARTAS
========================================================= */

function evaluateFiveCards(cards) {
  if (
    !Array.isArray(cards) ||
    cards.length !== 5
  ) {
    throw new Error(
      "A avaliação exige exatamente cinco cartas."
    );
  }

  validateCards(cards);

  const ranks = cards
    .map(card => RANK_VALUES[card.rank])
    .sort((a, b) => b - a);

  const flush = cards.every(card => {
    return card.suit === cards[0].suit;
  });

  const straightHigh = getStraightHigh(ranks);

  const groupedRanks = groupRanks(ranks);


  // 9 — Royal Flush
  if (
    flush &&
    straightHigh === 14 &&
    ranks.includes(10) &&
    ranks.includes(11) &&
    ranks.includes(12) &&
    ranks.includes(13) &&
    ranks.includes(14)
  ) {
    return {
      category: 9,
      name: HAND_NAMES[9],
      score: [9, 14],
      cards: [...cards]
    };
  }


  // 8 — Straight Flush
  if (flush && straightHigh > 0) {
    return {
      category: 8,
      name: HAND_NAMES[8],
      score: [8, straightHigh],
      cards: [...cards]
    };
  }


  // 7 — Quadra
  if (groupedRanks[0].count === 4) {
    return {
      category: 7,
      name: HAND_NAMES[7],

      score: [
        7,
        groupedRanks[0].rank,
        groupedRanks[1].rank
      ],

      cards: [...cards]
    };
  }


  // 6 — Full House
  if (
    groupedRanks[0].count === 3 &&
    groupedRanks[1].count === 2
  ) {
    return {
      category: 6,
      name: HAND_NAMES[6],

      score: [
        6,
        groupedRanks[0].rank,
        groupedRanks[1].rank
      ],

      cards: [...cards]
    };
  }


  // 5 — Flush
  if (flush) {
    return {
      category: 5,
      name: HAND_NAMES[5],

      score: [
        5,
        ...ranks
      ],

      cards: [...cards]
    };
  }


  // 4 — Sequência
  if (straightHigh > 0) {
    return {
      category: 4,
      name: HAND_NAMES[4],

      score: [
        4,
        straightHigh
      ],

      cards: [...cards]
    };
  }


  // 3 — Trinca
  if (groupedRanks[0].count === 3) {
    const kickers = groupedRanks
      .slice(1)
      .map(group => group.rank)
      .sort((a, b) => b - a);

    return {
      category: 3,
      name: HAND_NAMES[3],

      score: [
        3,
        groupedRanks[0].rank,
        ...kickers
      ],

      cards: [...cards]
    };
  }


  // 2 — Dois Pares
  if (
    groupedRanks[0].count === 2 &&
    groupedRanks[1].count === 2
  ) {
    const pairs = [
      groupedRanks[0].rank,
      groupedRanks[1].rank
    ].sort((a, b) => b - a);

    return {
      category: 2,
      name: HAND_NAMES[2],

      score: [
        2,
        ...pairs,
        groupedRanks[2].rank
      ],

      cards: [...cards]
    };
  }


  // 1 — Um Par
  if (groupedRanks[0].count === 2) {
    const kickers = groupedRanks
      .slice(1)
      .map(group => group.rank)
      .sort((a, b) => b - a);

    return {
      category: 1,
      name: HAND_NAMES[1],

      score: [
        1,
        groupedRanks[0].rank,
        ...kickers
      ],

      cards: [...cards]
    };
  }


  // 0 — Carta Alta
  return {
    category: 0,
    name: HAND_NAMES[0],

    score: [
      0,
      ...ranks
    ],

    cards: [...cards]
  };
}


/* =========================================================
   05. GERAR COMBINAÇÕES DE CINCO CARTAS
========================================================= */

function getFiveCardCombinations(cards) {
  const combinations = [];

  for (
    let a = 0;
    a < cards.length - 4;
    a++
  ) {
    for (
      let b = a + 1;
      b < cards.length - 3;
      b++
    ) {
      for (
        let c = b + 1;
        c < cards.length - 2;
        c++
      ) {
        for (
          let d = c + 1;
          d < cards.length - 1;
          d++
        ) {
          for (
            let e = d + 1;
            e < cards.length;
            e++
          ) {
            combinations.push([
              cards[a],
              cards[b],
              cards[c],
              cards[d],
              cards[e]
            ]);
          }
        }
      }
    }
  }

  return combinations;
}


/* =========================================================
   06. COMPARAR PONTUAÇÕES
========================================================= */

function compareScores(scoreA, scoreB) {
  if (
    !Array.isArray(scoreA) ||
    !Array.isArray(scoreB)
  ) {
    throw new Error(
      "Pontuações inválidas para comparação."
    );
  }

  const length = Math.max(
    scoreA.length,
    scoreB.length
  );

  for (let i = 0; i < length; i++) {
    const a = scoreA[i] ?? 0;
    const b = scoreB[i] ?? 0;

    if (a > b) return 1;
    if (a < b) return -1;
  }

  return 0;
}


/* =========================================================
   07. AVALIAR MELHOR MÃO
========================================================= */

function evaluateBestHand(cards) {
  validateCards(cards);

  const combinations = getFiveCardCombinations(
    cards
  );

  let bestResult = null;

  for (const combination of combinations) {
    const result = evaluateFiveCards(
      combination
    );

    if (
      !bestResult ||
      compareScores(
        result.score,
        bestResult.score
      ) > 0
    ) {
      bestResult = {
        ...result,

        cards: [...combination],

        bestCards: [...combination]
      };
    }
  }

  return bestResult;
}


/* =========================================================
   08. EXPORTAÇÕES
========================================================= */

module.exports = {
  RANK_VALUES,
  HAND_NAMES,

  validateCards,

  getStraightHigh,
  groupRanks,

  evaluateFiveCards,
  getFiveCardCombinations,

  compareScores,
  evaluateBestHand
};
