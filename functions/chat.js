
/* =========================================================
   ROYAL FLUSH — SERVER CHAT
   Cloud Functions + Firebase Realtime Database
   Proteção contra spam
========================================================= */

const admin = require("firebase-admin");

const {
  onCall,
  HttpsError
} = require("firebase-functions/v2/https");

const db = admin.database();

const CHAT_LIMITS = {
  cooldownMs: 2000,
  windowMs: 60000,
  maxMessages: 8
};


/* =========================================================
   VALIDAR IDENTIFICADOR DA SALA
========================================================= */

function validateRoomId(roomId) {
  if (
    typeof roomId !== "string" ||
    !roomId.trim() ||
    /[.#$\[\]/]/.test(roomId)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "ID da sala inválido."
    );
  }

  return roomId.trim();
}


/* =========================================================
   LIMITAR FREQUÊNCIA DE MENSAGENS
========================================================= */

async function checkChatRateLimit(roomId, uid) {
  const rateRef = db.ref(
    `chatRateLimits/${roomId}/${uid}`
  );

  const now = Date.now();

  const transaction = await rateRef.transaction((current) => {
    const data = current || {
      windowStartedAt: now,
      count: 0,
      lastMessageAt: 0
    };

    let windowStartedAt = Number(data.windowStartedAt) || now;
    let count = Number(data.count) || 0;
    const lastMessageAt = Number(data.lastMessageAt) || 0;

    if (now - lastMessageAt < CHAT_LIMITS.cooldownMs) {
      return;
    }

    if (now - windowStartedAt >= CHAT_LIMITS.windowMs) {
      windowStartedAt = now;
      count = 0;
    }

    if (count >= CHAT_LIMITS.maxMessages) {
      return;
    }

    return {
      windowStartedAt,
      count: count + 1,
      lastMessageAt: now
    };
  });

  if (!transaction.committed) {
    throw new HttpsError(
      "resource-exhausted",
      "Aguarde um pouco antes de enviar outra mensagem."
    );
  }
}


/* =========================================================
   ENVIAR MENSAGEM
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

    // 02. Validar entrada
    const roomId = validateRoomId(request.data?.roomId);
    const message = request.data?.message;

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

    // 03. Verificar sala e participação
    const roomRef = db.ref(`rooms/${roomId}`);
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

    // 04. Aplicar limite de frequência
    await checkChatRateLimit(roomId, uid);

    // 05. Criar mensagem
    const messageRef = roomRef.child("chat").push();

    const chatMessage = {
      uid,
      name: String(player.name || "Jogador").slice(0, 40),
      message: content,
      createdAt: admin.database.ServerValue.TIMESTAMP
    };

    // 06. Gravar mensagem
    await messageRef.set(chatMessage);

    return {
      success: true,
      messageId: messageRef.key
    };
  }
);
