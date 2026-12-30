
const test = require("node:test");
const assert = require("node:assert/strict");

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
   01. HELPERS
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
    folded: false,
    sittingOut: false,
    ...options
  };
}

function createGameState(players, communityCards) {
  return {
    street: "showdown",
    status: "showdown",
    dealerSeat: 0,
    communityCards,
    players
  };
}

const board = [
  card("2", "clubs"),
  card("3", "diamonds"),
  card("4", "hearts"),
  card("8", "spades"),
  card("9", "clubs")
];

const playerA = player(
  "A",
  0,
  [
    card("A", "hearts"),
    card("A", "diamonds")
  ],
  100
);

const playerB = player(
  "B",
  1,
  [
    card("K", "hearts"),
    card("K", "diamonds")
  ],
  100
);

const playerC = player(
  "C",
  2,
  [
    card("Q", "hearts"),
    card("Q", "diamonds")
  ],
  100
);


/* =========================================================
   02. VALIDAR ESTADO
========================================================= */

test("Deve aceitar estado válido de showdown", () => {
  const state = createGameState(
    [playerA, playerB],
    board
  );

  assert.equal(
    validateShowdownState(state),
    true
  );
});

test("Deve rejeitar estado inexistente", () => {
  assert.throws(
    () => validateShowdownState(null),
    /Estado da partida inválido/
  );
});

test("Deve rejeitar estado fora do showdown", () => {
  const state = createGameState(
    [playerA, playerB],
    board
  );

  state.street = "river";

  assert.throws(
    () => validateShowdownState(state),
    /A partida precisa estar no showdown/
  );
});

test("Deve rejeitar menos de dois jogadores", () => {
  const state = createGameState(
    [playerA],
    board
  );

  assert.throws(
    () => validateShowdownState(state),
    /Lista de jogadores inválida/
  );
});

test("Deve rejeitar mais de seis jogadores", () => {
  const players = Array.from(
    { length: 7 },
    (_, index) => player(
      `P${index}`,
      index,
      [
        card("A", "hearts"),
        card("K", "hearts")
      ],
      100
    )
  );

  const state = createGameState(
    players,
    board
  );

  assert.throws(
    () => validateShowdownState(state),
    /Lista de jogadores inválida/
  );
});

test("Deve rejeitar quantidade incorreta de cartas comunitárias", () => {
  const state = createGameState(
    [playerA, playerB],
    board.slice(0, 4)
  );

  assert.throws(
    () => validateShowdownState(state),
    /O showdown exige cinco cartas comunitárias/
  );
});

test("Deve rejeitar UID duplicado", () => {
  const duplicate = player(
    "A",
    1,
    playerB.holeCards,
    100
  );

  const state = createGameState(
    [playerA, duplicate],
    board
  );

  assert.throws(
    () => validateShowdownState(state),
    /jogadores ou assentos duplicados/
  );
});

test("Deve rejeitar assentos duplicados", () => {
  const duplicate = player(
    "B",
    0,
    playerB.holeCards,
    100
  );

  const state = createGameState(
    [playerA, duplicate],
    board
  );

  assert.throws(
    () => validateShowdownState(state),
    /jogadores ou assentos duplicados/
  );
});

test("Deve rejeitar contribuição negativa", () => {
  const invalid = player(
    "B",
    1,
    playerB.holeCards,
    -100
  );

  const state = createGameState(
    [playerA, invalid],
    board
  );

  assert.throws(
    () => validateShowdownState(state),
    /Contribuição inválida/
  );
});

test("Deve rejeitar cartas privadas inválidas de jogador ativo", () => {
  const invalid = player(
    "B",
    1,
    [card("A", "hearts")],
    100
  );

  const state = createGameState(
    [playerA, invalid],
    board
  );

  assert.throws(
    () => validateShowdownState(state),
    /Cartas privadas inválidas/
  );
});


/* =========================================================
   03. VALIDAR CARTAS
========================================================= */

test("Deve aceitar cartas válidas no showdown", () => {
  const state = createGameState(
    [playerA, playerB],
    board
  );

  assert.equal(
    validateShowdownCards(state),
    true
  );
});

test("Deve rejeitar cartas duplicadas entre jogadores", () => {
  const duplicated = player(
    "B",
    1,
    [
      card("A", "hearts"),
      card("K", "diamonds")
    ],
    100
  );

  const state = createGameState(
    [playerA, duplicated],
    board
  );

  assert.throws(
    () => validateShowdownCards(state),
    /cartas duplicadas/
  );
});

test("Deve rejeitar carta inválida no board", () => {
  const invalidBoard = [
    card("2", "clubs"),
    card("3", "diamonds"),
    card("4", "hearts"),
    card("8", "spades"),
    { rank: "X", suit: "clubs" }
  ];

  const state = createGameState(
    [playerA, playerB],
    invalidBoard
  );

  assert.throws(
    () => resolveShowdown(state),
    /Carta inválida/
  );
});


/* =========================================================
   04. JOGADORES ELEGÍVEIS
========================================================= */

test("Deve identificar jogadores elegíveis", () => {
  const players = [
    playerA,
    playerB,
    player(
      "C",
      2,
      [],
      100,
      { folded: true }
    )
  ];

  const eligible = getEligiblePlayers(players);

  assert.deepEqual(
    eligible.map(item => item.uid),
    ["A", "B"]
  );
});

test("Deve excluir jogadores sentados fora", () => {
  const players = [
    playerA,
    player(
      "B",
      1,
      playerB.holeCards,
      100,
      { sittingOut: true }
    )
  ];

  const eligible = getEligiblePlayers(players);

  assert.deepEqual(
    eligible.map(item => item.uid),
    ["A"]
  );
});


/* =========================================================
   05. AVALIAÇÃO DAS MÃOS
========================================================= */

test("Deve avaliar as mãos dos jogadores ativos", () => {
  const evaluations = evaluatePlayers(
    [playerA, playerB],
    board
  );

  assert.equal(
    evaluations.A.name,
    "Um Par"
  );

  assert.equal(
    evaluations.B.name,
    "Um Par"
  );
});

test("Deve ignorar jogadores que desistiram", () => {
  const folded = player(
    "C",
    2,
    [],
    100,
    { folded: true }
  );

  const evaluations = evaluatePlayers(
    [playerA, folded],
    board
  );

  assert.ok(evaluations.A);
  assert.equal(evaluations.C, undefined);
});

test("Deve identificar o melhor jogador", () => {
  const evaluations = evaluatePlayers(
    [playerA, playerB],
    board
  );

  const winners = determineWinners(
    [playerA, playerB],
    evaluations
  );

  assert.deepEqual(winners, ["A"]);
});

test("Deve identificar empate entre mãos iguais", () => {
  const royalBoard = [
    card("10", "spades"),
    card("J", "spades"),
    card("Q", "spades"),
    card("K", "spades"),
    card("A", "spades")
  ];

  const players = [
    player(
      "A",
      0,
      [
        card("2", "clubs"),
        card("3", "clubs")
      ],
      100
    ),
    player(
      "B",
      1,
      [
        card("4", "clubs"),
        card("5", "clubs")
      ],
      100
    )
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


/* =========================================================
   06. ORDEM DOS VENCEDORES
========================================================= */

test("Deve ordenar vencedores em sentido horário após o dealer", () => {
  const players = [
    playerA,
    playerB,
    playerC
  ];

  const ordered = orderWinnersBySeat(
    ["A", "B", "C"],
    players,
    1
  );

  assert.deepEqual(
    ordered,
    ["C", "A", "B"]
  );
});


/* =========================================================
   07. DIVISÃO DO POTE
========================================================= */

test("Deve dividir pote igualmente", () => {
  const payouts = splitPot(
    1000,
    ["A", "B"],
    [playerA, playerB],
    0
  );

  assert.deepEqual(payouts, {
    A: 500,
    B: 500
  });
});

test("Deve distribuir ficha indivisível", () => {
  const payouts = splitPot(
    101,
    ["A", "B"],
    [playerA, playerB],
    0
  );

  assert.deepEqual(payouts, {
    A: 51,
    B: 50
  });
});

test("Deve rejeitar pote negativo", () => {
  assert.throws(
    () => splitPot(
      -100,
      ["A"],
      [playerA],
      0
    ),
    /Valor do pote inválido/
  );
});

test("Deve rejeitar divisão sem vencedores", () => {
  assert.throws(
    () => splitPot(
      100,
      [],
      [playerA],
      0
    ),
    /Não existem vencedores/
  );
});


/* =========================================================
   08. CONSTRUÇÃO DOS POTES PARALELOS
========================================================= */

test("Deve construir pote único com contribuições iguais", () => {
  const pots = buildSidePots([
    playerA,
    playerB,
    playerC
  ]);

  assert.equal(pots.length, 1);
  assert.equal(pots[0].amount, 300);
});

test("Deve construir pote principal e side pot", () => {
  const players = [
    player("A", 0, [], 100),
    player("B", 1, [], 200),
    player("C", 2, [], 200)
  ];

  const pots = buildSidePots(players);

  assert.equal(pots.length, 2);

  assert.equal(pots[0].amount, 300);
  assert.equal(pots[1].amount, 200);
});

test("Deve excluir jogador desistente da elegibilidade do pote", () => {
  const players = [
    player("A", 0, [], 100),
    player(
      "B",
      1,
      [],
      200,
      { folded: true }
    ),
    player("C", 2, [], 200)
  ];

  const pots = buildSidePots(players);

  assert.deepEqual(
    pots[0].eligiblePlayers,
    ["A", "C"]
  );

  assert.deepEqual(
    pots[1].eligiblePlayers,
    ["C"]
  );
});

test("Deve rejeitar lista vazia de jogadores", () => {
  assert.throws(
    () => buildSidePots([]),
    /Lista de jogadores inválida/
  );
});


/* =========================================================
   09. DISTRIBUIÇÃO DOS POTES
========================================================= */

test("Deve distribuir pote para o vencedor", () => {
  const players = [
    playerA,
    playerB
  ];

  const evaluations = evaluatePlayers(
    players,
    board
  );

  const pots = [
    {
      index: 0,
      amount: 200,
      eligiblePlayers: ["A", "B"]
    }
  ];

  const result = distributeSidePots(
    pots,
    players,
    evaluations,
    0
  );

  assert.equal(result.payouts.A, 200);
  assert.equal(result.payouts.B, 0);
});

test("Deve distribuir pote paralelo entre seus elegíveis", () => {
  const players = [
    playerA,
    playerB,
    playerC
  ];

  const evaluations = evaluatePlayers(
    players,
    board
  );

  const pots = buildSidePots([
    playerA,
    player(
      "B",
      1,
      playerB.holeCards,
      200
    ),
    player(
      "C",
      2,
      playerC.holeCards,
      200
    )
  ]);

  const expandedPlayers = [
    playerA,
    player(
      "B",
      1,
      playerB.holeCards,
      200
    ),
    player(
      "C",
      2,
      playerC.holeCards,
      200
    )
  ];

  const result = distributeSidePots(
    pots,
    expandedPlayers,
    evaluations,
    0
  );

  assert.equal(result.payouts.A, 300);
  assert.equal(result.payouts.B, 200);
  assert.equal(result.payouts.C, 0);
});


/* =========================================================
   10. CÁLCULO DO POTE TOTAL
========================================================= */

test("Deve calcular contribuições totais", () => {
  const total = calculateTotalPot([
    playerA,
    playerB,
    playerC
  ]);

  assert.equal(total, 300);
});

test("Deve rejeitar contribuição inválida", () => {
  const invalid = player(
    "B",
    1,
    [],
    -50
  );

  assert.throws(
    () => calculateTotalPot([invalid]),
    /Contribuição inválida/
  );
});


/* =========================================================
   11. RESOLVER SHOWDOWN
========================================================= */

test("Deve resolver showdown com vencedor único", () => {
  const state = createGameState(
    [playerA, playerB],
    board
  );

  const result = resolveShowdown(state);

  assert.equal(result.type, "showdown");
  assert.equal(result.totalPot, 200);

  assert.deepEqual(
    result.winners,
    ["A"]
  );

  assert.equal(
    result.payouts.A,
    200
  );

  assert.equal(
    result.payouts.B,
    0
  );

  assert.equal(
    result.payoutPending,
    true
  );
});

test("Deve resolver showdown com empate", () => {
  const royalBoard = [
    card("10", "spades"),
    card("J", "spades"),
    card("Q", "spades"),
    card("K", "spades"),
    card("A", "spades")
  ];

  const players = [
    player(
      "A",
      0,
      [
        card("2", "clubs"),
        card("3", "clubs")
      ],
      100
    ),
    player(
      "B",
      1,
      [
        card("4", "clubs"),
        card("5", "clubs")
      ],
      100
    )
  ];

  const state = createGameState(
    players,
    royalBoard
  );

  const result = resolveShowdown(state);

  assert.deepEqual(
    result.winners.sort(),
    ["A", "B"]
  );

  assert.equal(result.payouts.A, 100);
  assert.equal(result.payouts.B, 100);
});

test("Deve resolver mão quando resta apenas um jogador ativo", () => {
  const players = [
    player(
      "A",
      0,
      [
        card("A", "hearts"),
        card("A", "diamonds")
      ],
      100
    ),
    player(
      "B",
      1,
      [],
      100,
      { folded: true }
    )
  ];

  const state = createGameState(
    players,
    board
  );

  const result = resolveShowdown(state);

  assert.equal(result.type, "uncontested");
  assert.deepEqual(result.winners, ["A"]);
  assert.equal(result.payouts.A, 200);
  assert.equal(result.payouts.B, 0);
});

test("Deve manter estado original sem alterações", () => {
  const state = createGameState(
    [playerA, playerB],
    board
  );

  const original = JSON.stringify(state);

  resolveShowdown(state);

  assert.equal(
    JSON.stringify(state),
    original
  );
});
