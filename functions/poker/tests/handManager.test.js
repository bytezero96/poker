const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateHandManagerState,
  cloneGameState,
  commitGameState,
  startHand,
  performAction,
  advanceHand,
  validateHandResult,
  isHandFinished
} = require("../handManager");


/* =========================================================
   HELPERS
========================================================= */

function createPlayers() {
  return [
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
  ];
}

function createStartedHand() {
  const result = startHand({
    players: createPlayers(),
    previousDealerSeat: null,
    handId: "hand-test-001",
    smallBlind: 100,
    bigBlind: 200
  });

  return result.gameState;
}

function completeBettingRound(gameState) {
  let attempts = 0;

  while (!gameState.bettingComplete) {
    attempts++;

    if (attempts > 10) {
      throw new Error(
        "A rodada de apostas não foi concluída."
      );
    }

    const uid = gameState.currentTurnUid;

    assert.ok(uid);

    const player = gameState.players.find(
      item => item.uid === uid
    );

    assert.ok(player);

    const toCall =
      gameState.currentBet - player.bet;

    const action = toCall > 0
      ? "call"
      : "check";

    performAction(
      gameState,
      uid,
      action,
      0
    );
  }

  return gameState;
}


/* =========================================================
   01. INICIALIZAÇÃO
========================================================= */

test(
  "Deve inicializar uma nova mão corretamente",
  () => {
    const result = startHand({
      players: createPlayers(),
      previousDealerSeat: null,
      handId: "hand-init-001"
    });

    assert.ok(result.gameState);

    assert.equal(
      result.gameState.handId,
      "hand-init-001"
    );

    assert.equal(
      result.gameState.status,
      "active"
    );

    assert.equal(
      result.gameState.street,
      "preflop"
    );

    assert.equal(
      result.gameState.players.length,
      2
    );

    assert.equal(
      result.gameState.players.every(
        player => player.holeCards.length === 2
      ),
      true
    );

    assert.equal(
      result.gameState.betting.blindsPosted,
      true
    );

    assert.ok(result.firstTurn.uid);

    assert.equal(
      validateHandManagerState(result.gameState),
      true
    );
  }
);

test(
  "Não deve inicializar uma mão com menos de dois jogadores",
  () => {
    assert.throws(
      () => {
        startHand({
          players: [
            {
              uid: "player1",
              seat: 0,
              chips: 10000
            }
          ],
          handId: "hand-invalid-001"
        });
      },
      /pelo menos dois jogadores ativos/
    );
  }
);


/* =========================================================
   02. CLONAGEM E COMMIT
========================================================= */

test(
  "Deve criar uma cópia independente do estado",
  () => {
    const gameState = createStartedHand();

    const clonedState = cloneGameState(
      gameState
    );

    assert.notEqual(
      clonedState,
      gameState
    );

    assert.notEqual(
      clonedState.players,
      gameState.players
    );

    assert.notEqual(
      clonedState.betting,
      gameState.betting
    );

    clonedState.players[0].chips -= 100;

    assert.notEqual(
      clonedState.players[0].chips,
      gameState.players[0].chips
    );
  }
);

test(
  "Deve confirmar alterações no estado original",
  () => {
    const gameState = createStartedHand();

    const source = cloneGameState(
      gameState
    );

    source.testProperty = "committed";

    commitGameState(
      gameState,
      source
    );

    assert.equal(
      gameState.testProperty,
      "committed"
    );
  }
);


/* =========================================================
   03. VALIDAÇÃO
========================================================= */

test(
  "Deve aceitar um estado válido",
  () => {
    const gameState = createStartedHand();

    assert.equal(
      validateHandManagerState(gameState),
      true
    );
  }
);

test(
  "Não deve aceitar um estado inválido",
  () => {
    assert.throws(
      () => {
        validateHandManagerState(null);
      },
      /Estado geral do jogo inválido/
    );
  }
);


/* =========================================================
   04. EXECUÇÃO DE AÇÕES
========================================================= */

test(
  "Deve executar uma ação válida de um jogador",
  () => {
    const gameState = createStartedHand();

    const uid = gameState.currentTurnUid;

    const player = gameState.players.find(
      item => item.uid === uid
    );

    const action =
      gameState.currentBet > player.bet
        ? "call"
        : "check";

    const result = performAction(
      gameState,
      uid,
      action
    );

    assert.ok(result.gameState);

    assert.equal(
      result.actionResult.uid,
      uid
    );

    assert.equal(
      result.actionResult.action,
      action
    );

    assert.equal(
      validateHandManagerState(gameState),
      true
    );
  }
);

test(
  "Não deve executar ação em uma mão finalizada",
  () => {
    const gameState = createStartedHand();

    gameState.status = "finished";
    gameState.street = "finished";

    gameState.bringIn = 0;
    gameState.betting.bringIn = 0;

    assert.throws(
      () => {
        performAction(
          gameState,
          gameState.currentTurnUid,
          "fold"
        );
      },
      /estado geral|mão inativa/i
    );
  }
);

test(
  "Não deve alterar o estado original quando uma ação falha",
  () => {
    const gameState = createStartedHand();

    const snapshot = structuredClone(
      gameState
    );

    assert.throws(
      () => {
        performAction(
          gameState,
          gameState.currentTurnUid,
          "invalid-action"
        );
      },
      /Ação de poker inválida/
    );

    assert.deepEqual(
      gameState,
      snapshot
    );
  }
);


/* =========================================================
   05. AVANÇO DA MÃO
========================================================= */

test(
  "Não deve avançar a etapa com apostas pendentes",
  () => {
    const gameState = createStartedHand();

    assert.throws(
      () => {
        advanceHand(gameState);
      },
      /apostas pendentes/
    );
  }
);

test(
  "Deve avançar para o flop após concluir o pré-flop",
  () => {
    const gameState = createStartedHand();

    completeBettingRound(gameState);

    assert.equal(
      gameState.bettingComplete,
      true
    );

    const result = advanceHand(
      gameState
    );

    assert.equal(
      result.street,
      "flop"
    );

    assert.equal(
      gameState.street,
      "flop"
    );

    assert.equal(
      gameState.communityCards.length,
      3
    );

    assert.equal(
      gameState.burnedCards.length,
      1
    );

    assert.equal(
      validateHandManagerState(gameState),
      true
    );
  }
);


/* =========================================================
   06. RESULTADO DA MÃO
========================================================= */

test(
  "Deve validar um resultado de showdown",
  () => {
    const result = {
      type: "showdown",
      totalPot: 1000,
      winners: ["player1"],
      payouts: {
        player1: 1000,
        player2: 0
      },
      payoutPending: true
    };

    assert.equal(
      validateHandResult(result),
      true
    );
  }
);

test(
  "Não deve aceitar resultado sem vencedores",
  () => {
    const result = {
      type: "showdown",
      totalPot: 1000,
      winners: [],
      payouts: {
        player1: 1000,
        player2: 0
      },
      payoutPending: true
    };

    assert.throws(
      () => {
        validateHandResult(result);
      },
      /pelo menos um vencedor/
    );
  }
);

test(
  "Não deve aceitar resultado sem liquidação pendente",
  () => {
    const result = {
      type: "showdown",
      totalPot: 1000,
      winners: ["player1"],
      payouts: {
        player1: 1000,
        player2: 0
      },
      payoutPending: false
    };

    assert.throws(
      () => {
        validateHandResult(result);
      },
      /aguardando liquidação/
    );
  }
);


/* =========================================================
   07. ESTADO FINAL
========================================================= */

test(
  "Deve identificar uma mão finalizada",
  () => {
    const gameState = createStartedHand();

    gameState.status = "finished";
    gameState.street = "finished";

    gameState.bringIn = 0;
    gameState.betting.bringIn = 0;

    assert.equal(
      isHandFinished(gameState),
      true
    );
  }
);

test(
  "Deve identificar uma mão ainda ativa",
  () => {
    const gameState = createStartedHand();

    assert.equal(
      isHandFinished(gameState),
      false
    );
  }
);
