
/* =========================================================
   ROYAL FLUSH — HAND STATE
   Inicialização de uma mão de Texas Hold'em
   Executado exclusivamente no servidor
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


/* =========================================================
   01. VALIDAR JOGADORES INICIAIS
========================================================= */

function validateStartingPlayers(players) {
  if (!Array.isArray(players)) {
    throw new Error("Lista de jogadores inválida.");
  }

  // Jogadores sentados fora não participam desta mão.
  const eligiblePlayers = players.filter(
    player => player && player.sittingOut !== true
  );

  if (eligiblePlayers.length < 2) {
    throw new Error(
      "São necessários pelo menos dois jogadores ativos."
    );
  }

  if (eligiblePlayers.length > 6) {
    throw new Error(
      "Uma mesa aceita no máximo seis jogadores."
    );
  }

  const ordered = validatePlayers(eligiblePlayers);

  for (const player of ordered) {
    if (
      !Number.isSafeInteger(player.chips) ||
      player.chips <= 0
    ) {
      throw new Error(
        `Saldo inválido ou insuficiente para o jogador ${player.uid}.`
      );
    }
  }

  return ordered;
}


/* =========================================================
   02. CRIAR ESTADO INDIVIDUAL DO JOGADOR
========================================================= */

function createPlayerState(player) {
  if (
    !player ||
    typeof player !== "object" ||
    typeof player.uid !== "string"
  ) {
    throw new Error("Dados do jogador inválidos.");
  }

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
    sittingOut: false,
    acted: false,
    canRaise: true
  };
}


/* =========================================================
   03. DETERMINAR ORDEM DE DISTRIBUIÇÃO
========================================================= */

function getDealOrder(players, dealerSeat) {
  const ordered = validatePlayers(players);

  const firstPlayer = getNextPlayer(
    ordered,
    dealerSeat
  );

  if (!firstPlayer) {
    throw new Error(
      "Não foi possível determinar a ordem de distribuição."
    );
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

  if (result.length !== ordered.length) {
    throw new Error(
      "Ordem de distribuição inconsistente."
    );
  }

  return result;
}


/* =========================================================
   04. DISTRIBUIR CARTAS PRIVADAS
========================================================= */

function dealPrivateCards(players, deck, dealerSeat) {
  if (
    !Array.isArray(players) ||
    players.length < 2 ||
    players.length > 6
  ) {
    throw new Error(
      "Quantidade inválida de jogadores para distribuição."
    );
  }

  if (!Array.isArray(deck) || deck.length < players.length * 2) {
    throw new Error("Baralho insuficiente para distribuição.");
  }

  const activePlayers = players.filter(
    player => player.sittingOut !== true
  );

  if (activePlayers.length !== players.length) {
    throw new Error(
      "Jogadores sentados fora não podem receber cartas."
    );
  }

  const dealOrder = getDealOrder(
    activePlayers,
    dealerSeat
  );

  const playerCards = new Map(
    activePlayers.map(player => [player.uid, []])
  );

  let remainingDeck = [...deck];

  // Duas rodadas de distribuição.
  for (let round = 0; round < 2; round++) {
    for (const player of dealOrder) {
      const result = drawCards(
        remainingDeck,
        1
      );

      if (
        !Array.isArray(result.cards) ||
        result.cards.length !== 1
      ) {
        throw new Error(
          "Falha na distribuição de cartas privadas."
        );
      }

      playerCards.get(player.uid).push(
        result.cards[0]
      );

      remainingDeck = result.remainingDeck;
    }
  }

  const updatedPlayers = activePlayers.map(player => ({
    ...player,
    holeCards: playerCards.get(player.uid)
  }));

  return {
    players: updatedPlayers,
    deck: remainingDeck
  };
}


/* =========================================================
   05. CRIAR NOVA MÃO
========================================================= */

function createHandState({
  players,
  previousDealerSeat = null,
  handId
}) {
  if (
    typeof handId !== "string" ||
    !handId.trim()
  ) {
    throw new Error(
      "Identificador da mão inválido."
    );
  }

  const startingPlayers = validateStartingPlayers(
    players
  );

  const positions = calculatePositions(
    startingPlayers,
    previousDealerSeat
  );

  const deck = shuffleDeck(
    createDeck()
  );

  const playerStates = startingPlayers.map(
    createPlayerState
  );

  const dealt = dealPrivateCards(
    playerStates,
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


/* =========================================================
   06. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateStartingPlayers,
  createPlayerState,
  getDealOrder,
  dealPrivateCards,
  createHandState
};
