
/* =========================================================
   ROYAL FLUSH — HAND INITIALIZER TESTS
   Testes de inicialização completa de uma mão
   Node.js Test Runner
========================================================= */

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateConfiguration,
  getPositionUid,
  getBlindPositions,
  validateBlindResult,
  initializeHand
} = require("../handInitializer");


/* =========================================================
   HELPERS
========================================================= */

function createPlayers(count, chips = 10000) {
  return Array.from({ length: count }, (_, index) => ({
    uid: `player-${index + 1}`,
    name: `Player ${index + 1}`,
    seat: index,
    chips:
      typeof chips === "function"
        ? chips(index)
        : chips
  }));
}

function createHand(players, options = {}) {
  return initializeHand({
    players,
    handId: options.handId || "test-hand-001",
    previousDealerSeat:
      options.previousDealerSeat ?? null,
    smallBlind: options.smallBlind ?? 100,
    bigBlind: options.bigBlind ?? 200
  });
}


/* =========================================================
   01. VALIDATE CONFIGURATION
========================================================= */

test("1. Deve validar a configuração padrão dos blinds", () => {
  const result = validateConfiguration({});

  assert.deepEqual(result, {
    smallBlind: 100,
    bigBlind: 200
  });
});

test("2. Deve aceitar valores personalizados dos blinds", () => {
  const result = validateConfiguration({
    smallBlind: 50,
    bigBlind: 100
  });

  assert.deepEqual(result, {
    smallBlind: 50,
    bigBlind: 100
  });
});

test("3. Deve rejeitar configuração inválida", () => {
  assert.throws(
    () => validateConfiguration(null),
    /Configuração da partida inválida/
  );

  assert.throws(
    () => validateConfiguration([]),
    /Configuração da partida inválida/
  );
});

test("4. Deve rejeitar blinds inválidos", () => {
  assert.throws(
    () => validateConfiguration({
      smallBlind: 0,
      bigBlind: 200
    }),
    /Valores dos blinds inválidos/
  );

  assert.throws(
    () => validateConfiguration({
      smallBlind: 100,
      bigBlind: 100
    }),
    /Valores dos blinds inválidos/
  );

  assert.throws(
    () => validateConfiguration({
      smallBlind: 100.5,
      bigBlind: 200
    }),
    /Valores dos blinds inválidos/
  );
});


/* =========================================================
   02. GET POSITION UID
========================================================= */

test("5. Deve obter UID de uma posição em formato string", () => {
  assert.equal(
    getPositionUid("player-1", "Small Blind"),
    "player-1"
  );
});

test("6. Deve obter UID de uma posição em formato objeto", () => {
  assert.equal(
    getPositionUid(
      { uid: "player-2" },
      "Big Blind"
    ),
    "player-2"
  );
});

test("7. Deve rejeitar posições sem UID válido", () => {
  assert.throws(
    () => getPositionUid(null, "Small Blind"),
    /Não foi possível identificar/
  );

  assert.throws(
    () => getPositionUid({}, "Big Blind"),
    /Não foi possível identificar/
  );

  assert.throws(
    () => getPositionUid(" ", "Small Blind"),
    /Não foi possível identificar/
  );
});


/* =========================================================
   03. GET BLIND POSITIONS
========================================================= */

test("8. Deve identificar corretamente os jogadores dos blinds", () => {
  const handState = {
    smallBlind: "player-1",
    bigBlind: "player-2",
    players: [
      { uid: "player-1" },
      { uid: "player-2" }
    ]
  };

  assert.deepEqual(
    getBlindPositions(handState),
    {
      smallBlind: "player-1",
      bigBlind: "player-2"
    }
  );
});

test("9. Deve aceitar posições dos blinds como objetos", () => {
  const handState = {
    smallBlind: { uid: "player-1" },
    bigBlind: { uid: "player-2" },
    players: [
      { uid: "player-1" },
      { uid: "player-2" }
    ]
  };

  assert.deepEqual(
    getBlindPositions(handState),
    {
      smallBlind: "player-1",
      bigBlind: "player-2"
    }
  );
});

test("10. Deve rejeitar jogadores iguais nos dois blinds", () => {
  assert.throws(
    () => getBlindPositions({
      smallBlind: "player-1",
      bigBlind: "player-1",
      players: [
        { uid: "player-1" }
      ]
    }),
    /precisam pertencer a jogadores diferentes/
  );
});

test("11. Deve rejeitar jogadores dos blinds ausentes da mão", () => {
  assert.throws(
    () => getBlindPositions({
      smallBlind: "player-1",
      bigBlind: "player-3",
      players: [
        { uid: "player-1" },
        { uid: "player-2" }
      ]
    }),
    /não pertence à mão/
  );
});

test("12. Deve rejeitar estado de mão inválido ao identificar blinds", () => {
  assert.throws(
    () => getBlindPositions(null),
    /Estado da mão inválido/
  );
});


/* =========================================================
   04. VALIDATE BLIND RESULT
========================================================= */

test("13. Deve aceitar resultado válido dos blinds", () => {
  const blindResult = {
    smallBlindPaid: 100,
    bigBlindPaid: 200,
    roundComplete: false
  };

  const gameState = {
    betting: {
      pot: 300,
      players: {}
    }
  };

  assert.equal(
    validateBlindResult(blindResult, gameState),
    true
  );
});

test("14. Deve aceitar blinds pagos parcialmente", () => {
  const blindResult = {
    smallBlindPaid: 50,
    bigBlindPaid: 200,
    roundComplete: false
  };

  const gameState = {
    betting: {
      pot: 250,
      players: {}
    }
  };

  assert.equal(
    validateBlindResult(blindResult, gameState),
    true
  );
});

test("15. Deve aceitar ambos os blinds pagos parcialmente", () => {
  const blindResult = {
    smallBlindPaid: 50,
    bigBlindPaid: 100,
    roundComplete: true
  };

  const gameState = {
    betting: {
      pot: 150,
      players: {}
    }
  };

  assert.equal(
    validateBlindResult(blindResult, gameState),
    true
  );
});

test("16. Deve rejeitar resultado de blinds inválido", () => {
  assert.throws(
    () => validateBlindResult(null, {}),
    /Resultado dos blinds inválido/
  );
});

test("17. Deve rejeitar valores pagos inválidos", () => {
  const gameState = {
    betting: {
      pot: 300,
      players: {}
    }
  };

  assert.throws(
    () => validateBlindResult({
      smallBlindPaid: -1,
      bigBlindPaid: 200,
      roundComplete: false
    }, gameState),
    /Valores pagos nos blinds são inválidos/
  );

  assert.throws(
    () => validateBlindResult({
      smallBlindPaid: 100,
      bigBlindPaid: 200,
      roundComplete: "false"
    }, gameState),
    /Valores pagos nos blinds são inválidos/
  );
});

test("18. Deve rejeitar ausência do estado financeiro", () => {
  assert.throws(
    () => validateBlindResult({
      smallBlindPaid: 100,
      bigBlindPaid: 200,
      roundComplete: false
    }, {}),
    /Estado financeiro não foi inicializado/
  );
});

test("19. Deve rejeitar divergência entre pote e blinds pagos", () => {
  assert.throws(
    () => validateBlindResult({
      smallBlindPaid: 100,
      bigBlindPaid: 200,
      roundComplete: false
    }, {
      betting: {
        pot: 250,
        players: {}
      }
    }),
    /O pote não corresponde aos blinds pagos/
  );
});


/* =========================================================
   05. INITIALIZE HAND — HEADS-UP
========================================================= */

test("20. Deve inicializar corretamente uma partida Heads-up", () => {
  const players = createPlayers(2);

  const result = createHand(players);

  assert.ok(result.gameState);

  assert.equal(
    result.gameState.players.length,
    2
  );

  assert.equal(
    result.gameState.street,
    "preflop"
  );

  assert.equal(
    result.gameState.status,
    "active"
  );

  assert.equal(
    result.gameState.dealerSeat,
    0
  );

  assert.equal(
    result.firstTurn.uid,
    "player-1"
  );

  assert.equal(
    result.firstTurn.seat,
    0
  );
});

test("21. No Heads-up, o dealer também deve ser o Small Blind", () => {
  const result = createHand(createPlayers(2));

  assert.equal(
    result.gameState.smallBlind,
    "player-1"
  );

  assert.equal(
    result.gameState.bigBlind,
    "player-2"
  );
});


/* =========================================================
   06. INITIALIZE HAND — TABLE SIZES
========================================================= */

test("22. Deve inicializar mesas de 2 a 6 jogadores", () => {
  for (let count = 2; count <= 6; count++) {
    const result = createHand(
      createPlayers(count),
      {
        handId: `table-${count}`
      }
    );

    assert.equal(
      result.gameState.players.length,
      count
    );

    assert.equal(
      result.gameState.handId,
      `table-${count}`
    );

    assert.equal(
      result.gameState.street,
      "preflop"
    );

    assert.equal(
      result.gameState.status,
      "active"
    );

    assert.equal(
      result.gameState.betting.players
        ? Object.keys(result.gameState.betting.players).length
        : 0,
      count
    );
  }
});

test("23. Deve definir o primeiro turno após o Big Blind em mesas com 3 jogadores", () => {
  const result = createHand(createPlayers(3));

  assert.equal(
    result.gameState.bigBlind,
    "player-3"
  );

  assert.equal(
    result.firstTurn.uid,
    "player-1"
  );
});

test("24. Deve definir o primeiro turno após o Big Blind em mesas com 4 jogadores", () => {
  const result = createHand(createPlayers(4));

  assert.equal(
    result.gameState.bigBlind,
    "player-3"
  );

  assert.equal(
    result.firstTurn.uid,
    "player-4"
  );
});

test("25. Deve manter a ordem correta em mesas com 5 e 6 jogadores", () => {
  for (const count of [5, 6]) {
    const result = createHand(
      createPlayers(count)
    );

    assert.equal(
      result.firstTurn.uid,
      "player-4"
    );
  }
});


/* =========================================================
   07. DEALER ROTATION
========================================================= */

test("26. Deve avançar o dealer a partir da posição anterior", () => {
  const result = createHand(
    createPlayers(4),
    {
      previousDealerSeat: 0
    }
  );

  assert.equal(
    result.gameState.dealerSeat,
    1
  );

  assert.equal(
    result.gameState.dealer,
    "player-2"
  );
});

test("27. Deve ignorar assento vazio ao avançar o dealer", () => {
  const players = [
    createPlayers(2)[0],
    {
      ...createPlayers(2)[1],
      seat: 3
    },
    {
      uid: "player-3",
      name: "Player 3",
      seat: 5,
      chips: 10000
    }
  ];

  const result = createHand(players, {
    previousDealerSeat: 1
  });

  assert.equal(
    result.gameState.dealerSeat,
    3
  );
});


/* =========================================================
   08. PRIVATE CARDS
========================================================= */

test("28. Deve distribuir duas cartas privadas para cada jogador", () => {
  const result = createHand(createPlayers(6));

  for (const player of result.gameState.players) {
    assert.equal(
      player.holeCards.length,
      2
    );
  }
});

test("29. Deve iniciar sem cartas comunitárias", () => {
  const result = createHand(createPlayers(3));

  assert.deepEqual(
    result.gameState.communityCards,
    []
  );

  assert.deepEqual(
    result.gameState.burnedCards,
    []
  );
});

test("30. Deve manter um baralho restante após a distribuição", () => {
  const result = createHand(createPlayers(6));

  assert.equal(
    result.gameState.deck.length,
    40
  );
});


/* =========================================================
   09. BLIND PAYMENTS
========================================================= */

test("31. Deve cobrar corretamente os blinds padrão", () => {
  const result = createHand(createPlayers(3));

  assert.equal(
    result.blindResult.smallBlindPaid,
    100
  );

  assert.equal(
    result.blindResult.bigBlindPaid,
    200
  );

  assert.equal(
    result.gameState.pot,
    300
  );
});

test("32. Deve respeitar valores personalizados dos blinds", () => {
  const result = createHand(
    createPlayers(3),
    {
      smallBlind: 50,
      bigBlind: 100
    }
  );

  assert.equal(
    result.blindResult.smallBlindPaid,
    50
  );

  assert.equal(
    result.blindResult.bigBlindPaid,
    100
  );

  assert.equal(
    result.gameState.pot,
    150
  );
});

test("33. Deve cobrar apenas as fichas disponíveis do Small Blind", () => {
  const players = createPlayers(3, index => {
    return index === 1 ? 50 : 1000;
  });

  const result = createHand(players);

  assert.equal(
    result.blindResult.smallBlindPaid,
    50
  );

  assert.equal(
    result.gameState.betting.players["player-2"].chips,
    0
  );

  assert.equal(
    result.gameState.betting.players["player-2"].allIn,
    true
  );
});

test("34. Deve cobrar apenas as fichas disponíveis do Big Blind", () => {
  const players = createPlayers(3, index => {
    return index === 2 ? 100 : 1000;
  });

  const result = createHand(players);

  assert.equal(
    result.blindResult.bigBlindPaid,
    100
  );

  assert.equal(
    result.gameState.betting.players["player-3"].chips,
    0
  );

  assert.equal(
    result.gameState.betting.players["player-3"].allIn,
    true
  );
});

test("35. Deve manter o bring-in nominal mesmo com Big Blind parcial", () => {
  const players = createPlayers(3, index => {
    return index === 2 ? 100 : 1000;
  });

  const result = createHand(players);

  assert.equal(
    result.gameState.betting.bringIn,
    200
  );

  assert.equal(
    result.gameState.betting.currentBet,
    200
  );
});


/* =========================================================
   10. ALL-IN SCENARIOS
========================================================= */

test("36. Deve atribuir o turno normalmente quando o Small Blind está em all-in", () => {
  const players = createPlayers(3, index => {
    return index === 1 ? 50 : 1000;
  });

  const result = createHand(players);

  assert.equal(
    result.firstTurn.uid,
    "player-1"
  );

  assert.equal(
    result.gameState.bettingComplete,
    false
  );
});

test("37. Deve atribuir o turno normalmente quando o Big Blind está em all-in", () => {
  const players = createPlayers(3, index => {
    return index === 2 ? 100 : 1000;
  });

  const result = createHand(players);

  assert.equal(
    result.firstTurn.uid,
    "player-1"
  );

  assert.equal(
    result.gameState.bettingComplete,
    false
  );
});

test("38. Deve concluir as apostas quando ambos os jogadores do Heads-up estão em all-in", () => {
  const players = createPlayers(2, index => {
    return index === 0 ? 50 : 100;
  });

  const result = createHand(players);

  assert.equal(
    result.blindResult.smallBlindPaid,
    50
  );

  assert.equal(
    result.blindResult.bigBlindPaid,
    100
  );

  assert.equal(
    result.gameState.bettingComplete,
    true
  );

  assert.equal(
    result.firstTurn.uid,
    null
  );

  assert.equal(
    result.firstTurn.seat,
    null
  );

  assert.equal(
    result.gameState.currentTurnUid,
    null
  );
});


/* =========================================================
   11. SITTING OUT
========================================================= */

test("39. Deve excluir jogadores sentados fora da mão", () => {
  const players = [
    ...createPlayers(2),
    {
      uid: "player-3",
      name: "Player 3",
      seat: 2,
      chips: 10000,
      sittingOut: true
    }
  ];

  const result = createHand(players);

  assert.equal(
    result.gameState.players.length,
    2
  );

  assert.equal(
    result.gameState.betting.players["player-3"],
    undefined
  );
});


/* =========================================================
   12. FINANCIAL SYNCHRONIZATION
========================================================= */

test("40. Deve sincronizar fichas entre Game State e Betting Engine", () => {
  const result = createHand(createPlayers(4));

  for (const player of result.gameState.players) {
    const bettingPlayer =
      result.gameState.betting.players[player.uid];

    assert.equal(
      player.chips,
      bettingPlayer.chips
    );
  }
});

test("41. Deve sincronizar apostas entre os dois motores", () => {
  const result = createHand(createPlayers(4));

  for (const player of result.gameState.players) {
    const bettingPlayer =
      result.gameState.betting.players[player.uid];

    assert.equal(
      player.bet,
      bettingPlayer.bet
    );

    assert.equal(
      player.totalContribution,
      bettingPlayer.totalContribution
    );
  }
});

test("42. Deve manter o pote sincronizado", () => {
  const result = createHand(createPlayers(4));

  assert.equal(
    result.gameState.pot,
    result.gameState.betting.pot
  );

  assert.equal(
    result.gameState.currentBet,
    result.gameState.betting.currentBet
  );
});

test("43. Deve sincronizar o estado de all-in", () => {
  const players = createPlayers(3, index => {
    return index === 1 ? 50 : 1000;
  });

  const result = createHand(players);

  const player = result.gameState.players.find(
    item => item.uid === "player-2"
  );

  const bettingPlayer =
    result.gameState.betting.players["player-2"];

  assert.equal(player.allIn, true);
  assert.equal(bettingPlayer.allIn, true);
});

test("44. Deve sincronizar o jogador do primeiro turno", () => {
  const result = createHand(createPlayers(4));

  assert.equal(
    result.gameState.currentTurnUid,
    result.gameState.betting.currentTurnUid
  );

  assert.equal(
    result.firstTurn.uid,
    result.gameState.currentTurnUid
  );
});


/* =========================================================
   13. INVALID INITIALIZATION
========================================================= */

test("45. Deve rejeitar inicialização sem jogadores suficientes", () => {
  assert.throws(
    () => createHand(createPlayers(1)),
    /pelo menos dois jogadores ativos/
  );
});

test("46. Deve rejeitar inicialização com mais de seis jogadores", () => {
  assert.throws(
    () => createHand(createPlayers(7)),
    /no máximo seis jogadores/
  );
});

test("47. Deve rejeitar jogadores sem fichas", () => {
  const players = createPlayers(2);

  players[0].chips = 0;

  assert.throws(
    () => createHand(players),
    /Saldo inválido ou insuficiente/
  );
});

test("48. Deve rejeitar identificador de mão inválido", () => {
  assert.throws(
    () => initializeHand({
      players: createPlayers(2),
      handId: ""
    }),
    /Identificador da mão inválido/
  );
});

test("49. Deve rejeitar configuração de blinds inválida na inicialização", () => {
  assert.throws(
    () => initializeHand({
      players: createPlayers(2),
      handId: "invalid-blinds",
      smallBlind: 200,
      bigBlind: 100
    }),
    /Valores dos blinds inválidos/
  );
});


/* =========================================================
   14. FINAL STATE INTEGRITY
========================================================= */

test("50. Deve iniciar com pote igual à soma das contribuições", () => {
  const result = createHand(createPlayers(6));

  const totalContributions =
    result.gameState.players.reduce(
      (total, player) => {
        return total +
          player.bet +
          player.totalContribution;
      },
      0
    );

  assert.equal(
    result.gameState.pot,
    totalContributions
  );
});

test("51. Deve manter o estado inicial do pré-flop consistente", () => {
  const result = createHand(createPlayers(5));

  assert.equal(
    result.gameState.street,
    "preflop"
  );

  assert.equal(
    result.gameState.bettingComplete,
    result.gameState.betting.roundComplete
  );

  assert.equal(
    result.gameState.currentTurnUid,
    result.gameState.betting.currentTurnUid
  );

  assert.equal(
    result.gameState.currentTurnSeat,
    result.firstTurn.seat
  );
});

test("52. Deve retornar somente os dados públicos esperados do resultado", () => {
  const result = createHand(createPlayers(3));

  assert.deepEqual(
    Object.keys(result),
    [
      "gameState",
      "blindResult",
      "firstTurn"
    ]
  );

  assert.deepEqual(
    Object.keys(result.blindResult),
    [
      "smallBlindPaid",
      "bigBlindPaid"
    ]
  );

  assert.deepEqual(
    Object.keys(result.firstTurn),
    [
      "uid",
      "seat"
    ]
  );
});
