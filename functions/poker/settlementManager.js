
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createGameState
} = require("../gameState");

const {
  resolveShowdown
} = require("../showdownManager");

const {
  validateSettlementResult,
  validatePayoutDistribution,
  validateUncalledBetResult,
  validatePlayerBalances,
  applySettlement,
  validateSettlementIntegrity,
  calculateTotalChips,
  settleShowdown
} = require("../settlementManager");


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
  contribution,
  options = {}
) {
  return {
    uid,
    seat,
    holeCards,

    chips: options.chips ?? (1000 - contribution),
    bet: 0,
    totalContribution: contribution,

    folded: options.folded ?? false,
    allIn: options.allIn ?? false,
    sittingOut: options.sittingOut ?? false,
    acted: options.acted ?? false,
    canRaise: options.canRaise ?? true
  };
}

const royalBoard = [
  card("10", "hearts"),
  card("J", "hearts"),
  card("Q", "hearts"),
  card("K", "hearts"),
  card("A", "hearts")
];

const normalBoard = [
  card("A", "hearts"),
  card("K", "clubs"),
  card("Q", "diamonds"),
  card("7", "spades"),
  card("2", "hearts")
];

function createState(players, communityCards = normalBoard) {
  return createGameState({
    handId: "hand-test-001",
    status: "showdown",
    street: "showdown",
    communityCards,
    burnedCards: [],
    players
  });
}

function createNormalFixture() {
  const state = createState([
    player("A", 0, [
      card("A", "clubs"),
      card("A", "diamonds")
    ], 100),

    player("B", 1, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100)
  ]);

  const result = resolveShowdown(state);

  return { state, result };
}

function createTieFixture() {
  const state = createState([
    player("A", 0, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100),

    player("B", 1, [
      card("4", "clubs"),
      card("5", "diamonds")
    ], 100)
  ], royalBoard);

  const result = resolveShowdown(state);

  return { state, result };
}

function createUncalledBetFixture() {
  const state = createState([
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
  ]);

  const result = resolveShowdown(state);

  return { state, result };
}


/* =========================================================
   01. VALIDAR RESULTADO DA LIQUIDAÇÃO
========================================================= */

test("Deve aceitar resultado válido do showdown", () => {
  const { result } = createNormalFixture();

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
  const { result } = createNormalFixture();

  result.type = "invalid";

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar pagamento que não esteja pendente", () => {
  const { result } = createNormalFixture();

  result.payoutPending = false;

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar pote total negativo", () => {
  const { result } = createNormalFixture();

  result.totalPot = -100;

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar resultado sem vencedores", () => {
  const { result } = createNormalFixture();

  result.winners = [];

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar vencedores duplicados", () => {
  const { result } = createNormalFixture();

  result.winners = ["A", "A"];

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar dados de devolução inválidos", () => {
  const { result } = createNormalFixture();

  result.uncalledBet.amount = -100;

  assert.throws(
    () => validateSettlementResult(result)
  );
});

test("Deve rejeitar devolução sem identificação do jogador", () => {
  const { result } = createNormalFixture();

  result.uncalledBet = {
    refunded: true,
    amount: 100,
    uid: null,
    pot: 100
  };

  assert.throws(
    () => validateSettlementResult(result)
  );
});


/* =========================================================
   02. VALIDAR DISTRIBUIÇÃO DOS PAGAMENTOS
========================================================= */

test("Deve aceitar distribuição financeira válida", () => {
  const { state, result } = createNormalFixture();

  assert.equal(
    validatePayoutDistribution(state, result),
    true
  );
});

test("Deve rejeitar pagamento destinado a jogador inexistente", () => {
  const { state, result } = createNormalFixture();

  result.payouts.C = 0;

  assert.throws(
    () => validatePayoutDistribution(state, result)
  );
});

test("Deve rejeitar valor de pagamento negativo", () => {
  const { state, result } = createNormalFixture();

  result.payouts.A = -100;
  result.payouts.B = 300;

  assert.throws(
    () => validatePayoutDistribution(state, result)
  );
});

test("Deve rejeitar distribuição que não corresponde ao pote", () => {
  const { state, result } = createNormalFixture();

  result.payouts.A = 50;
  result.payouts.B = 50;

  assert.throws(
    () => validatePayoutDistribution(state, result)
  );
});

test("Deve rejeitar vencedor sem pagamento positivo", () => {
  const { state, result } = createNormalFixture();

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
  const { state, result } = createNormalFixture();

  assert.equal(
    validateUncalledBetResult(state, result),
    true
  );
});

test("Deve aceitar devolução de aposta não igualada", () => {
  const { state, result } = createUncalledBetFixture();

  assert.equal(result.uncalledBet.amount, 100);
  assert.equal(result.uncalledBet.uid, "C");

  assert.equal(
    validateUncalledBetResult(state, result),
    true
  );
});

test("Deve rejeitar valor incorreto de devolução", () => {
  const { state, result } = createUncalledBetFixture();

  result.uncalledBet.amount = 50;

  assert.throws(
    () => validateUncalledBetResult(state, result)
  );
});

test("Deve rejeitar pote incompatível com a devolução", () => {
  const { state, result } = createUncalledBetFixture();

  result.totalPot = 600;

  assert.throws(
    () => validateUncalledBetResult(state, result)
  );
});


/* =========================================================
   04. VALIDAR SALDOS DOS JOGADORES
========================================================= */

test("Deve aceitar saldos válidos para liquidação", () => {
  const { state, result } = createNormalFixture();

  assert.equal(
    validatePlayerBalances(state, result),
    true
  );
});

test("Deve rejeitar saldo final acima do limite seguro", () => {
  const state = createState([
    player("A", 0, [
      card("A", "clubs"),
      card("A", "diamonds")
    ], 100, {
      chips: Number.MAX_SAFE_INTEGER
    }),

    player("B", 1, [
      card("2", "clubs"),
      card("3", "diamonds")
    ], 100)
  ]);

  const result = resolveShowdown(state);

  assert.throws(
    () => validatePlayerBalances(state, result)
  );
});


/* =========================================================
   05. CALCULAR TOTAL DE FICHAS
========================================================= */

test("Deve calcular total de fichas dos jogadores", () => {
  const { state } = createNormalFixture();

  assert.equal(
    calculateTotalChips(state),
    1800
  );
});

test("Deve rejeitar estado inválido no cálculo de fichas", () => {
  assert.throws(
    () => calculateTotalChips(null)
  );
});

test("Deve rejeitar saldo inválido no cálculo de fichas", () => {
  const { state } = createNormalFixture();

  state.players[0].chips = -100;

  assert.throws(
    () => calculateTotalChips(state)
  );
});


/* =========================================================
   06. APLICAR LIQUIDAÇÃO
========================================================= */

test("Deve liquidar pote normal e entregar fichas ao vencedor", () => {
  const { state, result } = createNormalFixture();

  const settlement = settleShowdown(state, result);

  assert.equal(settlement.settled, true);
  assert.equal(settlement.type, "showdown");
  assert.equal(settlement.totalPot, 200);

  assert.equal(state.players[0].chips, 1100);
  assert.equal(state.players[1].chips, 900);

  assert.equal(state.pot, 0);
  assert.equal(state.betting.pot, 0);
});

test("Deve dividir corretamente o pote em caso de empate", () => {
  const { state, result } = createTieFixture();

  settleShowdown(state, result);

  assert.equal(state.players[0].chips, 1000);
  assert.equal(state.players[1].chips, 1000);

  assert.equal(state.pot, 0);
});

test("Deve devolver aposta não igualada e distribuir o pote restante", () => {
  const { state, result } = createUncalledBetFixture();

  const settlement = settleShowdown(state, result);

  const playerC = state.players.find(
    player => player.uid === "C"
  );

  assert.equal(settlement.uncalledBet.amount, 100);
  assert.equal(settlement.uncalledBet.uid, "C");

  assert.equal(playerC.chips, 1000);

  assert.equal(state.pot, 0);
  assert.equal(state.betting.pot, 0);
});

test("Deve zerar apostas individuais após a liquidação", () => {
  const { state, result } = createNormalFixture();

  settleShowdown(state, result);

  for (const current of state.players) {
    assert.equal(current.bet, 0);
    assert.equal(current.totalContribution, 0);
  }
});

test("Deve zerar a aposta atual após a liquidação", () => {
  const { state, result } = createNormalFixture();

  settleShowdown(state, result);

  assert.equal(state.currentBet, 0);
  assert.equal(state.betting.currentBet, 0);
});


/* =========================================================
   07. CONSERVAÇÃO DE FICHAS
========================================================= */

test("Deve conservar todas as fichas após a liquidação", () => {
  const { state, result } = createNormalFixture();

  const originalTotal =
    calculateTotalChips(state) + state.pot;

  settleShowdown(state, result);

  const finalTotal = calculateTotalChips(state);

  assert.equal(finalTotal, originalTotal);
});

test("Deve conservar fichas após empate", () => {
  const { state, result } = createTieFixture();

  const originalTotal =
    calculateTotalChips(state) + state.pot;

  settleShowdown(state, result);

  assert.equal(
    calculateTotalChips(state),
    originalTotal
  );
});

test("Deve conservar fichas após devolução e side pots", () => {
  const { state, result } = createUncalledBetFixture();

  const originalTotal =
    calculateTotalChips(state) + state.pot;

  settleShowdown(state, result);

  assert.equal(
    calculateTotalChips(state),
    originalTotal
  );
});


/* =========================================================
   08. INTEGRIDADE APÓS LIQUIDAÇÃO
========================================================= */

test("Deve aceitar estado financeiro íntegro após liquidação", () => {
  const { state, result } = createNormalFixture();

  const expectedTotal =
    calculateTotalChips(state) + state.pot;

  settleShowdown(state, result);

  assert.equal(
    validateSettlementIntegrity(state, expectedTotal),
    true
  );
});

test("Deve rejeitar pote que não foi zerado", () => {
  const { state } = createNormalFixture();

  assert.throws(
    () => validateSettlementIntegrity(state, 2000)
  );
});

test("Deve rejeitar contribuição residual após liquidação", () => {
  const { state, result } = createNormalFixture();

  settleShowdown(state, result);

  state.players[0].totalContribution = 10;

  assert.throws(
    () => validateSettlementIntegrity(
      state,
      calculateTotalChips(state)
    )
  );
});


/* =========================================================
   09. ROLLBACK FINANCEIRO
========================================================= */

test("Deve restaurar estado original quando pagamento falhar", () => {
  const { state } = createNormalFixture();

  const original = structuredClone(state);

  const invalidResult = {
    uncalledBet: {
      refunded: false,
      amount: 0,
      uid: null
    },

    payouts: {
      A: 100,
      JOGADOR_INEXISTENTE: 100
    }
  };

  assert.throws(
    () => applySettlement(state, invalidResult)
  );

  assert.deepEqual(state, original);
});

test("Deve preservar estado original quando a liquidação for rejeitada", () => {
  const { state, result } = createNormalFixture();

  const original = structuredClone(state);

  result.payouts.A = -100;

  assert.throws(
    () => settleShowdown(state, result)
  );

  assert.deepEqual(state, original);
});


/* =========================================================
   10. BLOQUEAR LIQUIDAÇÃO DUPLICADA
========================================================= */

test("Não deve permitir liquidar a mesma mão duas vezes", () => {
  const { state, result } = createNormalFixture();

  settleShowdown(state, result);

  assert.throws(
    () => settleShowdown(state, result),
    /já foi liquidada/
  );
});

test("Deve registrar os dados da liquidação no estado", () => {
  const { state, result } = createNormalFixture();

  settleShowdown(state, result);

  assert.equal(state.settlement.settled, true);
  assert.equal(state.settlement.type, "showdown");
  assert.equal(state.settlement.totalPot, 200);

  assert.deepEqual(
    state.settlement.winners,
    result.winners
  );

  assert.deepEqual(
    state.settlement.payouts,
    result.payouts
  );
});
