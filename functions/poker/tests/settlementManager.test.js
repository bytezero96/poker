
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createGameState,
  validateGameState,
  applyFinancialChanges
} = require("../gameState");

const {
  validateSettlementResult,
  validatePayoutDistribution,
  validateUncalledBetResult,
  validatePlayerBalances,
  validateSettlementIntegrity,
  calculateTotalChips,
  settleShowdown
} = require("../settlementManager");


/* =========================================================
   HELPERS
========================================================= */

function player(uid, seat, chips, totalContribution, options = {}) {
  return {
    uid,
    seat,
    chips,
    bet: 0,
    totalContribution,
    folded: options.folded ?? false,
    allIn: options.allIn ?? false,
    sittingOut: options.sittingOut ?? false,
    acted: options.acted ?? false,
    canRaise: options.canRaise ?? true
  };
}

function createState(players) {
  return createGameState({
    handId: "settlement-test-hand",
    status: "showdown",
    street: "showdown",
    communityCards: [],
    burnedCards: [],
    players
  });
}

function createResult({
  type = "showdown",
  totalPot,
  winners = ["A"],
  payouts,
  refundAmount = 0,
  refundUid = null
}) {
  return {
    type,
    totalPot,
    uncalledBet: {
      refunded: refundAmount > 0,
      amount: refundAmount,
      uid: refundUid,
      pot: totalPot
    },
    winners,
    evaluations: {},
    pots: [],
    payouts,
    payoutPending: true
  };
}

function createNormalState() {
  return createState([
    player("A", 0, 900, 100),
    player("B", 1, 900, 100)
  ]);
}

function createNormalResult() {
  return createResult({
    totalPot: 200,
    winners: ["A"],
    payouts: {
      A: 200,
      B: 0
    }
  });
}

function createRefundState() {
  return createState([
    player("A", 0, 900, 100),
    player("B", 1, 800, 200),
    player("C", 2, 700, 300)
  ]);
}

function createRefundResult() {
  return createResult({
    totalPot: 500,
    winners: ["A"],
    payouts: {
      A: 500,
      B: 0,
      C: 0
    },
    refundAmount: 100,
    refundUid: "C"
  });
}


/* =========================================================
   01. VALIDAR RESULTADO DA LIQUIDAÇÃO
========================================================= */

test("Deve aceitar resultado válido de showdown", () => {
  assert.equal(
    validateSettlementResult(createNormalResult()),
    true
  );
});

test("Deve aceitar resultado válido de pote não contestado", () => {
  const result = createResult({
    type: "uncontested",
    totalPot: 200,
    winners: ["A"],
    payouts: {
      A: 200,
      B: 0
    }
  });

  assert.equal(
    validateSettlementResult(result),
    true
  );
});

test("Deve rejeitar resultado inexistente", () => {
  assert.throws(
    () => validateSettlementResult(null)
  );
});

test("Deve rejeitar tipo de resultado inválido", () => {
  const result = createNormalResult();
  result.type = "invalid";

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar pagamento que não esteja pendente", () => {
  const result = createNormalResult();
  result.payoutPending = false;

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar pote negativo", () => {
  const result = createNormalResult();
  result.totalPot = -100;

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar lista de vencedores vazia", () => {
  const result = createNormalResult();
  result.winners = [];

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar vencedor duplicado", () => {
  const result = createNormalResult();
  result.winners = ["A", "A"];

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar distribuição de pagamentos ausente", () => {
  const result = createNormalResult();
  result.payouts = null;

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar lista de potes inválida", () => {
  const result = createNormalResult();
  result.pots = {};

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar devolução com identificação inválida", () => {
  const result = createRefundResult();
  result.uncalledBet.uid = null;

  assert.throws(
    () => validateSettlementResult(result)
  );
});


/* =========================================================
   02. VALIDAR DISTRIBUIÇÃO DOS PAGAMENTOS
========================================================= */

test("Deve aceitar distribuição financeira correta", () => {
  const state = createNormalState();
  const result = createNormalResult();

  assert.equal(
    validatePayoutDistribution(state, result),
    true
  );
});

test("Deve rejeitar pagamento para jogador inexistente", () => {
  const state = createNormalState();
  const result = createNormalResult();

  result.payouts = {
    A: 100,
    B: 0,
    X: 100
  };

  assert.throws(
    () => validatePayoutDistribution(state, result)
  );
});

test("Deve rejeitar quantidade incorreta de pagamentos", () => {
  const state = createNormalState();
  const result = createNormalResult();

  result.payouts = {
    A: 200
  };

  assert.throws(
    () => validatePayoutDistribution(state, result)
  );
});

test("Deve rejeitar pagamento negativo", () => {
  const state = createNormalState();
  const result = createNormalResult();

  result.payouts.A = -100;
  result.payouts.B = 300;

  assert.throws(
    () => validatePayoutDistribution(state, result)
  );
});

test("Deve rejeitar pagamento com valor decimal", () => {
  const state = createNormalState();
  const result = createNormalResult();

  result.payouts.A = 100.5;
  result.payouts.B = 99.5;

  assert.throws(
    () => validatePayoutDistribution(state, result)
  );
});

test("Deve rejeitar distribuição que diverge do pote", () => {
  const state = createNormalState();
  const result = createNormalResult();

  result.payouts.A = 150;
  result.payouts.B = 0;

  assert.throws(
    () => validatePayoutDistribution(state, result)
  );
});

test("Deve rejeitar vencedor sem pagamento", () => {
  const state = createNormalState();
  const result = createNormalResult();

  result.payouts.A = 0;
  result.payouts.B = 200;

  assert.throws(
    () => validatePayoutDistribution(state, result)
  );
});


/* =========================================================
   03. VALIDAR DEVOLUÇÃO DE APOSTA NÃO IGUALADA
========================================================= */

test("Deve aceitar resultado sem devolução", () => {
  const state = createNormalState();
  const result = createNormalResult();

  assert.equal(
    validateUncalledBetResult(state, result),
    true
  );
});

test("Deve aceitar devolução de aposta não igualada", () => {
  const state = createRefundState();
  const result = createRefundResult();

  assert.equal(
    validateUncalledBetResult(state, result),
    true
  );
});

test("Deve rejeitar valor incorreto de devolução", () => {
  const state = createRefundState();
  const result = createRefundResult();

  result.uncalledBet.amount = 50;

  assert.throws(
    () => validateUncalledBetResult(state, result)
  );
});

test("Deve rejeitar devolução para jogador incorreto", () => {
  const state = createRefundState();
  const result = createRefundResult();

  result.uncalledBet.uid = "A";

  assert.throws(
    () => validateUncalledBetResult(state, result)
  );
});

test("Deve rejeitar pote incompatível com a devolução", () => {
  const state = createRefundState();
  const result = createRefundResult();

  result.totalPot = 400;

  assert.throws(
    () => validateUncalledBetResult(state, result)
  );
});


/* =========================================================
   04. VALIDAR SALDOS DOS JOGADORES
========================================================= */

test("Deve aceitar saldos finais válidos", () => {
  const state = createNormalState();
  const result = createNormalResult();

  assert.equal(
    validatePlayerBalances(state, result),
    true
  );
});

test("Deve aceitar saldo com devolução de aposta", () => {
  const state = createRefundState();
  const result = createRefundResult();

  assert.equal(
    validatePlayerBalances(state, result),
    true
  );
});

test("Deve rejeitar saldo final acima do limite seguro", () => {
  const state = createNormalState();
  const result = createNormalResult();

  state.players[0].chips = Number.MAX_SAFE_INTEGER;

  assert.throws(
    () => validatePlayerBalances(state, result)
  );
});


/* =========================================================
   05. CALCULAR TOTAL DE FICHAS
========================================================= */

test("Deve calcular corretamente o total de fichas", () => {
  const state = createNormalState();

  assert.equal(
    calculateTotalChips(state),
    1800
  );
});

test("Deve calcular total de fichas com três jogadores", () => {
  const state = createRefundState();

  assert.equal(
    calculateTotalChips(state),
    2400
  );
});

test("Deve rejeitar estado inválido no cálculo de fichas", () => {
  assert.throws(
    () => calculateTotalChips(null)
  );
});

test("Deve rejeitar saldo negativo no cálculo de fichas", () => {
  const state = createNormalState();
  state.players[0].chips = -100;

  assert.throws(
    () => calculateTotalChips(state)
  );
});


/* =========================================================
   06. LIQUIDAÇÃO NORMAL
========================================================= */

test("Deve liquidar pote normal corretamente", () => {
  const state = createNormalState();
  const result = createNormalResult();

  const settlement = settleShowdown(state, result);

  assert.equal(settlement.settled, true);
  assert.equal(settlement.totalPot, 200);
  assert.equal(state.players[0].chips, 1100);
  assert.equal(state.players[1].chips, 900);
});

test("Deve zerar o pote após a liquidação", () => {
  const state = createNormalState();

  settleShowdown(state, createNormalResult());

  assert.equal(state.pot, 0);
  assert.equal(state.betting.pot, 0);
});

test("Deve zerar as apostas dos jogadores", () => {
  const state = createNormalState();

  settleShowdown(state, createNormalResult());

  for (const current of state.players) {
    assert.equal(current.bet, 0);
    assert.equal(current.totalContribution, 0);
  }
});

test("Deve zerar a aposta atual após a liquidação", () => {
  const state = createNormalState();

  settleShowdown(state, createNormalResult());

  assert.equal(state.currentBet, 0);
  assert.equal(state.betting.currentBet, 0);
});

test("Deve registrar a liquidação no estado do jogo", () => {
  const state = createNormalState();

  settleShowdown(state, createNormalResult());

  assert.equal(state.settlement.settled, true);
  assert.equal(state.settlement.type, "showdown");
  assert.equal(state.settlement.totalPot, 200);
});


/* =========================================================
   07. DIVISÃO DO POTE
========================================================= */

test("Deve dividir o pote entre dois vencedores", () => {
  const state = createNormalState();

  const result = createResult({
    totalPot: 200,
    winners: ["A", "B"],
    payouts: {
      A: 100,
      B: 100
    }
  });

  settleShowdown(state, result);

  assert.equal(state.players[0].chips, 1000);
  assert.equal(state.players[1].chips, 1000);
});

test("Deve aceitar distribuição com ficha indivisível", () => {
  const state = createState([
    player("A", 0, 966, 34),
    player("B", 1, 966, 34),
    player("C", 2, 967, 33)
  ]);

  const result = createResult({
    totalPot: 101,
    winners: ["A", "B"],
    payouts: {
      A: 51,
      B: 50,
      C: 0
    }
  });

  settleShowdown(state, result);

  assert.equal(state.players[0].chips, 1017);
  assert.equal(state.players[1].chips, 1016);
  assert.equal(state.players[2].chips, 967);

  assert.equal(state.pot, 0);
  assert.equal(state.betting.pot, 0);
});


/* =========================================================
   08. DEVOLUÇÃO DE APOSTA NÃO IGUALADA
========================================================= */

test("Deve devolver aposta não igualada ao jogador correto", () => {
  const state = createRefundState();
  const result = createRefundResult();

  settleShowdown(state, result);

  assert.equal(state.players[2].chips, 800);
});

test("Deve distribuir o pote após a devolução", () => {
  const state = createRefundState();
  const result = createRefundResult();

  settleShowdown(state, result);

  assert.equal(state.players[0].chips, 1400);
  assert.equal(state.players[1].chips, 800);
  assert.equal(state.players[2].chips, 800);
});

test("Deve zerar contribuições após devolução e pagamento", () => {
  const state = createRefundState();

  settleShowdown(state, createRefundResult());

  for (const current of state.players) {
    assert.equal(current.totalContribution, 0);
    assert.equal(current.bet, 0);
  }

  assert.equal(state.pot, 0);
});


/* =========================================================
   09. CONSERVAÇÃO DAS FICHAS
========================================================= */

test("Deve conservar todas as fichas após liquidação normal", () => {
  const state = createNormalState();
  const initialTotal = calculateTotalChips(state) + state.pot;

  settleShowdown(state, createNormalResult());

  assert.equal(
    calculateTotalChips(state),
    initialTotal
  );
});

test("Deve conservar todas as fichas após devolução", () => {
  const state = createRefundState();
  const initialTotal = calculateTotalChips(state) + state.pot;

  settleShowdown(state, createRefundResult());

  assert.equal(
    calculateTotalChips(state),
    initialTotal
  );
});

test("Deve validar integridade após liquidação", () => {
  const state = createNormalState();
  const expectedTotal = calculateTotalChips(state) + state.pot;

  settleShowdown(state, createNormalResult());

  assert.equal(
    validateSettlementIntegrity(state, expectedTotal),
    true
  );
});


/* =========================================================
   10. ROLLBACK E PROTEÇÃO DO ESTADO
========================================================= */

test("Deve restaurar estado após erro em alteração financeira", () => {
  const state = createNormalState();
  const original = structuredClone(state);

  assert.throws(() => {
    applyFinancialChanges(state, betting => {
      betting.pot = 999;
      throw new Error("Falha simulada.");
    });
  });

  assert.deepEqual(state, original);
});

test("Não deve modificar estado quando a distribuição é inválida", () => {
  const state = createNormalState();
  const original = structuredClone(state);

  const result = createNormalResult();
  result.payouts.A = 100;

  assert.throws(
    () => settleShowdown(state, result)
  );

  assert.deepEqual(state, original);
});

test("Não deve modificar o resultado original durante a liquidação", () => {
  const state = createNormalState();
  const result = createNormalResult();
  const originalResult = structuredClone(result);

  settleShowdown(state, result);

  assert.deepEqual(result, originalResult);
});


/* =========================================================
   11. BLOQUEAR LIQUIDAÇÃO DUPLICADA
========================================================= */

test("Não deve permitir liquidar a mesma mão duas vezes", () => {
  const state = createNormalState();
  const result = createNormalResult();

  settleShowdown(state, result);

  assert.throws(
    () => settleShowdown(state, result),
    /já foi liquidada/
  );
});

test("Deve preservar saldos após tentativa de liquidação duplicada", () => {
  const state = createNormalState();
  const result = createNormalResult();

  settleShowdown(state, result);

  const original = structuredClone(state);

  assert.throws(
    () => settleShowdown(state, result)
  );

  assert.deepEqual(state, original);
});


/* =========================================================
   12. INTEGRIDADE DO ESTADO FINAL
========================================================= */

test("Deve manter Game State sincronizado com Betting Engine", () => {
  const state = createNormalState();

  settleShowdown(state, createNormalResult());

  assert.equal(
    validateGameState(state),
    true
  );
});

test("Deve retornar liquidação concluída e pote restante zerado", () => {
  const state = createNormalState();

  const result = settleShowdown(
    state,
    createNormalResult()
  );

  assert.equal(result.settled, true);
  assert.equal(result.remainingPot, 0);
});

test("Deve registrar vencedores e pagamentos no estado final", () => {
  const state = createNormalState();

  settleShowdown(state, createNormalResult());

  assert.deepEqual(
    state.settlement.winners,
    ["A"]
  );

  assert.deepEqual(
    state.settlement.payouts,
    {
      A: 200,
      B: 0
    }
  );
});
