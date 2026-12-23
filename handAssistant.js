
/* =========================================================
   ROYAL FLUSH — HAND ASSISTANT
   Assistência completa para Texas Hold'em
   Vanilla JavaScript — GitHub Pages
   ========================================================= */

import {
  evaluateHand,
  compareHandResults,
  RANKS,
  SUITS,
  HAND_NAMES
} from "./pokerEngine.js";


/* =========================================================
   CONFIGURAÇÕES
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

const HAND_STRENGTH_LABELS = [
  "Muito fraca",
  "Fraca",
  "Moderada",
  "Boa",
  "Muito boa",
  "Excelente"
];


/* =========================================================
   UTILITÁRIOS
========================================================= */

function getValue(card) {
  if (typeof card?.value === "number") {
    return card.value;
  }

  return RANK_VALUES[card?.rank] || 0;
}


function getRankName(value) {
  const names = {
    14: "Ás",
    13: "Rei",
    12: "Dama",
    11: "Valete",
    10: "10",
    9: "9",
    8: "8",
    7: "7",
    6: "6",
    5: "5",
    4: "4",
    3: "3",
    2: "2"
  };

  return names[value] || String(value);
}


function getSuitName(suit) {
  const names = {
    "♠": "espadas",
    "♥": "copas",
    "♦": "ouros",
    "♣": "paus"
  };

  return names[suit] || suit;
}


function combinations(n, k) {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;

  let result = 1;

  for (let i = 1; i <= k; i++) {
    result = result * (n - i + 1) / i;
  }

  return result;
}


function probabilityOfHittingOuts(
  outs,
  unseenCards,
  remainingCards
) {
  if (outs <= 0 || unseenCards <= 0) return 0;

  const draws = Math.min(
    remainingCards,
    unseenCards
  );

  if (draws <= 0) return 0;

  const misses = unseenCards - outs;

  if (misses <= 0) return 1;

  const total = combinations(unseenCards, draws);
  const failures = combinations(misses, draws);

  if (!total) return 0;

  return Math.max(
    0,
    Math.min(1, 1 - failures / total)
  );
}


function getUnknownCards(knownCards) {
  const known = new Set(
    knownCards.map(card =>
      `${card.rank}-${card.suit}`
    )
  );

  const deck = [];

  for (const suit of SUITS) {
    for (const rank of RANKS) {
      const key = `${rank}-${suit}`;

      if (known.has(key)) continue;

      deck.push({
        rank,
        suit,
        value: RANK_VALUES[rank]
      });
    }
  }

  return deck;
}


/* =========================================================
   ANÁLISE PRÉ-FLOP
========================================================= */

function analyzePreflop(holeCards) {
  if (!Array.isArray(holeCards) || holeCards.length !== 2) {
    return null;
  }

  const [first, second] = holeCards;

  const firstValue = getValue(first);
  const secondValue = getValue(second);

  const high = Math.max(firstValue, secondValue);
  const low = Math.min(firstValue, secondValue);

  const pair = firstValue === secondValue;
  const suited = first.suit === second.suit;
  const gap = high - low;

  const features = [];
  let score = (high + low) / 30;

  if (pair) {
    score += 0.34;
    features.push("Par inicial");
  }

  if (suited) {
    score += 0.07;
    features.push("Cartas do mesmo naipe");
  }

  if (high === 14) {
    score += 0.12;
    features.push("Contém um Ás");
  } else if (high >= 12) {
    score += 0.08;
    features.push("Carta alta");
  }

  if (gap === 1 && !pair) {
    score += 0.06;
    features.push("Cartas consecutivas");
  } else if (gap === 2) {
    score += 0.025;
    features.push("Boa proximidade entre valores");
  }

  if (low >= 10 && !pair) {
    score += 0.08;
    features.push("Duas cartas altas");
  }

  score = Math.min(1, score);

  let level = 0;
  let guidance = "";

  if (score >= 0.78) {
    level = 5;
    guidance = "Mão inicial premium. Suas cartas têm uma combinação inicial muito forte.";
  } else if (score >= 0.62) {
    level = 4;
    guidance = "Boa mão inicial. Existem possibilidades interessantes de formar uma combinação forte.";
  } else if (score >= 0.48) {
    level = 3;
    guidance = "Mão inicial razoável. Observe sua posição e o tamanho das apostas.";
  } else if (score >= 0.34) {
    level = 2;
    guidance = "Mão inicial especulativa. Ela pode melhorar, mas ainda não apresenta grande força.";
  } else if (score >= 0.23) {
    level = 1;
    guidance = "Mão inicial fraca. Será necessário melhorar bastante com as cartas comunitárias.";
  } else {
    level = 0;
    guidance = "Mão inicial muito fraca. Suas cartas oferecem poucas possibilidades imediatas.";
  }

  if (pair) {
    guidance += " Você já possui um par formado pelas cartas da sua mão.";
  } else if (suited) {
    guidance += " Por serem do mesmo naipe, existe a possibilidade de buscar um flush.";
  }

  if (features.length === 0) {
    features.push("Sem combinação especial inicial");
  }

  return {
    stage: "preflop",
    handName: pair
      ? `Par de ${getRankName(high)}`
      : high === 14
        ? "Ás alto"
        : `${getRankName(high)} e ${getRankName(low)}`,

    score,
    level,
    strengthLabel: HAND_STRENGTH_LABELS[level],
    features,
    draws: [],
    outs: null,
    probability: null,
    nextCardProbability: null,
    guidance
  };
}


/* =========================================================
   DETECÇÃO DE PROJETOS
========================================================= */

function detectFlushDraw(cards, currentResult) {
  const counts = new Map();

  cards.forEach(card => {
    counts.set(
      card.suit,
      (counts.get(card.suit) || 0) + 1
    );
  });

  const candidates = [...counts.entries()]
    .filter(([, count]) => count === 4)
    .sort((a, b) => b[1] - a[1]);

  if (!candidates.length) return null;

  const [suit] = candidates[0];

  const alreadyFlush = currentResult?.rank >= 5;

  return {
    type: "flush",
    title: alreadyFlush ? "Possibilidade de melhorar o flush" : "Projeto de Flush",
    description: alreadyFlush
      ? `Você já possui flush. Cartas de ${getSuitName(suit)} podem melhorar sua combinação.`
      : `Você tem quatro cartas de ${getSuitName(suit)}. Uma carta do mesmo naipe completa o flush.`,
    suit,
    priority: 2
  };
}


function detectStraightDraw(cards, currentResult, unseenCards) {
  const currentRank = currentResult?.rank ?? -1;

  if (currentRank >= 4) {
    return null;
  }

  const completingValues = new Set();

  for (const card of unseenCards) {
    const result = evaluateHand([...cards, card]);

    if (result && result.rank >= 4) {
      completingValues.add(getValue(card));
    }
  }

  if (!completingValues.size) return null;

  const values = [...completingValues].sort((a, b) => a - b);

  let title = "Projeto de Sequência";

  if (values.length >= 8) {
    title = "Projeto amplo de Sequência";
  } else if (values.length >= 4) {
    title = "Projeto de Sequência aberto";
  } else {
    title = "Projeto de Sequência interna";
  }

  return {
    type: "straight",
    title,
    description: `Cartas de ${values.map(getRankName).join(", ")} podem completar uma sequência.`,
    completingValues: values,
    priority: 1
  };
}


function detectPairPotential(cards, currentResult, unseenCards) {
  const currentRank = currentResult?.rank ?? -1;

  if (currentRank >= 3) {
    return null;
  }

  const values = cards.map(getValue);
  const counts = new Map();

  values.forEach(value => {
    counts.set(value, (counts.get(value) || 0) + 1);
  });

  const pairs = [...counts.entries()]
    .filter(([, count]) => count === 2)
    .map(([value]) => value);

  if (pairs.length === 1) {
    const pairValue = pairs[0];

    return {
      type: "set",
      title: "Possibilidade de Trinca",
      description: `Outra carta de ${getRankName(pairValue)} pode transformar seu par em uma trinca.`,
      priority: 3
    };
  }

  if (currentRank === 1 && values.length >= 5) {
    const pairValue = pairs[0];

    if (pairValue) {
      return {
        type: "pair",
        title: "Par formado",
        description: `Você tem um par de ${getRankName(pairValue)}. Cartas adicionais podem melhorar sua mão.`,
        priority: 4
      };
    }
  }

  const highCards = [...new Set(values)]
    .filter(value => value >= 11)
    .sort((a, b) => b - a);

  if (currentRank === 0 && highCards.length) {
    const high = highCards[0];

    return {
      type: "overcard",
      title: "Cartas altas",
      description: `${getRankName(high)} é sua carta mais alta. Um par ou combinação melhor pode surgir nas próximas cartas.`,
      priority: 5
    };
  }

  return null;
}


/* =========================================================
   ANÁLISE PÓS-FLOP
========================================================= */

function analyzePostflop(holeCards, communityCards) {
  const knownCards = [
    ...holeCards,
    ...communityCards
  ];

  const currentResult = evaluateHand(knownCards);

  if (!currentResult) return null;

  const unseenCards = getUnknownCards(knownCards);

  const remainingCards = 5 - communityCards.length;

  const improvingCards = [];

  unseenCards.forEach(card => {
    const result = evaluateHand([
      ...knownCards,
      card
    ]);

    if (
      result &&
      compareHandResults(result, currentResult) > 0
    ) {
      improvingCards.push({
        card,
        result
      });
    }
  });

  const outs = improvingCards.length;

  const probability = probabilityOfHittingOuts(
    outs,
    unseenCards.length,
    remainingCards
  );

  const nextCardProbability = probabilityOfHittingOuts(
    outs,
    unseenCards.length,
    1
  );

  const draws = [];

  const flushDraw = detectFlushDraw(
    knownCards,
    currentResult
  );

  if (flushDraw) {
    draws.push(flushDraw);
  }

  const straightDraw = detectStraightDraw(
    knownCards,
    currentResult,
    unseenCards
  );

  if (straightDraw) {
    draws.push(straightDraw);
  }

  const pairPotential = detectPairPotential(
    knownCards,
    currentResult,
    unseenCards
  );

  if (pairPotential) {
    draws.push(pairPotential);
  }

  draws.sort((a, b) => a.priority - b.priority);

  const score = getMadeHandScore(currentResult);

  const level = Math.min(
    5,
    Math.max(0, Math.floor(score * 6))
  );

  let guidance = "";

  if (currentResult.rank >= 8) {
    guidance = "Você possui uma combinação excepcional. Poucas mãos conseguem superar essa força.";
  } else if (currentResult.rank >= 6) {
    guidance = "Sua mão está muito forte. Avalie as apostas e as possíveis combinações dos adversários.";
  } else if (currentResult.rank >= 4) {
    guidance = "Você já possui uma combinação formada. Observe se o bordo pode favorecer mãos ainda melhores.";
  } else if (currentResult.rank >= 2) {
    guidance = "Você tem uma combinação intermediária. Projetos de sequência e flush ainda podem alterar o resultado.";
  } else if (currentResult.rank === 1) {
    guidance = "Você tem um par. Observe as cartas comunitárias e as possibilidades de melhoria.";
  } else {
    guidance = "Sua mão ainda não formou um par. Procure possíveis melhorias nas próximas cartas.";
  }

  if (outs > 0 && remainingCards > 0) {
    guidance += ` Existem ${outs} cartas restantes que melhoram sua combinação atual.`;
  } else if (remainingCards > 0) {
    guidance += " Nenhuma carta restante melhora diretamente sua combinação atual pelo critério de comparação de mãos.";
  }

  return {
    stage: "postflop",
    handName: currentResult.name,
    handRank: currentResult.rank,
    handResult: currentResult,
    score,
    level,
    strengthLabel: HAND_STRENGTH_LABELS[level],
    draws,
    outs,
    unseenCards: unseenCards.length,
    remainingCards,
    probability,
    nextCardProbability,
    improvingCards: improvingCards.map(item => ({
      rank: item.card.rank,
      suit: item.card.suit,
      result: item.result.name
    })),
    guidance
  };
}


/* =========================================================
   ESTIMATIVA DE FORÇA DA MÃO
========================================================= */

function getMadeHandScore(result) {
  if (!result) return 0;

  const baseScores = [
    0.12,
    0.28,
    0.43,
    0.59,
    0.70,
    0.78,
    0.87,
    0.94,
    0.98,
    1
  ];

  const base = baseScores[result.rank] ?? 0;

  const highCard = result.tiebreak?.[0] || 0;
  const kickerBonus = highCard / 250;

  return Math.min(1, base + kickerBonus);
}


/* =========================================================
   ANÁLISE PRINCIPAL
========================================================= */

export function analyzeHand(holeCards, communityCards = []) {
  if (!Array.isArray(holeCards) || holeCards.length !== 2) {
    return {
      stage: "waiting",
      handName: "Aguardando cartas",
      strengthLabel: "Indisponível",
      features: [],
      draws: [],
      outs: null,
      probability: null,
      nextCardProbability: null,
      guidance: "A assistência será ativada quando suas duas cartas forem distribuídas."
    };
  }

  if (!Array.isArray(communityCards)) {
    communityCards = [];
  }

  if (communityCards.length < 3) {
    return analyzePreflop(holeCards);
  }

  return analyzePostflop(
    holeCards,
    communityCards
  );
}


/* =========================================================
   FORMATAÇÃO PARA A INTERFACE
========================================================= */

export function formatProbability(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "—";
  }

  return `${(value * 100).toFixed(1).replace(".", ",")}%`;
}


export function getAssistanceSummary(analysis) {
  if (!analysis) return null;

  return {
    title: analysis.handName || "Análise indisponível",
    strength: analysis.strengthLabel || "Indisponível",
    guidance: analysis.guidance || "",
    outs: analysis.outs,
    probability: formatProbability(analysis.probability),
    nextCardProbability: formatProbability(
      analysis.nextCardProbability
    ),
    draws: analysis.draws || [],
    features: analysis.features || []
  };
}
