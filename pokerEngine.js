
/* =========================================
   ROYAL FLUSH
   TEXAS HOLD'EM POKER ENGINE
========================================= */

export const SUITS = ["♠", "♥", "♦", "♣"];

export const RANKS = [
  "2", "3", "4", "5", "6", "7",
  "8", "9", "10", "J", "Q", "K", "A"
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

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

/* =========================================
   DECK
========================================= */

export function createDeck() {

  const deck = [];

  for (const suit of SUITS) {

    for (let i = 0; i < RANKS.length; i++) {

      deck.push({
        suit,
        rank: RANKS[i],
        value: i + 2
      });

    }

  }

  return shuffleDeck(deck);

}

export function shuffleDeck(deck) {

  const result = [...deck];

  for (let i = result.length - 1; i > 0; i--) {

    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] =
      [result[j], result[i]];

  }

  return result;

}

/* =========================================
   CARD HELPERS
========================================= */

function getValue(card) {

  if (typeof card.value === "number") {
    return card.value;
  }

  const values = {
    "2": 2,
    "3": 3,
    "4": 4,
    "5": 5,
    "6": 6,
    "7": 7,
    "8": 8,
    "9": 9,
    "10": 10,
    "J": 11,
    "Q": 12,
    "K": 13,
    "A": 14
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

/* =========================================
   STRAIGHT DETECTION
========================================= */

function findStraight(values) {

  const unique = [...new Set(values)]
    .sort((a, b) => b - a);

  // Ás também pode valer 1
  if (unique.includes(14)) {
    unique.push(1);
  }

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

/* =========================================
   FIVE CARD EVALUATOR
========================================= */

function evaluateFive(cards) {

  const values = sortDescending(
    cards.map(getValue)
  );

  const suits = cards.map(card => card.suit);

  const flush = suits.every(
    suit => suit === suits[0]
  );

  const straightHigh = findStraight(values);

  const groups = new Map();

  values.forEach(value => {

    groups.set(
      value,
      (groups.get(value) || 0) + 1
    );

  });

  const grouped = [...groups.entries()]
    .sort((a, b) => {

      if (b[1] !== a[1]) {
        return b[1] - a[1];
      }

      return b[0] - a[0];

    });

  const counts = grouped.map(item => item[1]);

  const ranks = grouped.map(item => item[0]);

  // Royal Flush
  if (
    flush &&
    straightHigh === 14 &&
    values.includes(10)
  ) {

    return {
      rank: 9,
      name: HAND_NAMES[9],
      tiebreak: [14]
    };

  }

  // Straight Flush
  if (flush && straightHigh) {

    return {
      rank: 8,
      name: HAND_NAMES[8],
      tiebreak: [straightHigh]
    };

  }

  // Quadra
  if (counts[0] === 4) {

    return {
      rank: 7,
      name: HAND_NAMES[7],
      tiebreak: ranks
    };

  }

  // Full House
  if (counts[0] === 3 && counts[1] === 2) {

    return {
      rank: 6,
      name: HAND_NAMES[6],
      tiebreak: ranks
    };

  }

  // Flush
  if (flush) {

    return {
      rank: 5,
      name: HAND_NAMES[5],
      tiebreak: values
    };

  }

  // Straight
  if (straightHigh) {

    return {
      rank: 4,
      name: HAND_NAMES[4],
      tiebreak: [straightHigh]
    };

  }

  // Trinca
  if (counts[0] === 3) {

    return {
      rank: 3,
      name: HAND_NAMES[3],
      tiebreak: ranks
    };

  }

  // Dois Pares
  if (counts[0] === 2 && counts[1] === 2) {

    return {
      rank: 2,
      name: HAND_NAMES[2],
      tiebreak: ranks
    };

  }

  // Um Par
  if (counts[0] === 2) {

    return {
      rank: 1,
      name: HAND_NAMES[1],
      tiebreak: ranks
    };

  }

  // Carta Alta
  return {
    rank: 0,
    name: HAND_NAMES[0],
    tiebreak: values
  };

}

/* =========================================
   SEVEN CARD EVALUATOR
========================================= */

export function evaluateHand(cards) {

  if (!Array.isArray(cards) || cards.length < 5) {
    return null;
  }

  if (cards.length > 7) {
    throw new Error("O avaliador aceita no máximo 7 cartas.");
  }

  let best = null;

  for (let a = 0; a < cards.length - 4; a++) {
    for (let b = a + 1; b < cards.length - 3; b++) {
      for (let c = b + 1; c < cards.length - 2; c++) {
        for (let d = c + 1; d < cards.length - 1; d++) {
          for (let e = d + 1; e < cards.length; e++) {

            const result = evaluateFive([
              cards[a],
              cards[b],
              cards[c],
              cards[d],
              cards[e]
            ]);

            if (
              !best ||
              compareHandResults(result, best) > 0
            ) {

              best = {
                ...result,
                cards: [
                  cards[a],
                  cards[b],
                  cards[c],
                  cards[d],
                  cards[e]
                ]
              };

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

  return compareArrays(
    a.tiebreak,
    b.tiebreak
  );

}

/* =========================================
   PRE-FLOP HAND STRENGTH
========================================= */

export function evaluatePreflop(cards) {

  if (!cards || cards.length !== 2) {
    return 0;
  }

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

/* =========================================
   POST-FLOP HAND STRENGTH
========================================= */

export function estimateStrength(holeCards, communityCards) {

  const allCards = [
    ...holeCards,
    ...communityCards
  ];

  if (communityCards.length < 3) {
    return evaluatePreflop(holeCards);
  }

  const result = evaluateHand(allCards);

  if (!result) {
    return evaluatePreflop(holeCards);
  }

  const scores = [
    0.17,
    0.32,
    0.48,
    0.63,
    0.72,
    0.79,
    0.88,
    0.95,
    0.98,
    1
  ];

  let strength = scores[result.rank];

  // Valorização dos kickers
  strength +=
    (result.tiebreak[0] || 0) / 200;

  // Flush draw
  if (communityCards.length < 5) {

    const suitCounts = {};

    allCards.forEach(card => {

      suitCounts[card.suit] =
        (suitCounts[card.suit] || 0) + 1;

    });

    if (
      Object.values(suitCounts).some(count => count === 4)
    ) {

      strength += 0.07;

    }

    // Possibilidade de sequência
    const unique = [...new Set(allCards.map(getValue))];

    for (let start = 1; start <= 10; start++) {

      const needed = [];

      for (let n = start; n < start + 5; n++) {

        const value = n === 1 ? 14 : n;

        if (!unique.includes(value)) {
          needed.push(value);
        }

      }

      if (needed.length <= 2 && needed.length > 0) {
        strength += 0.025;
      }

    }

  }

  return Math.min(1, strength);

}

/* =========================================
   PLAYER MODEL
========================================= */

function createPlayer(id, name, isHuman = false) {

  return {
    id,
    name,
    isHuman,

    stack: STARTING_STACK,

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

/* =========================================
   POKER ENGINE CLASS
========================================= */

export class PokerEngine {

  constructor(options = {}) {

    this.options = options;

    this.players = [
      createPlayer(0, "Player 1"),
      createPlayer(1, "Player 2"),
      createPlayer(2, "Player 3"),
      createPlayer(3, "You", true)
    ];

    this.smallBlind = options.smallBlind || SMALL_BLIND;
    this.bigBlind = options.bigBlind || BIG_BLIND;

    this.dealerIndex = 0;

    this.deck = [];
    this.communityCards = [];

    this.pot = 0;
    this.currentBet = 0;

    this.street = "waiting";
    this.phase = "waiting";

    this.currentPlayer = -1;

    this.minRaise = this.bigBlind;

    this.lastRaiseSize = this.bigBlind;

    this.roundNumber = 0;

    this.winners = [];
    this.history = [];

    this.busy = false;
    this.handActive = false;

    this.actionTimer = null;

    this._onUpdate = null;
    this._onAction = null;
    this._onRoundEnd = null;

  }

  /* =====================================
     CALLBACKS
  ===================================== */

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

    if (this._onUpdate) {
      this._onUpdate(this.getState());
    }

  }

  emitAction(action) {

    if (this._onAction) {
      this._onAction(action, this.getState());
    }

  }

  /* =====================================
     STATE
  ===================================== */

  getState() {

    return {
      players: this.players.map(player => ({
        ...player,
        cards: player.isHuman
          ? [...player.cards]
          : []
      })),

      communityCards: [...this.communityCards],

      pot: this.pot,
      currentBet: this.currentBet,

      street: this.street,
      phase: this.phase,

      currentPlayer: this.currentPlayer,

      dealerIndex: this.dealerIndex,

      smallBlind: this.smallBlind,
      bigBlind: this.bigBlind,

      minRaise: this.minRaise,

      winners: [...this.winners],

      roundNumber: this.roundNumber,

      handActive: this.handActive,

      canAct: this.currentPlayer === 3 &&
        this.handActive &&
        !this.busy
    };

  }

  getHumanPlayer() {
    return this.players[3];
  }

  getCurrentPlayer() {
    return this.players[this.currentPlayer] || null;
  }

  /* =====================================
     NEXT ACTIVE PLAYER
  ===================================== */

  nextActiveIndex(from, requireAction = false) {

    for (let step = 1; step <= this.players.length; step++) {

      const index = (from + step) % this.players.length;

      const player = this.players[index];

      if (
        !player.folded &&
        !player.allIn &&
        player.stack > 0
      ) {

        if (!requireAction || !player.acted || player.currentBet < this.currentBet) {
          return index;
        }

      }

    }

    return -1;

  }

  getActivePlayers() {

    return this.players.filter(player =>
      !player.folded
    );

  }

  getPlayersAbleToAct() {

    return this.players.filter(player =>
      !player.folded &&
      !player.allIn &&
      player.stack > 0
    );

  }

  /* =====================================
     START HAND
  ===================================== */

  async startHand() {

    if (this.busy || this.getPlayersAbleToAct().length === 0) {

      const solvent = this.players.some(player =>
        player.stack > 0
      );

      if (!solvent) return;

    }

    this.busy = true;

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
      player.status = player.stack <= 0
        ? "eliminated"
        : "active";

      player.handResult = null;

    });

    // Dealer rotativo
    this.dealerIndex = this._nextSolventPlayer(
      this.dealerIndex
    );

    // Distribuir duas cartas
    for (let round = 0; round < 2; round++) {

      for (let step = 1; step <= 4; step++) {

        const index =
          (this.dealerIndex + step) % 4;

        const player = this.players[index];

        if (player.stack > 0) {
          player.cards.push(this.deck.pop());
        }

      }

    }

    // Blinds
    const smallBlindIndex =
      this._nextSolventPlayer(this.dealerIndex);

    const bigBlindIndex =
      this._nextSolventPlayer(smallBlindIndex);

    this._postBlind(smallBlindIndex, this.smallBlind);

    this._postBlind(bigBlindIndex, this.bigBlind);

    this.currentBet = Math.max(
      this.players[smallBlindIndex].currentBet,
      this.players[bigBlindIndex].currentBet
    );

    this.currentPlayer = this.nextActiveIndex(
      bigBlindIndex
    );

    this.busy = false;

    this.emitAction({
      type: "new-hand",
      round: this.roundNumber,
      dealerIndex: this.dealerIndex
    });

    this.emitUpdate();

    this._scheduleBot();

  }

  _nextSolventPlayer(from) {

    for (let step = 1; step <= 4; step++) {

      const index = (from + step) % 4;

      if (this.players[index].stack > 0) {
        return index;
      }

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

  /* =====================================
     PLAYER ACTIONS
  ===================================== */

  async playerAction(action, amount = 0) {

    if (
      !this.handActive ||
      this.busy ||
      this.currentPlayer !== 3
    ) {

      return false;

    }

    const player = this.players[3];

    if (player.folded || player.allIn) {
      return false;
    }

    this._clearTimer();

    this.busy = true;

    const success = this._executeAction(
      player,
      action,
      amount
    );

    if (!success) {

      this.busy = false;
      return false;

    }

    this.emitAction({
      type: action,
      player: 3,
      amount
    });

    await this._advanceAfterAction();

    return true;

  }

  _executeAction(player, action, amount = 0) {

    const callAmount = Math.max(
      0,
      this.currentBet - player.currentBet
    );

    if (action === "fold") {

      player.folded = true;
      player.status = "folded";

      player.acted = true;

    } else if (action === "check") {

      if (callAmount > 0) return false;

      player.acted = true;

    } else if (action === "call") {

      const paid = Math.min(
        callAmount,
        player.stack
      );

      this._pay(player, paid);

      player.acted = true;

    } else if (action === "raise") {

      const desiredTotal = Math.floor(amount);

      const maximumTotal =
        player.currentBet + player.stack;

      const target = Math.min(
        desiredTotal,
        maximumTotal
      );

      const increase = target - this.currentBet;

      const isAllIn = target === maximumTotal;

      if (target <= this.currentBet) return false;

      if (
        increase < this.lastRaiseSize &&
        !isAllIn
      ) {

        return false;

      }

      const paid = target - player.currentBet;

      if (paid <= 0) return false;

      this._pay(player, paid);

      if (increase >= this.lastRaiseSize) {

        this.lastRaiseSize = increase;

        this.minRaise = increase;

        this.players.forEach(other => {

          if (
            other !== player &&
            !other.folded &&
            !other.allIn
          ) {

            other.acted = false;

          }

        });

      }

      this.currentBet = target;

      player.acted = true;

    } else if (action === "allin") {

      if (player.stack <= 0) return false;

      const previousBet = this.currentBet;

      const paid = player.stack;

      this._pay(player, paid);

      const newBet = player.currentBet;

      if (newBet > previousBet) {

        const increase = newBet - previousBet;

        if (increase >= this.lastRaiseSize) {

          this.lastRaiseSize = increase;

          this.minRaise = increase;

          this.players.forEach(other => {

            if (
              other !== player &&
              !other.folded &&
              !other.allIn
            ) {

              other.acted = false;

            }

          });

        }

        this.currentBet = newBet;

      }

      player.acted = true;

    } else {

      return false;

    }

    this.history.push({
      player: player.id,
      type: action,
      amount: action === "fold"
        ? 0
        : action === "check"
          ? 0
          : action === "call"
            ? Math.min(callAmount, player.stack + Math.min(callAmount, player.stack))
            : amount
    });

    return true;

  }

  _pay(player, amount) {

    const paid = Math.min(
      Math.max(0, amount),
      player.stack
    );

    player.stack -= paid;

    player.currentBet += paid;
    player.totalContribution += paid;

    this.pot += paid;

    if (player.stack === 0) {

      player.allIn = true;
      player.status = "all-in";

    }

  }

  /* =====================================
     ROUND PROGRESSION
  ===================================== */

  async _advanceAfterAction() {

    this.emitUpdate();

    const active = this.getActivePlayers();

    // Só resta um jogador
    if (active.length === 1) {

      this._awardUncontested(active[0]);

      return;

    }

    // Todos os jogadores restantes estão all-in
    if (this.getPlayersAbleToAct().length <= 1) {

      const players = this.getPlayersAbleToAct();

      const needsAction = players.some(player =>
        !player.acted &&
        player.currentBet < this.currentBet
      );

      if (!needsAction) {

        await this._runoutBoard();

        return;

      }

    }

    const next = this.nextActiveIndex(
      this.currentPlayer,
      true
    );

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
      player.acted &&
      player.currentBet === this.currentBet
    );

  }

  /* =====================================
     ADVANCE STREET
  ===================================== */

  async _advanceStreet() {

    this.busy = true;

    this._clearTimer();

    this.players.forEach(player => {

      player.currentBet = 0;
      player.acted = false;

    });

    this.currentBet = 0;

    if (this.street === "preflop") {

      this.street = "flop";

      this.communityCards.push(
        this.deck.pop(),
        this.deck.pop(),
        this.deck.pop()
      );

    } else if (this.street === "flop") {

      this.street = "turn";

      this.communityCards.push(
        this.deck.pop()
      );

    } else if (this.street === "turn") {

      this.street = "river";

      this.communityCards.push(
        this.deck.pop()
      );

    } else if (this.street === "river") {

      await this._showdown();

      return;

    }

    this.emitAction({
      type: "street",
      street: this.street,
      cards: [...this.communityCards]
    });

    this.emitUpdate();

    const first = this.nextActiveIndex(
      this.dealerIndex
    );

    if (first === -1) {

      await this._runoutBoard();

      return;

    }

    // Se apenas um jogador pode agir, não há novas apostas
    if (this.getPlayersAbleToAct().length <= 1) {

      const players = this.getPlayersAbleToAct();

      if (
        players.length === 0 ||
        players[0].acted
      ) {

        await this._runoutBoard();

        return;

      }

    }

    this.currentPlayer = first;

    this.busy = false;

    this.emitUpdate();

    this._scheduleBot();

  }

  /* =====================================
     ALL-IN RUNOUT
  ===================================== */

  async _runoutBoard() {

    this.busy = true;

    this._clearTimer();

    const streets = [
      { name: "flop", count: 3 },
      { name: "turn", count: 1 },
      { name: "river", count: 1 }
    ];

    for (const street of streets) {

      if (
        this.street === "flop" ||
        this.street === "turn" ||
        this.street === "river"
      ) {

        const currentIndex = streets.findIndex(
          item => item.name === this.street
        );

        const nextIndex = currentIndex + 1;

        if (nextIndex >= streets.length) break;

        const next = streets[nextIndex];

        this.street = next.name;

        for (let i = 0; i < next.count; i++) {
          this.communityCards.push(this.deck.pop());
        }

      } else {

        this.street = street.name;

        for (let i = 0; i < street.count; i++) {
          this.communityCards.push(this.deck.pop());
        }

      }

      this.emitAction({
        type: "street",
        street: this.street,
        cards: [...this.communityCards]
      });

      this.emitUpdate();

      await sleep(800);

      if (this.communityCards.length >= 5) break;

    }

    await this._showdown();

  }

  /* =====================================
     UNCONTESTED POT
  ===================================== */

  _awardUncontested(winner) {

    winner.stack += this.pot;

    this.winners = [{
      player: winner.id,
      name: winner.name,
      amount: this.pot,
      hand: "Vitória por desistência"
    }];

    this._finishHand();

  }

  /* =====================================
     SHOWDOWN
  ===================================== */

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

    // Distribuição por camadas do pote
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

      const layer = (level - previous) *
        contributors.length;

      previous = level;

      const eligible = contributors.filter(player =>
        !player.folded
      );

      if (eligible.length === 0) continue;

      let best = null;
      let winners = [];

      eligible.forEach(player => {

        const result = player.handResult;

        if (!best || compareHandResults(result, best) > 0) {

          best = result;
          winners = [player];

        } else if (
          compareHandResults(result, best) === 0
        ) {

          winners.push(player);

        }

      });

      const share = Math.floor(
        layer / winners.length
      );

      const remainder = layer % winners.length;

      winners.forEach((player, index) => {

        const amount = share + (
          index === 0 ? remainder : 0
        );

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

    this.winners.sort((a, b) =>
      b.amount - a.amount
    );

    this._finishHand();

  }

  /* =====================================
     FINISH HAND
  ===================================== */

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

      this._onRoundEnd(
        this.winners,
        this.getState()
      );

    }

  }

  /* =====================================
     BOT AI
  ===================================== */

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

      if (
        strength > 0.75 &&
        random < 0.65
      ) {

        action = "raise";

        amount = Math.min(
          player.currentBet +
            Math.max(this.bigBlind, this.pot * 0.65),
          player.currentBet + player.stack
        );

      } else if (
        bluff &&
        player.stack > this.bigBlind * 3
      ) {

        action = "raise";

        amount = player.currentBet + this.bigBlind * 2;

      } else {

        action = "check";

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

    // Evitar apostas impossíveis
    if (action === "raise") {

      amount = Math.min(
        Math.floor(amount),
        player.currentBet + player.stack
      );

      if (amount <= this.currentBet) {
        action = callAmount > 0 ? "call" : "check";
      }

    }

    return {
      action,
      amount,
      strength
    };

  }

  /* =====================================
     BOT TURN SCHEDULER
  ===================================== */

  _scheduleBot() {

    this._clearTimer();

    if (!this.handActive || this.busy) return;

    const player = this.getCurrentPlayer();

    if (!player || player.isHuman) return;

    const delay = 1000 + Math.random() * 1500;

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
          this.currentBet > player.currentBet
            ? "call"
            : "check"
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

  /* =====================================
     TIMER
  ===================================== */

  _clearTimer() {

    if (this.actionTimer) {

      clearTimeout(this.actionTimer);

      this.actionTimer = null;

    }

  }

  /* =====================================
     NEXT HAND
  ===================================== */

  async nextHand() {

    if (this.handActive || this.busy) {
      return false;
    }

    if (
      this.players.every(player =>
        player.stack <= 0 || player.isHuman
      )
    ) {
      return false;
    }

    await this.startHand();

    return true;

  }

  /* =====================================
     RESTART GAME
  ===================================== */

  async restart() {

    this._clearTimer();

    this.busy = false;
    this.handActive = false;

    this.players.forEach(player => {

      player.stack = STARTING_STACK;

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

    await this.startHand();

  }

  /* =====================================
     HUMAN TIMEOUT
  ===================================== */

  forceFold() {

    if (
      this.handActive &&
      this.currentPlayer === 3 &&
      !this.busy
    ) {

      return this.playerAction("fold");

    }

    return false;

  }

}
