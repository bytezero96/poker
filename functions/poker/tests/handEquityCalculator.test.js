const test = require("node:test");
const assert = require("node:assert/strict");

const {
  buildDeck,
  validateEquityCard,
  validateEquityInput,
  buildRemainingDeck,
  drawRandomCards,
  evaluatePlayers,
  determineWinners,
  recordSimulation,
  calculateHandEquity
} = require("../handEquityCalculator");


/* =========================================================
   HELPERS
========================================================= */

function createPlayers() {
  return [
    {
      uid: "player1",
      holeCards: [
        { rank: "A", suit: "spades" },
        { rank: "K", suit: "clubs" }
      ]
    },
    {
      uid: "player2",
      holeCards: [
        { rank: "Q", suit: "hearts" },
        { rank: "10", suit: "diamonds" }
      ]
    }
  ];
}

function createRoyalFlushPlayers() {
  return [
    {
      uid: "player1",
      holeCards: [
        { rank: "2", suit: "clubs" },
        { rank: "3", suit: "diamonds" }
      ]
    },
    {
      uid: "player2",
      holeCards: [
        { rank: "4", suit: "spades" },
        { rank: "5", suit: "clubs" }
      ]
    }
  ];
}

function createRiverCards() {
  return [
    { rank: "2", suit: "clubs" },
    { rank: "3", suit: "diamonds" },
    { rank: "7", suit: "hearts" },
    { rank: "9", suit: "spades" },
    { rank: "J", suit: "clubs" }
  ];
}

function createRoyalFlushBoard() {
  return [
    { rank: "10", suit: "hearts" },
    { rank: "J", suit: "hearts" },
    { rank: "Q", suit: "hearts" },
    { rank: "K", suit: "hearts" },
    { rank: "A", suit: "hearts" }
  ];
}


/* =========================================================
   01. BARALHO
========================================================= */

test(
  "Deve gerar um baralho completo com 52 cartas",
  () => {
    const deck = buildDeck();

    assert.equal(deck.length, 52);

    assert.equal(
      new Set(
        deck.map(card => `${card.rank}_${card.suit}`)
      ).size,
      52
    );
  }
);


/* =========================================================
   02. VALIDAÇÃO DE CARTAS
========================================================= */

test(
  "Deve aceitar uma carta válida",
  () => {
    assert.equal(
      validateEquityCard({
        rank: "A",
        suit: "spades"
      }),
      true
    );
  }
);

test(
  "Não deve aceitar carta inválida",
  () => {
    assert.throws(
      () => {
        validateEquityCard({
          rank: "X",
          suit: "spades"
        });
      },
      /Carta inválida/
    );
  }
);


/* =========================================================
   03. VALIDAÇÃO DA ENTRADA
========================================================= */

test(
  "Deve aceitar uma entrada válida",
  () => {
    assert.equal(
      validateEquityInput({
        players: createPlayers(),
        communityCards: [],
        iterations: 100,
        random: Math.random
      }),
      true
    );
  }
);

test(
  "Não deve aceitar menos de dois jogadores",
  () => {
    assert.throws(
      () => {
        validateEquityInput({
          players: [createPlayers()[0]],
          communityCards: [],
          iterations: 100,
          random: Math.random
        });
      },
      /pelo menos dois jogadores/
    );
  }
);

test(
  "Não deve aceitar quantidade inválida de cartas comunitárias",
  () => {
    assert.throws(
      () => {
        validateEquityInput({
          players: createPlayers(),
          communityCards: [
            { rank: "2", suit: "hearts" },
            { rank: "3", suit: "hearts" }
          ],
          iterations: 100,
          random: Math.random
        });
      },
      /quantidade de cartas comunitárias/
    );
  }
);

test(
  "Não deve aceitar cartas duplicadas",
  () => {
    const players = createPlayers();

    players[1].holeCards[0] = {
      rank: "A",
      suit: "spades"
    };

    assert.throws(
      () => {
        validateEquityInput({
          players,
          communityCards: [],
          iterations: 100,
          random: Math.random
        });
      },
      /cartas duplicadas/
    );
  }
);

test(
  "Não deve aceitar jogadores duplicados",
  () => {
    const players = createPlayers();

    players[1].uid = "player1";

    assert.throws(
      () => {
        validateEquityInput({
          players,
          communityCards: [],
          iterations: 100,
          random: Math.random
        });
      },
      /jogadores duplicados/
    );
  }
);

test(
  "Não deve aceitar quantidade inválida de simulações",
  () => {
    assert.throws(
      () => {
        validateEquityInput({
          players: createPlayers(),
          communityCards: [],
          iterations: 0,
          random: Math.random
        });
      },
      /simulações inválida/
    );
  }
);


/* =========================================================
   04. BARALHO RESTANTE
========================================================= */

test(
  "Deve remover cartas privadas e comunitárias do baralho",
  () => {
    const players = createPlayers();

    const communityCards = createRiverCards();

    const remaining = buildRemainingDeck(
      players,
      communityCards
    );

    assert.equal(
      remaining.length,
      43
    );

    const keys = remaining.map(
      card => `${card.rank}_${card.suit}`
    );

    assert.equal(
      new Set(keys).size,
      remaining.length
    );

    assert.equal(
      keys.includes("A_spades"),
      false
    );

    assert.equal(
      keys.includes("2_clubs"),
      false
    );
  }
);


/* =========================================================
   05. SORTEIO DE CARTAS
========================================================= */

test(
  "Deve sortear a quantidade solicitada de cartas",
  () => {
    const deck = buildDeck();

    const drawn = drawRandomCards(
      deck,
      5,
      () => 0.5
    );

    assert.equal(
      drawn.length,
      5
    );

    assert.equal(
      new Set(
        drawn.map(card => `${card.rank}_${card.suit}`)
      ).size,
      5
    );
  }
);

test(
  "Não deve sortear mais cartas do que o baralho possui",
  () => {
    assert.throws(
      () => {
        drawRandomCards(
          [{ rank: "A", suit: "spades" }],
          2,
          Math.random
        );
      },
      /cartas suficientes/
    );
  }
);

test(
  "Não deve aceitar valor aleatório inválido",
  () => {
    assert.throws(
      () => {
        drawRandomCards(
          buildDeck(),
          1,
          () => 1
        );
      },
      /gerador aleatório/
    );
  }
);


/* =========================================================
   06. AVALIAÇÃO DOS JOGADORES
========================================================= */

test(
  "Deve avaliar as mãos de todos os jogadores",
  () => {
    const players = createPlayers();

    const evaluations = evaluatePlayers(
      players,
      createRiverCards()
    );

    assert.equal(
      evaluations.length,
      2
    );

    assert.equal(
      evaluations[0].uid,
      "player1"
    );

    assert.ok(
      Array.isArray(evaluations[0].score)
    );
  }
);


/* =========================================================
   07. IDENTIFICAÇÃO DOS VENCEDORES
========================================================= */

test(
  "Deve identificar um único vencedor",
  () => {
    const evaluations = evaluatePlayers(
      createPlayers(),
      createRiverCards()
    );

    const winners = determineWinners(
      evaluations
    );

    assert.deepEqual(
      winners,
      ["player1"]
    );
  }
);

test(
  "Deve identificar empate entre jogadores",
  () => {
    const players = createRoyalFlushPlayers();

    const evaluations = evaluatePlayers(
      players,
      createRoyalFlushBoard()
    );

    const winners = determineWinners(
      evaluations
    );

    assert.equal(
      winners.length,
      2
    );

    assert.ok(
      winners.includes("player1")
    );

    assert.ok(
      winners.includes("player2")
    );
  }
);


/* =========================================================
   08. REGISTRO DE RESULTADOS
========================================================= */

test(
  "Deve registrar vitória individual",
  () => {
    const counters = {
      player1: {
        wins: 0,
        ties: 0,
        losses: 0,
        equity: 0
      },
      player2: {
        wins: 0,
        ties: 0,
        losses: 0,
        equity: 0
      }
    };

    recordSimulation(
      counters,
      ["player1"]
    );

    assert.equal(
      counters.player1.wins,
      1
    );

    assert.equal(
      counters.player1.equity,
      1
    );

    assert.equal(
      counters.player2.losses,
      1
    );
  }
);

test(
  "Deve dividir equity igualmente em caso de empate",
  () => {
    const counters = {
      player1: {
        wins: 0,
        ties: 0,
        losses: 0,
        equity: 0
      },
      player2: {
        wins: 0,
        ties: 0,
        losses: 0,
        equity: 0
      }
    };

    recordSimulation(
      counters,
      ["player1", "player2"]
    );

    assert.equal(
      counters.player1.ties,
      1
    );

    assert.equal(
      counters.player2.ties,
      1
    );

    assert.equal(
      counters.player1.equity,
      0.5
    );

    assert.equal(
      counters.player2.equity,
      0.5
    );
  }
);


/* =========================================================
   09. CÁLCULO DE EQUITY NO RIVER
========================================================= */

test(
  "Deve calcular vitória exata no river",
  () => {
    const result = calculateHandEquity({
      players: createPlayers(),
      communityCards: createRiverCards()
    });

    assert.equal(
      result.exact,
      true
    );

    assert.equal(
      result.totalSimulations,
      1
    );

    assert.equal(
      result.results[0].equity,
      100
    );

    assert.equal(
      result.results[1].equity,
      0
    );

    assert.equal(
      result.results[0].wins,
      1
    );

    assert.equal(
      result.results[1].losses,
      1
    );
  }
);

test(
  "Deve calcular empate exato no river",
  () => {
    const result = calculateHandEquity({
      players: createRoyalFlushPlayers(),
      communityCards: createRoyalFlushBoard()
    });

    assert.equal(
      result.exact,
      true
    );

    assert.equal(
      result.results[0].ties,
      1
    );

    assert.equal(
      result.results[1].ties,
      1
    );

    assert.equal(
      result.results[0].equity,
      50
    );

    assert.equal(
      result.results[1].equity,
      50
    );
  }
);


/* =========================================================
   10. SIMULAÇÃO ANTES DO RIVER
========================================================= */

test(
  "Deve simular cartas restantes no flop",
  () => {
    const result = calculateHandEquity({
      players: createPlayers(),

      communityCards: [
        { rank: "2", suit: "clubs" },
        { rank: "3", suit: "diamonds" },
        { rank: "7", suit: "hearts" }
      ],

      iterations: 100,

      random: () => 0.5
    });

    assert.equal(
      result.exact,
      false
    );

    assert.equal(
      result.totalSimulations,
      100
    );

    assert.equal(
      result.results.length,
      2
    );

    for (const player of result.results) {
      assert.ok(
        player.equity >= 0 &&
        player.equity <= 100
      );

      assert.equal(
        player.wins +
        player.ties +
        player.losses,
        100
      );
    }
  }
);

test(
  "Deve calcular equity no turn",
  () => {
    const result = calculateHandEquity({
      players: createPlayers(),

      communityCards: [
        { rank: "2", suit: "clubs" },
        { rank: "3", suit: "diamonds" },
        { rank: "7", suit: "hearts" },
        { rank: "9", suit: "spades" }
      ],

      iterations: 50,

      random: () => 0.5
    });

    assert.equal(
      result.totalSimulations,
      50
    );

    assert.equal(
      result.communityCardsRemaining,
      1
    );
  }
);


/* =========================================================
   11. INTEGRIDADE
========================================================= */

test(
  "Não deve modificar as cartas originais dos jogadores",
  () => {
    const players = createPlayers();

    const communityCards = createRiverCards();

    const playersSnapshot = structuredClone(players);

    const boardSnapshot = structuredClone(
      communityCards
    );

    calculateHandEquity({
      players,
      communityCards
    });

    assert.deepEqual(
      players,
      playersSnapshot
    );

    assert.deepEqual(
      communityCards,
      boardSnapshot
    );
  }
);

test(
  "Deve manter a soma das equities em 100%",
  () => {
    const result = calculateHandEquity({
      players: createRoyalFlushPlayers(),

      communityCards: createRoyalFlushBoard()
    });

    const totalEquity = result.results.reduce(
      (sum, player) => sum + player.equity,
      0
    );

    assert.equal(
      totalEquity,
      100
    );
  }
);
