
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateUncalledBetState,
  getContributionLevels,
  calculateUncalledBet,
  refundUncalledBet,
  processUncalledBet
} = require("../uncalledBetManager");


/* =========================================================
   01. FIXTURES
========================================================= */

function createPlayer(uid, contribution, chips = 1000) {
  return {
    uid,
    chips,
    totalContribution: contribution,
    folded: false,
    allIn: false
  };
}

function createGameState(players) {
  const totalPot = players.reduce(
    (total, player) => total + player.totalContribution,
    0
  );

  return {
    players: players.map(player => ({ ...player })),

    pot: totalPot,

    betting: {
      pot: totalPot,

      players: Object.fromEntries(
        players.map(player => [
          player.uid,
          { ...player }
        ])
      )
    }
  };
}


/* =========================================================
   02. VALIDAR ESTADO
========================================================= */

test("Deve validar estado financeiro consistente", () => {
  const state = createGameState([
    createPlayer("A", 500),
    createPlayer("B", 300)
  ]);

  assert.equal(validateUncalledBetState(state), true);
});

test("Deve rejeitar estado inexistente", () => {
  assert.throws(
    () => validateUncalledBetState(null),
    /Estado do jogo inválido/
  );
});

test("Deve rejeitar lista de jogadores inválida", () => {
  const state = createGameState([]);
  state.players = null;

  assert.throws(
    () => validateUncalledBetState(state),
    /Lista de jogadores inválida/
  );
});

test("Deve rejeitar Betting Engine inexistente", () => {
  const state = createGameState([]);
  state.betting = null;

  assert.throws(
    () => validateUncalledBetState(state),
    /Betting Engine inválido/
  );
});

test("Deve rejeitar pote negativo", () => {
  const state = createGameState([]);
  state.pot = -100;

  assert.throws(
    () => validateUncalledBetState(state),
    /Pote inválido/
  );
});

test("Deve rejeitar UID duplicado", () => {
  const state = createGameState([
    createPlayer("A", 100),
    createPlayer("A", 100)
  ]);

  assert.throws(
    () => validateUncalledBetState(state),
    /UID duplicado/
  );
});

test("Deve rejeitar jogador sem UID", () => {
  const state = createGameState([
    createPlayer("", 100)
  ]);

  assert.throws(
    () => validateUncalledBetState(state),
    /Jogador inválido/
  );
});

test("Deve rejeitar saldo negativo", () => {
  const state = createGameState([
    createPlayer("A", 100, -100)
  ]);

  assert.throws(
    () => validateUncalledBetState(state),
    /Saldo de fichas inválido/
  );
});

test("Deve rejeitar contribuição negativa", () => {
  const state = createGameState([
    createPlayer("A", -100)
  ]);

  // Mantém o pote válido para que a validação
  // alcance especificamente a contribuição negativa.
  state.pot = 0;
  state.betting.pot = 0;

  assert.throws(
    () => validateUncalledBetState(state),
    /Contribuição total inválida/
  );
});

test("Deve rejeitar jogador ausente no Betting Engine", () => {
  const state = createGameState([
    createPlayer("A", 100)
  ]);

  delete state.betting.players.A;

  assert.throws(
    () => validateUncalledBetState(state),
    /Jogador ausente no Betting Engine/
  );
});

test("Deve rejeitar divergência de saldo entre motores", () => {
  const state = createGameState([
    createPlayer("A", 100)
  ]);

  state.betting.players.A.chips = 500;

  assert.throws(
    () => validateUncalledBetState(state),
    /Estado financeiro divergente/
  );
});

test("Deve rejeitar divergência de contribuição entre motores", () => {
  const state = createGameState([
    createPlayer("A", 100)
  ]);

  state.betting.players.A.totalContribution = 50;

  assert.throws(
    () => validateUncalledBetState(state),
    /Estado financeiro divergente/
  );
});


/* =========================================================
   03. NÍVEIS DE CONTRIBUIÇÃO
========================================================= */

test("Deve ordenar contribuições da maior para a menor", () => {
  const players = [
    createPlayer("A", 300),
    createPlayer("B", 700),
    createPlayer("C", 200)
  ];

  assert.deepEqual(
    getContributionLevels(players),
    [700, 300, 200]
  );
});

test("Deve aceitar lista vazia de contribuições", () => {
  assert.deepEqual(
    getContributionLevels([]),
    []
  );
});

test("Deve rejeitar lista inválida de contribuições", () => {
  assert.throws(
    () => getContributionLevels(null),
    /Lista de jogadores inválida/
  );
});


/* =========================================================
   04. CALCULAR APOSTA NÃO IGUALADA
========================================================= */

test("Deve identificar aposta não igualada", () => {
  const players = [
    createPlayer("A", 500),
    createPlayer("B", 300),
    createPlayer("C", 300)
  ];

  assert.deepEqual(
    calculateUncalledBet(players),
    {
      amount: 200,
      uid: "A"
    }
  );
});

test("Deve retornar zero quando as maiores contribuições são iguais", () => {
  const players = [
    createPlayer("A", 500),
    createPlayer("B", 500),
    createPlayer("C", 300)
  ];

  assert.deepEqual(
    calculateUncalledBet(players),
    {
      amount: 0,
      uid: null
    }
  );
});

test("Deve retornar zero quando todas as contribuições são iguais", () => {
  const players = [
    createPlayer("A", 300),
    createPlayer("B", 300),
    createPlayer("C", 300)
  ];

  assert.deepEqual(
    calculateUncalledBet(players),
    {
      amount: 0,
      uid: null
    }
  );
});

test("Deve considerar contribuição zero quando existe apenas um jogador", () => {
  const players = [
    createPlayer("A", 500)
  ];

  assert.deepEqual(
    calculateUncalledBet(players),
    {
      amount: 500,
      uid: "A"
    }
  );
});

test("Deve retornar zero para lista vazia", () => {
  assert.deepEqual(
    calculateUncalledBet([]),
    {
      amount: 0,
      uid: null
    }
  );
});

test("Deve identificar corretamente o jogador com maior contribuição", () => {
  const players = [
    createPlayer("A", 200),
    createPlayer("B", 800),
    createPlayer("C", 500)
  ];

  assert.deepEqual(
    calculateUncalledBet(players),
    {
      amount: 300,
      uid: "B"
    }
  );
});


/* =========================================================
   05. DEVOLVER A APOSTA
========================================================= */

test("Deve devolver fichas ao jogador correto", () => {
  const state = createGameState([
    createPlayer("A", 500, 500),
    createPlayer("B", 300, 700)
  ]);

  const result = refundUncalledBet(state, {
    amount: 200,
    uid: "A"
  });

  assert.deepEqual(result, {
    refunded: true,
    amount: 200,
    uid: "A"
  });

  assert.equal(state.players[0].chips, 700);
  assert.equal(state.players[0].totalContribution, 300);

  assert.equal(state.betting.players.A.chips, 700);
  assert.equal(state.betting.players.A.totalContribution, 300);

  assert.equal(state.pot, 600);
  assert.equal(state.betting.pot, 600);
});

test("Não deve devolver quando o valor é zero", () => {
  const state = createGameState([
    createPlayer("A", 100)
  ]);

  const result = refundUncalledBet(state, {
    amount: 0,
    uid: null
  });

  assert.deepEqual(result, {
    refunded: false,
    amount: 0,
    uid: null
  });
});

test("Deve rejeitar jogador inexistente na devolução", () => {
  const state = createGameState([
    createPlayer("A", 100)
  ]);

  assert.throws(
    () => refundUncalledBet(state, {
      amount: 50,
      uid: "B"
    }),
    /Jogador da devolução não encontrado/
  );
});

test("Deve rejeitar devolução superior à contribuição", () => {
  const state = createGameState([
    createPlayer("A", 100)
  ]);

  assert.throws(
    () => refundUncalledBet(state, {
      amount: 200,
      uid: "A"
    }),
    /excede a contribuição/
  );
});

test("Deve rejeitar devolução superior ao pote", () => {
  const state = createGameState([
    createPlayer("A", 100)
  ]);

  // A devolução não excede a contribuição,
  // mas excede o valor disponível no pote.
  state.pot = 25;
  state.betting.pot = 25;

  assert.throws(
    () => refundUncalledBet(state, {
      amount: 50,
      uid: "A"
    }),
    /excede o valor disponível no pote/
  );
});

test("Deve rejeitar saldo que ultrapassa o limite seguro", () => {
  const state = createGameState([
    createPlayer("A", 100, Number.MAX_SAFE_INTEGER)
  ]);

  assert.throws(
    () => refundUncalledBet(state, {
      amount: 50,
      uid: "A"
    }),
    /Saldo de fichas excede/
  );
});


/* =========================================================
   06. PROCESSAR APOSTA NÃO IGUALADA
========================================================= */

test("Deve processar devolução completa da aposta não igualada", () => {
  const state = createGameState([
    createPlayer("A", 500, 500),
    createPlayer("B", 300, 700),
    createPlayer("C", 300, 700)
  ]);

  const result = processUncalledBet(state);

  assert.deepEqual(result, {
    refunded: true,
    amount: 200,
    uid: "A",
    pot: 900
  });

  assert.equal(state.players[0].chips, 700);
  assert.equal(state.players[0].totalContribution, 300);

  assert.equal(state.pot, 900);
  assert.equal(state.betting.pot, 900);
});

test("Não deve alterar estado quando não existe aposta não igualada", () => {
  const state = createGameState([
    createPlayer("A", 500),
    createPlayer("B", 500),
    createPlayer("C", 300)
  ]);

  const originalPlayers = structuredClone(state.players);
  const originalPot = state.pot;

  const result = processUncalledBet(state);

  assert.equal(result.refunded, false);
  assert.equal(result.amount, 0);
  assert.equal(result.uid, null);

  assert.deepEqual(state.players, originalPlayers);
  assert.equal(state.pot, originalPot);
});

test("Deve preservar o estado original quando a validação falha", () => {
  const state = createGameState([
    createPlayer("A", 500),
    createPlayer("B", 300)
  ]);

  state.betting.players.A.chips = 999;

  const originalPlayers = structuredClone(state.players);
  const originalPot = state.pot;

  assert.throws(
    () => processUncalledBet(state),
    /Estado financeiro divergente/
  );

  assert.deepEqual(state.players, originalPlayers);
  assert.equal(state.pot, originalPot);
});

test("Deve atualizar os dois motores após a devolução", () => {
  const state = createGameState([
    createPlayer("A", 800, 200),
    createPlayer("B", 500, 500),
    createPlayer("C", 500, 500)
  ]);

  processUncalledBet(state);

  assert.equal(state.players[0].chips, 500);
  assert.equal(state.betting.players.A.chips, 500);

  assert.equal(state.players[0].totalContribution, 500);
  assert.equal(state.betting.players.A.totalContribution, 500);

  assert.equal(state.pot, 1500);
  assert.equal(state.betting.pot, 1500);

  assert.equal(validateUncalledBetState(state), true);
});


/* =========================================================
   07. INTEGRIDADE FINANCEIRA
========================================================= */

test("A devolução não deve alterar a quantidade total de fichas", () => {
  const state = createGameState([
    createPlayer("A", 500, 500),
    createPlayer("B", 300, 700),
    createPlayer("C", 300, 700)
  ]);

  const totalBefore = state.players.reduce(
    (total, player) => total + player.chips + player.totalContribution,
    0
  );

  processUncalledBet(state);

  const totalAfter = state.players.reduce(
    (total, player) => total + player.chips + player.totalContribution,
    0
  );

  assert.equal(totalAfter, totalBefore);
});

test("A soma das contribuições deve corresponder ao pote após devolução", () => {
  const state = createGameState([
    createPlayer("A", 900),
    createPlayer("B", 600),
    createPlayer("C", 600)
  ]);

  processUncalledBet(state);

  const contributionTotal = state.players.reduce(
    (total, player) => total + player.totalContribution,
    0
  );

  assert.equal(contributionTotal, state.pot);
  assert.equal(state.pot, state.betting.pot);
});
