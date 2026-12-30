
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createHandState
} = require("../handState");

const {
  createGameState,
  syncFinancialState
} = require("../gameState");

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


/* =========================================================
   01. FIXTURES
========================================================= */

function createPlayers(count = 3) {
  return Array.from({ length: count }, (_, index) => ({
    uid: `player-${index + 1}`,
    name: `Player ${index + 1}`,
    seat: index,
    chips: 10000,
    sittingOut: false
  }));
}


function createGame(count = 3) {
  const handState = createHandState({
    players: createPlayers(count),
    handId: "test-hand"
  });

  const gameState = createGameState(
    handState,
    100,
    200
  );

  /*
   * Reproduz a configuração nominal do Big Blind
   * necessária para preparar as rodadas seguintes.
   */
  gameState.betting.bigBlindAmount = 200;

  return gameState;
}


function completeBettingRound(gameState) {
  gameState.betting.roundComplete = true;
  gameState.bettingComplete = true;

  gameState.betting.currentTurnUid = null;
  gameState.currentTurnUid = null;
  gameState.currentTurnSeat = null;

  return gameState;
}


function createCard(rank, suit = "hearts") {
  return { rank, suit };
}


function createBettingPlayer(overrides = {}) {
  return {
    uid: "player-1",
    seat: 0,
    chips: 900,
    bet: 100,
    totalContribution: 200,
    folded: false,
    allIn: false,
    sittingOut: false,
    acted: true,
    canRaise: true,
    ...overrides
  };
}


/* =========================================================
   02. CONFIGURAÇÃO DAS RODADAS
========================================================= */

test("Deve disponibilizar todas as etapas do Texas Hold'em", () => {
  assert.deepEqual(STREETS, [
    "preflop",
    "flop",
    "turn",
    "river",
    "showdown",
    "finished"
  ]);
});


test("Deve definir a quantidade correta de cartas por etapa", () => {
  assert.deepEqual(STREET_CARDS, {
    preflop: 0,
    flop: 3,
    turn: 1,
    river: 1
  });
});


test("Deve identificar a próxima etapa corretamente", () => {
  assert.equal(getNextStreet("preflop"), "flop");
  assert.equal(getNextStreet("flop"), "turn");
  assert.equal(getNextStreet("turn"), "river");
  assert.equal(getNextStreet("river"), "showdown");
});


test("Showdown deve avançar para finished", () => {
  assert.equal(getNextStreet("showdown"), "finished");
});


test("Finished deve permanecer finished", () => {
  assert.equal(getNextStreet("finished"), "finished");
});


test("Não deve aceitar etapa inexistente", () => {
  assert.throws(
    () => getNextStreet("invalid"),
    /Etapa atual inválida/
  );
});


test("Deve retornar zero cartas para etapas sem distribuição", () => {
  assert.equal(getCardsToDeal("preflop"), 0);
  assert.equal(getCardsToDeal("showdown"), 0);
  assert.equal(getCardsToDeal("finished"), 0);
});


test("Deve retornar a quantidade correta de cartas comunitárias", () => {
  assert.equal(getCardsToDeal("flop"), 3);
  assert.equal(getCardsToDeal("turn"), 1);
  assert.equal(getCardsToDeal("river"), 1);
});


/* =========================================================
   03. IDENTIFICAÇÃO DOS JOGADORES
========================================================= */

test("Deve identificar jogadores que continuam na mão", () => {
  const players = [
    { uid: "p1", folded: false, sittingOut: false },
    { uid: "p2", folded: true, sittingOut: false },
    { uid: "p3", folded: false, sittingOut: true },
    { uid: "p4", folded: false, sittingOut: false }
  ];

  const result = getPlayersStillInHand(players);

  assert.deepEqual(
    result.map(player => player.uid),
    ["p1", "p4"]
  );
});


test("Deve excluir jogadores que desistiram", () => {
  const players = [
    { uid: "p1", folded: true, sittingOut: false },
    { uid: "p2", folded: true, sittingOut: false }
  ];

  assert.equal(
    getPlayersStillInHand(players).length,
    0
  );
});


test("Deve identificar jogadores aptos a agir", () => {
  const players = [
    {
      uid: "p1",
      folded: false,
      allIn: false,
      sittingOut: false,
      chips: 500
    },
    {
      uid: "p2",
      folded: false,
      allIn: true,
      sittingOut: false,
      chips: 0
    },
    {
      uid: "p3",
      folded: true,
      allIn: false,
      sittingOut: false,
      chips: 500
    },
    {
      uid: "p4",
      folded: false,
      allIn: false,
      sittingOut: true,
      chips: 500
    }
  ];

  const result = getPlayersWhoCanAct(players);

  assert.deepEqual(
    result.map(player => player.uid),
    ["p1"]
  );
});


test("Não deve incluir jogador sem fichas entre os aptos a agir", () => {
  const players = [
    {
      uid: "p1",
      folded: false,
      allIn: false,
      sittingOut: false,
      chips: 0
    }
  ];

  assert.equal(getPlayersWhoCanAct(players).length, 0);
});


/* =========================================================
   04. CONSOLIDAÇÃO DAS CONTRIBUIÇÕES
========================================================= */

test("Deve consolidar contribuição individual", () => {
  const players = [
    {
      uid: "p1",
      bet: 100,
      totalContribution: 200,
      acted: true
    }
  ];

  const result = settleStreetContributions(players);

  assert.equal(result[0].totalContribution, 300);
  assert.equal(result[0].bet, 0);
  assert.equal(result[0].acted, false);
});


test("Não deve modificar os jogadores originais ao consolidar", () => {
  const players = [
    {
      uid: "p1",
      bet: 100,
      totalContribution: 200,
      acted: true
    }
  ];

  settleStreetContributions(players);

  assert.equal(players[0].bet, 100);
  assert.equal(players[0].totalContribution, 200);
  assert.equal(players[0].acted, true);
});


test("Deve rejeitar lista inválida na consolidação individual", () => {
  assert.throws(
    () => settleStreetContributions(null),
    /Lista de jogadores inválida/
  );
});


test("Deve rejeitar aposta negativa na consolidação", () => {
  assert.throws(
    () => settleStreetContributions([
      {
        bet: -100,
        totalContribution: 200
      }
    ]),
    /Contribuição de jogador inválida/
  );
});


test("Deve rejeitar contribuição acumulada acima do limite seguro", () => {
  assert.throws(
    () => settleStreetContributions([
      {
        bet: 1,
        totalContribution: Number.MAX_SAFE_INTEGER
      }
    ]),
    /Contribuição acumulada excede o limite seguro/
  );
});


test("Deve consolidar contribuições do Betting Engine", () => {
  const betting = {
    bigBlindAmount: 200,
    currentBet: 100,
    bringIn: 100,
    minRaise: 400,
    pot: 300,
    currentTurnUid: "player-1",
    roundComplete: true,
    players: {
      "player-1": createBettingPlayer()
    }
  };

  const result = settleBettingContributions(betting);

  assert.equal(
    result.players["player-1"].totalContribution,
    300
  );

  assert.equal(result.players["player-1"].bet, 0);
  assert.equal(result.players["player-1"].acted, false);
  assert.equal(result.currentBet, 0);
  assert.equal(result.bringIn, 0);
  assert.equal(result.minRaise, 200);
  assert.equal(result.currentTurnUid, null);
  assert.equal(result.roundComplete, false);
});


test("Não deve modificar o Betting Engine original", () => {
  const betting = {
    bigBlindAmount: 200,
    currentBet: 100,
    bringIn: 100,
    minRaise: 200,
    pot: 300,
    currentTurnUid: "player-1",
    roundComplete: true,
    players: {
      "player-1": createBettingPlayer()
    }
  };

  settleBettingContributions(betting);

  assert.equal(betting.players["player-1"].bet, 100);
  assert.equal(
    betting.players["player-1"].totalContribution,
    200
  );

  assert.equal(betting.currentBet, 100);
  assert.equal(betting.currentTurnUid, "player-1");
});


test("Deve rejeitar Betting Engine inválido", () => {
  assert.throws(
    () => settleBettingContributions(null),
    /Estado financeiro inválido/
  );
});


test("Deve rejeitar Big Blind ausente na consolidação", () => {
  assert.throws(
    () => settleBettingContributions({
      players: {}
    }),
    /Valor original do Big Blind não encontrado/
  );
});


test("Deve rejeitar contribuição inválida no Betting Engine", () => {
  assert.throws(
    () => settleBettingContributions({
      bigBlindAmount: 200,
      players: {
        "player-1": {
          bet: -10,
          totalContribution: 0
        }
      }
    }),
    /Contribuição inválida para o jogador player-1/
  );
});


/* =========================================================
   05. DISTRIBUIÇÃO DE CARTAS COMUNITÁRIAS
========================================================= */

test("Deve distribuir três cartas no flop", () => {
  const deck = Array.from(
    { length: 10 },
    (_, index) => createCard(String(index + 2))
  );

  const result = dealStreetCards(deck, "flop");

  assert.equal(result.cards.length, 3);
  assert.equal(result.burnedCards.length, 1);
  assert.equal(result.remainingDeck.length, 6);
});


test("Deve distribuir uma carta no turn", () => {
  const deck = Array.from(
    { length: 10 },
    (_, index) => createCard(String(index + 2))
  );

  const result = dealStreetCards(deck, "turn");

  assert.equal(result.cards.length, 1);
  assert.equal(result.burnedCards.length, 1);
  assert.equal(result.remainingDeck.length, 8);
});


test("Deve distribuir uma carta no river", () => {
  const deck = Array.from(
    { length: 10 },
    (_, index) => createCard(String(index + 2))
  );

  const result = dealStreetCards(deck, "river");

  assert.equal(result.cards.length, 1);
  assert.equal(result.burnedCards.length, 1);
  assert.equal(result.remainingDeck.length, 8);
});


test("Deve queimar a primeira carta antes de distribuir o flop", () => {
  const deck = [
    createCard("2"),
    createCard("3"),
    createCard("4"),
    createCard("5"),
    createCard("6")
  ];

  const result = dealStreetCards(deck, "flop");

  assert.deepEqual(result.burnedCards, [deck[0]]);

  assert.deepEqual(result.cards, [
    deck[1],
    deck[2],
    deck[3]
  ]);
});


test("Deve preservar cartas queimadas anteriormente", () => {
  const deck = [
    createCard("2"),
    createCard("3"),
    createCard("4")
  ];

  const previousBurned = [
    createCard("A", "spades")
  ];

  const result = dealStreetCards(
    deck,
    "turn",
    previousBurned
  );

  assert.equal(result.burnedCards.length, 2);
  assert.equal(result.burnedCards[0], previousBurned[0]);
  assert.equal(result.burnedCards[1], deck[0]);
});


test("Não deve distribuir cartas no pré-flop", () => {
  const deck = [
    createCard("2"),
    createCard("3")
  ];

  const result = dealStreetCards(deck, "preflop");

  assert.deepEqual(result.cards, []);
  assert.equal(result.remainingDeck.length, 2);
  assert.equal(result.burnedCards.length, 0);
});


test("Não deve modificar o baralho original ao distribuir cartas", () => {
  const deck = [
    createCard("2"),
    createCard("3"),
    createCard("4"),
    createCard("5")
  ];

  const original = [...deck];

  dealStreetCards(deck, "flop");

  assert.deepEqual(deck, original);
});


test("Deve rejeitar baralho inválido", () => {
  assert.throws(
    () => dealStreetCards(null, "flop"),
    /Baralho inválido/
  );
});


test("Deve rejeitar lista inválida de cartas queimadas", () => {
  assert.throws(
    () => dealStreetCards([], "flop", null),
    /Lista de cartas queimadas inválida/
  );
});


test("Deve rejeitar baralho insuficiente para o flop", () => {
  assert.throws(
    () => dealStreetCards([
      createCard("2"),
      createCard("3"),
      createCard("4")
    ], "flop"),
    /Não existem cartas suficientes no baralho/
  );
});


/* =========================================================
   06. PREPARAÇÃO DA NOVA RODADA
========================================================= */

test("Deve preparar corretamente uma nova rodada", () => {
  const gameState = createGame();

  gameState.betting.players["player-1"].bet = 100;
  gameState.betting.players["player-1"].totalContribution = 200;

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


test("Não deve modificar o estado original ao preparar nova rodada", () => {
  const gameState = createGame();

  const originalStreet = gameState.street;

  prepareNextBettingRound(gameState, "flop");

  assert.equal(gameState.street, originalStreet);
});


test("Deve rejeitar etapa inválida na preparação", () => {
  const gameState = createGame();

  assert.throws(
    () => prepareNextBettingRound(gameState, "invalid"),
    /Próxima etapa inválida/
  );
});


test("Showdown não deve criar nova rodada de apostas", () => {
  const gameState = createGame();

  const result = prepareNextBettingRound(
    gameState,
    "showdown"
  );

  assert.equal(result.street, "showdown");
  assert.equal(result.bettingComplete, true);
  assert.equal(result.betting.roundComplete, true);
  assert.equal(result.currentTurnUid, null);
  assert.equal(result.currentTurnSeat, null);
  assert.equal(result.betting.currentTurnUid, null);
});


test("Com no máximo um jogador apto, não deve atribuir novo turno", () => {
  const gameState = createGame();

  gameState.betting.players["player-2"].allIn = true;
  gameState.betting.players["player-2"].chips = 0;

  gameState.betting.players["player-3"].allIn = true;
  gameState.betting.players["player-3"].chips = 0;

  syncFinancialState(gameState);

  const result = prepareNextBettingRound(
    gameState,
    "flop"
  );

  assert.equal(result.bettingComplete, true);
  assert.equal(result.betting.roundComplete, true);
  assert.equal(result.currentTurnUid, null);
});


/* =========================================================
   07. AVANÇO DAS ETAPAS
========================================================= */

test("Deve avançar do pré-flop para o flop", () => {
  const gameState = completeBettingRound(createGame());

  const result = advanceStreet(gameState);

  assert.equal(result.street, "flop");
  assert.equal(result.status, "active");
  assert.equal(result.communityCards.length, 3);
  assert.equal(result.burnedCards.length, 1);
});


test("Deve avançar do flop para o turn", () => {
  const gameState = completeBettingRound(createGame());

  gameState.street = "flop";
  gameState.communityCards = [
    createCard("2"),
    createCard("3"),
    createCard("4")
  ];

  const result = advanceStreet(gameState);

  assert.equal(result.street, "turn");
  assert.equal(result.communityCards.length, 4);
  assert.equal(result.burnedCards.length, 1);
});


test("Deve avançar do turn para o river", () => {
  const gameState = completeBettingRound(createGame());

  gameState.street = "turn";
  gameState.communityCards = [
    createCard("2"),
    createCard("3"),
    createCard("4"),
    createCard("5")
  ];

  const result = advanceStreet(gameState);

  assert.equal(result.street, "river");
  assert.equal(result.communityCards.length, 5);
  assert.equal(result.burnedCards.length, 1);
});


test("Deve avançar do river para o showdown", () => {
  const gameState = completeBettingRound(createGame());

  gameState.street = "river";
  gameState.communityCards = [
    createCard("2"),
    createCard("3"),
    createCard("4"),
    createCard("5"),
    createCard("6")
  ];

  const result = advanceStreet(gameState);

  assert.equal(result.street, "showdown");
  assert.equal(result.status, "showdown");
  assert.equal(result.bettingComplete, true);
  assert.equal(result.currentTurnUid, null);
  assert.equal(result.communityCards.length, 5);
});


test("Não deve avançar enquanto a rodada de apostas estiver incompleta", () => {
  const gameState = createGame();

  assert.throws(
    () => advanceStreet(gameState),
    /A rodada de apostas ainda não terminou/
  );
});


test("Não deve avançar depois do showdown", () => {
  const gameState = completeBettingRound(createGame());

  gameState.street = "showdown";
  gameState.status = "showdown";

  assert.throws(
    () => advanceStreet(gameState),
    /A mão já chegou ao fim/
  );
});


test("Não deve avançar depois de finished", () => {
  const gameState = completeBettingRound(createGame());

  gameState.street = "finished";
  gameState.status = "finished";

  assert.throws(
    () => advanceStreet(gameState),
    /A mão já chegou ao fim/
  );
});


test("Deve rejeitar avanço sem jogadores restantes", () => {
  const gameState = completeBettingRound(createGame());

  for (const player of Object.values(gameState.betting.players)) {
    player.folded = true;
  }

  syncFinancialState(gameState);

  assert.throws(
    () => advanceStreet(gameState),
    /Nenhum jogador permanece na mão/
  );
});


/* =========================================================
   08. VITÓRIA POR DESISTÊNCIA
========================================================= */

test("Deve encerrar a mão quando resta apenas um jogador", () => {
  const gameState = completeBettingRound(createGame());

  gameState.betting.players["player-2"].folded = true;
  gameState.betting.players["player-3"].folded = true;

  syncFinancialState(gameState);

  const result = advanceStreet(gameState);

  assert.equal(result.street, "showdown");
  assert.equal(result.status, "showdown");

  assert.deepEqual(result.result, {
    type: "uncontested",
    winner: "player-1",
    pot: result.betting.pot,
    payoutPending: true
  });
});


/* =========================================================
   09. ALL-IN
========================================================= */

test("Deve avançar a rodada sem solicitar ação a jogadores em all-in", () => {
  const gameState = completeBettingRound(createGame());

  for (const player of Object.values(gameState.betting.players)) {
    player.allIn = true;
    player.chips = 0;
  }

  syncFinancialState(gameState);

  const result = advanceStreet(gameState);

  assert.equal(result.street, "flop");
  assert.equal(result.communityCards.length, 3);
  assert.equal(result.bettingComplete, true);
  assert.equal(result.currentTurnUid, null);
});


/* =========================================================
   10. FINALIZAÇÃO DA MÃO
========================================================= */

test("Deve finalizar uma mão em showdown", () => {
  const gameState = completeBettingRound(createGame());

  gameState.street = "showdown";
  gameState.status = "showdown";

  const result = finishHand(gameState, {
    type: "showdown",
    winners: ["player-1"]
  });

  assert.equal(result.street, "finished");
  assert.equal(result.status, "finished");
  assert.equal(result.bettingComplete, true);
  assert.equal(result.betting.roundComplete, true);
  assert.equal(result.currentTurnUid, null);
  assert.deepEqual(result.result.winners, ["player-1"]);
});


test("Não deve modificar o estado original ao finalizar a mão", () => {
  const gameState = completeBettingRound(createGame());

  gameState.street = "showdown";
  gameState.status = "showdown";

  finishHand(gameState, {
    type: "showdown",
    winners: ["player-1"]
  });

  assert.equal(gameState.street, "showdown");
  assert.equal(gameState.status, "showdown");
});


test("Não deve finalizar mão antes do showdown", () => {
  const gameState = createGame();

  assert.throws(
    () => finishHand(gameState, {
      type: "showdown"
    }),
    /A mão ainda não chegou ao showdown/
  );
});


test("Não deve finalizar com resultado ausente", () => {
  const gameState = completeBettingRound(createGame());

  gameState.street = "showdown";
  gameState.status = "showdown";

  assert.throws(
    () => finishHand(gameState, null),
    /Resultado da mão inválido/
  );
});


/* =========================================================
   11. VALIDAÇÃO DO ESTADO
========================================================= */

test("Deve validar estado geral consistente", () => {
  const gameState = createGame();

  assert.equal(validateGameState(gameState), true);
});


test("Deve rejeitar estado nulo", () => {
  assert.throws(
    () => validateGameState(null),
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


test("Deve rejeitar quantidade inválida de jogadores", () => {
  const gameState = createGame();

  gameState.players = [];

  assert.throws(
    () => validateGameState(gameState),
    /Lista de jogadores inválida/
  );
});


test("Deve rejeitar baralho ausente", () => {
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


test("Deve rejeitar motor de apostas ausente", () => {
  const gameState = createGame();

  gameState.betting = null;

  assert.throws(
    () => validateGameState(gameState),
    /Estado financeiro da partida ausente/
  );
});
