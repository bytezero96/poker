
/* =========================================================
   ROYAL FLUSH — MULTIPLAYER BACKEND
   Firebase Cloud Functions
   Backend principal do jogo
========================================================= */

const admin = require("firebase-admin");

const {
  onCall,
  HttpsError
} = require("firebase-functions/v2/https");


/* =========================================================
   01. INICIALIZAÇÃO DO FIREBASE ADMIN
========================================================= */

admin.initializeApp();

const db = admin.firestore();

const realtimeDb = admin.database();


/* =========================================================
   02. CONFIGURAÇÕES GERAIS
========================================================= */

const CONFIG = {
  MAX_PLAYERS: 6,
  SMALL_BLIND: 100,
  BIG_BLIND: 200,
  TURN_SECONDS: 20,
  VERSION: "1.0.0"
};


/* =========================================================
   03. VALIDAÇÃO DE AUTENTICAÇÃO
========================================================= */

function requireAuthentication(request) {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Você precisa estar autenticado para acessar o Royal Flush."
    );
  }

  return request.auth.uid;
}


/* =========================================================
   04. VERIFICAÇÃO DO PERFIL
========================================================= */

async function getAuthenticatedPlayer(uid) {
  const playerRef = db.collection("players").doc(uid);

  const playerSnapshot = await playerRef.get();

  if (!playerSnapshot.exists) {
    throw new HttpsError(
      "not-found",
      "Perfil do jogador não encontrado."
    );
  }

  const player = playerSnapshot.data();

  return {
    uid,
    displayName: player.displayName || "Jogador",
    avatar: player.avatar || null,
    chips: Number(player.chips) || 0
  };
}


/* =========================================================
   05. TESTE DE CONEXÃO DO BACKEND
========================================================= */

exports.multiplayerStatus = onCall(async (request) => {

  const uid = requireAuthentication(request);

  const player = await getAuthenticatedPlayer(uid);

  return {
    success: true,
    service: "Royal Flush Multiplayer",
    version: CONFIG.VERSION,
    authenticated: true,
    player: {
      uid: player.uid,
      displayName: player.displayName
    },
    configuration: {
      maxPlayers: CONFIG.MAX_PLAYERS,
      smallBlind: CONFIG.SMALL_BLIND,
      bigBlind: CONFIG.BIG_BLIND,
      turnSeconds: CONFIG.TURN_SECONDS
    },
    timestamp: Date.now()
  };

});


/* =========================================================
   06. CONEXÃO COM OS BANCOS
========================================================= */

exports.multiplayerDatabaseStatus = onCall(async (request) => {

  requireAuthentication(request);

  try {

    const databaseUrl = realtimeDb.ref(".info/connected");

    const snapshot = await databaseUrl.once("value");

    return {
      success: true,
      realtimeDatabaseAvailable: snapshot.val() === true,
      firestoreAvailable: true
    };

  } catch (error) {

    throw new HttpsError(
      "unavailable",
      "Não foi possível verificar a conexão com o banco de dados."
    );

  }

});
