const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateAssistantState,
  validateAssistantCards,
  analyzePreflop,
  analyzePostflop,
  analyzeBettingSituation,
  recommendAction,
  analyzeHand
} = require("../handAssistant");

const {
  startHand
} = require("../handManager");


/* =========================================================
   HELPERS
========================================================= */

function createGameState() {
  const result = startHand({
    players: [
      {
        uid: "player1",
        name: "Player 1",
        seat: 0,
        chips: 10000
      },
      {
        uid: "player2",
        name: "Player 2",
        seat: 1,
        chips: 10000
      }
    ],
    handId: "assistant-test-001",
    smallBlind: 100,
    bigBlind: 200
  });

  return result.gameState;
}


/* =========================================================
   01. VALIDAÇÃO
========================================================= */

test(
  "Deve aceitar um estado válido",
  () => {
    const gameState = createGameState();

    assert.equal(
      validateAssistantState(gameState),
      true
    );
  }
);

test(
  "Não deve aceitar estado inexistente",
  () => {
    assert.throws(
      () => {
        validateAssistantState(null);
      },
      /Estado do assistente inválido/
    );
  }
);

test(
  "Não deve analisar uma mão finalizada",
  () => {
    const gameState = createGameState();

    gameState.status = "finished";

    assert.throws(
      () => {
        analyzeHand(gameState, "player1");
      },
      /mão ativa/
    );
  }
);

test(
  "Não deve aceitar etapa inválida",
  () => {
    const gameState = createGameState();

    gameState.street = "invalid";

    assert.throws(
      () => {
        validateAssistantState(gameState);
      },
      /Etapa da mão inválida/
    );
  }
);


/* =========================================================
   02. VALIDAÇÃO DAS CARTAS
========================================================= */

test(
  "Deve aceitar cartas válidas",
  () => {
    const cards = [
      { rank: "A", suit: "hearts" },
      { rank: "K", suit: "spades" }
    ];

    assert.equal(
      validateAssistantCards(cards),
      true
    );
  }
);

test(
  "Não deve aceitar cartas duplicadas",
  () => {
    const cards = [
      { rank: "A", suit: "hearts" },
      { rank: "A", suit: "hearts" }
    ];

    assert.throws(
      () => {
        validateAssistantCards(cards);
      },
      /Cartas duplicadas/
    );
  }
);

test(
  "Não deve aceitar carta com naipe inválido",
  () => {
    const cards = [
      { rank: "A", suit: "invalid" }
    ];

    assert.throws(
      () => {
        validateAssistantCards(cards);
      },
      /Carta inválida/
    );
  }
);


/* =========================================================
   03. ANÁLISE PRÉ-FLOP
========================================================= */

test(
  "Deve identificar par de ases como mão premium",
  () => {
    const result = analyzePreflop([
      { rank: "A", suit: "hearts" },
      { rank: "A", suit: "spades" }
    ]);

    assert.equal(
      result.strength,
      "premium"
    );

    assert.equal(
      result.pair,
      true
    );

    assert.equal(
      result.score,
      95
    );
  }
);

test(
  "Deve identificar cartas do mesmo naipe",
  () => {
    const result = analyzePreflop([
      { rank: "A", suit: "hearts" },
      { rank: "K", suit: "hearts" }
    ]);

    assert.equal(
      result.suited,
      true
    );

    assert.equal(
      result.strength,
      "strong"
    );
  }
);

test(
  "Deve identificar cartas conectadas",
  () => {
    const result = analyzePreflop([
      { rank: "8", suit: "hearts" },
      { rank: "9", suit: "spades" }
    ]);

    assert.equal(
      result.connected,
      true
    );
  }
);

test(
  "Deve identificar uma mão inicial fraca",
  () => {
    const result = analyzePreflop([
      { rank: "2", suit: "hearts" },
      { rank: "7", suit: "spades" }
    ]);

    assert.equal(
      result.strength,
      "weak"
    );
  }
);


/* =========================================================
   04. ANÁLISE PÓS-FLOP
========================================================= */

test(
  "Deve avaliar corretamente uma mão pós-flop",
  () => {
    const result = analyzePostflop(
      [
        { rank: "10", suit: "hearts" },
        { rank: "J", suit: "hearts" }
      ],
      [
        { rank: "Q", suit: "hearts" },
        { rank: "K", suit: "hearts" },
        { rank: "A", suit: "hearts" }
      ]
    );

    assert.ok(result.evaluation);

    assert.equal(
      result.stage,
      "postflop"
    );

    assert.equal(
      result.strength,
      "premium"
    );
  }
);

test(
  "Não deve avaliar flop com quantidade incorreta de cartas",
  () => {
    assert.throws(
      () => {
        analyzePostflop(
          [
            { rank: "A", suit: "hearts" },
            { rank: "K", suit: "spades" }
          ],
          [
            { rank: "Q", suit: "clubs" },
            { rank: "J", suit: "diamonds" }
          ]
        );
      },
      /Quantidade de cartas comunitárias inválida/
    );
  }
);


/* =========================================================
   05. SITUAÇÃO DAS APOSTAS
========================================================= */

test(
  "Deve calcular corretamente o valor para pagar",
  () => {
    const gameState = {
      currentBet: 500,
      pot: 1000
    };

    const result = analyzeBettingSituation(
      gameState,
      {},
      {
        bet: 200,
        chips: 5000,
        canRaise: true,
        allIn: false
      }
    );

    assert.equal(
      result.callAmount,
      300
    );

    assert.equal(
      result.potAfterCall,
      1300
    );

    assert.equal(
      result.facingBet,
      true
    );
  }
);

test(
  "Deve identificar quando não existe aposta para pagar",
  () => {
    const result = analyzeBettingSituation(
      {
        currentBet: 200,
        pot: 300
      },
      {},
      {
        bet: 200,
        chips: 5000,
        canRaise: true,
        allIn: false
      }
    );

    assert.equal(
      result.callAmount,
      0
    );

    assert.equal(
      result.facingBet,
      false
    );
  }
);


/* =========================================================
   06. RECOMENDAÇÕES
========================================================= */

test(
  "Deve recomendar raise com mão premium",
  () => {
    const result = recommendAction(
      {
        strength: "premium",
        score: 95
      },
      {
        facingBet: false,
        canRaise: true,
        callAmount: 0,
        potOdds: 0
      }
    );

    assert.equal(
      result.action,
      "raise"
    );
  }
);

test(
  "Deve recomendar check sem aposta e mão fraca",
  () => {
    const result = recommendAction(
      {
        strength: "weak",
        score: 20
      },
      {
        facingBet: false,
        canRaise: true,
        callAmount: 0,
        potOdds: 0
      }
    );

    assert.equal(
      result.action,
      "check"
    );
  }
);

test(
  "Deve recomendar fold quando o preço do call supera a força estimada",
  () => {
    const result = recommendAction(
      {
        strength: "weak",
        score: 20
      },
      {
        facingBet: true,
        canRaise: true,
        callAmount: 500,
        potOdds: 0.5
      }
    );

    assert.equal(
      result.action,
      "fold"
    );
  }
);


/* =========================================================
   07. ANÁLISE INTEGRADA
========================================================= */

test(
  "Deve analisar uma mão completa de um jogador",
  () => {
    const gameState = createGameState();

    const player = gameState.players.find(
      item => item.uid === "player1"
    );

    player.holeCards = [
      { rank: "A", suit: "hearts" },
      { rank: "A", suit: "spades" }
    ];

    const result = analyzeHand(
      gameState,
      "player1"
    );

    assert.equal(
      result.uid,
      "player1"
    );

    assert.equal(
      result.street,
      "preflop"
    );

    assert.equal(
      result.hand.strength,
      "premium"
    );

    assert.equal(
      result.recommendation.action,
      "raise"
    );
  }
);

test(
  "Não deve analisar jogador inexistente",
  () => {
    const gameState = createGameState();

    assert.throws(
      () => {
        analyzeHand(
          gameState,
          "unknown-player"
        );
      },
      /Jogador não encontrado/
    );
  }
);

test(
  "Não deve alterar o estado original durante a análise",
  () => {
    const gameState = createGameState();

    const snapshot = structuredClone(
      gameState
    );

    analyzeHand(
      gameState,
      "player1"
    );

    assert.deepEqual(
      gameState,
      snapshot
    );
  }
);
