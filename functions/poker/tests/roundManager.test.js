
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  STREETS,
  STREET_CARDS,
  validateGameState,
  getNextStreet,
  getCardsToDeal,
  getPlayersStillInHand,
  getPlayersWhoCanAct,
  settleStreetContributions,
  settleBettingContributions,
  dealStreetCards,
  prepareNextBettingRound,
  advanceStreet,
  finishHand
} = require("../roundManager");

const { createDeck } = require("../deck");

const {
  createGameState,
  syncFinancialState
} = require("../gameState");


/* =========================================================
   01. FIXTURES
========================================================= */

function createPlayers() {
  return [
    {
      uid: "player-1",
      name: "Player 1",
      seat: 0,
      chips: 1000,
      holeCards: [],
      bet: 0,
      totalContribution: 0,
      folded: false,
      allIn: false,
      sittingOut: false,
      acted: false,
      canRaise: true
    },
    {
      uid: "player-2",
      name: "Player 2",
      seat: 1,
      chips: 1000,
      holeCards: [],
      bet: 0,
      totalContribution: 0,
      folded: false,
      allIn: false,
      sittingOut: false,
      acted: false,
      canRaise: true
    }
  ];
}

function createHandState() {
  return {
    handId: "test-hand",
    status: "active",
    street: "preflop",
    dealer: "player-1",
    dealerSeat: 0,
    smallBlind: "player-1",
    smallBlindSeat: 0,
    bigBlind: "player-2",
    bigBlindSeat: 1,
    players: createPlayers(),
    communityCards: [],
    burnedCards: [],
    deck: createDeck(),
    pot: 0,
    currentBet: 0,
    bettingComplete: false,
    createdAt: Date.now()
  };
}

function createGame() {
  const gameState = createGameState(
    createHandState(),
    100,
    200
  );

  gameState.betting.bigBlindAmount = 200;

  syncFinancialState(gameState);

  return gameState;
}

function createCard(rank, suit) {
  return { rank, suit };
}


/* =========================================================
   02. CONSTANTES
========================================================= */

test("Deve disponibilizar todas as etapas da partida", () => {
  assert.deepEqual(STREETS, [
    "preflop",
    "flop",
    "turn",
    "river",
    "showdown",
    "finished"
  ]);
});

test("Deve definir corretamente a quantidade de cartas por etapa", () => {
  assert.deepEqual(STREET_CARDS, {
    preflop: 0,
    flop: 3,
    turn: 1,
    river: 1
  });
});


/* =========================================================
   03. VALIDAR ESTADO
========================================================= */

test("Deve aceitar um estado válido", () => {
  const gameState = createGame();

  assert.equal(validateGameState(gameState), true);
});

test("Deve rejeitar estado nulo", () => {
  assert.throws(
    () => validateGameState(null),
    /Estado da partida inválido/
  );
});

test("Deve rejeitar estado que não seja objeto", () => {
  assert.throws(
    () => validateGameState("invalid"),
    /Estado da partida inválido/
  );
});

test("Deve rejeitar estado em formato de array", () => {
  assert.throws(
    () => validateGameState([]),
    /Estado da partida inválido/
  );
});

test("Deve rejeitar etapa inválida", () => {
  const gameState = createGame();
  gameState.street = "invalid";

  assert.throws(
    () => validateGameState(gameState),
    /Etapa da partida inválida/
  );
});

test("Deve rejeitar lista de jogadores ausente", () => {
  const gameState = createGame();
  gameState.players = null;

  assert.throws(
    () => validateGameState(gameState),
    /Lista de jogadores inválida/
  );
});

test("Deve rejeitar menos de dois jogadores", () => {
  const gameState = createGame();
  gameState.players = [gameState.players[0]];

  assert.throws(
    () => validateGameState(gameState),
    /Lista de jogadores inválida/
  );
});

test("Deve rejeitar mais de seis jogadores", () => {
  const gameState = createGame();

  gameState.players = Array.from(
    { length: 7 },
    (_, index) => ({
      uid: `player-${index}`,
      seat: index,
      chips: 1000
    })
  );

  assert.throws(
    () => validateGameState(gameState),
    /Lista de jogadores inválida/
  );
});

test("Deve rejeitar baralho inválido", () => {
  const gameState = createGame();
  gameState.deck = null;

  assert.throws(
    () => validateGameState(gameState),
    /Baralho inválido/
  );
});

test("Deve rejeitar cartas comunitárias inválidas", () => {
  const gameState = createGame();
  gameState.communityCards = null;

  assert.throws(
    () => validateGameState(gameState),
    /Cartas comunitárias inválidas/
  );
});

test("Deve rejeitar cartas queimadas inválidas", () => {
  const gameState = createGame();
  gameState.burnedCards = null;

  assert.throws(
    () => validateGameState(gameState),
    /Cartas queimadas inválidas/
  );
});

test("Deve rejeitar estado financeiro ausente", () => {
  const gameState = createGame();
  gameState.betting = null;

  assert.throws(
    () => validateGameState(gameState),
    /Estado financeiro da partida ausente/
  );
});


/* =========================================================
   04. PRÓXIMA ETAPA
========================================================= */

test("Deve avançar do preflop para o flop", () => {
  assert.equal(getNextStreet("preflop"), "flop");
});

test("Deve avançar do flop para o turn", () => {
  assert.equal(getNextStreet("flop"), "turn");
});

test("Deve avançar do turn para o river", () => {
  assert.equal(getNextStreet("turn"), "river");
});

test("Deve avançar do river para o showdown", () => {
  assert.equal(getNextStreet("river"), "showdown");
});

test("Deve avançar do showdown para finished", () => {
  assert.equal(getNextStreet("showdown"), "finished");
});

test("Deve permanecer finished após finished", () => {
  assert.equal(getNextStreet("finished"), "finished");
});

test("Deve rejeitar etapa desconhecida", () => {
  assert.throws(
    () => getNextStreet("invalid"),
    /Etapa atual inválida/
  );
});


/* =========================================================
   05. CARTAS POR ETAPA
========================================================= */

test("Preflop não deve distribuir cartas comunitárias", () => {
  assert.equal(getCardsToDeal("preflop"), 0);
});

test("Flop deve distribuir três cartas", () => {
  assert.equal(getCardsToDeal("flop"), 3);
});

test("Turn deve distribuir uma carta", () => {
  assert.equal(getCardsToDeal("turn"), 1);
});

test("River deve distribuir uma carta", () => {
  assert.equal(getCardsToDeal("river"), 1);
});

test("Etapa desconhecida não deve distribuir cartas", () => {
  assert.equal(getCardsToDeal("invalid"), 0);
});


/* =========================================================
   06. JOGADORES NA MÃO
========================================================= */

test("Deve identificar jogadores que continuam na mão", () => {
  const players = createPlayers();

  assert.equal(getPlayersStillInHand(players).length, 2);
});

test("Não deve incluir jogadores que desistiram", () => {
  const players = createPlayers();
  players[0].folded = true;

  const result = getPlayersStillInHand(players);

  assert.equal(result.length, 1);
  assert.equal(result[0].uid, "player-2");
});

test("Não deve incluir jogadores sentados fora", () => {
  const players = createPlayers();
  players[0].sittingOut = true;

  assert.equal(getPlayersStillInHand(players).length, 1);
});

test("Deve retornar lista vazia quando todos desistiram", () => {
  const players = createPlayers();

  players.forEach(player => {
    player.folded = true;
  });

  assert.equal(getPlayersStillInHand(players).length, 0);
});


/* =========================================================
   07. JOGADORES QUE PODEM AGIR
========================================================= */

test("Deve identificar jogadores que podem agir", () => {
  const players = createPlayers();

  assert.equal(getPlayersWhoCanAct(players).length, 2);
});

test("Não deve incluir jogadores eliminados por fold", () => {
  const players = createPlayers();
  players[0].folded = true;

  assert.equal(getPlayersWhoCanAct(players).length, 1);
});

test("Não deve incluir jogadores all-in", () => {
  const players = createPlayers();
  players[0].allIn = true;

  assert.equal(getPlayersWhoCanAct(players).length, 1);
});

test("Não deve incluir jogadores sentados fora", () => {
  const players = createPlayers();
  players[0].sittingOut = true;

  assert.equal(getPlayersWhoCanAct(players).length, 1);
});

test("Não deve incluir jogadores sem fichas", () => {
  const players = createPlayers();
  players[0].chips = 0;

  assert.equal(getPlayersWhoCanAct(players).length, 1);
});


/* =========================================================
   08. LIQUIDAR CONTRIBUIÇÕES DOS JOGADORES
========================================================= */

test("Deve consolidar contribuição da rodada", () => {
  const players = createPlayers();

  players[0].bet = 100;
  players[0].totalContribution = 200;

  const result = settleStreetContributions(players);

  assert.equal(result[0].totalContribution, 300);
  assert.equal(result[0].bet, 0);
});

test("Deve preservar jogadores originais", () => {
  const players = createPlayers();

  players[0].bet = 100;

  const result = settleStreetContributions(players);

  assert.equal(players[0].bet, 100);
  assert.equal(result[0].bet, 0);
});

test("Deve redefinir estado de ação dos jogadores", () => {
  const players = createPlayers();

  players[0].acted = true;

  const result = settleStreetContributions(players);

  assert.equal(result[0].acted, false);
});

test("Deve rejeitar lista de jogadores inválida", () => {
  assert.throws(
    () => settleStreetContributions(null),
    /Lista de jogadores inválida/
  );
});

test("Deve rejeitar contribuição negativa", () => {
  const players = createPlayers();
  players[0].bet = -100;

  assert.throws(
    () => settleStreetContributions(players),
    /Contribuição de jogador inválida/
  );
});

test("Deve rejeitar contribuição não inteira", () => {
  const players = createPlayers();
  players[0].bet = 10.5;

  assert.throws(
    () => settleStreetContributions(players),
    /Contribuição de jogador inválida/
  );
});

test("Deve rejeitar contribuição acumulada acima do limite seguro", () => {
  const players = createPlayers();

  players[0].totalContribution = Number.MAX_SAFE_INTEGER;
  players[0].bet = 1;

  assert.throws(
    () => settleStreetContributions(players),
    /Contribuição acumulada excede o limite seguro/
  );
});


/* =========================================================
   09. LIQUIDAR CONTRIBUIÇÕES DO BETTING ENGINE
========================================================= */

test("Deve consolidar contribuições do Betting Engine", () => {
  const gameState = createGame();

  gameState.betting.players["player-1"].bet = 100;
  gameState.betting.players["player-1"].totalContribution = 200;

  const result = settleBettingContributions(gameState.betting);

  assert.equal(
    result.players["player-1"].totalContribution,
    300
  );

  assert.equal(result.players["player-1"].bet, 0);
});

test("Deve redefinir aposta atual", () => {
  const gameState = createGame();

  gameState.betting.currentBet = 200;

  const result = settleBettingContributions(gameState.betting);

  assert.equal(result.currentBet, 0);
});

test("Deve redefinir bring-in", () => {
  const gameState = createGame();

  gameState.betting.bringIn = 200;

  const result = settleBettingContributions(gameState.betting);

  assert.equal(result.bringIn, 0);
});

test("Deve restaurar minRaise para o Big Blind", () => {
  const gameState = createGame();

  const result = settleBettingContributions(gameState.betting);

  assert.equal(result.minRaise, 200);
});

test("Deve limpar turno atual", () => {
  const gameState = createGame();

  gameState.betting.currentTurnUid = "player-1";

  const result = settleBettingContributions(gameState.betting);

  assert.equal(result.currentTurnUid, null);
});

test("Deve rejeitar estado financeiro ausente", () => {
  assert.throws(
    () => settleBettingContributions(null),
    /Estado financeiro inválido/
  );
});

test("Deve rejeitar ausência do Big Blind original", () => {
  const gameState = createGame();

  delete gameState.betting.bigBlindAmount;

  assert.throws(
    () => settleBettingContributions(gameState.betting),
    /Valor original do Big Blind não encontrado/
  );
});

test("Deve rejeitar Big Blind inválido", () => {
  const gameState = createGame();

  gameState.betting.bigBlindAmount = 0;

  assert.throws(
    () => settleBettingContributions(gameState.betting),
    /Valor original do Big Blind não encontrado/
  );
});

test("Deve rejeitar contribuições negativas no Betting Engine", () => {
  const gameState = createGame();

  gameState.betting.players["player-1"].bet = -100;

  assert.throws(
    () => settleBettingContributions(gameState.betting),
    /Contribuição inválida para o jogador/
  );
});


/* =========================================================
   10. DISTRIBUIÇÃO DE CARTAS
========================================================= */

test("Deve distribuir três cartas no flop", () => {
  const deck = createDeck();

  const result = dealStreetCards(deck, "flop");

  assert.equal(result.cards.length, 3);
  assert.equal(result.burnedCards.length, 1);
  assert.equal(result.remainingDeck.length, 48);
});

test("Deve distribuir uma carta no turn", () => {
  const deck = createDeck();

  const result = dealStreetCards(deck, "turn");

  assert.equal(result.cards.length, 1);
  assert.equal(result.burnedCards.length, 1);
  assert.equal(result.remainingDeck.length, 50);
});

test("Deve distribuir uma carta no river", () => {
  const deck = createDeck();

  const result = dealStreetCards(deck, "river");

  assert.equal(result.cards.length, 1);
  assert.equal(result.burnedCards.length, 1);
  assert.equal(result.remainingDeck.length, 50);
});

test("Deve preservar cartas queimadas anteriores", () => {
  const deck = createDeck();

  const previousBurned = [
    createCard("A", "spades")
  ];

  const result = dealStreetCards(
    deck,
    "flop",
    previousBurned
  );

  assert.equal(result.burnedCards.length, 2);
  assert.deepEqual(result.burnedCards[0], previousBurned[0]);
});

test("Não deve distribuir cartas em etapa sem distribuição", () => {
  const deck = createDeck();

  const result = dealStreetCards(deck, "showdown");

  assert.equal(result.cards.length, 0);
  assert.equal(result.remainingDeck.length, 52);
});

test("Deve rejeitar baralho inválido", () => {
  assert.throws(
    () => dealStreetCards(null, "flop"),
    /Baralho inválido/
  );
});

test("Deve rejeitar cartas queimadas inválidas", () => {
  assert.throws(
    () => dealStreetCards(createDeck(), "flop", null),
    /Lista de cartas queimadas inválida/
  );
});

test("Deve rejeitar baralho insuficiente", () => {
  assert.throws(
    () => dealStreetCards(
      [createCard("A", "spades")],
      "flop"
    ),
    /Não existem cartas suficientes no baralho/
  );
});


/* =========================================================
   11. PREPARAR NOVA RODADA
========================================================= */

test("Deve preparar corretamente uma nova rodada", () => {
  const gameState = createGame();

  gameState.betting.players["player-1"].bet = 100;
  gameState.betting.players["player-1"].totalContribution = 200;

  gameState.betting.pot = Object.values(
    gameState.betting.players
  ).reduce((total, player) => {
    return total +
      Number(player.bet || 0) +
      Number(player.totalContribution || 0);
  }, 0);

  syncFinancialState(gameState);

  const result = prepareNextBettingRound(
    gameState,
    "flop"
  );

  assert.equal(result.street, "flop");
  assert.equal(result.betting.currentBet, 0);
  assert.equal(result.currentBet, 0);
  assert.equal(result.betting.bringIn, 0);
  assert.equal(result.betting.minRaise, 200);
  assert.equal(result.betting.players["player-1"].bet, 0);

  assert.equal(
    result.betting.players["player-1"].totalContribution,
    300
  );
});

test("Deve rejeitar próxima etapa inválida", () => {
  const gameState = createGame();

  assert.throws(
    () => prepareNextBettingRound(gameState, "invalid"),
    /Próxima etapa inválida/
  );
});

test("Deve marcar rodada completa quando apenas um jogador pode agir", () => {
  const gameState = createGame();

  gameState.betting.players["player-1"].allIn = true;
  gameState.betting.players["player-1"].chips = 0;

  syncFinancialState(gameState);

  const result = prepareNextBettingRound(
    gameState,
    "flop"
  );

  assert.equal(result.bettingComplete, true);
  assert.equal(result.betting.roundComplete, true);
  assert.equal(result.currentTurnUid, null);
});

test("Deve marcar showdown como rodada completa", () => {
  const gameState = createGame();

  const result = prepareNextBettingRound(
    gameState,
    "showdown"
  );

  assert.equal(result.bettingComplete, true);
  assert.equal(result.betting.roundComplete, true);
  assert.equal(result.currentTurnUid, null);
});


/* =========================================================
   12. AVANÇAR ETAPA
========================================================= */

test("Deve rejeitar avanço antes do fim das apostas", () => {
  const gameState = createGame();

  gameState.bettingComplete = false;

  assert.throws(
    () => advanceStreet(gameState),
    /A rodada de apostas ainda não terminou/
  );
});

test("Deve rejeitar avanço quando a mão já chegou ao showdown", () => {
  const gameState = createGame();

  gameState.street = "showdown";
  gameState.status = "showdown";
  gameState.bettingComplete = true;
  gameState.betting.roundComplete = true;

  assert.throws(
    () => advanceStreet(gameState),
    /A mão já chegou ao fim/
  );
});

test("Deve rejeitar avanço quando a mão já terminou", () => {
  const gameState = createGame();

  gameState.street = "finished";
  gameState.status = "finished";
  gameState.bettingComplete = true;
  gameState.betting.roundComplete = true;

  assert.throws(
    () => advanceStreet(gameState),
    /A mão já chegou ao fim/
  );
});

test("Deve rejeitar avanço sem jogadores na mão", () => {
  const gameState = createGame();

  gameState.players.forEach(player => {
    player.folded = true;
  });

  Object.values(gameState.betting.players).forEach(player => {
    player.folded = true;
  });

  gameState.bettingComplete = true;
  gameState.betting.roundComplete = true;

  assert.throws(
    () => advanceStreet(gameState),
    /Nenhum jogador permanece na mão/
  );
});

test("Deve avançar do preflop para o flop", () => {
  const gameState = createGame();

  gameState.bettingComplete = true;
  gameState.betting.roundComplete = true;

  const result = advanceStreet(gameState);

  assert.equal(result.street, "flop");
  assert.equal(result.communityCards.length, 3);
  assert.equal(result.burnedCards.length, 1);
});

test("Deve avançar do flop para o turn", () => {
  const gameState = createGame();

  gameState.street = "flop";
  gameState.communityCards = [
    createCard("2", "clubs"),
    createCard("3", "diamonds"),
    createCard("4", "hearts")
  ];
  gameState.bettingComplete = true;
  gameState.betting.roundComplete = true;

  const result = advanceStreet(gameState);

  assert.equal(result.street, "turn");
  assert.equal(result.communityCards.length, 4);
  assert.equal(result.burnedCards.length, 1);
});

test("Deve avançar do turn para o river", () => {
  const gameState = createGame();

  gameState.street = "turn";
  gameState.communityCards = [
    createCard("2", "clubs"),
    createCard("3", "diamonds"),
    createCard("4", "hearts"),
    createCard("5", "spades")
  ];
  gameState.bettingComplete = true;
  gameState.betting.roundComplete = true;

  const result = advanceStreet(gameState);

  assert.equal(result.street, "river");
  assert.equal(result.communityCards.length, 5);
  assert.equal(result.burnedCards.length, 1);
});

test("Deve avançar do river para showdown", () => {
  const gameState = createGame();

  gameState.street = "river";
  gameState.communityCards = [
    createCard("2", "clubs"),
    createCard("3", "diamonds"),
    createCard("4", "hearts"),
    createCard("5", "spades"),
    createCard("6", "clubs")
  ];
  gameState.bettingComplete = true;
  gameState.betting.roundComplete = true;

  const result = advanceStreet(gameState);

  assert.equal(result.street, "showdown");
  assert.equal(result.status, "showdown");
  assert.equal(result.bettingComplete, true);
});

test("Deve identificar vencedor quando todos os outros jogadores desistiram", () => {
  const gameState = createGame();

  gameState.players[1].folded = true;
  gameState.betting.players["player-2"].folded = true;

  gameState.bettingComplete = true;
  gameState.betting.roundComplete = true;

  const result = advanceStreet(gameState);

  assert.equal(result.street, "showdown");
  assert.equal(result.status, "showdown");
  assert.equal(result.result.type, "uncontested");
  assert.equal(result.result.winner, "player-1");
  assert.equal(result.result.payoutPending, true);
});


/* =========================================================
   13. FINALIZAR MÃO
========================================================= */

test("Deve rejeitar finalização antes do showdown", () => {
  const gameState = createGame();

  assert.throws(
    () => finishHand(gameState, {}),
    /A mão ainda não chegou ao showdown/
  );
});

test("Deve rejeitar resultado inválido", () => {
  const gameState = createGame();

  gameState.street = "showdown";
  gameState.status = "showdown";
  gameState.bettingComplete = true;
  gameState.betting.roundComplete = true;

  assert.throws(
    () => finishHand(gameState, null),
    /Resultado da mão inválido/
  );
});

test("Deve finalizar mão corretamente", () => {
  const gameState = createGame();

  gameState.street = "showdown";
  gameState.status = "showdown";
  gameState.bettingComplete = true;
  gameState.betting.roundComplete = true;

  const result = finishHand(
    gameState,
    {
      type: "showdown",
      winner: "player-1",
      payoutPending: true
    }
  );

  assert.equal(result.street, "finished");
  assert.equal(result.status, "finished");
  assert.equal(result.bettingComplete, true);
  assert.equal(result.currentTurnUid, null);
  assert.equal(result.betting.currentTurnUid, null);
});
