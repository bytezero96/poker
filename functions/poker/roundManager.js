
/* =========================================================
   ROYAL FLUSH — ROUND MANAGER
   Controle das etapas de uma mão de Texas Hold'em
   Pré-flop | Flop | Turn | River | Showdown
========================================================= */

const { drawCards } = require("./deck");

const STREETS = [
  "preflop",
  "flop",
  "turn",
  "river",
  "showdown",
  "finished"
];

const STREET_CARDS = {
  preflop: 0,
  flop: 3,
  turn: 1,
  river: 1
};

function validateGameState(gameState) {
  if (!gameState || typeof gameState !== "object") {
    throw new Error("Estado da partida inválido.");
  }

  if (!STREETS.includes(gameState.street)) {
    throw new Error("Etapa da partida inválida.");
  }

  if (!Array.isArray(gameState.players) || gameState.players.length < 2) {
    throw new Error("Lista de jogadores inválida.");
  }

  if (!Array.isArray(gameState.deck)) {
    throw new Error("Baralho inválido.");
  }

  if (!Array.isArray(gameState.communityCards)) {
    throw new Error("Cartas comunitárias inválidas.");
  }

  return true;
}

function getNextStreet(currentStreet) {
  const currentIndex = STREETS.indexOf(currentStreet);

  if (currentIndex === -1) {
    throw new Error("Etapa atual inválida.");
  }

  if (currentStreet === "finished") {
    return "finished";
  }

  return STREETS[currentIndex + 1];
}

function getCardsToDeal(street) {
  if (!Object.prototype.hasOwnProperty.call(STREET_CARDS, street)) {
    return 0;
  }

  return STREET_CARDS[street];
}

function getPlayersStillInHand(players) {
  return players.filter(player => player.folded !== true);
}

function getPlayersWhoCanAct(players) {
  return players.filter(player => {
    return player.folded !== true &&
      player.allIn !== true &&
      player.sittingOut !== true;
  });
}

function settleStreetContributions(players) {
  return players.map(player => {
    const currentBet = Number(player.bet || 0);
    const previousContribution = Number(
      player.totalContribution || 0
    );

    if (
      !Number.isSafeInteger(currentBet) ||
      currentBet < 0 ||
      !Number.isSafeInteger(previousContribution) ||
      previousContribution < 0
    ) {
      throw new Error("Contribuição de jogador inválida.");
    }

    return {
      ...player,
      totalContribution: previousContribution + currentBet,
      bet: 0,
      acted: false
    };
  });
}

function dealStreetCards(deck, street, burnedCards = []) {
  const cardsToDeal = getCardsToDeal(street);

  if (cardsToDeal === 0) {
    return {
      cards: [],
      remainingDeck: [...deck],
      burnedCards: [...burnedCards]
    };
  }

  const totalToDraw = cardsToDeal + 1;

  if (deck.length < totalToDraw) {
    throw new Error("Não existem cartas suficientes no baralho.");
  }

  const result = drawCards(deck, totalToDraw);

  const newBurnedCards = [
    ...burnedCards,
    result.cards[0]
  ];

  return {
    cards: result.cards.slice(1),
    remainingDeck: result.remainingDeck,
    burnedCards: newBurnedCards
  };
}

function advanceStreet(gameState) {
  validateGameState(gameState);

  if (gameState.street === "showdown" ||
      gameState.street === "finished") {
    throw new Error("A mão já chegou ao fim.");
  }

  if (gameState.bettingComplete !== true) {
    throw new Error("A rodada de apostas ainda não terminou.");
  }

  const playersInHand = getPlayersStillInHand(gameState.players);

  if (playersInHand.length === 0) {
    throw new Error("Nenhum jogador permanece na mão.");
  }

  /*
   * Se todos os adversários desistiram,
   * a mão termina sem precisar distribuir
   * as cartas comunitárias restantes.
   */
  if (playersInHand.length === 1) {
    const players = settleStreetContributions(gameState.players);

    return {
      ...gameState,
      players,
      street: "finished",
      bettingComplete: true,
      result: {
        type: "uncontested",
        winner: playersInHand[0].uid
      }
    };
  }

  const nextStreet = getNextStreet(gameState.street);

  /*
   * Antes do showdown, registra as apostas
   * da etapa atual no total contribuído.
   */
  const players = settleStreetContributions(gameState.players);

  if (nextStreet === "showdown") {
    return {
      ...gameState,
      players,
      street: "showdown",
      bettingComplete: true
    };
  }

  const burnedCards = Array.isArray(gameState.burnedCards)
    ? gameState.burnedCards
    : [];

  const dealResult = dealStreetCards(
    gameState.deck,
    nextStreet,
    burnedCards
  );

  return {
    ...gameState,
    players,
    deck: dealResult.remainingDeck,
    communityCards: [
      ...gameState.communityCards,
      ...dealResult.cards
    ],
    burnedCards: dealResult.burnedCards,
    street: nextStreet,
    bettingComplete: getPlayersWhoCanAct(players).length <= 1
  };
}

function finishHand(gameState, result) {
  validateGameState(gameState);

  if (gameState.street !== "showdown") {
    throw new Error("A mão ainda não chegou ao showdown.");
  }

  if (!result || typeof result !== "object") {
    throw new Error("Resultado da mão inválido.");
  }

  return {
    ...gameState,
    street: "finished",
    bettingComplete: true,
    result
  };
}

module.exports = {
  STREETS,
  STREET_CARDS,
  validateGameState,
  getNextStreet,
  getCardsToDeal,
  getPlayersStillInHand,
  getPlayersWhoCanAct,
  settleStreetContributions,
  dealStreetCards,
  advanceStreet,
  finishHand
};
