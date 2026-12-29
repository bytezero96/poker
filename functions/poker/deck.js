
/* =========================================================
   ROYAL FLUSH — POKER DECK
   Baralho e embaralhamento criptográfico
   Executado exclusivamente no servidor
========================================================= */

const crypto = require("node:crypto");


/* =========================================================
   01. CONFIGURAÇÃO DO BARALHO
========================================================= */

const SUITS = [
  "clubs",
  "diamonds",
  "hearts",
  "spades"
];

const RANKS = [
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
  "A"
];


/* =========================================================
   02. CRIAR BARALHO DE 52 CARTAS
========================================================= */

function createDeck() {
  const deck = [];

  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        suit,
        rank
      });
    }
  }

  return deck;
}


/* =========================================================
   03. EMBARALHAMENTO CRIPTOGRÁFICO
========================================================= */

function shuffleDeck(deck) {
  if (!Array.isArray(deck) || deck.length !== 52) {
    throw new Error("Baralho inválido.");
  }

  const shuffled = [...deck];

  // Fisher-Yates usando números aleatórios seguros.
  for (let i = shuffled.length - 1; i > 0; i--) {
    const randomBytes = crypto.randomBytes(4);

    const randomNumber = randomBytes.readUInt32BE(0);

    const j = Math.floor(
      (randomNumber / 0x100000000) * (i + 1)
    );

    [shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i]
    ];
  }

  return shuffled;
}


/* =========================================================
   04. COMPRAR CARTAS
========================================================= */

function drawCards(deck, count = 1) {
  if (!Array.isArray(deck)) {
    throw new Error("Baralho inválido.");
  }

  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > deck.length
  ) {
    throw new Error("Quantidade de cartas inválida.");
  }

  const remainingDeck = [...deck];

  const cards = remainingDeck.splice(0, count);

  return {
    cards,
    remainingDeck
  };
}


/* =========================================================
   05. EXPORTAÇÕES
========================================================= */

module.exports = {
  SUITS,
  RANKS,
  createDeck,
  shuffleDeck,
  drawCards
};
