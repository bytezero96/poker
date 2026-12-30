
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  ACTIONS,
  createBettingState,
  postBlind,
  applyAction,
  getActivePlayers,
  getPlayersWhoCanAct,
  isBettingRoundComplete,
  validateState
} = require("../poker/betting");


function createPlayers(overrides = {}) {
  return [
    {
      uid: "p1",
      chips: 1000,
      ...(overrides.p1 || {})
    },
    {
      uid: "p2",
      chips: 1000,
      ...(overrides.p2 || {})
    }
  ];
}


function createState(overrides = {}) {
  return createBettingState(
    createPlayers(overrides)
  );
}


/* =========================================================
   01. CRIAÇÃO E VALIDAÇÃO
========================================================= */

test("Deve criar estado inicial válido", () => {
  const state = createState();

  assert.equal(state.pot, 0);
  assert.equal(state.currentBet, 0);
  assert.equal(state.minRaise, 200);
  assert.equal(state.roundComplete, false);
  assert.equal(validateState(state), true);
});


test("Deve disponibilizar todas as ações permitidas", () => {
  assert.deepEqual(ACTIONS, [
    "fold",
    "check",
    "call",
    "raise",
    "all-in"
  ]);
});


test("Deve rejeitar estado com pote inconsistente", () => {
  const state = createState();

  state.pot = 500;

  assert.throws(
    () => validateState(state),
    /pote não corresponde/
  );
});


/* =========================================================
   02. BLINDS
========================================================= */

test("Small Blind e Big Blind devem atualizar o pote", () => {
  const state = createState();

  const smallBlind = postBlind(
    state,
    "p1",
    100
  );

  const bigBlind = postBlind(
    state,
    "p2",
    200
  );

  assert.equal(smallBlind, 100);
  assert.equal(bigBlind, 200);

  assert.equal(state.players.p1.chips, 900);
  assert.equal(state.players.p2.chips, 800);

  assert.equal(state.players.p1.bet, 100);
  assert.equal(state.players.p2.bet, 200);

  assert.equal(state.currentBet, 200);
  assert.equal(state.pot, 300);
});


test("Blind deve permitir pagamento parcial de jogador com poucas fichas", () => {
  const state = createState({
    p1: { chips: 50 }
  });

  const paid = postBlind(
    state,
    "p1",
    100
  );

  assert.equal(paid, 50);
  assert.equal(state.players.p1.chips, 0);
  assert.equal(state.players.p1.bet, 50);
  assert.equal(state.players.p1.allIn, true);
  assert.equal(state.pot, 50);
});


/* =========================================================
   03. AÇÕES BÁSICAS
========================================================= */

test("Fold deve retirar o jogador da mão", () => {
  const state = createState();

  state.currentTurnUid = "p1";

  const result = applyAction(
    state,
    "p1",
    "fold"
  );

  assert.equal(state.players.p1.folded, true);
  assert.equal(state.players.p1.acted, true);
  assert.equal(result.action, "fold");
  assert.equal(result.roundComplete, true);
});


test("Check deve marcar o jogador como ativo na rodada", () => {
  const state = createState();

  state.currentTurnUid = "p1";

  const result = applyAction(
    state,
    "p1",
    "check"
  );

  assert.equal(state.players.p1.acted, true);
  assert.equal(state.players.p1.canRaise, false);
  assert.equal(result.paid, 0);
  assert.equal(result.roundComplete, false);
});


test("Call deve completar a aposta pendente", () => {
  const state = createBettingState([
    {
      uid: "p1",
      chips: 900,
      bet: 100
    },
    {
      uid: "p2",
      chips: 800,
      bet: 200
    }
  ]);

  state.currentTurnUid = "p1";

  const result = applyAction(
    state,
    "p1",
    "call"
  );

  assert.equal(result.toCall, 100);
  assert.equal(result.paid, 100);

  assert.equal(state.players.p1.chips, 800);
  assert.equal(state.players.p1.bet, 200);
  assert.equal(state.pot, 400);
});


/* =========================================================
   04. AUMENTOS
========================================================= */

test("Raise válido deve atualizar aposta e pote", () => {
  const state = createBettingState([
    {
      uid: "p1",
      chips: 1000
    },
    {
      uid: "p2",
      chips: 800,
      bet: 200
    }
  ]);

  state.currentTurnUid = "p1";

  const result = applyAction(
    state,
    "p1",
    "raise",
    400
  );

  assert.equal(result.paid, 400);
  assert.equal(result.raiseSize, 200);

  assert.equal(state.players.p1.bet, 400);
  assert.equal(state.players.p1.chips, 600);

  assert.equal(state.currentBet, 400);
  assert.equal(state.minRaise, 200);
  assert.equal(state.pot, 600);
});


test("Raise abaixo do mínimo deve ser rejeitado", () => {
  const state = createBettingState([
    {
      uid: "p1",
      chips: 1000
    },
    {
      uid: "p2",
      chips: 800,
      bet: 200
    }
  ]);

  state.currentTurnUid = "p1";

  assert.throws(
    () => applyAction(
      state,
      "p1",
      "raise",
      300
    ),
    /Aumento mínimo/
  );

  assert.equal(state.pot, 200);
  assert.equal(state.players.p1.chips, 1000);
});


test("Aumento completo deve reabrir as ações dos adversários", () => {
  const state = createBettingState([
    {
      uid: "p1",
      chips: 1000
    },
    {
      uid: "p2",
      chips: 800,
      bet: 200,
      acted: true,
      canRaise: false
    }
  ]);

  state.currentTurnUid = "p1";

  applyAction(
    state,
    "p1",
    "raise",
    400
  );

  assert.equal(state.players.p2.acted, false);
  assert.equal(state.players.p2.canRaise, true);
});


/* =========================================================
   05. ALL-IN
========================================================= */

test("All-in deve colocar todas as fichas no pote", () => {
  const state = createBettingState([
    {
      uid: "p1",
      chips: 150
    },
    {
      uid: "p2",
      chips: 1000,
      bet: 200
    }
  ]);

  state.currentTurnUid = "p1";

  const result = applyAction(
    state,
    "p1",
    "all-in"
  );

  assert.equal(result.paid, 150);

  assert.equal(state.players.p1.chips, 0);
  assert.equal(state.players.p1.bet, 150);
  assert.equal(state.players.p1.allIn, true);

  assert.equal(state.currentBet, 200);
  assert.equal(state.pot, 350);
});


test("All-in curto deve aumentar a aposta sem alterar o aumento mínimo", () => {
  const state = createBettingState([
    {
      uid: "p1",
      chips: 250
    },
    {
      uid: "p2",
      chips: 800,
      bet: 200,
      acted: true,
      canRaise: false
    }
  ]);

  state.currentTurnUid = "p1";

  const result = applyAction(
    state,
    "p1",
    "all-in"
  );

  assert.equal(result.raiseSize, 50);

  assert.equal(state.currentBet, 250);
  assert.equal(state.minRaise, 200);

  assert.equal(state.players.p2.canRaise, false);
  assert.equal(state.players.p2.acted, true);
});


/* =========================================================
   06. CONTROLE DE TURNO E AÇÕES INVÁLIDAS
========================================================= */

test("Jogador fora do turno não pode agir", () => {
  const state = createState();

  state.currentTurnUid = "p1";

  assert.throws(
    () => applyAction(
      state,
      "p2",
      "check"
    ),
    /Não é a vez/
  );
});


test("Check deve ser rejeitado quando existe aposta pendente", () => {
  const state = createBettingState([
    {
      uid: "p1",
      chips: 900
    },
    {
      uid: "p2",
      chips: 800,
      bet: 200
    }
  ]);

  state.currentTurnUid = "p1";

  assert.throws(
    () => applyAction(
      state,
      "p1",
      "check"
    ),
    /aposta pendente/
  );
});


test("Ação inexistente deve ser rejeitada", () => {
  const state = createState();

  state.currentTurnUid = "p1";

  assert.throws(
    () => applyAction(
      state,
      "p1",
      "invented-action"
    ),
    /Ação de poker inválida/
  );
});


/* =========================================================
   07. JOGADORES E CONCLUSÃO DA RODADA
========================================================= */

test("Deve identificar jogadores ativos", () => {
  const state = createBettingState([
    {
      uid: "p1",
      chips: 1000,
      folded: true
    },
    {
      uid: "p2",
      chips: 1000,
      sittingOut: true
    },
    {
      uid: "p3",
      chips: 1000
    },
    {
      uid: "p4",
      chips: 1000
    }
  ]);

  assert.equal(getActivePlayers(state).length, 2);
});


test("Deve excluir jogadores all-in da lista de quem pode agir", () => {
  const state = createBettingState([
    {
      uid: "p1",
      chips: 0
    },
    {
      uid: "p2",
      chips: 1000
    }
  ]);

  assert.equal(getPlayersWhoCanAct(state).length, 1);
  assert.equal(getPlayersWhoCanAct(state)[0].uid, "p2");
});


test("Rodada deve terminar quando todos os jogadores passam", () => {
  const state = createState();

  state.currentTurnUid = "p1";

  applyAction(
    state,
    "p1",
    "check"
  );

  assert.equal(isBettingRoundComplete(state), false);

  state.currentTurnUid = "p2";

  const result = applyAction(
    state,
    "p2",
    "check"
  );

  assert.equal(result.roundComplete, true);
  assert.equal(state.roundComplete, true);
});
