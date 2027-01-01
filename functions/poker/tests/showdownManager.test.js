
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  evaluateBestHand,
  compareScores
} = require("../handEvaluator");

const {
  validateShowdownState,
  validateShowdownCards,
  getEligiblePlayers,
  evaluatePlayers,
  determineWinners,
  orderWinnersBySeat,
  splitPot,
  buildSidePots,
  distributeSidePots,
  calculateTotalPot,
  resolveShowdown
} = require("../showdownManager");


/* =========================================================
   HELPERS
========================================================= */

function card(rank, suit) {
  return { rank, suit };
}

function player(
  uid,
  seat,
  holeCards,
  totalContribution,
  options = {}
) {
  return {
    uid,
    seat,
    holeCards,
    totalContribution,
    chips: options.chips ?? 1000,
    folded: options.folded ?? false,
    allIn: options.allIn ?? false,
    sittingOut: options.sittingOut ?? false
  };
}

function createGameState(players, communityCards) {
  const pot = players.reduce(
    (total, current) =>
      total + current.totalContribution,
    0
  );

  const bettingPlayers = Object.fromEntries(
    players.map(current => [
      current.uid,
      {
        uid: current.uid,
        chips: current.chips,
        bet: 0,
        totalContribution: current.totalContribution,
        folded: current.folded,
        allIn: current.allIn,
        sittingOut: current.sittingOut,
        acted: false,
        canRaise: !current.allIn
      }
    ])
  );

  return {
    status: "showdown",
    street: "showdown",
    dealerSeat: 0,
    communityCards,
    players,
    pot,

    betting: {
      players: bettingPlayers,
      pot,
      currentBet: 0,
      roundComplete: true,
      currentTurnUid: null
    }
  };
}

const royalBoard = [
  card("10", "hearts"),
  card("J", "hearts"),
  card("Q", "hearts"),
  card("K", "hearts"),
  card("A", "hearts")
];


/* =========================================================
   01. VALIDAR ESTADO DO SHOWDOWN
========================================================= */

test("Deve aceitar um estado válido para showdown", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs"),
        card("3", "clubs")
      ], 100),
      player("B", 1, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  assert.equal(
    validateShowdownState(state),
    true
  );
});

test("Deve rejeitar estado inexistente", () => {
  assert.throws(
    () => validateShowdownState(null)
  );
});

test("Deve rejeitar estado que não seja objeto", () => {
  assert.throws(
    () => validateShowdownState("invalid")
  );
});

test("Deve rejeitar jogadores inválidos", () => {
  const state = {
    street: "showdown",
    dealerSeat: 0,
    communityCards: royalBoard,
    players: null
  };

  assert.throws(
    () => validateShowdownState(state)
  );
});

test("Deve rejeitar estado sem jogadores suficientes", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs"),
        card("3", "clubs")
      ], 100)
    ],
    royalBoard
  );

  assert.throws(
    () => validateShowdownState(state)
  );
});

test("Deve rejeitar mais de seis jogadores", () => {
  const players = Array.from(
    { length: 7 },
    (_, index) =>
      player(
        `P${index}`,
        index % 6,
        [
          card("2", "clubs"),
          card("3", "clubs")
        ],
        100
      )
  );

  const state = createGameState(
    players,
    royalBoard
  );

  assert.throws(
    () => validateShowdownState(state)
  );
});

test("Deve rejeitar dealerSeat inválido", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs"),
        card("3", "clubs")
      ], 100),
      player("B", 1, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  state.dealerSeat = -1;

  assert.throws(
    () => validateShowdownState(state)
  );
});

test("Deve rejeitar dealerSeat acima de cinco", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs"),
        card("3", "clubs")
      ], 100),
      player("B", 1, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  state.dealerSeat = 6;

  assert.throws(
    () => validateShowdownState(state)
  );
});

test("Deve rejeitar contribuição inválida", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs"),
        card("3", "clubs")
      ], -100),
      player("B", 1, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  assert.throws(
    () => validateShowdownState(state)
  );
});

test("Deve rejeitar jogadores com UID duplicado", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs"),
        card("3", "clubs")
      ], 100),
      player("A", 1, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  assert.throws(
    () => validateShowdownState(state)
  );
});

test("Deve rejeitar assentos duplicados", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs"),
        card("3", "clubs")
      ], 100),
      player("B", 0, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  assert.throws(
    () => validateShowdownState(state)
  );
});


/* =========================================================
   02. VALIDAR CARTAS DO SHOWDOWN
========================================================= */

test("Deve aceitar cartas comunitárias e privadas válidas", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs"),
        card("3", "clubs")
      ], 100),
      player("B", 1, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  assert.equal(
    validateShowdownCards(state),
    true
  );
});

test("Deve rejeitar quantidade inválida de cartas comunitárias", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs"),
        card("3", "clubs")
      ], 100),
      player("B", 1, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard.slice(0, 4)
  );

  assert.throws(
    () => validateShowdownCards(state)
  );
});

test("Deve rejeitar cartas privadas inválidas", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs")
      ], 100),
      player("B", 1, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  assert.throws(
    () => validateShowdownCards(state)
  );
});

test("Deve rejeitar cartas duplicadas entre jogadores", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "clubs"),
        card("3", "clubs")
      ], 100),
      player("B", 1, [
        card("2", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  assert.throws(
    () => validateShowdownCards(state)
  );
});

test("Deve rejeitar cartas com rank inválido", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("X", "clubs"),
        card("3", "clubs")
      ], 100),
      player("B", 1, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  assert.throws(
    () => validateShowdownCards(state)
  );
});

test("Deve rejeitar cartas com naipe inválido", () => {
  const state = createGameState(
    [
      player("A", 0, [
        card("2", "invalid"),
        card("3", "clubs")
      ], 100),
      player("B", 1, [
        card("4", "clubs"),
        card("5", "clubs")
      ], 100)
    ],
    royalBoard
  );

  assert.throws(
    () => validateShowdownCards(state)
  );
});


/* =========================================================
   03. JOGADORES ELEGÍVEIS
========================================================= */

test("Deve retornar jogadores que não desistiram", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 100, {
      folded: true
    }),
    player("C", 2, [], 100)
  ];

  const result = getEligiblePlayers(players);

  assert.deepEqual(
    result.map(item => item.uid),
    ["A", "C"]
  );
});

test("Deve excluir jogadores sentados fora", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 100, {
      sittingOut: true
    })
  ];

  const result = getEligiblePlayers(players);

  assert.deepEqual(
    result.map(item => item.uid),
    ["A"]
  );
});

test("Deve rejeitar lista inválida de jogadores", () => {
  assert.throws(
    () => getEligiblePlayers(null)
  );
});


/* =========================================================
   04. AVALIAÇÃO DAS MÃOS
========================================================= */

test("Deve avaliar as mãos dos jogadores elegíveis", () => {
  const players = [
    player("A", 0, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100),
    player("B", 1, [
      card("4", "clubs"),
      card("5", "diamonds")
    ], 100)
  ];

  const result = evaluatePlayers(
    players,
    royalBoard
  );

  assert.equal(
    Object.keys(result).length,
    2
  );

  assert.ok(result.A.score);
  assert.ok(result.B.score);
});

test("Deve identificar Royal Flush no board", () => {
  const players = [
    player("A", 0, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100)
  ];

  const result = evaluatePlayers(
    players,
    royalBoard
  );

  assert.equal(
    result.A.category,
    9
  );
});

test("Deve rejeitar cartas comunitárias inválidas", () => {
  assert.throws(
    () => evaluatePlayers([], [])
  );
});

test("Deve rejeitar cartas privadas inválidas durante avaliação", () => {
  const players = [
    player("A", 0, [
      card("2", "clubs")
    ], 100)
  ];

  assert.throws(
    () => evaluatePlayers(
      players,
      royalBoard
    )
  );
});

test("Não deve avaliar jogadores que desistiram", () => {
  const players = [
    player("A", 0, [], 100, {
      folded: true
    }),
    player("B", 1, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100)
  ];

  const result = evaluatePlayers(
    players,
    royalBoard
  );

  assert.equal(result.A, undefined);
  assert.ok(result.B);
});


/* =========================================================
   05. DETERMINAR VENCEDORES
========================================================= */

test("Deve identificar o jogador com melhor mão", () => {
  const players = [
    player("A", 0, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100),
    player("B", 1, [
      card("A", "clubs"),
      card("A", "diamonds")
    ], 100)
  ];

  const evaluations = evaluatePlayers(
    players,
    [
      card("A", "hearts"),
      card("K", "clubs"),
      card("Q", "diamonds"),
      card("7", "spades"),
      card("2", "hearts")
    ]
  );

  const winners = determineWinners(
    players,
    evaluations
  );

  assert.deepEqual(winners, ["B"]);
});

test("Deve identificar empate entre mãos iguais", () => {
  const players = [
    player("A", 0, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100),
    player("B", 1, [
      card("4", "clubs"),
      card("5", "diamonds")
    ], 100)
  ];

  const evaluations = evaluatePlayers(
    players,
    royalBoard
  );

  const winners = determineWinners(
    players,
    evaluations
  );

  assert.deepEqual(
    winners.sort(),
    ["A", "B"]
  );
});

test("Deve rejeitar avaliações inválidas", () => {
  assert.throws(
    () => determineWinners([], null)
  );
});

test("Deve rejeitar avaliação ausente de um jogador", () => {
  assert.throws(
    () => determineWinners(
      [
        player("A", 0, [], 100)
      ],
      {}
    )
  );
});


/* =========================================================
   06. ORDEM DOS VENCEDORES
========================================================= */

test("Deve ordenar vencedores a partir da esquerda do dealer", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 100),
    player("C", 2, [], 100)
  ];

  const result = orderWinnersBySeat(
    ["A", "B", "C"],
    players,
    1
  );

  assert.deepEqual(
    result,
    ["C", "A", "B"]
  );
});

test("Deve rejeitar dealerSeat inválido na ordenação", () => {
  assert.throws(
    () => orderWinnersBySeat(
      ["A"],
      [player("A", 0, [], 100)],
      -1
    )
  );
});

test("Deve rejeitar vencedor que não pertence à mesa", () => {
  assert.throws(
    () => orderWinnersBySeat(
      ["A", "B"],
      [player("A", 0, [], 100)],
      0
    )
  );
});


/* =========================================================
   07. DIVISÃO DO POTE
========================================================= */

test("Deve dividir pote igualmente entre dois vencedores", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 100)
  ];

  const result = splitPot(
    200,
    ["A", "B"],
    players,
    0
  );

  assert.equal(result.A, 100);
  assert.equal(result.B, 100);
});

test("Deve distribuir ficha indivisível ao primeiro vencedor à esquerda do dealer", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 100)
  ];

  const result = splitPot(
    101,
    ["A", "B"],
    players,
    0
  );

  assert.equal(result.B, 51);
  assert.equal(result.A, 50);
});

test("Deve rejeitar pote negativo", () => {
  assert.throws(
    () => splitPot(
      -100,
      ["A"],
      [player("A", 0, [], 100)],
      0
    )
  );
});

test("Deve rejeitar divisão sem vencedores", () => {
  assert.throws(
    () => splitPot(
      100,
      [],
      [player("A", 0, [], 100)],
      0
    )
  );
});


/* =========================================================
   08. CONSTRUÇÃO DE SIDE POTS
========================================================= */

test("Deve construir pote principal com contribuições iguais", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 100),
    player("C", 2, [], 100)
  ];

  const pots = buildSidePots(players);

  assert.equal(pots.length, 1);
  assert.equal(pots[0].amount, 300);
});

test("Deve construir side pots com contribuições diferentes", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 200),
    player("C", 2, [], 300)
  ];

  const pots = buildSidePots(players);

  assert.equal(pots.length, 3);

  assert.deepEqual(
    pots.map(pot => pot.amount),
    [300, 200, 100]
  );
});

test("Deve rejeitar contribuições inválidas", () => {
  assert.throws(
    () => buildSidePots([
      player("A", 0, [], -100)
    ])
  );
});

test("Deve excluir jogadores desistentes da elegibilidade dos potes", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 100, {
      folded: true
    }),
    player("C", 2, [], 100)
  ];

  const pots = buildSidePots(players);

  assert.equal(pots.length, 1);

  assert.deepEqual(
    pots[0].eligiblePlayers,
    ["A", "C"]
  );

  assert.equal(pots[0].amount, 300);
});

test("Deve rejeitar jogadores duplicados na construção dos potes", () => {
  assert.throws(
    () => buildSidePots([
      player("A", 0, [], 100),
      player("A", 1, [], 100)
    ])
  );
});


/* =========================================================
   09. DISTRIBUIR SIDE POTS
========================================================= */

test("Deve distribuir pote entre vencedores elegíveis", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 100)
  ];

  const evaluations = {
    A: {
      uid: "A",
      score: [2, 14, 13, 12]
    },
    B: {
      uid: "B",
      score: [1, 10, 9, 8]
    }
  };

  const pots = buildSidePots(players);

  const result = distributeSidePots(
    pots,
    players,
    evaluations,
    0
  );

  assert.equal(result.payouts.A, 200);
  assert.equal(result.payouts.B, 0);
});

test("Deve rejeitar side pots inválidos", () => {
  assert.throws(
    () => distributeSidePots(
      null,
      [],
      {},
      0
    )
  );
});

test("Deve distribuir pote sem avaliação quando existe apenas um elegível", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 100, {
      folded: true
    })
  ];

  const pots = buildSidePots(players);

  const result = distributeSidePots(
    pots,
    players,
    {},
    0
  );

  assert.equal(result.payouts.A, 200);
  assert.equal(result.payouts.B, 0);
});

test("Deve conservar o valor total distribuído", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 100),
    player("C", 2, [], 100)
  ];

  const evaluations = {
    A: {
      uid: "A",
      score: [2, 14, 13, 12]
    },
    B: {
      uid: "B",
      score: [1, 10, 9, 8]
    },
    C: {
      uid: "C",
      score: [0, 14, 13, 12, 10, 8]
    }
  };

  const pots = buildSidePots(players);

  const result = distributeSidePots(
    pots,
    players,
    evaluations,
    0
  );

  const distributed = Object.values(
    result.payouts
  ).reduce((total, amount) => total + amount, 0);

  assert.equal(distributed, 300);
});


/* =========================================================
   10. CALCULAR POTE TOTAL
========================================================= */

test("Deve calcular a soma das contribuições", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 200),
    player("C", 2, [], 300)
  ];

  assert.equal(
    calculateTotalPot(players),
    600
  );
});

test("Deve rejeitar lista inválida no cálculo do pote", () => {
  assert.throws(
    () => calculateTotalPot(null)
  );
});

test("Deve rejeitar contribuição negativa no cálculo do pote", () => {
  assert.throws(
    () => calculateTotalPot([
      player("A", 0, [], -100)
    ])
  );
});


/* =========================================================
   11. RESOLVER SHOWDOWN
========================================================= */

test("Deve resolver showdown com um vencedor", () => {
  const players = [
    player("A", 0, [
      card("A", "clubs"),
      card("A", "diamonds")
    ], 100),
    player("B", 1, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100)
  ];

  const state = createGameState(
    players,
    [
      card("A", "hearts"),
      card("K", "clubs"),
      card("Q", "diamonds"),
      card("7", "spades"),
      card("2", "hearts")
    ]
  );

  const result = resolveShowdown(state);

  assert.equal(result.payoutPending, true);
  assert.equal(result.payouts.A, 200);
  assert.equal(result.payouts.B, 0);
});

test("Deve resolver showdown com empate", () => {
  const players = [
    player("A", 0, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100),
    player("B", 1, [
      card("4", "clubs"),
      card("5", "diamonds")
    ], 100)
  ];

  const state = createGameState(
    players,
    royalBoard
  );

  const result = resolveShowdown(state);

  assert.equal(result.payoutPending, true);
  assert.equal(result.payouts.A, 100);
  assert.equal(result.payouts.B, 100);
});

test("Deve resolver showdown com jogador único elegível", () => {
  const players = [
    player("A", 0, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100),
    player("B", 1, [
      card("4", "clubs"),
      card("5", "diamonds")
    ], 100, {
      folded: true
    })
  ];

  const state = createGameState(
    players,
    royalBoard
  );

  const result = resolveShowdown(state);

  assert.equal(result.type, "uncontested");
  assert.equal(result.payouts.A, 200);
  assert.equal(result.payouts.B, 0);
});

test("Deve resolver showdown com side pot e devolver aposta não igualada", () => {
  const players = [
    player("A", 0, [
      card("A", "clubs"),
      card("A", "diamonds")
    ], 100),
    player("B", 1, [
      card("K", "clubs"),
      card("K", "diamonds")
    ], 200),
    player("C", 2, [
      card("Q", "clubs"),
      card("Q", "diamonds")
    ], 300)
  ];

  const state = createGameState(
    players,
    [
      card("2", "hearts"),
      card("5", "spades"),
      card("8", "clubs"),
      card("9", "diamonds"),
      card("J", "hearts")
    ]
  );

  const result = resolveShowdown(state);

  const totalPaid = Object.values(
    result.payouts
  ).reduce((total, amount) => total + amount, 0);

  // C contribuiu com 300, mas o segundo maior
  // investimento foi de 200. Portanto, 100
  // fichas precisam ser devolvidas a C.
  assert.equal(result.uncalledBet.amount, 100);
  assert.equal(result.uncalledBet.uid, "C");

  // O pote original era 600. Após a devolução,
  // o pote efetivo para distribuição é 500.
  assert.equal(result.totalPot, 500);
  assert.equal(totalPaid, 500);

  // Após a devolução, restam dois níveis:
  // 100 e 200, formando dois potes.
  assert.equal(result.pots.length, 2);

  assert.equal(result.payoutPending, true);
});

test("Não deve modificar o estado original ao resolver showdown", () => {
  const players = [
    player("A", 0, [
      card("A", "clubs"),
      card("A", "diamonds")
    ], 100),
    player("B", 1, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100)
  ];

  const state = createGameState(
    players,
    [
      card("A", "hearts"),
      card("K", "clubs"),
      card("Q", "diamonds"),
      card("7", "spades"),
      card("2", "hearts")
    ]
  );

  const original = structuredClone(state);

  resolveShowdown(state);

  assert.deepEqual(state, original);
});


/* =========================================================
   12. INTEGRIDADE DO AVALIADOR
========================================================= */

test("O avaliador deve identificar Royal Flush", () => {
  const result = evaluateBestHand(royalBoard);

  assert.equal(result.category, 9);
});

test("O comparador deve identificar pontuação superior", () => {
  assert.equal(
    compareScores([2, 14, 13], [2, 13, 12]),
    1
  );
});

test("O comparador deve identificar empate", () => {
  assert.equal(
    compareScores([2, 14, 13], [2, 14, 13]),
    0
  );
});
