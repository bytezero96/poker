
/* =========================================================
   ROYAL FLUSH — MULTIPLAYER BACKEND
   Firebase Cloud Functions
========================================================= */

const admin = require("firebase-admin");

const {
  onCall,
  HttpsError
} = require("firebase-functions/v2/https");


/* =========================================================
   01. FIREBASE ADMIN
========================================================= */

admin.initializeApp();

const db = admin.firestore();
const realtimeDb = admin.database();


/* =========================================================
   02. CONFIGURAÇÕES
========================================================= */

const CONFIG = {
  MAX_PLAYERS: 6,
  SMALL_BLIND: 100,
  BIG_BLIND: 200,
  TURN_SECONDS: 20,
  VERSION: "1.0.1"
};


/* =========================================================
   03. AUTENTICAÇÃO
========================================================= */

function requireAuthentication(request) {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Faça login para continuar."
    );
  }

  return request.auth.uid;
}


/* =========================================================
   04. PERFIL DO JOGADOR
========================================================= */

async function getAuthenticatedPlayer(uid) {
  const playerRef = db.collection("players").doc(uid);

  const snapshot = await playerRef.get();

  if (!snapshot.exists) {
    throw new HttpsError(
      "not-found",
      "Perfil do jogador não encontrado."
    );
  }

  const player = snapshot.data();

  return {
    uid,
    displayName: player.displayName || "Jogador",
    avatar: player.avatar || null
  };
}


/* =========================================================
   05. STATUS DO MULTIPLAYER
========================================================= */

exports.multiplayerStatus = onCall(
  { region: "us-central1" },
  async (request) => {

    const uid = requireAuthentication(request);

    const player = await getAuthenticatedPlayer(uid);

    return {
      success: true,
      service: "Royal Flush Multiplayer",
      version: CONFIG.VERSION,

      player: {
        uid: player.uid,
        displayName: player.displayName,
        avatar: player.avatar
      },

      configuration: {
        maxPlayers: CONFIG.MAX_PLAYERS,
        smallBlind: CONFIG.SMALL_BLIND,
        bigBlind: CONFIG.BIG_BLIND,
        turnSeconds: CONFIG.TURN_SECONDS
      },

      timestamp: Date.now()
    };

  }
);


/* =========================================================
   06. STATUS DOS BANCOS
========================================================= */

exports.multiplayerDatabaseStatus = onCall(
  { region: "us-central1" },
  async (request) => {

    requireAuthentication(request);

    try {

      await db.collection("players").limit(1).get();

      await realtimeDb.ref("system/health").get();

      return {
        success: true,
        firestoreAvailable: true,
        realtimeDatabaseAvailable: true
      };

    } catch (error) {

      console.error(
        "[Royal Flush] Database status error:",
        error
      );

      throw new HttpsError(
        "unavailable",
        "Não foi possível verificar os bancos de dados."
      );

    }

  }
);
