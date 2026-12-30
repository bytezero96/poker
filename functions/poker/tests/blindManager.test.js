const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateBlindValues,
  validateBlindState,
  validatePositions,
  postBlinds
} = require("../blindManager");


/* =========================================================
   01. CRIAR ESTADO DE TESTE
========================================================= */

function createPlayer(uid, seat, chips = 1000, options = {}) {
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
    canRaise: true,
    ...options
  };
}


function createState(options = {}) {
  return {
    bringIn: 0,
    currentBet: 0,
    minRaise: 200,
    pot: 0,
    roundComplete: false,
    currentTurnUid: "player1",
    blindsPosted: false,

    players: {
      player1: createPlayer("player1", 0),
      player2: createPlayer("player2", 1),
      player3: createPlayer("player3", 2)
    },

    ...options
  };
}


const positions = {
  smallBlind: "player1",
  bigBlind: "player2"
};


/* =========================================================
   02. VALIDAR VALORES DOS BLINDS
========================================================= */

test("Valores válidos dos blinds devem ser aceitos", () => {
  assert.equal(validateBlindValues(100, 200), true);
});


test("Small blind zero deve ser rejeitado", () => {
  assert.throws(
    () => validateBlindValues(0, 200),
    /Valores dos blinds inválidos/
  );
});


test("Big blind menor que small blind deve ser rejeitado", () => {
  assert.throws(
    () => validateBlindValues(200, 100),
    /Valores dos blinds inválidos/
  );
});


test("Blinds iguais devem ser rejeitados", () => {
  assert.throws(
    () => validateBlindValues(100, 100),
    /Valores dos blinds inválidos/
  );
});


test("Valores decimais devem ser rejeitados", () => {
  assert.throws(
    () => validateBlindValues(100.5, 200),
    /Valores dos blinds inválidos/
  );
});


test("Valores negativos devem ser rejeitados", () => {
  assert.throws(
    () => validateBlindValues(-100, 200),
    /Valores dos blinds inválidos/
  );
});


test("Valores acima do limite seguro devem ser rejeitados", () => {
  assert.throws(
    () => validateBlindValues(Number.MAX_SAFE_INTEGER + 1, 200),
    /Valores dos blinds inválidos/
  );
});


/* =========================================================
   03. VALIDAR ESTADO DOS BLINDS
========================================================= */

test("Estado inicial válido deve ser aceito", () => {
  assert.equal(validateBlindState(createState()), true);
});


test("Estado inexistente deve ser rejeitado", () => {
  assert.throws(
    () => validateBlindState(null),
    /Estado de apostas inválido/
  );
});


test("Estado sem jogadores deve ser rejeitado", () => {
  assert.throws(
    () => validateBlindState({
      ...createState(),
      players: null
    }),
    /Estado de apostas inválido/
  );
});


test("Blinds já pagos devem impedir novo pagamento", () => {
  const state = createState({
    blindsPosted: true
  });

  assert.throws(
    () => validateBlindState(state),
    /Os blinds desta mão já foram pagos/
  );
});


test("Pote anterior deve impedir pagamento dos blinds", () => {
  const state = createState();

  state.players.player1.totalContribution = 100;
  state.pot = 100;

  assert.throws(
    () => validateBlindState(state),
    /Os blinds só podem ser pagos no início das apostas/
  );
});


test("Aposta anterior deve impedir pagamento dos blinds", () => {
  const state = createState();

  state.players.player1.bet = 100;
  state.players.player1.totalContribution = 100;

  state.pot = 100;
  state.currentBet = 100;

  assert.throws(
    () => validateBlindState(state),
    /Os blinds só podem ser pagos no início das apostas/
  );
});


test("Bring-in anterior deve impedir pagamento dos blinds", () => {
  const state = createState();

  state.bringIn = 100;
  state.currentBet = 100;

  assert.throws(
    () => validateBlindState(state),
    /Os blinds só podem ser pagos no início das apostas/
  );
});


/* =========================================================
   04. VALIDAR POSIÇÕES DOS JOGADORES
========================================================= */

test("Posições válidas devem ser aceitas", () => {
  const result = validatePositions(
    createState(),
    positions
  );

  assert.equal(result.smallBlindPlayer.uid, "player1");
  assert.equal(result.bigBlindPlayer.uid, "player2");
});


test("Posições inexistentes devem ser rejeitadas", () => {
  assert.throws(
    () => validatePositions(createState(), null),
    /Posições dos blinds inválidas/
  );
});


test("Identificadores vazios devem ser rejeitados", () => {
  assert.throws(
    () => validatePositions(createState(), {
      smallBlind: "",
      bigBlind: "player2"
    }),
    /Identificadores dos jogadores dos blinds inválidos/
  );
});


test("Jogadores inexistentes devem ser rejeitados", () => {
  assert.throws(
    () => validatePositions(createState(), {
      smallBlind: "player10",
      bigBlind: "player2"
    }),
    /Jogadores dos blinds não encontrados/
  );
});


test("O mesmo jogador não pode pagar os dois blinds", () => {
  assert.throws(
    () => validatePositions(createState(), {
      smallBlind: "player1",
      bigBlind: "player1"
    }),
    /Os blinds precisam pertencer a jogadores diferentes/
  );
});


test("Jogador que desistiu não pode pagar blind", () => {
  const state = createState();

  state.players.player1.folded = true;

  assert.throws(
    () => validatePositions(state, positions),
    /Jogadores inativos não podem pagar os blinds/
  );
});


test("Jogador ausente da mesa não pode pagar blind", () => {
  const state = createState();

  state.players.player2.sittingOut = true;

  assert.throws(
    () => validatePositions(state, positions),
    /Jogadores inativos não podem pagar os blinds/
  );
});


/* =========================================================
   05. PAGAMENTO DOS BLINDS
========================================================= */

test("Small blind e big blind devem ser pagos corretamente", () => {
  const state = createState();

  const result = postBlinds(
    state,
    positions,
    100,
    200
  );

  assert.equal(result.smallBlindPaid, 100);
  assert.equal(result.bigBlindPaid, 200);

  assert.equal(state.players.player1.chips, 900);
  assert.equal(state.players.player2.chips, 800);

  assert.equal(state.players.player1.bet, 100);
  assert.equal(state.players.player2.bet, 200);

  assert.equal(state.pot, 300);
  assert.equal(state.currentBet, 200);
  assert.equal(state.bringIn, 200);

  assert.equal(state.blindsPosted, true);
  assert.equal(state.smallBlindAmount, 100);
  assert.equal(state.bigBlindAmount, 200);

  assert.equal(state.smallBlindPaid, 100);
  assert.equal(state.bigBlindPaid, 200);

  assert.equal(result.roundComplete, false);
});


test("Big blind deve definir o bring-in nominal", () => {
  const state = createState();

  postBlinds(state, positions, 100, 200);

  assert.equal(state.bringIn, 200);
  assert.equal(state.currentBet, 200);
});


test("Small blind com poucas fichas deve pagar apenas o disponível", () => {
  const state = createState();

  state.players.player1.chips = 50;

  const result = postBlinds(
    state,
    positions,
    100,
    200
  );

  assert.equal(result.smallBlindPaid, 50);
  assert.equal(state.players.player1.chips, 0);
  assert.equal(state.players.player1.bet, 50);
  assert.equal(state.players.player1.allIn, true);

  assert.equal(state.pot, 250);
  assert.equal(state.bringIn, 200);
  assert.equal(state.currentBet, 200);
});


test("Big blind com poucas fichas deve pagar apenas o disponível", () => {
  const state = createState();

  state.players.player2.chips = 100;

  const result = postBlinds(
    state,
    positions,
    100,
    200
  );

  assert.equal(result.smallBlindPaid, 100);
  assert.equal(result.bigBlindPaid, 100);

  assert.equal(state.players.player2.chips, 0);
  assert.equal(state.players.player2.bet, 100);
  assert.equal(state.players.player2.allIn, true);

  assert.equal(state.pot, 200);
  assert.equal(state.bringIn, 200);
  assert.equal(state.currentBet, 200);
});


/* =========================================================
   06. INTEGRIDADE DO ESTADO
========================================================= */

test("Estado original deve permanecer intacto quando o segundo blind falhar", () => {
  const state = createState();

  state.players.player2.allIn = true;
  state.players.player2.chips = 0;

  const originalState = structuredClone(state);

  assert.throws(
    () => postBlinds(
      state,
      positions,
      100,
      200
    ),
    /Jogador não pode pagar o blind/
  );

  assert.deepEqual(state, originalState);
});


test("Pagamento dos blinds não deve alterar jogadores inativos", () => {
  const state = createState();

  state.players.player3.folded = true;

  const originalPlayer = structuredClone(
    state.players.player3
  );

  postBlinds(state, positions, 100, 200);

  assert.deepEqual(
    state.players.player3,
    originalPlayer
  );
});


test("Jogadores ativos devem ser retornados no resultado", () => {
  const state = createState();

  const result = postBlinds(
    state,
    positions,
    100,
    200
  );

  assert.equal(result.activePlayers.length, 3);

  assert.ok(
    result.activePlayers.some(
      player => player.uid === "player1"
    )
  );

  assert.ok(
    result.activePlayers.some(
      player => player.uid === "player2"
    )
  );
});


test("Estado deve impedir pagamento duplicado dos blinds", () => {
  const state = createState();

  postBlinds(state, positions, 100, 200);

  assert.throws(
    () => postBlinds(state, positions, 100, 200),
    /Os blinds desta mão já foram pagos/
  );
});


test("Resultado deve retornar o mesmo estado atualizado", () => {
  const state = createState();

  const result = postBlinds(
    state,
    positions,
    100,
    200
  );

  assert.equal(result.state, state);
  assert.equal(result.pot, state.pot);
  assert.equal(result.currentBet, state.currentBet);
  assert.equal(result.bringIn, state.bringIn);
});
