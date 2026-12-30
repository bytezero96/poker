
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  evaluateBestHand,
  compareScores
} = require("../poker/handEvaluator");


function card(rank, suit) {
  return { rank, suit };
}


/* =========================================================
   01. CATEGORIAS DE MÃOS
========================================================= */

test("Royal Flush deve ser identificado", () => {
  const hand = evaluateBestHand([
    card("10", "hearts"),
    card("J", "hearts"),
    card("Q", "hearts"),
    card("K", "hearts"),
    card("A", "hearts"),
    card("2", "clubs"),
    card("3", "diamonds")
  ]);

  assert.equal(hand.category, 9);
  assert.equal(hand.name, "Royal Flush");
  assert.deepEqual(hand.score, [9, 14]);
});


test("Straight Flush deve ser identificado", () => {
  const hand = evaluateBestHand([
    card("5", "spades"),
    card("6", "spades"),
    card("7", "spades"),
    card("8", "spades"),
    card("9", "spades"),
    card("2", "clubs"),
    card("A", "diamonds")
  ]);

  assert.equal(hand.category, 8);
  assert.equal(hand.score[1], 9);
});


test("Quadra deve ser identificada", () => {
  const hand = evaluateBestHand([
    card("K", "hearts"),
    card("K", "diamonds"),
    card("K", "clubs"),
    card("K", "spades"),
    card("2", "hearts"),
    card("7", "clubs"),
    card("9", "diamonds")
  ]);

  assert.equal(hand.category, 7);
  assert.equal(hand.score[1], 13);
});


test("Full House deve ser identificado", () => {
  const hand = evaluateBestHand([
    card("Q", "hearts"),
    card("Q", "diamonds"),
    card("Q", "clubs"),
    card("8", "spades"),
    card("8", "hearts"),
    card("2", "clubs"),
    card("A", "diamonds")
  ]);

  assert.equal(hand.category, 6);
  assert.deepEqual(hand.score, [6, 12, 8]);
});


test("Flush deve ser identificado", () => {
  const hand = evaluateBestHand([
    card("2", "hearts"),
    card("5", "hearts"),
    card("8", "hearts"),
    card("J", "hearts"),
    card("K", "hearts"),
    card("3", "clubs"),
    card("A", "diamonds")
  ]);

  assert.equal(hand.category, 5);
  assert.deepEqual(hand.score, [5, 13, 11, 8, 5, 2]);
});


test("Sequência deve ser identificada", () => {
  const hand = evaluateBestHand([
    card("5", "clubs"),
    card("6", "diamonds"),
    card("7", "hearts"),
    card("8", "spades"),
    card("9", "clubs"),
    card("2", "hearts"),
    card("A", "diamonds")
  ]);

  assert.equal(hand.category, 4);
  assert.deepEqual(hand.score, [4, 9]);
});


test("Trinca deve ser identificada", () => {
  const hand = evaluateBestHand([
    card("J", "hearts"),
    card("J", "diamonds"),
    card("J", "clubs"),
    card("4", "spades"),
    card("7", "hearts"),
    card("2", "clubs"),
    card("A", "diamonds")
  ]);

  assert.equal(hand.category, 3);
  assert.deepEqual(hand.score, [3, 11, 14, 7]);
});


test("Dois pares devem ser identificados", () => {
  const hand = evaluateBestHand([
    card("10", "hearts"),
    card("10", "diamonds"),
    card("5", "clubs"),
    card("5", "spades"),
    card("K", "hearts"),
    card("2", "clubs"),
    card("A", "diamonds")
  ]);

  assert.equal(hand.category, 2);
  assert.deepEqual(hand.score, [2, 10, 5, 14]);
});


test("Um par deve ser identificado", () => {
  const hand = evaluateBestHand([
    card("A", "hearts"),
    card("A", "diamonds"),
    card("4", "clubs"),
    card("7", "spades"),
    card("9", "hearts"),
    card("2", "clubs"),
    card("K", "diamonds")
  ]);

  assert.equal(hand.category, 1);
  assert.deepEqual(hand.score, [1, 14, 13, 9, 7]);
});


test("Carta alta deve ser identificada", () => {
  const hand = evaluateBestHand([
    card("A", "hearts"),
    card("K", "diamonds"),
    card("9", "clubs"),
    card("7", "spades"),
    card("4", "hearts"),
    card("2", "clubs"),
    card("3", "diamonds")
  ]);

  assert.equal(hand.category, 0);
  assert.deepEqual(hand.score, [0, 14, 13, 9, 7, 4]);
});


/* =========================================================
   02. REGRAS ESPECIAIS
========================================================= */

test("Sequência A-2-3-4-5 deve ser reconhecida", () => {
  const hand = evaluateBestHand([
    card("A", "hearts"),
    card("2", "diamonds"),
    card("3", "clubs"),
    card("4", "spades"),
    card("5", "hearts"),
    card("K", "clubs"),
    card("Q", "diamonds")
  ]);

  assert.equal(hand.category, 4);
  assert.deepEqual(hand.score, [4, 5]);
});


test("Straight Flush A-2-3-4-5 deve ter valor 5", () => {
  const hand = evaluateBestHand([
    card("A", "spades"),
    card("2", "spades"),
    card("3", "spades"),
    card("4", "spades"),
    card("5", "spades"),
    card("K", "hearts"),
    card("Q", "diamonds")
  ]);

  assert.equal(hand.category, 8);
  assert.deepEqual(hand.score, [8, 5]);
});


/* =========================================================
   03. COMPARAÇÃO DE MÃOS
========================================================= */

test("Mão mais forte deve vencer comparação", () => {
  const stronger = [8, 9];
  const weaker = [7, 14, 13, 12, 11];

  assert.equal(compareScores(stronger, weaker), 1);
});


test("Mãos equivalentes devem empatar", () => {
  const first = [1, 14, 13, 10];
  const second = [1, 14, 13, 10];

  assert.equal(compareScores(first, second), 0);
});


test("Mão mais fraca deve perder comparação", () => {
  const weaker = [1, 10, 9, 8];
  const stronger = [1, 14, 13, 12];

  assert.equal(compareScores(weaker, stronger), -1);
});


test("Sequência com 9 deve vencer sequência com 8", () => {
  const stronger = [4, 9];
  const weaker = [4, 8];

  assert.equal(compareScores(stronger, weaker), 1);
});


test("Sequência A-2-3-4-5 deve perder para 2-3-4-5-6", () => {
  const wheel = [4, 5];
  const sixHigh = [4, 6];

  assert.equal(compareScores(wheel, sixHigh), -1);
});
