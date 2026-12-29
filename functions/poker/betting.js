
/* =========================================================
   ROYAL FLUSH — BETTING ENGINE
   Motor de apostas Texas Hold'em
   Executado no servidor
========================================================= */

const ACTIONS = [
  "fold",
  "check",
  "call",
  "raise",
  "all-in"
];


/* =========================================================
   01. VALIDAÇÃO
========================================================= */

function validateAmount(value, label = "Valor") {
  if (
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new Error(`${label} inválido.`);
  }

  return value;
}

function validatePlayer(player) {
  if (
    !player ||
    !Number.isSafeInteger(player.chips) ||
    player.chips < 0 ||
    !Number.isSafeInteger(player.bet) ||
    player.bet < 0
  ) {
    throw new Error("Estado financeiro do jogador inválido.");
  }
}


/* =========================================================
   02. CRIAR ESTADO DE APOSTAS
========================================================= */

function createBettingState(players, smallBlind = 100, bigBlind = 200) {
  validateAmount(smallBlind, "Small Blind");
  validateAmount(bigBlind, "Big Blind");

  if (smallBlind <= 0 || bigBlind < smallBlind) {
    throw new Error("Configuração de blinds inválida.");
  }

  if (!Array.isArray(players) || players.length < 2) {
    throw new Error("São necessários pelo menos dois jogadores.");
  }

  const state = {
    currentBet: 0,
    minRaise: bigBlind,
    pot: 0,
    roundComplete: false,
    players: {}
  };

  for (const player of players) {
    if (!player || typeof player.uid !== "string" || !player.uid) {
      throw new Error("Jogador inválido.");
    }

    if (state.players[player.uid]) {
      throw new Error("Jogadores duplicados.");
    }

    const chips = validateAmount(player.chips, "Fichas");

    state.players[player.uid] = {
      uid: player.uid,
      chips,
      bet: 0,
      folded: false,
      allIn: chips === 0,
      acted: false
    };
  }

  return state;
}


/* =========================================================
   03. CONTRIBUIR COM UMA APOSTA
========================================================= */

function contribute(state, player, amount) {
  validateAmount(amount, "Aposta");

  const actualAmount = Math.min(amount, player.chips);

  player.chips -= actualAmount;
  player.bet += actualAmount;
  state.pot += actualAmount;

  if (player.chips === 0) {
    player.allIn = true;
  }

  return actualAmount;
}


/* =========================================================
   04. PAGAR BLINDS
========================================================= */

function postBlind(state, uid, amount) {
  const player = state.players[uid];

  if (!player) {
    throw new Error("Jogador não encontrado.");
  }

  const paid = contribute(state, player, amount);

  state.currentBet = Math.max(state.currentBet, player.bet);

  return paid;
}


/* =========================================================
   05. VERIFICAR JOGADORES ATIVOS
========================================================= */

function getActivePlayers(state) {
  return Object.values(state.players).filter(player => {
    return !player.folded;
  });
}

function getPlayersWhoCanAct(state) {
  return getActivePlayers(state).filter(player => {
    return !player.allIn;
  });
}


/* =========================================================
   06. VERIFICAR FIM DA RODADA
========================================================= */

function isBettingRoundComplete(state) {
  const active = getActivePlayers(state);
  const canAct = getPlayersWhoCanAct(state);

  if (active.length <= 1) {
    return true;
  }

  if (canAct.length === 0) {
    return true;
  }

  return canAct.every(player => {
    return player.acted &&
      player.bet === state.currentBet;
  });
}


/* =========================================================
   07. EXECUTAR AÇÃO
========================================================= */

function applyAction(state, uid, action, amount = 0) {
  if (!state || !state.players) {
    throw new Error("Estado de apostas inválido.");
  }

  if (!ACTIONS.includes(action)) {
    throw new Error("Ação de poker inválida.");
  }

  const player = state.players[uid];

  if (!player) {
    throw new Error("Jogador não encontrado.");
  }

  validatePlayer(player);

  if (player.folded || player.allIn) {
    throw new Error("Jogador não pode agir.");
  }

  if (state.roundComplete) {
    throw new Error("A rodada de apostas já terminou.");
  }

  const toCall = Math.max(0, state.currentBet - player.bet);

  switch (action) {

    case "fold": {
      player.folded = true;
      player.acted = true;
      break;
    }

    case "check": {
      if (toCall > 0) {
        throw new Error("Não é possível passar com uma aposta pendente.");
      }

      player.acted = true;
      break;
    }

    case "call": {
      if (toCall <= 0) {
        throw new Error("Não existe aposta para acompanhar.");
      }

      contribute(state, player, toCall);
      player.acted = true;
      break;
    }

    case "raise": {
      validateAmount(amount, "Aumento");

      if (amount <= 0) {
        throw new Error("Aumento inválido.");
      }

      const targetBet = player.bet + amount;
      const raiseAmount = targetBet - state.currentBet;

      if (targetBet <= state.currentBet) {
        throw new Error("O aumento precisa superar a aposta atual.");
      }

      if (raiseAmount < state.minRaise && targetBet < player.bet + player.chips) {
        throw new Error("Aumento mínimo não respeitado.");
      }

      const required = targetBet - player.bet;

      if (required > player.chips) {
        throw new Error("Fichas insuficientes para esse aumento.");
      }

      contribute(state, player, required);

      state.minRaise = Math.max(state.minRaise, raiseAmount);
      state.currentBet = player.bet;

      // Todos os adversários precisam responder ao aumento.
      for (const other of Object.values(state.players)) {
        if (other.uid !== uid && !other.folded && !other.allIn) {
          other.acted = false;
        }
      }

      player.acted = true;
      break;
    }

    case "all-in": {
      if (player.chips <= 0) {
        throw new Error("Jogador sem fichas.");
      }

      const previousBet = state.currentBet;
      const paid = contribute(state, player, player.chips);

      if (player.bet > previousBet) {
        const raiseAmount = player.bet - previousBet;

        if (raiseAmount >= state.minRaise) {
          state.minRaise = raiseAmount;

          for (const other of Object.values(state.players)) {
            if (other.uid !== uid && !other.folded && !other.allIn) {
              other.acted = false;
            }
          }
        }

        state.currentBet = player.bet;
      }

      player.acted = true;
      break;
    }
  }

  state.roundComplete = isBettingRoundComplete(state);

  return {
    state,
    action,
    uid,
    toCall,
    roundComplete: state.roundComplete
  };
}


/* =========================================================
   08. EXPORTAÇÕES
========================================================= */

module.exports = {
  ACTIONS,
  createBettingState,
  postBlind,
  applyAction,
  isBettingRoundComplete,
  getActivePlayers,
  getPlayersWhoCanAct
};
