
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createGameState,
  validateGameState
} = require("../gameState");

const {
  validateActionState,
  validateActingPlayer,
  synchronizeGame,
  executePlayerAction
} = require("../actionManager");


/* =========================================================
   01. FIXTURES
========================================================= */

function createPlayer(uid, seat, chips = 10000) {
  return {
    uid,
    seat,
    chips,
    bet: 0,
    totalContribution: 0,

    folded: false,
    allIn: false,
    sittingOut: false,
    acted: false,
    canRaise: true
  };
}


function createGame(playerCount = 3) {
  const players = Array.from(
    { length: playerCount },
    (_, index) => createPlayer(
      `player-${index + 1}`,
      index
    )
  );

  const handState = {
    handId: "test-hand-001",
    players,
    communityCards: [],
    burnedCards: [],
    status: "active",
    street: "preflop"
  };

  const gameState = createGameState(handState);

  gameState.currentTurnUid = players[0].uid;
  gameState.currentTurnSeat = players[0].seat;

  gameState.betting.currentTurnUid =
    players[0].uid;

  validateGameState(gameState);

  return gameState;
}


function snapshot(gameState) {
  return structuredClone(gameState);
}


/* =========================================================
   02. VALIDAR ESTADO PARA AÇÃO
========================================================= */

test("Deve aceitar um estado válido para receber ação", () => {
  const gameState = createGame();

  assert.equal(
    validateActionState(gameState),
    true
  );
});


test("Não deve aceitar ação em mão finalizada", () => {
  const gameState = createGame();

  gameState.status = "finished";
  gameState.street = "finished";

  assert.throws(
    () => validateActionState(gameState),
    /Não é possível realizar ações/
  );
});


test("Não deve aceitar ação em showdown", () => {
  const gameState = createGame();

  gameState.status = "showdown";
  gameState.street = "showdown";

  assert.throws(
    () => validateActionState(gameState),
    /Não é possível realizar ações/
  );
});


test("Não deve aceitar ação sem jogador no turno", () => {
  const gameState = createGame();

  gameState.currentTurnUid = null;
  gameState.currentTurnSeat = null;
  gameState.betting.currentTurnUid = null;

  assert.throws(
    () => validateActionState(gameState),
    /Não existe um jogador com o turno ativo/
  );
});


test("Não deve aceitar ação quando a rodada está concluída", () => {
  const gameState = createGame();

  gameState.betting.roundComplete = true;
  gameState.bettingComplete = true;

  assert.throws(
    () => validateActionState(gameState),
    /rodada de apostas já foi concluída/
  );
});


test("Não deve aceitar turnos inconsistentes entre os motores", () => {
  const gameState = createGame();

  gameState.betting.currentTurnUid = "player-2";

  assert.throws(
    () => validateActionState(gameState),
    /O jogador do turno diverge entre Game State e Betting Engine/
  );
});


/* =========================================================
   03. VALIDAR IDENTIDADE DO JOGADOR
========================================================= */

test("Deve identificar corretamente o jogador da vez", () => {
  const gameState = createGame();

  const player = validateActingPlayer(
    gameState,
    "player-1"
  );

  assert.equal(player.uid, "player-1");
});


test("Não deve aceitar identificador vazio", () => {
  const gameState = createGame();

  assert.throws(
    () => validateActingPlayer(gameState, ""),
    /Identificador do jogador inválido/
  );
});


test("Não deve aceitar identificador que não seja string", () => {
  const gameState = createGame();

  assert.throws(
    () => validateActingPlayer(gameState, 123),
    /Identificador do jogador inválido/
  );
});


test("Não deve permitir ação fora do turno", () => {
  const gameState = createGame();

  assert.throws(
    () => validateActingPlayer(
      gameState,
      "player-2"
    ),
    /Não é a vez deste jogador/
  );
});


test("Não deve permitir ação de jogador eliminado por fold", () => {
  const gameState = createGame();

  gameState.players[0].folded = true;
  gameState.betting.players["player-1"].folded = true;

  assert.throws(
    () => validateActingPlayer(
      gameState,
      "player-1"
    ),
    /não pode realizar esta ação/
  );
});


test("Não deve permitir ação de jogador all-in", () => {
  const gameState = createGame();

  gameState.players[0].allIn = true;
  gameState.players[0].chips = 0;

  gameState.betting.players["player-1"].allIn = true;
  gameState.betting.players["player-1"].chips = 0;

  assert.throws(
    () => validateActingPlayer(
      gameState,
      "player-1"
    ),
    /não pode realizar esta ação/
  );
});


test("Não deve permitir ação de jogador sentado fora", () => {
  const gameState = createGame();

  gameState.players[0].sittingOut = true;
  gameState.betting.players["player-1"].sittingOut = true;

  assert.throws(
    () => validateActingPlayer(
      gameState,
      "player-1"
    ),
    /não pode realizar esta ação/
  );
});


test("Não deve permitir ação de jogador sem fichas", () => {
  const gameState = createGame();

  gameState.players[0].chips = 0;
  gameState.betting.players["player-1"].chips = 0;

  assert.throws(
    () => validateActingPlayer(
      gameState,
      "player-1"
    ),
    /não pode realizar esta ação/
  );
});


/* =========================================================
   04. SINCRONIZAÇÃO
========================================================= */

test("Deve sincronizar o estado financeiro do jogo", () => {
  const gameState = createGame();

  const result = synchronizeGame(gameState);

  assert.equal(result, gameState);

  assert.equal(
    gameState.pot,
    gameState.betting.pot
  );

  assert.equal(
    gameState.currentBet,
    gameState.betting.currentBet
  );
});


test("Deve manter os dados financeiros dos jogadores sincronizados", () => {
  const gameState = createGame();

  synchronizeGame(gameState);

  for (const player of gameState.players) {
    const bettingPlayer =
      gameState.betting.players[player.uid];

    assert.equal(player.chips, bettingPlayer.chips);
    assert.equal(player.bet, bettingPlayer.bet);

    assert.equal(
      player.totalContribution,
      bettingPlayer.totalContribution
    );
  }
});


/* =========================================================
   05. EXECUTAR AÇÃO — CHECK
========================================================= */

test("Deve executar check quando não existe aposta a pagar", () => {
  const gameState = createGame();

  const result = executePlayerAction(
    gameState,
    "player-1",
    "check"
  );

  assert.equal(
    result.actionResult.action,
    "check"
  );

  assert.equal(
    result.actionResult.uid,
    "player-1"
  );

  assert.equal(
    result.actionResult.paid,
    0
  );

  assert.equal(
    result.gameState,
    gameState
  );

  assert.equal(
    gameState.players[0].acted,
    true
  );

  assert.notEqual(
    gameState.currentTurnUid,
    "player-1"
  );

  assert.equal(
    validateGameState(gameState),
    true
  );
});


/* =========================================================
   06. EXECUTAR AÇÃO — FOLD
========================================================= */

test("Deve executar fold e atualizar o jogador", () => {
  const gameState = createGame();

  const result = executePlayerAction(
    gameState,
    "player-1",
    "fold"
  );

  assert.equal(
    result.actionResult.action,
    "fold"
  );

  assert.equal(
    result.actionResult.uid,
    "player-1"
  );

  assert.equal(
    gameState.players[0].folded,
    true
  );

  assert.equal(
    gameState.betting.players["player-1"].folded,
    true
  );

  assert.equal(
    validateGameState(gameState),
    true
  );
});


/* =========================================================
   07. VALIDAÇÃO DE PARÂMETROS
========================================================= */

test("Não deve aceitar ação inexistente", () => {
  const gameState = createGame();

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-1",
      "invalid-action"
    ),
    /Ação de poker inválida/
  );
});


test("Não deve aceitar valor negativo", () => {
  const gameState = createGame();

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-1",
      "raise",
      -100
    ),
    /Valor da ação inválido/
  );
});


test("Não deve aceitar valor decimal", () => {
  const gameState = createGame();

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-1",
      "raise",
      100.5
    ),
    /Valor da ação inválido/
  );
});


test("Não deve aceitar valor que não seja inteiro seguro", () => {
  const gameState = createGame();

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-1",
      "raise",
      Number.MAX_SAFE_INTEGER + 1
    ),
    /Valor da ação inválido/
  );
});


test("Não deve aceitar valor adicional em fold", () => {
  const gameState = createGame();

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-1",
      "fold",
      100
    ),
    /não aceita um valor adicional/
  );
});


test("Não deve aceitar valor adicional em check", () => {
  const gameState = createGame();

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-1",
      "check",
      100
    ),
    /não aceita um valor adicional/
  );
});


test("Não deve aceitar valor adicional em call", () => {
  const gameState = createGame();

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-1",
      "call",
      100
    ),
    /não aceita um valor adicional/
  );
});


test("Não deve aceitar valor adicional em all-in", () => {
  const gameState = createGame();

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-1",
      "all-in",
      100
    ),
    /não aceita um valor adicional/
  );
});


test("Não deve aceitar raise igual a zero", () => {
  const gameState = createGame();

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-1",
      "raise",
      0
    ),
    /aumento precisa ser maior que zero/
  );
});


/* =========================================================
   08. INTEGRIDADE DO ESTADO
========================================================= */

test("Ação inválida não deve modificar o estado original", () => {
  const gameState = createGame();
  const originalState = snapshot(gameState);

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-1",
      "invalid-action"
    )
  );

  assert.deepEqual(
    gameState,
    originalState
  );
});


test("Jogador fora do turno não deve modificar o estado", () => {
  const gameState = createGame();
  const originalState = snapshot(gameState);

  assert.throws(
    () => executePlayerAction(
      gameState,
      "player-2",
      "check"
    )
  );

  assert.deepEqual(
    gameState,
    originalState
  );
});


test("Estado deve continuar válido depois de uma ação bem-sucedida", () => {
  const gameState = createGame();

  executePlayerAction(
    gameState,
    "player-1",
    "check"
  );

  assert.equal(
    validateGameState(gameState),
    true
  );
});


test("Deve manter a referência original do estado após commit", () => {
  const gameState = createGame();

  const result = executePlayerAction(
    gameState,
    "player-1",
    "check"
  );

  assert.strictEqual(
    result.gameState,
    gameState
  );
});
