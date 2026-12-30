
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validatePlayers,
  canPlayerAct,
  getPlayersInHand,
  getNextActor,
  getFirstActor,
  getActionOrder,
  getPendingActors,
  isTurnRoundComplete,
  advanceTurn,
  assignFirstTurn,
  syncTurnWithBetting
} = require("../turnManager");


/* =========================================================
   01. FIXTURES
========================================================= */

function createPlayer(uid, seat, overrides = {}) {
  return {
    uid,
    seat,
    chips: 1000,
    bet: 0,
    totalContribution: 0,
    folded: false,
    allIn: false,
    sittingOut: false,
    acted: false,
    ...overrides
  };
}

function createGameState(overrides = {}) {
  const players = [
    createPlayer("player1", 0),
    createPlayer("player2", 1),
    createPlayer("player3", 2)
  ];

  const bettingPlayers = players.map(player => ({ ...player }));

  return {
    players,
    dealerSeat: 0,
    smallBlindSeat: 1,
    bigBlindSeat: 2,
    street: "preflop",
    status: "active",
    currentTurnUid: "player1",
    currentTurnSeat: 0,
    bettingComplete: false,
    betting: {
      players: bettingPlayers,
      currentBet: 0,
      bringIn: 0,
      pot: 0,
      roundComplete: false
    },
    ...overrides
  };
}


/* =========================================================
   02. VALIDAR JOGADORES
========================================================= */

test("Deve aceitar uma lista válida de jogadores", () => {
  const players = [
    createPlayer("player1", 0),
    createPlayer("player2", 1)
  ];

  assert.doesNotThrow(() => validatePlayers(players));
});

test("Deve ordenar os jogadores pelos assentos", () => {
  const players = [
    createPlayer("player3", 3),
    createPlayer("player1", 0),
    createPlayer("player2", 1)
  ];

  const result = validatePlayers(players);

  assert.deepEqual(
    result.map(player => player.seat),
    [0, 1, 3]
  );
});

test("Deve rejeitar menos de dois jogadores", () => {
  assert.throws(() => {
    validatePlayers([
      createPlayer("player1", 0)
    ]);
  });
});

test("Deve rejeitar mais de seis jogadores", () => {
  const players = Array.from({ length: 7 }, (_, index) =>
    createPlayer(`player${index + 1}`, index)
  );

  assert.throws(() => validatePlayers(players));
});

test("Deve rejeitar UID duplicado", () => {
  const players = [
    createPlayer("player1", 0),
    createPlayer("player1", 1)
  ];

  assert.throws(() => validatePlayers(players));
});

test("Deve rejeitar assentos duplicados", () => {
  const players = [
    createPlayer("player1", 0),
    createPlayer("player2", 0)
  ];

  assert.throws(() => validatePlayers(players));
});

test("Deve rejeitar assento fora do intervalo permitido", () => {
  const players = [
    createPlayer("player1", 0),
    createPlayer("player2", 6)
  ];

  assert.throws(() => validatePlayers(players));
});

test("Deve rejeitar UID vazio", () => {
  const players = [
    createPlayer("", 0),
    createPlayer("player2", 1)
  ];

  assert.throws(() => validatePlayers(players));
});


/* =========================================================
   03. VERIFICAR QUEM PODE AGIR
========================================================= */

test("Jogador ativo com fichas deve poder agir", () => {
  assert.equal(
    canPlayerAct(createPlayer("player1", 0)),
    true
  );
});

test("Jogador eliminado da mão não pode agir", () => {
  assert.equal(
    canPlayerAct(createPlayer("player1", 0, {
      folded: true
    })),
    false
  );
});

test("Jogador all-in não pode agir novamente", () => {
  assert.equal(
    canPlayerAct(createPlayer("player1", 0, {
      allIn: true,
      chips: 0
    })),
    false
  );
});

test("Jogador sentado fora não pode agir", () => {
  assert.equal(
    canPlayerAct(createPlayer("player1", 0, {
      sittingOut: true
    })),
    false
  );
});

test("Jogador sem fichas não pode agir", () => {
  assert.equal(
    canPlayerAct(createPlayer("player1", 0, {
      chips: 0
    })),
    false
  );
});


/* =========================================================
   04. JOGADORES AINDA NA MÃO
========================================================= */

test("Deve excluir jogadores que desistiram", () => {
  const players = [
    createPlayer("player1", 0),
    createPlayer("player2", 1, { folded: true }),
    createPlayer("player3", 2)
  ];

  const result = getPlayersInHand(players);

  assert.deepEqual(
    result.map(player => player.uid),
    ["player1", "player3"]
  );
});

test("Deve excluir jogadores sentados fora", () => {
  const players = [
    createPlayer("player1", 0),
    createPlayer("player2", 1, { sittingOut: true }),
    createPlayer("player3", 2)
  ];

  const result = getPlayersInHand(players);

  assert.deepEqual(
    result.map(player => player.uid),
    ["player1", "player3"]
  );
});

test("Jogador all-in continua na mão", () => {
  const players = [
    createPlayer("player1", 0, {
      allIn: true,
      chips: 0
    }),
    createPlayer("player2", 1)
  ];

  const result = getPlayersInHand(players);

  assert.equal(result.length, 2);
});


/* =========================================================
   05. PRÓXIMO JOGADOR
========================================================= */

test("Deve encontrar o próximo jogador pela ordem dos assentos", () => {
  const players = [
    createPlayer("player1", 0),
    createPlayer("player2", 1),
    createPlayer("player3", 2)
  ];

  const result = getNextActor(players, 0);

  assert.equal(result.uid, "player2");
});

test("Deve continuar a busca depois do último assento", () => {
  const players = [
    createPlayer("player1", 0),
    createPlayer("player2", 1),
    createPlayer("player3", 5)
  ];

  const result = getNextActor(players, 5);

  assert.equal(result.uid, "player1");
});

test("Deve ignorar jogador que não pode agir", () => {
  const players = [
    createPlayer("player1", 0),
    createPlayer("player2", 1, { folded: true }),
    createPlayer("player3", 2)
  ];

  const result = getNextActor(players, 0);

  assert.equal(result.uid, "player3");
});

test("Deve retornar null quando nenhum jogador pode agir", () => {
  const players = [
    createPlayer("player1", 0, { folded: true }),
    createPlayer("player2", 1, {
      allIn: true,
      chips: 0
    })
  ];

  assert.equal(getNextActor(players, 0), null);
});


/* =========================================================
   06. PRIMEIRO A AGIR
========================================================= */

test("Heads-up: dealer deve agir primeiro no pré-flop", () => {
  const gameState = createGameState({
    players: [
      createPlayer("player1", 0),
      createPlayer("player2", 1)
    ],
    dealerSeat: 0,
    bigBlindSeat: 1,
    street: "preflop"
  });

  const result = getFirstActor(gameState);

  assert.equal(result.uid, "player1");
});

test("Três ou mais jogadores: primeiro a agir após o big blind", () => {
  const gameState = createGameState({
    dealerSeat: 0,
    bigBlindSeat: 2,
    street: "preflop"
  });

  const result = getFirstActor(gameState);

  assert.equal(result.uid, "player1");
});

test("Pós-flop: primeiro a agir após o dealer", () => {
  const gameState = createGameState({
    dealerSeat: 0,
    street: "flop"
  });

  const result = getFirstActor(gameState);

  assert.equal(result.uid, "player2");
});

test("Deve ignorar jogador all-in na escolha do primeiro a agir", () => {
  const gameState = createGameState({
    players: [
      createPlayer("player1", 0, {
        allIn: true,
        chips: 0
      }),
      createPlayer("player2", 1),
      createPlayer("player3", 2)
    ],
    dealerSeat: 0,
    bigBlindSeat: 2,
    street: "preflop"
  });

  const result = getFirstActor(gameState);

  assert.equal(result.uid, "player2");
});

test("Deve retornar null quando não há jogadores suficientes na mão", () => {
  const gameState = createGameState({
    players: [
      createPlayer("player1", 0),
      createPlayer("player2", 1, { folded: true })
    ]
  });

  assert.equal(getFirstActor(gameState), null);
});


/* =========================================================
   07. ORDEM DE AÇÃO
========================================================= */

test("Deve montar a ordem de ação do pré-flop", () => {
  const gameState = createGameState();

  const result = getActionOrder(gameState);

  assert.deepEqual(result, [
    "player1",
    "player2",
    "player3"
  ]);
});

test("Deve excluir jogadores que não podem agir da ordem", () => {
  const gameState = createGameState({
    players: [
      createPlayer("player1", 0),
      createPlayer("player2", 1, { folded: true }),
      createPlayer("player3", 2)
    ]
  });

  const result = getActionOrder(gameState);

  assert.deepEqual(result, [
    "player3",
    "player1"
  ]);
});


/* =========================================================
   08. JOGADORES PENDENTES
========================================================= */

test("Deve identificar jogadores que ainda não agiram", () => {
  const gameState = createGameState();

  const result = getPendingActors(gameState);

  assert.deepEqual(
    result.map(player => player.uid),
    ["player1", "player2", "player3"]
  );
});

test("Deve excluir o jogador atual da lista de pendentes", () => {
  const gameState = createGameState();

  const result = getPendingActors(
    gameState,
    "player1"
  );

  assert.deepEqual(
    result.map(player => player.uid),
    ["player2", "player3"]
  );
});

test("Deve considerar pendente quem ainda não igualou a aposta", () => {
  const gameState = createGameState({
    betting: {
      players: [
        createPlayer("player1", 0, {
          acted: true,
          bet: 100
        }),
        createPlayer("player2", 1, {
          acted: true,
          bet: 50
        }),
        createPlayer("player3", 2, {
          acted: true,
          bet: 100
        })
      ],
      currentBet: 100,
      bringIn: 0,
      pot: 250,
      roundComplete: false
    }
  });

  const result = getPendingActors(gameState);

  assert.ok(
    result.some(player => player.uid === "player2")
  );
});

test("Deve ignorar jogadores que não podem agir", () => {
  const gameState = createGameState({
    players: [
      createPlayer("player1", 0),
      createPlayer("player2", 1, { folded: true }),
      createPlayer("player3", 2)
    ]
  });

  const result = getPendingActors(gameState);

  assert.ok(
    result.every(player => player.uid !== "player2")
  );
});


/* =========================================================
   09. CONCLUSÃO DA RODADA
========================================================= */

test("Deve reconhecer uma rodada de apostas concluída", () => {
  const gameState = createGameState({
    betting: {
      players: [
        createPlayer("player1", 0, { acted: true }),
        createPlayer("player2", 1, { acted: true }),
        createPlayer("player3", 2, { acted: true })
      ],
      currentBet: 0,
      bringIn: 0,
      pot: 0,
      roundComplete: true
    }
  });

  assert.equal(isTurnRoundComplete(gameState), true);
});

test("Deve reconhecer uma rodada de apostas incompleta", () => {
  const gameState = createGameState();

  assert.equal(isTurnRoundComplete(gameState), false);
});


/* =========================================================
   10. AVANÇAR TURNO
========================================================= */

test("Deve avançar para o próximo jogador pendente", () => {
  const gameState = createGameState();

  const result = advanceTurn(gameState);

  assert.equal(result.currentTurnUid, "player2");
  assert.equal(result.currentTurnSeat, 1);
  assert.equal(result.bettingComplete, false);
});

test("Deve ignorar jogador que já desistiu ao avançar turno", () => {
  const gameState = createGameState({
    players: [
      createPlayer("player1", 0),
      createPlayer("player2", 1, { folded: true }),
      createPlayer("player3", 2)
    ],
    betting: {
      players: [
        createPlayer("player1", 0),
        createPlayer("player2", 1, { folded: true }),
        createPlayer("player3", 2)
      ],
      currentBet: 0,
      bringIn: 0,
      pot: 0,
      roundComplete: false
    }
  });

  const result = advanceTurn(gameState);

  assert.equal(result.currentTurnUid, "player3");
});

test("Deve limpar o turno quando a rodada estiver concluída", () => {
  const gameState = createGameState({
    betting: {
      players: [
        createPlayer("player1", 0, { acted: true }),
        createPlayer("player2", 1, { acted: true }),
        createPlayer("player3", 2, { acted: true })
      ],
      currentBet: 0,
      bringIn: 0,
      pot: 0,
      roundComplete: true
    }
  });

  const result = advanceTurn(gameState);

  assert.equal(result.currentTurnUid, null);
  assert.equal(result.currentTurnSeat, null);
  assert.equal(result.bettingComplete, true);
});

test("Não deve avançar turno durante o showdown", () => {
  const gameState = createGameState({
    status: "showdown"
  });

  assert.throws(() => advanceTurn(gameState));
});

test("Não deve avançar turno com partida finalizada", () => {
  const gameState = createGameState({
    status: "finished"
  });

  assert.throws(() => advanceTurn(gameState));
});


/* =========================================================
   11. ATRIBUIR PRIMEIRO TURNO
========================================================= */

test("Deve atribuir o primeiro turno corretamente", () => {
  const gameState = createGameState();

  const result = assignFirstTurn(gameState);

  assert.equal(result.currentTurnUid, "player1");
  assert.equal(result.currentTurnSeat, 0);
  assert.equal(result.bettingComplete, false);
});

test("Deve marcar a rodada como concluída sem jogador apto", () => {
  const gameState = createGameState({
    players: [
      createPlayer("player1", 0, { folded: true }),
      createPlayer("player2", 1, {
        allIn: true,
        chips: 0
      })
    ]
  });

  const result = assignFirstTurn(gameState);

  assert.equal(result.currentTurnUid, null);
  assert.equal(result.currentTurnSeat, null);
  assert.equal(result.bettingComplete, true);
});


/* =========================================================
   12. SINCRONIZAÇÃO COM BETTING ENGINE
========================================================= */

test("Deve sincronizar fichas e contribuições dos jogadores", () => {
  const gameState = createGameState();

  gameState.betting.players[0].chips = 700;
  gameState.betting.players[0].bet = 100;
  gameState.betting.players[0].totalContribution = 200;

  syncTurnWithBetting(gameState);

  assert.equal(gameState.players[0].chips, 700);
  assert.equal(gameState.players[0].bet, 100);
  assert.equal(
    gameState.players[0].totalContribution,
    200
  );
});

test("Deve sincronizar flags dos jogadores", () => {
  const gameState = createGameState();

  gameState.betting.players[0].folded = true;
  gameState.betting.players[1].allIn = true;
  gameState.betting.players[1].chips = 0;
  gameState.betting.players[2].sittingOut = true;

  syncTurnWithBetting(gameState);

  assert.equal(gameState.players[0].folded, true);
  assert.equal(gameState.players[1].allIn, true);
  assert.equal(gameState.players[2].sittingOut, true);
});

test("Deve sincronizar pote, aposta atual e conclusão da rodada", () => {
  const gameState = createGameState({
    betting: {
      players: [
        createPlayer("player1", 0, {
          bet: 100,
          totalContribution: 100
        }),
        createPlayer("player2", 1, {
          bet: 100,
          totalContribution: 100
        }),
        createPlayer("player3", 2)
      ],
      currentBet: 100,
      bringIn: 0,
      pot: 300,
      roundComplete: true
    }
  });

  syncTurnWithBetting(gameState);

  assert.equal(gameState.currentBet, 100);
  assert.equal(gameState.pot, 300);
  assert.equal(gameState.bettingComplete, true);
});
