
/* =========================================================
   ROYAL FLUSH — ACTION MANAGER
   Controlador central de ações da partida
   Integra Betting Engine + Turn Manager
========================================================= */

const {
  applyAction,
  isBettingRoundComplete
} = require("./betting");

const {
  validateGameState,
  syncFinancialState
} = require("./gameState");

const {
  advanceTurn,
  syncTurnWithBetting
} = require("./turnManager");


/* =========================================================
   01. VALIDAR ESTADO DA PARTIDA
========================================================= */

function validateActionState(gameState) {
  validateGameState(gameState);

  if (
    gameState.street === "showdown" ||
    gameState.street === "finished"
  ) {
    throw new Error(
      "Não é possível realizar apostas nesta etapa."
    );
  }

  if (!gameState.currentTurnUid) {
    throw new Error("Não existe jogador ativo no turno.");
  }

  return true;
}


/* =========================================================
   02. SINCRONIZAR ESTADO
========================================================= */

function synchronizeGame(gameState) {
  syncFinancialState(gameState);
  syncTurnWithBetting(gameState);

  return gameState;
}


/* =========================================================
   03. EXECUTAR AÇÃO DO JOGADOR
========================================================= */

function executePlayerAction(
  gameState,
  uid,
  action,
  amount = 0
) {
  validateActionState(gameState);

  if (uid !== gameState.currentTurnUid) {
    throw new Error("Não é a vez deste jogador.");
  }

  const result = applyAction(
    gameState.betting,
    uid,
    action,
    amount
  );

  synchronizeGame(gameState);

  gameState.betting.roundComplete =
    isBettingRoundComplete(gameState.betting);

  gameState.bettingComplete =
    gameState.betting.roundComplete;

  if (gameState.bettingComplete) {
    gameState.currentTurnUid = null;
    gameState.currentTurnSeat = null;
  } else {
    gameState.betting.currentTurnUid = uid;

    const nextState = advanceTurn(gameState);

    gameState.currentTurnUid =
      nextState.currentTurnUid;

    gameState.currentTurnSeat =
      nextState.currentTurnSeat;

    gameState.bettingComplete =
      nextState.bettingComplete;
  }

  gameState.betting.currentTurnUid =
    gameState.currentTurnUid;

  validateGameState(gameState);

  return {
    gameState,
    actionResult: {
      action: result.action,
      uid: result.uid,
      paid: result.paid,
      toCall: result.toCall,
      raiseSize: result.raiseSize,
      roundComplete: gameState.bettingComplete
    }
  };
}


/* =========================================================
   04. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateActionState,
  synchronizeGame,
  executePlayerAction
};
