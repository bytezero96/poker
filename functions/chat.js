
/* =========================================================
   ROYAL FLUSH — SERVER CHAT
   Cloud Functions + Firebase Realtime Database
========================================================= */

const admin = require("firebase-admin");

const {
  onCall,
  HttpsError
} = require("firebase-functions/v2/https");

const db = admin.database();


/* =========================================================
   ENVIAR MENSAGEM NA SALA
========================================================= */

exports.sendRoomMessage = onCall(
  {
    region: "us-central1"
  },
  async (request) => {

    // 01. Autenticação
    if (!request.auth) {
      throw new HttpsError(
        "unauthenticated",
        "Você precisa estar autenticado."
      );
    }

    const uid = request.auth.uid;

    // 02. Validar dados
    const roomId = request.data?.roomId;
    const message = request.data?.message;

    if (
      typeof roomId !== "string" ||
      !roomId.trim() ||
      roomId.includes("/") ||
      roomId === "." ||
      roomId === ".."
    ) {
      throw new HttpsError(
        "invalid-argument",
        "ID da sala inválido."
      );
    }

    if (typeof message !== "string") {
      throw new HttpsError(
        "invalid-argument",
        "Mensagem inválida."
      );
    }

    const content = message.trim();

    if (!content || content.length > 300) {
      throw new HttpsError(
        "invalid-argument",
        "A mensagem deve ter entre 1 e 300 caracteres."
      );
    }

    // 03. Verificar se o jogador pertence à sala
    const roomRef = db.ref(`rooms/${roomId.trim()}`);

    const roomSnapshot = await roomRef.get();

    if (!roomSnapshot.exists()) {
      throw new HttpsError(
        "not-found",
        "Essa sala não existe."
      );
    }

    const room = roomSnapshot.val();

    const player = room.players?.[uid];

    if (!player) {
      throw new HttpsError(
        "permission-denied",
        "Você não pertence a essa sala."
      );
    }

    if (
      !room.info ||
      !["waiting", "playing"].includes(room.info.status)
    ) {
      throw new HttpsError(
        "failed-precondition",
        "O chat dessa sala não está disponível."
      );
    }

    // 04. Preparar mensagem
    const messageRef = roomRef.child("chat").push();

    const chatMessage = {
      uid,
      name: String(player.name || "Jogador").slice(0, 40),
      message: content,
      createdAt: admin.database.ServerValue.TIMESTAMP
    };

    // 05. Gravar no servidor
    await messageRef.set(chatMessage);

    return {
      success: true,
      messageId: messageRef.key
    };
  }
);
