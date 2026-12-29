
/* =========================================================
   ROYAL FLUSH — BETTING ENGINE
   Motor de apostas Texas Hold'em
   Executado exclusivamente no servidor
========================================================= */

const ACTIONS = [
  "fold",
  "check",
  "call",
  "raise",
  "all-in"
];


/* =========================================================
   01. VALIDAÇÕES BÁSICAS
========================================================= */

function validateAmount(value, label = "Valor") {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} inválido.`);
  }

  return value;
}


function validatePlayer(player) {
  if (
    !player ||
    typeof player.uid !== "string" ||
    !player.uid.trim() ||
    !Number.isSafeInteger(player.chips) ||
    player.chips < 0 ||
    !Number.isSafeInteger(player.bet) ||
    player.bet < 0 ||
    !Number.isSafeInteger(player.totalContribution) ||
    player.totalContribution < 0
  ) {
    throw new Error("Estado financeiro do jogador inválido.");
  }

  const flags = [
    "folded",
    "allIn",
    "sittingOut",
    "acted",
    "canRaise"
  ];

  for (const flag of flags) {
    if (typeof player[flag] !== "boolean") {
      throw new Error(`Estado inválido: ${flag}.`);
    }
  }

  if (player.allIn && player.chips !== 0) {
    throw new Error(
      "Jogador all-in não pode possuir fichas disponíveis."
    );
  }

  return true;
}


/* =========================================================
   02. VALIDAR ESTADO FINANCEIRO
========================================================= */

function validateState(state) {
  if (
    !state ||
    typeof state !== "object" ||
    !state.players ||
    typeof state.players !== "object" ||
    Array.isArray(state.players)
  ) {
    throw new Error("Estado de apostas inválido.");
  }

  validateAmount(state.currentBet, "Aposta atual");
  validateAmount(state.minRaise, "Aumento mínimo");
  validateAmount(state.pot, "Pote");

  if (state.minRaise <= 0) {
    throw new Error("Aumento mínimo inválido.");
  }

  if (typeof state.roundComplete !== "boolean") {
    throw new Error("Estado de conclusão da rodada inválido.");
  }

  if (
    state.currentTurnUid !== null &&
    state.currentTurnUid !== undefined &&
    typeof state.currentTurnUid !== "string"
  ) {
    throw new Error("Jogador atual inválido.");
  }

  const entries = Object.entries(state.players);

  if (entries.length < 2 || entries.length > 6) {
    throw new Error("Quantidade de jogadores inválida.");
  }

  const uids = new Set();

  let calculatedPot = 0;
  let highestBet = 0;

  for (const [uid, player] of entries) {
    validatePlayer(player);

    if (uid !== player.uid) {
      throw new Error(
        "Identificador de jogador inconsistente."
      );
    }

    if (uids.has(uid)) {
      throw new Error("Jogadores duplicados.");
    }

    uids.add(uid);

    calculatedPot +=
      player.bet + player.totalContribution;

    if (!Number.isSafeInteger(calculatedPot)) {
      throw new Error("Valor total do pote excede o limite seguro.");
    }

    highestBet = Math.max(highestBet, player.bet);
  }

  if (calculatedPot !== state.pot) {
    throw new Error(
      "O pote não corresponde às contribuições dos jogadores."
    );
  }

  if (highestBet !== state.currentBet) {
    throw new Error(
      "A aposta atual não corresponde à maior aposta da rodada."
    );
  }

  if (
    state.currentTurnUid &&
    !state.players[state.currentTurnUid]
  ) {
    throw new Error("Jogador do turno não encontrado.");
  }

  return true;
}


/* =========================================================
   03. CRIAR ESTADO DE APOSTAS
========================================================= */

function createBettingState(
  players,
  smallBlind = 100,
  bigBlind = 200
) {
  validateAmount(smallBlind, "Small Blind");
  validateAmount(bigBlind, "Big Blind");

  if (
    smallBlind <= 0 ||
    bigBlind <= smallBlind
  ) {
    throw new Error("Configuração de blinds inválida.");
  }

  if (
    !Array.isArray(players) ||
    players.length < 2 ||
    players.length > 6
  ) {
    throw new Error(
      "A mesa precisa ter entre 2 e 6 jogadores."
    );
  }

  const state = {
    currentBet: 0,
    minRaise: bigBlind,
    pot: 0,
    roundComplete: false,
    currentTurnUid: null,
    players: {}
  };

  for (const player of players) {
    if (
      !player ||
      typeof player.uid !== "string" ||
      !player.uid.trim()
    ) {
      throw new Error("Jogador inválido.");
    }

    if (
      Object.prototype.hasOwnProperty.call(
        state.players,
        player.uid
      )
    ) {
      throw new Error("Jogadores duplicados.");
    }

    const chips = validateAmount(
      player.chips,
      "Fichas"
    );

    const bet = validateAmount(
      player.bet ?? 0,
      "Aposta"
    );

    const totalContribution = validateAmount(
      player.totalContribution ?? 0,
      "Contribuição acumulada"
    );

    const normalizedPlayer = {
      ...player,
      uid: player.uid,
      chips,
      bet,
      totalContribution,

      folded: player.folded === true,
      allIn: chips === 0 || player.allIn === true,
      sittingOut: player.sittingOut === true,
      acted: player.acted === true,
      canRaise: player.canRaise !== false
    };

    if (
      normalizedPlayer.allIn &&
      normalizedPlayer.chips !== 0
    ) {
      throw new Error(
        "Jogador all-in possui fichas disponíveis."
      );
    }

    state.players[player.uid] = normalizedPlayer;

    state.pot += bet + totalContribution;

    if (!Number.isSafeInteger(state.pot)) {
      throw new Error("Valor do pote inválido.");
    }

    state.currentBet = Math.max(
      state.currentBet,
      bet
    );
  }

  validateState(state);

  return state;
}


/* =========================================================
   04. CONTRIBUIR COM UMA APOSTA
========================================================= */

function contribute(state, player, amount) {
  validateAmount(amount, "Aposta");

  if (amount <= 0) {
    throw new Error("A contribuição precisa ser positiva.");
  }

  if (amount > player.chips) {
    throw new Error("Fichas insuficientes.");
  }

  if (
    player.folded ||
    player.sittingOut ||
    player.allIn
  ) {
    throw new Error("Jogador não pode contribuir.");
  }

  const newPot = state.pot + amount;

  if (!Number.isSafeInteger(newPot)) {
    throw new Error("Valor do pote excede o limite seguro.");
  }

  player.chips -= amount;
  player.bet += amount;

  state.pot = newPot;

  if (player.chips === 0) {
    player.allIn = true;
  }

  return amount;
}


/* =========================================================
   05. PAGAR BLINDS
========================================================= */

function postBlind(state, uid, amount) {
  validateState(state);
  validateAmount(amount, "Blind");

  if (amount <= 0) {
    throw new Error("O blind precisa ser maior que zero.");
  }

  if (state.roundComplete) {
    throw new Error("A rodada já terminou.");
  }

  const player = state.players[uid];

  if (!player) {
    throw new Error("Jogador não encontrado.");
  }

  if (
    player.folded ||
    player.sittingOut ||
    player.allIn
  ) {
    throw new Error("Jogador não pode pagar o blind.");
  }

  const paid = contribute(
    state,
    player,
    Math.min(amount, player.chips)
  );

  state.currentBet = Math.max(
    state.currentBet,
    player.bet
  );

  validateState(state);

  return paid;
}


/* =========================================================
   06. IDENTIFICAR JOGADORES
========================================================= */

function getActivePlayers(state) {
  validateState(state);

  return Object.values(state.players).filter(player => {
    return (
      !player.folded &&
      !player.sittingOut
    );
  });
}


function getPlayersWhoCanAct(state) {
  return getActivePlayers(state).filter(player => {
    return (
      !player.allIn &&
      player.chips > 0
    );
  });
}


/* =========================================================
   07. VERIFICAR CONCLUSÃO DAS APOSTAS
========================================================= */

function isBettingRoundComplete(state) {
  validateState(state);

  const active = getActivePlayers(state);
  const canAct = getPlayersWhoCanAct(state);

  if (active.length <= 1) {
    return true;
  }

  if (canAct.length === 0) {
    return true;
  }

  if (canAct.length === 1) {
    const player = canAct[0];

    return (
      player.acted &&
      player.bet === state.currentBet
    );
  }

  return canAct.every(player => {
    return (
      player.acted &&
      player.bet === state.currentBet
    );
  });
}


/* =========================================================
   08. REABRIR AÇÕES APÓS AUMENTO COMPLETO
========================================================= */

function reopenBetting(state, actingUid) {
  for (const player of Object.values(state.players)) {
    if (
      player.uid !== actingUid &&
      !player.folded &&
      !player.allIn &&
      !player.sittingOut &&
      player.chips > 0
    ) {
      player.acted = false;
      player.canRaise = true;
    }
  }
}


/* =========================================================
   09. EXECUTAR AÇÃO DO JOGADOR
========================================================= */

function applyAction(
  state,
  uid,
  action,
  amount = 0
) {
  validateState(state);
  validateAmount(amount, "Valor da ação");

  if (!ACTIONS.includes(action)) {
    throw new Error("Ação de poker inválida.");
  }

  const player = state.players[uid];

  if (!player) {
    throw new Error("Jogador não encontrado.");
  }

  if (
    player.folded ||
    player.allIn ||
    player.sittingOut ||
    player.chips <= 0
  ) {
    throw new Error("Jogador não pode agir.");
  }

  if (state.roundComplete) {
    throw new Error("A rodada de apostas já terminou.");
  }

  if (
    state.currentTurnUid &&
    state.currentTurnUid !== uid
  ) {
    throw new Error("Não é a vez deste jogador.");
  }

  const toCall = Math.max(
    0,
    state.currentBet - player.bet
  );

  let paid = 0;
  let raiseSize = 0;

  switch (action) {

    /* -----------------------------------------
       FOLD
    ----------------------------------------- */

    case "fold": {
      if (amount !== 0) {
        throw new Error(
          "Fold não aceita valor de aposta."
        );
      }

      player.folded = true;
      player.acted = true;
      player.canRaise = false;

      break;
    }


    /* -----------------------------------------
       CHECK
    ----------------------------------------- */

    case "check": {
      if (amount !== 0) {
        throw new Error(
          "Check não aceita valor de aposta."
        );
      }

      if (toCall > 0) {
        throw new Error(
          "Não é possível passar com uma aposta pendente."
        );
      }

      player.acted = true;
      player.canRaise = false;

      break;
    }


    /* -----------------------------------------
       CALL
    ----------------------------------------- */

    case "call": {
      if (amount !== 0) {
        throw new Error(
          "Call não aceita valor adicional."
        );
      }

      if (toCall <= 0) {
        throw new Error(
          "Não existe aposta para acompanhar."
        );
      }

      paid = contribute(
        state,
        player,
        Math.min(toCall, player.chips)
      );

      player.acted = true;
      player.canRaise = false;

      break;
    }


    /* -----------------------------------------
       RAISE
       amount = fichas adicionais colocadas
       nesta ação, incluindo o call.
    ----------------------------------------- */

    case "raise": {
      if (amount <= 0 || amount > player.chips) {
        throw new Error("Valor de aumento inválido.");
      }

      if (!player.canRaise) {
        throw new Error(
          "O direito de aumentar não foi reaberto."
        );
      }

      const targetBet = player.bet + amount;

      if (targetBet <= state.currentBet) {
        throw new Error(
          "O aumento precisa superar a aposta atual."
        );
      }

      raiseSize = targetBet - state.currentBet;

      const isAllIn = amount === player.chips;

      if (
        raiseSize < state.minRaise &&
        !isAllIn
      ) {
        throw new Error(
          "Aumento mínimo não respeitado."
        );
      }

      const previousMinRaise = state.minRaise;

      paid = contribute(
        state,
        player,
        amount
      );

      state.currentBet = player.bet;

      player.acted = true;
      player.canRaise = false;

      if (raiseSize >= previousMinRaise) {
        state.minRaise = raiseSize;

        reopenBetting(state, uid);
      }

      break;
    }


    /* -----------------------------------------
       ALL-IN
    ----------------------------------------- */

    case "all-in": {
      if (amount !== 0) {
        throw new Error(
          "All-in utiliza automaticamente todas as fichas."
        );
      }

      if (player.chips <= 0) {
        throw new Error("Jogador sem fichas.");
      }

      const previousBet = state.currentBet;
      const previousMinRaise = state.minRaise;

      paid = contribute(
        state,
        player,
        player.chips
      );

      if (player.bet > previousBet) {
        raiseSize = player.bet - previousBet;

        state.currentBet = player.bet;

        if (raiseSize >= previousMinRaise) {
          state.minRaise = raiseSize;

          reopenBetting(state, uid);
        }
      }

      player.acted = true;
      player.canRaise = false;

      break;
    }
  }

  state.roundComplete = isBettingRoundComplete(state);

  validateState(state);

  return {
    state,
    action,
    uid,
    toCall,
    paid,
    raiseSize,
    roundComplete: state.roundComplete
  };
}


/* =========================================================
   10. EXPORTAÇÕES
========================================================= */

module.exports = {
  ACTIONS,
  validateAmount,
  validatePlayer,
  validateState,
  createBettingState,
  contribute,
  postBlind,
  getActivePlayers,
  getPlayersWhoCanAct,
  isBettingRoundComplete,
  applyAction
};
