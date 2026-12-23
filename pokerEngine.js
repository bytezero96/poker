
/* =====================================================
   ROYAL FLUSH — TEXAS HOLD'EM
   ENGINE 2D | 6 PLAYERS
   Vanilla JavaScript — GitHub Pages
   HAND ASSISTANCE — COMPLETE MODE
===================================================== */

export const SUITS = ["♠", "♥", "♦", "♣"];

export const RANKS = [
  "2", "3", "4", "5", "6", "7", "8",
  "9", "10", "J", "Q", "K", "A"
];

export const HAND_NAMES = [
  "Carta Alta",
  "Um Par",
  "Dois Pares",
  "Trinca",
  "Sequência",
  "Flush",
  "Full House",
  "Quadra",
  "Straight Flush",
  "Royal Flush"
];

export const SMALL_BLIND = 50;
export const BIG_BLIND = 100;
export const STARTING_STACK = 5000;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/* =====================================================
   BARALHO
===================================================== */

export function createDeck() {
  const deck = [];

  for (const suit of SUITS) {
    RANKS.forEach((rank, index) => {
      deck.push({
        suit,
        rank,
        value: index + 2
      });
    });
  }

  return shuffleDeck(deck);
}

export function shuffleDeck(deck) {
  const result = [...deck];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

/* =====================================================
   AVALIAÇÃO DE CARTAS
===================================================== */

function getValue(card) {
  if (typeof card.value === "number") return card.value;

  const values = {
    "2": 2, "3": 3, "4": 4, "5": 5,
    "6": 6, "7": 7, "8": 8, "9": 9,
    "10": 10, J: 11, Q: 12, K: 13, A: 14
  };

  return values[card.rank] || 0;
}

function sortDescending(values) {
  return [...values].sort((a, b) => b - a);
}

function compareArrays(a, b) {
  const length = Math.max(a.length, b.length);

  for (let i = 0; i < length; i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;

    if (av > bv) return 1;
    if (av < bv) return -1;
  }

  return 0;
}

function findStraight(values) {
  const unique = [...new Set(values)].sort((a, b) => b - a);

  if (unique.includes(14)) unique.push(1);

  for (let i = 0; i <= unique.length - 5; i++) {
    const sequence = unique.slice(i, i + 5);

    if (
      sequence.length === 5 &&
      sequence[0] - sequence[4] === 4
    ) {
      return sequence[0];
    }
  }

  return 0;
}

function evaluateFive(cards) {
  const values = sortDescending(cards.map(getValue));
  const suits = cards.map(card => card.suit);

  const flush = suits.every(suit => suit === suits[0]);
  const straightHigh = findStraight(values);

  const groups = new Map();

  values.forEach(value => {
    groups.set(value, (groups.get(value) || 0) + 1);
  });

  const grouped = [...groups.entries()].sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  const counts = grouped.map(item => item[1]);
  const ranks = grouped.map(item => item[0]);

  if (flush && straightHigh === 14 && values.includes(10)) {
    return { rank: 9, name: HAND_NAMES[9], tiebreak: [14] };
  }

  if (flush && straightHigh) {
    return {
      rank: 8,
      name: HAND_NAMES[8],
      tiebreak: [straightHigh]
    };
  }

  if (counts[0] === 4) {
    return { rank: 7, name: HAND_NAMES[7], tiebreak: ranks };
  }

  if (counts[0] === 3 && counts[1] === 2) {
    return { rank: 6, name: HAND_NAMES[6], tiebreak: ranks };
  }

  if (flush) {
    return { rank: 5, name: HAND_NAMES[5], tiebreak: values };
  }

  if (straightHigh) {
    return {
      rank: 4,
      name: HAND_NAMES[4],
      tiebreak: [straightHigh]
    };
  }

  if (counts[0] === 3) {
    return { rank: 3, name: HAND_NAMES[3], tiebreak: ranks };
  }

  if (counts[0] === 2 && counts[1] === 2) {
    return { rank: 2, name: HAND_NAMES[2], tiebreak: ranks };
  }

  if (counts[0] === 2) {
    return { rank: 1, name: HAND_NAMES[1], tiebreak: ranks };
  }

  return { rank: 0, name: HAND_NAMES[0], tiebreak: values };
}

export function evaluateHand(cards) {
  if (!Array.isArray(cards) || cards.length < 5) return null;

  if (cards.length > 7) {
    throw new Error("O avaliador aceita no máximo 7 cartas.");
  }

  let best = null;

  for (let a = 0; a < cards.length - 4; a++) {
    for (let b = a + 1; b < cards.length - 3; b++) {
      for (let c = b + 1; c < cards.length - 2; c++) {
        for (let d = c + 1; d < cards.length - 1; d++) {
          for (let e = d + 1; e < cards.length; e++) {
            const combination = [
              cards[a], cards[b], cards[c], cards[d], cards[e]
            ];

            const result = evaluateFive(combination);

            if (!best || compareHandResults(result, best) > 0) {
              best = { ...result, cards: combination };
            }
          }
        }
      }
    }
  }

  return best;
}

export function compareHandResults(a, b) {
  if (a.rank > b.rank) return 1;
  if (a.rank < b.rank) return -1;

  return compareArrays(a.tiebreak, b.tiebreak);
}

/* =====================================================
   ASSISTÊNCIA DE MÃO — COMPLETE MODE
===================================================== */

/*
  Cria um baralho completo sem embaralhar.
  Utilizado para calcular cartas desconhecidas.
*/

function createFullDeck() {
  const deck = [];

  for (const suit of SUITS) {
    RANKS.forEach((rank, index) => {
      deck.push({
        suit,
        rank,
        value: index + 2
      });
    });
  }

  return deck;
}

/*
  Identificador único para cada carta.
*/

function getCardKey(card) {
  return `${card.rank}-${card.suit}`;
}

/*
  Retorna as cartas que ainda não são conhecidas.
  Considera as duas cartas do jogador e o board.
*/

function getRemainingCards(knownCards) {
  const known = new Set(knownCards.map(getCardKey));

  return createFullDeck().filter(
    card => !known.has(getCardKey(card))
  );
}

/*
  Detecta possibilidades de Flush.
*/

function detectFlushDraw(cards) {
  const suitCounts = new Map();

  cards.forEach(card => {
    suitCounts.set(
      card.suit,
      (suitCounts.get(card.suit) || 0) + 1
    );
  });

  const entries = [...suitCounts.entries()]
    .sort((a, b) => b[1] - a[1]);

  if (!entries.length) return null;

  const [suit, count] = entries[0];

  if (count >= 5) {
    return {
      type: "flush",
      name: "Flush",
      status: "made",
      suit,
      cardsNeeded: 0,
      description: "Você já possui um Flush."
    };
  }

  if (count === 4) {
    return {
      type: "flush",
      name: "Flush Draw",
      status: "draw",
      suit,
      cardsNeeded: 1,
      description: "Falta uma carta do mesmo naipe para completar o Flush."
    };
  }

  if (count === 3) {
    return {
      type: "flush",
      name: "Possibilidade de Flush",
      status: "potential",
      suit,
      cardsNeeded: 2,
      description: "Duas cartas do mesmo naipe ainda podem completar o Flush."
    };
  }

  return null;
}

/*
  Detecta possibilidades de Sequência.

  Analisa todas as sequências possíveis de cinco valores,
  incluindo A-2-3-4-5.
*/

function detectStraightDraw(cards) {
  const values = [
    ...new Set(cards.map(getValue))
  ];

  if (values.includes(14)) {
    values.push(1);
  }

  const possibilities = [];

  for (let start = 1; start <= 10; start++) {
    const sequence = [];

    for (let value = start; value < start + 5; value++) {
      sequence.push(value);
    }

    const missing = sequence.filter(value => {
      const normalized = value === 1 ? 14 : value;
      return !values.includes(normalized);
    });

    if (missing.length > 0 && missing.length <= 2) {
      possibilities.push({
        sequence,
        missing,
        missingCount: missing.length
      });
    }
  }

  if (!possibilities.length) return null;

  possibilities.sort((a, b) => {
    return a.missingCount - b.missingCount;
  });

  const best = possibilities[0];

  if (best.missingCount === 0) {
    return {
      type: "straight",
      name: "Sequência",
      status: "made",
      cardsNeeded: 0,
      description: "Você já possui uma Sequência."
    };
  }

  if (best.missingCount === 1) {
    const openEnded = possibilities.some(item =>
      item.missingCount === 1 &&
      item.missing[0] !== 1 &&
      item.missing[0] !== 14
    );

    return {
      type: "straight",
      name: openEnded ? "Draw de Sequência" : "Gutshot",
      status: "draw",
      cardsNeeded: 1,
      missingValues: best.missing,
      description: openEnded
        ? "Uma carta pode completar sua Sequência."
        : "Você precisa de uma carta específica para completar a Sequência."
    };
  }

  return {
    type: "straight",
    name: "Possibilidade de Sequência",
    status: "potential",
    cardsNeeded: 2,
    missingValues: best.missing,
    description: "Duas cartas específicas ainda podem formar uma Sequência."
  };
}

/*
  Compara a mão atual com todas as possibilidades
  de uma próxima carta.

  As cartas que geram uma mão melhor são consideradas outs.
*/

function calculateOuts(holeCards, communityCards, currentResult) {
  const knownCards = [...holeCards, ...communityCards];
  const remaining = getRemainingCards(knownCards);

  if (!currentResult) return [];

  return remaining.filter(card => {
    const result = evaluateHand([
      ...knownCards,
      card
    ]);

    return (
      result &&
      compareHandResults(result, currentResult) > 0
    );
  });
}

/*
  Calcula as probabilidades por enumeração.

  Flop: testa todas as combinações possíveis de duas cartas.
  Turn: testa todas as possibilidades de uma carta.
  River: não existem cartas comunitárias restantes.

  O cálculo mede a chance de terminar com uma mão
  estritamente melhor que a mão atual.
*/

function calculateImprovementProbability(
  holeCards,
  communityCards,
  currentResult
) {
  const cardsToCome = 5 - communityCards.length;

  if (
    !currentResult ||
    cardsToCome <= 0 ||
    cardsToCome > 2
  ) {
    return {
      anyImprovement: null,
      higherCategory: null,
      totalOutcomes: 0,
      improvedOutcomes: 0,
      higherCategoryOutcomes: 0
    };
  }

  const knownCards = [...holeCards, ...communityCards];
  const remaining = getRemainingCards(knownCards);

  let totalOutcomes = 0;
  let improvedOutcomes = 0;
  let higherCategoryOutcomes = 0;

  function evaluateCompletion(completion) {
    const finalResult = evaluateHand([
      ...knownCards,
      ...completion
    ]);

    if (!finalResult) return;

    totalOutcomes++;

    const comparison = compareHandResults(
      finalResult,
      currentResult
    );

    if (comparison > 0) {
      improvedOutcomes++;
    }

    if (finalResult.rank > currentResult.rank) {
      higherCategoryOutcomes++;
    }
  }

  if (cardsToCome === 1) {
    remaining.forEach(card => {
      evaluateCompletion([card]);
    });
  }

  if (cardsToCome === 2) {
    for (let i = 0; i < remaining.length - 1; i++) {
      for (let j = i + 1; j < remaining.length; j++) {
        evaluateCompletion([
          remaining[i],
          remaining[j]
        ]);
      }
    }
  }

  return {
    anyImprovement: totalOutcomes
      ? improvedOutcomes / totalOutcomes
      : 0,

    higherCategory: totalOutcomes
      ? higherCategoryOutcomes / totalOutcomes
      : 0,

    totalOutcomes,
    improvedOutcomes,
    higherCategoryOutcomes
  };
}

/*
  Identifica possibilidades de melhoria
  que ainda não foram concluídas.
*/

function getPotentialHands(cards, currentResult) {
  const potentials = [];

  const flushDraw = detectFlushDraw(cards);
  const straightDraw = detectStraightDraw(cards);

  if (
    flushDraw &&
    flushDraw.status !== "made"
  ) {
    potentials.push(flushDraw);
  }

  if (
    straightDraw &&
    straightDraw.status !== "made"
  ) {
    potentials.push(straightDraw);
  }

  if (currentResult && currentResult.rank === 3) {
    potentials.push({
      type: "full-house",
      name: "Possibilidade de Full House",
      status: "potential",
      cardsNeeded: 1,
      description: "Uma carta pode transformar sua Trinca em Full House."
    });
  }

  if (currentResult && currentResult.rank === 2) {
    potentials.push({
      type: "full-house",
      name: "Possibilidade de Full House",
      status: "potential",
      cardsNeeded: 1,
      description: "Uma carta pode transformar seus Dois Pares em Full House."
    });
  }

  return potentials;
}

/*
  Função pública consumida pela interface.

  Retorna um objeto organizado para o painel de assistência.
*/

export function analyzeHandAssistance(holeCards, communityCards) {
  if (!Array.isArray(holeCards) || holeCards.length !== 2) {
    return {
      available: false,
      stage: "waiting",
      message: "Aguardando suas cartas."
    };
  }

  if (!Array.isArray(communityCards)) {
    communityCards = [];
  }

  if (communityCards.length > 5) {
    return {
      available: false,
      stage: "invalid",
      message: "Quantidade inválida de cartas comunitárias."
    };
  }

  const allCards = [
    ...holeCards,
    ...communityCards
  ];

  /*
    PRÉ-FLOP
    Ainda não existe combinação de cinco cartas.
  */

  if (communityCards.length < 3) {
    const preflopStrength = evaluatePreflop(holeCards);

    return {
      available: true,
      stage: "preflop",

      currentHand: {
        rank: null,
        name: "Pré-flop",
        description: "Aguardando as cartas comunitárias."
      },

      preflop: {
        strength: preflopStrength,
        percentage: Math.round(preflopStrength * 100)
      },

      potentials: [],
      outs: [],
      outsCount: 0,

      probabilities: {
        anyImprovement: null,
        higherCategory: null,
        totalOutcomes: 0
      },

      message: "A análise de combinações começa no Flop."
    };
  }

  /*
    FLOP, TURN OU RIVER
  */

  const currentResult = evaluateHand(allCards);

  if (!currentResult) {
    return {
      available: false,
      stage: "invalid",
      message: "Não foi possível avaliar suas cartas."
    };
  }

  const potentials = getPotentialHands(
    allCards,
    currentResult
  );

  const outs = communityCards.length < 5
    ? calculateOuts(holeCards, communityCards, currentResult)
    : [];

  const probabilities = calculateImprovementProbability(
    holeCards,
    communityCards,
    currentResult
  );

  const remainingCards = 5 - communityCards.length;

  let stageMessage = "";

  if (remainingCards === 2) {
    stageMessage = "Você ainda tem o Turn e o River.";
  } else if (remainingCards === 1) {
    stageMessage = "Você tem apenas o River para melhorar sua mão.";
  } else {
    stageMessage = "Todas as cartas comunitárias foram reveladas.";
  }

  return {
    available: true,

    stage: communityCards.length === 3
      ? "flop"
      : communityCards.length === 4
        ? "turn"
        : "river",

    currentHand: {
      rank: currentResult.rank,
      name: currentResult.name,
      tiebreak: [...currentResult.tiebreak],
      cards: [...currentResult.cards],
      description: `Sua melhor combinação atual é ${currentResult.name}.`
    },

    potentials,

    outs: outs.map(card => ({
      ...card,
      key: getCardKey(card)
    })),

    outsCount: outs.length,

    probabilities: {
      anyImprovement: probabilities.anyImprovement,
      higherCategory: probabilities.higherCategory,
      totalOutcomes: probabilities.totalOutcomes,
      improvedOutcomes: probabilities.improvedOutcomes,
      higherCategoryOutcomes: probabilities.higherCategoryOutcomes
    },

    remainingCommunityCards: remainingCards,
    message: stageMessage
  };
}

/* =====================================================
   INTELIGÊNCIA ARTIFICIAL — FORÇA DA MÃO
===================================================== */

export function evaluatePreflop(cards) {
  if (!cards || cards.length !== 2) return 0;

  const [a, b] = cards;
  const v1 = getValue(a);
  const v2 = getValue(b);

  const high = Math.max(v1, v2);
  const low = Math.min(v1, v2);

  const pair = v1 === v2;
  const suited = a.suit === b.suit;
  const gap = high - low;

  let score = (high + low) / 30;

  if (pair) score += 0.34;
  if (high === 14) score += 0.12;
  if (high >= 12) score += 0.08;
  if (suited) score += 0.07;
  if (gap === 1) score += 0.06;
  if (gap === 2) score += 0.025;
  if (low >= 10 && !pair) score += 0.08;

  return Math.min(1, score);
}

export function estimateStrength(holeCards, communityCards) {
  const allCards = [...holeCards, ...communityCards];

  if (communityCards.length < 3) {
    return evaluatePreflop(holeCards);
  }

  const result = evaluateHand(allCards);
  if (!result) return evaluatePreflop(holeCards);

  const scores = [
    0.17, 0.32, 0.48, 0.63, 0.72,
    0.79, 0.88, 0.95, 0.98, 1
  ];

  let strength = scores[result.rank];
  strength += (result.tiebreak[0] || 0) / 200;

  if (communityCards.length < 5) {
    const suitCounts = {};

    allCards.forEach(card => {
      suitCounts[card.suit] = (suitCounts[card.suit] || 0) + 1;
    });

    if (Object.values(suitCounts).some(count => count === 4)) {
      strength += 0.07;
    }

    const unique = [...new Set(allCards.map(getValue))];

    for (let start = 1; start <= 10; start++) {
      const needed = [];

      for (let n = start; n < start + 5; n++) {
        const value = n === 1 ? 14 : n;
        if (!unique.includes(value)) needed.push(value);
      }

      if (needed.length <= 2 && needed.length > 0) {
        strength += 0.025;
      }
    }
  }

  return Math.min(1, strength);
}

/* =====================================================
   JOGADOR
===================================================== */

function createPlayer(id, name, isHuman = false, stack = STARTING_STACK) {
  return {
    id,
    name,
    isHuman,
    stack,
    cards: [],
    folded: false,
    allIn: false,
    currentBet: 0,
    totalContribution: 0,
    acted: false,
    status: "active",
    handResult: null
  };
}

/* =====================================================
   POKER ENGINE
===================================================== */

export class PokerEngine {
  constructor(options = {}) {
    this.options = options;

    this.startingStack = options.startingStack || STARTING_STACK;
    this.smallBlind = options.smallBlind || SMALL_BLIND;
    this.bigBlind = options.bigBlind || BIG_BLIND;

    this.botNames = options.botNames || [
      "Alex Morgan",
      "Daniel Carter",
      "Sofia Bennett",
      "Lucas Bennett",
      "Olivia Parker"
    ];

    this.humanPlayerIndex = 5;

    this.players = [
      ...this.botNames.slice(0, 5).map((name, index) =>
        createPlayer(index, name, false, this.startingStack)
      ),
      createPlayer(5, options.humanName || "Você", true, this.startingStack)
    ];

    this.deck = [];
    this.communityCards = [];

    this.pot = 0;
    this.currentBet = 0;

    this.street = "waiting";
    this.phase = "waiting";

    this.currentPlayer = -1;
    this.dealerIndex = 0;

    this.minRaise = this.bigBlind;
    this.lastRaiseSize = this.bigBlind;

    this.roundNumber = 0;
    this.winners = [];
    this.history = [];

    this.busy = false;
    this.handActive = false;
    this.actionTimer = null;
    this.generation = 0;

    this._onUpdate = null;
    this._onAction = null;
    this._onRoundEnd = null;
  }

  /* CALLBACKS */

  onUpdate(callback) {
    this._onUpdate = callback;
  }

  onAction(callback) {
    this._onAction = callback;
  }

  onRoundEnd(callback) {
    this._onRoundEnd = callback;
  }

  emitUpdate() {
    if (this._onUpdate) this._onUpdate(this.getState());
  }

  emitAction(action) {
    if (this._onAction) this._onAction(action, this.getState());
  }

  /* ESTADO */

  getState() {
    return {
      players: this.players.map(player => ({
        ...player,
        cards: player.isHuman || !this.handActive
          ? [...player.cards]
          : []
      })),

      communityCards: [...this.communityCards],
      pot: this.pot,
      currentBet: this.currentBet,

      street: this.street,
      phase: this.phase,

      currentPlayer: this.currentPlayer,
      humanPlayerIndex: this.humanPlayerIndex,
      dealerIndex: this.dealerIndex,

      smallBlind: this.smallBlind,
      bigBlind: this.bigBlind,
      minRaise: this.minRaise,

      winners: [...this.winners],
      roundNumber: this.roundNumber,
      handActive: this.handActive,

      canAct:
        this.currentPlayer === this.humanPlayerIndex &&
        this.handActive &&
        !this.busy
    };
  }

  getHumanPlayer() {
    return this.players[this.humanPlayerIndex];
  }

  getCurrentPlayer() {
    return this.players[this.currentPlayer] || null;
  }

  nextActiveIndex(from, requireAction = false) {
    const total = this.players.length;

    for (let step = 1; step <= total; step++) {
      const index = (from + step) % total;
      const player = this.players[index];

      if (
        !player.folded &&
        !player.allIn &&
        player.stack > 0 &&
        (
          !requireAction ||
          !player.acted ||
          player.currentBet < this.currentBet
        )
      ) {
        return index;
      }
    }

    return -1;
  }

  getActivePlayers() {
    return this.players.filter(player => !player.folded);
  }

  getPlayersAbleToAct() {
    return this.players.filter(player =>
      !player.folded && !player.allIn && player.stack > 0
    );
  }

  /* NOVA MÃO */

  async startHand() {
    if (this.busy || this.players.filter(p => p.stack > 0).length < 2) {
      return false;
    }

    this.busy = true;
    this.generation++;
    this._clearTimer();

    this.roundNumber++;
    this.deck = createDeck();
    this.communityCards = [];

    this.pot = 0;
    this.currentBet = 0;
    this.winners = [];
    this.history = [];

    this.street = "preflop";
    this.phase = "playing";
    this.handActive = true;

    this.minRaise = this.bigBlind;
    this.lastRaiseSize = this.bigBlind;

    this.players.forEach(player => {
      player.cards = [];
      player.folded = player.stack <= 0;
      player.allIn = false;
      player.currentBet = 0;
      player.totalContribution = 0;
      player.acted = false;
      player.status = player.stack <= 0 ? "eliminated" : "active";
      player.handResult = null;
    });

    this.dealerIndex = this._nextSolventPlayer(this.dealerIndex);

    // Distribuição de duas cartas para os seis lugares.
    for (let round = 0; round < 2; round++) {
      for (let step = 1; step <= this.players.length; step++) {
        const index = (this.dealerIndex + step) % this.players.length;
        const player = this.players[index];

        if (player.stack > 0) {
          player.cards.push(this.deck.pop());
        }
      }
    }

    const headsUp = this.players.filter(p => p.stack > 0).length === 2;
    const smallBlindIndex = headsUp ? this.dealerIndex : this._nextSolventPlayer(this.dealerIndex);
    const bigBlindIndex = this._nextSolventPlayer(smallBlindIndex);

    this._postBlind(smallBlindIndex, this.smallBlind);
    this._postBlind(bigBlindIndex, this.bigBlind);

    this.currentBet = Math.max(
      this.players[smallBlindIndex].currentBet,
      this.players[bigBlindIndex].currentBet
    );

    this.currentPlayer = this.nextActiveIndex(bigBlindIndex);

    this.busy = false;

    this.emitAction({
      type: "new-hand",
      round: this.roundNumber,
      dealerIndex: this.dealerIndex
    });

    this.emitUpdate();
    const able = this.getPlayersAbleToAct();
    if (this.currentPlayer === -1 || (able.length === 1 && able[0].currentBet >= this.currentBet)) {
      await this._runoutBoard();
    } else {
      this._scheduleBot();
    }

    return true;
  }

  _nextSolventPlayer(from) {
    const total = this.players.length;

    for (let step = 1; step <= total; step++) {
      const index = (from + step) % total;

      if (this.players[index].stack > 0) return index;
    }

    return from;
  }

  _postBlind(index, amount) {
    const player = this.players[index];
    if (!player || player.stack <= 0) return;

    const paid = Math.min(amount, player.stack);

    player.stack -= paid;
    player.currentBet += paid;
    player.totalContribution += paid;

    this.pot += paid;

    if (player.stack === 0) {
      player.allIn = true;
      player.status = "all-in";
    }

    this.history.push({
      player: index,
      type: "blind",
      amount: paid
    });
  }

  /* AÇÕES DO JOGADOR */

  async playerAction(action, amount = 0) {
    if (
      !this.handActive ||
      this.busy ||
      this.currentPlayer !== this.humanPlayerIndex
    ) {
      return false;
    }

    const player = this.getHumanPlayer();

    if (player.folded || player.allIn) return false;

    this._clearTimer();
    this.busy = true;

    const success = this._executeAction(player, action, amount);

    if (!success) {
      this.busy = false;
      this.emitUpdate();
      return false;
    }

    this.emitAction({
      type: action,
      player: player.id,
      amount
    });

    await this._advanceAfterAction();
    return true;
  }

  _executeAction(player, action, amount = 0) {
    const callAmount = Math.max(0, this.currentBet - player.currentBet);
    let paidAmount = 0;

    if (action === "fold") {
      player.folded = true;
      player.status = "folded";
      player.acted = true;
    }

    else if (action === "check") {
      if (callAmount > 0) return false;
      player.acted = true;
    }

    else if (action === "call") {
      paidAmount = Math.min(callAmount, player.stack);
      this._pay(player, paidAmount);
      player.acted = true;
    }

    else if (action === "raise") {
      const desiredTotal = Math.floor(Number(amount) || 0);
      const maximumTotal = player.currentBet + player.stack;
      const target = Math.min(desiredTotal, maximumTotal);

      const increase = target - this.currentBet;
      const isAllIn = target === maximumTotal;

      if (target <= this.currentBet) return false;
      if (increase < this.lastRaiseSize && !isAllIn) return false;

      paidAmount = target - player.currentBet;
      if (paidAmount <= 0) return false;

      this._pay(player, paidAmount);

      if (increase >= this.lastRaiseSize) {
        this.lastRaiseSize = increase;
        this.minRaise = increase;

        this.players.forEach(other => {
          if (other !== player && !other.folded && !other.allIn) {
            other.acted = false;
          }
        });
      }

      this.currentBet = target;
      player.acted = true;
    }

    else if (action === "allin") {
      if (player.stack <= 0) return false;

      paidAmount = player.stack;
      const previousBet = this.currentBet;

      this._pay(player, paidAmount);

      const newBet = player.currentBet;

      if (newBet > previousBet) {
        const increase = newBet - previousBet;

        if (increase >= this.lastRaiseSize) {
          this.lastRaiseSize = increase;
          this.minRaise = increase;

          this.players.forEach(other => {
            if (other !== player && !other.folded && !other.allIn) {
              other.acted = false;
            }
          });
        }

        this.currentBet = newBet;
      }

      player.acted = true;
    }

    else {
      return false;
    }

    this.history.push({
      player: player.id,
      type: action,
      amount: paidAmount
    });

    return true;
  }

  _pay(player, amount) {
    const paid = Math.min(Math.max(0, amount), player.stack);

    player.stack -= paid;
    player.currentBet += paid;
    player.totalContribution += paid;

    this.pot += paid;

    if (player.stack === 0) {
      player.allIn = true;
      player.status = "all-in";
    }
  }

  /* PROGRESSÃO DAS APOSTAS */

  async _advanceAfterAction() {
    this.emitUpdate();

    const active = this.getActivePlayers();

    if (active.length === 1) {
      this._awardUncontested(active[0]);
      return;
    }

    const able = this.getPlayersAbleToAct();

    if (able.length <= 1) {
      const needsAction = able.some(player =>
        !player.acted || player.currentBet < this.currentBet
      );

      if (!needsAction) {
        await this._runoutBoard();
        return;
      }
    }

    const next = this.nextActiveIndex(this.currentPlayer, true);

    if (next === -1) {
      if (this._roundComplete()) {
        await this._advanceStreet();
      } else {
        await this._runoutBoard();
      }

      return;
    }

    this.currentPlayer = next;
    this.busy = false;

    this.emitUpdate();
    this._scheduleBot();
  }

  _roundComplete() {
    const active = this.getPlayersAbleToAct();

    if (active.length === 0) return true;

    return active.every(player =>
      player.acted && player.currentBet === this.currentBet
    );
  }

  /* PRÓXIMA STREET */

  async _advanceStreet() {
    this.busy = true;
    this._clearTimer();

    this.players.forEach(player => {
      player.currentBet = 0;
      player.acted = false;
    });

    this.currentBet = 0;
    this.minRaise = this.bigBlind;
    this.lastRaiseSize = this.bigBlind;

    if (this.street === "preflop") {
      this.street = "flop";
      this.communityCards.push(
        this.deck.pop(),
        this.deck.pop(),
        this.deck.pop()
      );
    }

    else if (this.street === "flop") {
      this.street = "turn";
      this.communityCards.push(this.deck.pop());
    }

    else if (this.street === "turn") {
      this.street = "river";
      this.communityCards.push(this.deck.pop());
    }

    else if (this.street === "river") {
      await this._showdown();
      return;
    }

    this.emitAction({
      type: "street",
      street: this.street,
      cards: [...this.communityCards]
    });

    this.emitUpdate();

    const first = this.nextActiveIndex(this.dealerIndex);

    if (first === -1 || this.getPlayersAbleToAct().length <= 1) {
      await this._runoutBoard();
      return;
    }

    this.currentPlayer = first;
    this.busy = false;

    this.emitUpdate();
    this._scheduleBot();
  }

  /* ALL-IN: DISTRIBUIR CARTAS RESTANTES */

  async _runoutBoard() {
    const generation = this.generation;
    this.busy = true;
    this._clearTimer();

    while (this.communityCards.length < 5) {
      if (this.communityCards.length === 0) {
        this.street = "flop";
        this.communityCards.push(
          this.deck.pop(),
          this.deck.pop(),
          this.deck.pop()
        );
      } else if (this.communityCards.length === 3) {
        this.street = "turn";
        this.communityCards.push(this.deck.pop());
      } else {
        this.street = "river";
        this.communityCards.push(this.deck.pop());
      }

      this.emitAction({
        type: "street",
        street: this.street,
        cards: [...this.communityCards]
      });

      this.emitUpdate();

      await sleep(650);
      if (generation !== this.generation || !this.handActive) return;
    }

    await this._showdown();
  }

  /* POTE SEM DISPUTA */

  _awardUncontested(winner) {
    const amount = this.pot;

    winner.stack += amount;

    this.winners = [{
      player: winner.id,
      name: winner.name,
      amount,
      hand: "Vitória por desistência"
    }];

    this._finishHand();
  }

  /* SHOWDOWN E SIDE POTS */

  async _showdown() {
    this.busy = true;
    this.street = "showdown";

    const active = this.getActivePlayers();

    active.forEach(player => {
      player.handResult = evaluateHand([
        ...player.cards,
        ...this.communityCards
      ]);
    });

    const contributions = this.players.map(player =>
      player.totalContribution
    );

    const levels = [...new Set(
      contributions.filter(value => value > 0)
    )].sort((a, b) => a - b);

    let previous = 0;
    const awards = new Map();

    for (const level of levels) {
      const contributors = this.players.filter(player =>
        player.totalContribution >= level
      );

      const layer = (level - previous) * contributors.length;
      previous = level;

      const eligible = contributors.filter(player => !player.folded);
      if (!eligible.length) continue;

      let best = null;
      let winners = [];

      eligible.forEach(player => {
        const result = player.handResult;

        if (!best || compareHandResults(result, best) > 0) {
          best = result;
          winners = [player];
        } else if (compareHandResults(result, best) === 0) {
          winners.push(player);
        }
      });

      const share = Math.floor(layer / winners.length);
      const remainder = layer % winners.length;

      winners.forEach((player, index) => {
        const amount = share + (index === 0 ? remainder : 0);

        awards.set(
          player.id,
          (awards.get(player.id) || 0) + amount
        );
      });
    }

    this.winners = [];

    awards.forEach((amount, playerId) => {
      const player = this.players[playerId];

      player.stack += amount;

      this.winners.push({
        player: playerId,
        name: player.name,
        amount,
        hand: player.handResult?.name || "Carta Alta"
      });
    });

    this.winners.sort((a, b) => b.amount - a.amount);

    this._finishHand();
  }

  /* ENCERRAR MÃO */

  _finishHand() {
    this._clearTimer();

    this.handActive = false;
    this.busy = false;

    this.phase = "finished";
    this.street = "finished";
    this.currentPlayer = -1;

    this.players.forEach(player => {
      if (player.stack <= 0) {
        player.status = "eliminated";
      } else if (!player.folded) {
        player.status = "active";
      }
    });

    this.emitAction({
      type: "round-end",
      winners: [...this.winners],
      pot: this.pot
    });

    this.emitUpdate();

    if (this._onRoundEnd) {
      this._onRoundEnd(this.winners, this.getState());
    }
  }

  /* INTELIGÊNCIA ARTIFICIAL */

  async botAction(player) {
    const strength = estimateStrength(
      player.cards,
      this.communityCards
    );

    const callAmount = Math.max(
      0,
      this.currentBet - player.currentBet
    );

    const potOdds = callAmount /
      Math.max(1, this.pot + callAmount);

    const random = Math.random();
    const bluff = random < 0.055;

    const pressure = this.currentBet /
      Math.max(1, player.stack);

    let action = "check";
    let amount = 0;

    if (callAmount === 0) {
      if (strength > 0.75 && random < 0.65) {
        action = "raise";

        amount = Math.min(
          player.currentBet +
            Math.max(this.bigBlind, this.pot * 0.65),
          player.currentBet + player.stack
        );
      }

      else if (bluff && player.stack > this.bigBlind * 3) {
        action = "raise";
        amount = player.currentBet + this.bigBlind * 2;
      }

    } else if (
      strength < 0.18 &&
      pressure > 0.3 &&
      !bluff
    ) {
      action = "fold";

    } else if (
      strength < potOdds + 0.08 &&
      !bluff &&
      callAmount > this.bigBlind
    ) {
      action = "fold";

    } else if (
      strength > 0.78 &&
      random < 0.4 &&
      player.stack > callAmount + this.bigBlind
    ) {
      action = "raise";

      amount = this.currentBet +
        Math.max(this.bigBlind, this.pot * 0.5);

    } else {
      action = "call";
    }

    if (action === "raise") {
      amount = Math.min(
        Math.floor(amount),
        player.currentBet + player.stack
      );

      if (amount <= this.currentBet) {
        action = callAmount > 0 ? "call" : "check";
      }
    }

    return { action, amount, strength };
  }

  _scheduleBot() {
    this._clearTimer();

    if (!this.handActive || this.busy) return;

    const player = this.getCurrentPlayer();

    if (!player || player.isHuman) return;

    const delay = 900 + Math.random() * 1300;

    this.actionTimer = setTimeout(async () => {
      if (
        !this.handActive ||
        this.currentPlayer !== player.id
      ) {
        return;
      }

      this.busy = true;
      player.status = "thinking";

      this.emitUpdate();

      const decision = await this.botAction(player);

      if (
        !this.handActive ||
        this.currentPlayer !== player.id
      ) {
        this.busy = false;
        return;
      }

      player.status = "active";

      const success = this._executeAction(
        player,
        decision.action,
        decision.amount
      );

      if (!success) {
        this._executeAction(
          player,
          this.currentBet > player.currentBet ? "call" : "check"
        );
      }

      this.emitAction({
        type: decision.action,
        player: player.id,
        amount: decision.amount
      });

      await this._advanceAfterAction();
    }, delay);
  }

  /* CONTROLE DE TEMPO */

  _clearTimer() {
    if (this.actionTimer) {
      clearTimeout(this.actionTimer);
      this.actionTimer = null;
    }
  }

  forceFold() {
    if (
      this.handActive &&
      this.currentPlayer === this.humanPlayerIndex &&
      !this.busy
    ) {
      return this.playerAction("fold");
    }

    return false;
  }

  /* PRÓXIMA MÃO */

  async nextHand() {
    if (this.handActive || this.busy) return false;

    if (this.players.filter(player => player.stack > 0).length < 2) {
      return false;
    }

    return this.startHand();
  }

  /* REINICIAR PARTIDA */

  async restart() {
    this.generation++;
    this._clearTimer();

    this.busy = false;
    this.handActive = false;

    this.players.forEach(player => {
      player.stack = this.startingStack;
      player.cards = [];
      player.folded = false;
      player.allIn = false;
      player.currentBet = 0;
      player.totalContribution = 0;
      player.acted = false;
      player.status = "active";
      player.handResult = null;
    });

    this.dealerIndex = 0;

    this.pot = 0;
    this.currentBet = 0;
    this.communityCards = [];
    this.winners = [];

    this.street = "waiting";
    this.phase = "waiting";
    this.currentPlayer = -1;
    this.roundNumber = 0;

    this.emitUpdate();

    return this.startHand();
  }
}
