
/* =========================================================
   ROYAL FLUSH — MULTIPLAYER BACKEND
   Firebase Cloud Functions
   Room Management
========================================================= */

const admin = require("firebase-admin");
const crypto = require("crypto");

const {
  onCall,
  HttpsError
} = require("firebase-functions/v2/https");


/* =========================================================
   01. FIREBASE ADMIN
========================================================= */

admin.initializeApp({
  databaseURL:
    "https://royal-flush-pokerx-default-rtdb.firebaseio.com/"
});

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
  VERSION: "1.0.2"
};

const REGION = "us-central1";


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
  const snapshot = await db
    .collection("players")
    .doc(uid)
    .get();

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
   05. VALIDAÇÕES
========================================================= */

function validateBuyIn(value) {
  const buyIn = Number(value);

  if (
    !Number.isSafeInteger(buyIn) ||
    buyIn <= 0
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Valor de entrada inválido."
    );
  }

  return buyIn;
}


function validateRoomId(roomId) {
  if (
    typeof roomId !== "string" ||
    !/^[a-zA-Z0-9_-]{5,100}$/.test(roomId)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Identificador de sala inválido."
    );
  }

  return roomId;
}


function generateInviteCode() {
  return crypto
    .randomBytes(4)
    .toString("hex")
    .toUpperCase();
}


/* =========================================================
   06. STATUS DO MULTIPLAYER
========================================================= */

exports.multiplayerStatus = onCall(
  { region: REGION },
  async (request) => {

    const uid = requireAuthentication(request);
    const player = await getAuthenticatedPlayer(uid);

    return {
      success: true,
      service: "Royal Flush Multiplayer",
      version: CONFIG.VERSION,

      player,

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
   07. STATUS DOS BANCOS
========================================================= */

exports.multiplayerDatabaseStatus = onCall(
  { region: REGION },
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
      console.error(error);

      throw new HttpsError(
        "unavailable",
        "Não foi possível verificar os bancos."
      );
    }
  }
);


/* =========================================================
   08. CRIAR SALA
========================================================= */

exports.createRoom = onCall(
  { region: REGION },
  async (request) => {

    const uid = requireAuthentication(request);
    const player = await getAuthenticatedPlayer(uid);

    const data = request.data || {};

    const type = data.type;
    const name = String(data.name || "").trim();
    const buyIn = validateBuyIn(data.buyIn);

    if (!["public", "private"].includes(type)) {
      throw new HttpsError(
        "invalid-argument",
        "Tipo de sala inválido."
      );
    }

    if (!name || name.length > 40) {
      throw new HttpsError(
        "invalid-argument",
        "Nome da sala inválido."
      );
    }

    const roomRef = realtimeDb.ref("rooms").push();
    const roomId = roomRef.key;

    const inviteCode =
      type === "private" ? generateInviteCode() : null;

    const room = {
      info: {
        roomId,
        name,
        type,
        buyIn,
        maxPlayers: CONFIG.MAX_PLAYERS,
        status: "waiting",
        ownerUid: uid,
        inviteCode,
        createdAt: Date.now()
      },

      players: {
        [uid]: {
          uid,
          displayName: player.displayName,
          avatar: player.avatar,
          joinedAt: Date.now(),
          seat: 0
        }
      }
    };

    try {
      await roomRef.set(room);

      if (type === "public") {
        await realtimeDb
          .ref(`publicRooms/${roomId}`)
          .set({
            roomId,
            name,
            buyIn,
            playersCount: 1,
            maxPlayers: CONFIG.MAX_PLAYERS,
            status: "waiting"
          });
      }

      return {
        success: true,
        roomId,
        type,
        name,
        inviteCode
      };

    } catch (error) {
      await roomRef.remove().catch(() => {});

      console.error(error);

      throw new HttpsError(
        "internal",
        "Não foi possível criar a sala."
      );
    }
  }
);


/* =========================================================
   09. ENTRAR EM SALA
========================================================= */

exports.joinRoom = onCall(
  { region: REGION },
  async (request) => {

    const uid = requireAuthentication(request);
    const player = await getAuthenticatedPlayer(uid);

    const data = request.data || {};
    const roomId = validateRoomId(data.roomId);

    const roomRef = realtimeDb.ref(`rooms/${roomId}`);

    const result = await roomRef.transaction((room) => {

      if (!room || !room.info || !room.players) {
        return;
      }

      if (room.info.status !== "waiting") {
        return;
      }

      if (
        room.info.type === "private" &&
        room.info.inviteCode !==
          String(data.inviteCode || "").trim().toUpperCase()
      ) {
        return;
      }

      if (room.players[uid]) {
        return room;
      }

      const playerIds = Object.keys(room.players);

      if (playerIds.length >= CONFIG.MAX_PLAYERS) {
        return;
      }

      const occupiedSeats = playerIds.map(
        (id) => room.players[id].seat
      );

      let seat = 0;

      while (occupiedSeats.includes(seat)) {
        seat++;
      }

      room.players[uid] = {
        uid,
        displayName: player.displayName,
        avatar: player.avatar,
        joinedAt: Date.now(),
        seat
      };

      return room;

    }, undefined, false);

    if (!result.committed) {
      throw new HttpsError(
        "failed-precondition",
        "Não foi possível entrar. A sala pode estar cheia, fechada ou o convite é inválido."
      );
    }

    const room = result.snapshot.val();
    const playersCount = Object.keys(room.players).length;

    if (room.info.type === "public") {
      await realtimeDb
        .ref(`publicRooms/${roomId}`)
        .update({ playersCount });
    }

    return {
      success: true,
      roomId,
      playersCount,
      maxPlayers: CONFIG.MAX_PLAYERS
    };
  }
);


/* =========================================================
   10. SAIR DA SALA
========================================================= */

exports.leaveRoom = onCall(
  { region: REGION },
  async (request) => {

    const uid = requireAuthentication(request);

    const data = request.data || {};
    const roomId = validateRoomId(data.roomId);

    const roomRef = realtimeDb.ref(`rooms/${roomId}`);

    const result = await roomRef.transaction((room) => {

      if (!room || !room.players || !room.players[uid]) {
        return;
      }

      delete room.players[uid];

      return room;

    }, undefined, false);

    if (!result.committed) {
      throw new HttpsError(
        "not-found",
        "Sala ou jogador não encontrado."
      );
    }

    const room = result.snapshot.val();

    if (!room || !room.players ||
        Object.keys(room.players).length === 0) {

      await roomRef.remove();

      await realtimeDb
        .ref(`publicRooms/${roomId}`)
        .remove();

      return {
        success: true,
        roomDeleted: true
      };
    }

    const playersCount = Object.keys(room.players).length;

    if (room.info.type === "public") {
      await realtimeDb
        .ref(`publicRooms/${roomId}`)
        .update({ playersCount });
    }

    return {
      success: true,
      roomDeleted: false,
      playersCount
    };
  }
);
