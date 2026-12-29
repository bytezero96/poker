
/* =========================================================
   ROYAL FLUSH — HAND STATE
   Inicialização de uma mão de Texas Hold'em
========================================================= */

const {
  createDeck,
  shuffleDeck,
  drawCards
} = require("./deck");

const {
  validatePlayers,
  calculatePositions,
  getNextPlayer
} = require("./tablePositions");

function validateStartingPlayers(players) {
  const ordered = validatePlayers(players);

  for (const player of ordered) {
    if (
      !Number.isSafeInteger(player.chips) ||
      player.chips < 0
    ) {
      throw new Error(
        `Saldo inválido para o jogador ${player.uid}.`
      );
    }

    if (player.chips === 0) {
      throw new Error(
        `O jogador ${player.uid} não possui fichas para participar.`
      );
    }
  }

  return ordered;
}

function createPlayerState(player) {
  return {
    uid: player.uid,
    name: player.name || "Jogador",
    seat: player.seat,

    chips: player.chips,

    holeCards: [],

    bet: 0,
    totalContribution: 0,

    folded: false,
    allIn: false,
    acted: false,
    sittingOut: false
  };
}

function getDealOrder(players, dealerSeat) {
  const ordered = validatePlayers(players);

  const firstPlayer = getNextPlayer(
    ordered,
    dealerSeat
  );

  if (!firstPlayer) {
    throw new Error("Não foi possível determinar a ordem de distribuição.");
  }

  const result = [];
  let current = firstPlayer;

  for (let i = 0; i < ordered.length; i++) {
    result.push(current);

    current = getNextPlayer(
      ordered,
      current.seat
    );
  }

  return result;
}

function dealPrivateCards(players, deck, dealerSeat) {
  const dealOrder = getDealOrder(players, dealerSeat);

  const playerCards = new Map(
    players.map(player => [player.uid, []])
  );

  let remainingDeck = [...deck];

  // Duas rodadas de distribuição.
  for (let round = 0; round < 2; round++) {
    for (const player of dealOrder) {
      const result = drawCards(remainingDeck, 1);

      playerCards.get(player.uid).push(result.cards[0]);

      remainingDeck = result.remainingDeck;
    }
  }

  const updatedPlayers = players.map(player => ({
    ...player,
    holeCards: playerCards.get(player.uid)
  }));

  return {
    players: updatedPlayers,
    deck: remainingDeck
  };
}

function createHandState({
  players,
  previousDealerSeat = null,
  handId
}) {
  if (
    typeof handId !== "string" ||
    !handId.trim()
  ) {
    throw new Error("Identificador da mão inválido.");
  }

  const startingPlayers = validateStartingPlayers(players);

  const positions = calculatePositions(
    startingPlayers,
    previousDealerSeat
  );

  const deck = shuffleDeck(createDeck());

  const dealt = dealPrivateCards(
    startingPlayers.map(createPlayerState),
    deck,
    positions.dealerSeat
  );

  return {
    handId,

    status: "active",
    street: "preflop",

    dealer: positions.dealer,
    dealerSeat: positions.dealerSeat,

    smallBlind: positions.smallBlind,
    smallBlindSeat: positions.smallBlindSeat,

    bigBlind: positions.bigBlind,
    bigBlindSeat: positions.bigBlindSeat,

    players: dealt.players,

    communityCards: [],
    burnedCards: [],

    deck: dealt.deck,

    pot: 0,
    currentBet: 0,

    bettingComplete: false,

    createdAt: Date.now()
  };
}

module.exports = {
  validateStartingPlayers,
  createPlayerState,
  getDealOrder,
  dealPrivateCards,
  createHandState
};
