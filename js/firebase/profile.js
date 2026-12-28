
/* =========================================================
   ROYAL FLUSH — PLAYER PROFILE
   Firebase Authentication + Cloud Firestore
   Gerenciamento de saldo e sessões de mesa
   ========================================================= */

import { auth, db } from "./firebaseConfig.js";

import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  deleteField
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const COLLECTION = "players";
const STARTING_CHIPS = 10000;

function playerRef(uid) {
  return doc(db, COLLECTION, uid);
}

function getCurrentUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Usuário não autenticado.");
  }

  return user;
}

function createSessionId() {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `RF-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/* =========================================================
   PLAYER PROFILE
   ========================================================= */

export async function getPlayerProfile() {
  const user = auth.currentUser;

  if (!user) {
    window.location.href = "login.html";
    throw new Error("Usuário não autenticado.");
  }

  const ref = playerRef(user.uid);
  const snapshot = await getDoc(ref);

  if (!snapshot.exists()) {
    throw new Error("Perfil do jogador não encontrado.");
  }

  return {
    uid: user.uid,
    ...snapshot.data()
  };
}

/* =========================================================
   UPDATE PLAYER PROFILE
   ========================================================= */

export async function updatePlayerProfile(data) {
  const user = getCurrentUser();

  const allowed = {};

  if (typeof data.displayName === "string") {
    allowed.displayName = data.displayName.trim().slice(0, 24);
  }

  if (typeof data.avatar === "string") {
    const filename = data.avatar.split("/").pop();

    const avatars = [
      "cyberpremium.png",
      "beauty.png",
      "peaky.png",
      "cybergirl.png",
      "cyberman.png",
      "richman.png"
    ];

    if (!avatars.includes(filename)) {
      throw new Error("Avatar inválido.");
    }

    allowed.avatar = `assets/avatars/${filename}`;
  }

  allowed.updatedAt = serverTimestamp();

  await runTransaction(db, async (transaction) => {
    const ref = playerRef(user.uid);
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Perfil não encontrado.");
    }

    transaction.update(ref, allowed);
  });

  return getPlayerProfile();
}

/* =========================================================
   UPDATE ACCOUNT CHIPS
   Mantida para compatibilidade com o projeto.
   ========================================================= */

export async function updatePlayerChips(chips) {
  const user = getCurrentUser();

  const value = Number(chips);

  if (!Number.isFinite(value) || value < 0) {
    throw new Error("Saldo inválido.");
  }

  await runTransaction(db, async (transaction) => {
    const ref = playerRef(user.uid);
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Perfil não encontrado.");
    }

    transaction.update(ref, {
      chips: Math.floor(value),
      updatedAt: serverTimestamp()
    });
  });

  return Math.floor(value);
}

/* =========================================================
   ADD / REMOVE ACCOUNT CHIPS
   ========================================================= */

export async function addPlayerChips(amount) {
  const user = getCurrentUser();

  const value = Math.floor(Number(amount));

  if (!Number.isFinite(value) || value === 0) {
    throw new Error("Valor inválido.");
  }

  return runTransaction(db, async (transaction) => {
    const ref = playerRef(user.uid);
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Perfil não encontrado.");
    }

    const current = Number(snapshot.data().chips ?? STARTING_CHIPS);
    const next = Math.max(0, current + value);

    transaction.update(ref, {
      chips: next,
      updatedAt: serverTimestamp()
    });

    return next;
  });
}

/* =========================================================
   BEGIN TABLE SESSION
   Desconta o buy-in uma única vez.
   Se a página for atualizada, recupera a sessão existente.
   ========================================================= */

export async function beginTableSession({
  room,
  roomName,
  buyin
}) {
  const user = getCurrentUser();

  const normalizedRoom = String(room || "").trim();
  const normalizedName = String(roomName || "Mesa").trim();
  const normalizedBuyin = Math.floor(Number(buyin));

  if (!normalizedRoom) {
    throw new Error("Mesa inválida.");
  }

  if (!Number.isFinite(normalizedBuyin) || normalizedBuyin <= 0) {
    throw new Error("Buy-in inválido.");
  }

  const ref = playerRef(user.uid);
  const newSessionId = createSessionId();

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Perfil do jogador não encontrado.");
    }

    const profile = snapshot.data();
    const currentSession = profile.activeTableSession;

    // Já existe uma sessão: recuperar, sem novo desconto.
    if (currentSession) {
      const sameTable =
        currentSession.room === normalizedRoom &&
        Number(currentSession.buyin) === normalizedBuyin;

      if (!sameTable) {
        throw new Error(
          "Você já possui uma mesa em andamento. Retorne à sessão anterior antes de entrar em outra."
        );
      }

      return {
        ...currentSession,
        resumed: true
      };
    }

    const balance = Math.floor(Number(profile.chips ?? 0));

    if (balance < normalizedBuyin) {
      throw new Error("Saldo insuficiente para entrar nesta mesa.");
    }

    const session = {
      sessionId: newSessionId,
      room: normalizedRoom,
      roomName: normalizedName,
      buyin: normalizedBuyin,
      stack: normalizedBuyin,
      createdAt: Date.now()
    };

    transaction.update(ref, {
      chips: balance - normalizedBuyin,
      activeTableSession: session,
      updatedAt: serverTimestamp()
    });

    return {
      ...session,
      resumed: false
    };
  });
}

/* =========================================================
   UPDATE TABLE STACK
   Atualiza somente as fichas da sessão.
   Não altera o saldo da conta.
   ========================================================= */

export async function updateTableSessionStack(sessionId, stack) {
  const user = getCurrentUser();

  const normalizedStack = Math.floor(Number(stack));

  if (!sessionId) {
    throw new Error("Identificador da sessão ausente.");
  }

  if (!Number.isFinite(normalizedStack) || normalizedStack < 0) {
    throw new Error("Stack inválido.");
  }

  const ref = playerRef(user.uid);

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Perfil não encontrado.");
    }

    const session = snapshot.data().activeTableSession;

    if (!session || session.sessionId !== sessionId) {
      throw new Error("Sessão de mesa não encontrada ou encerrada.");
    }

    transaction.update(ref, {
      "activeTableSession.stack": normalizedStack,
      updatedAt: serverTimestamp()
    });

    return normalizedStack;
  });
}

/* =========================================================
   FINISH TABLE SESSION
   Devolve o stack à conta e encerra a sessão.
   A transação impede devolução duplicada.
   ========================================================= */

export async function finishTableSession(sessionId) {
  const user = getCurrentUser();

  if (!sessionId) {
    throw new Error("Identificador da sessão ausente.");
  }

  const ref = playerRef(user.uid);

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Perfil não encontrado.");
    }

    const profile = snapshot.data();
    const session = profile.activeTableSession;

    if (!session) {
      return {
        finished: true,
        alreadyFinished: true,
        balance: Number(profile.chips ?? 0)
      };
    }

    if (session.sessionId !== sessionId) {
      throw new Error("A sessão informada não corresponde à mesa atual.");
    }

    const currentBalance = Math.floor(Number(profile.chips ?? 0));
    const remainingStack = Math.max(
      0,
      Math.floor(Number(session.stack ?? 0))
    );

    const nextBalance = currentBalance + remainingStack;

    transaction.update(ref, {
      chips: nextBalance,
      activeTableSession: deleteField(),
      updatedAt: serverTimestamp()
    });

    return {
      finished: true,
      alreadyFinished: false,
      balance: nextBalance,
      returnedChips: remainingStack
    };
  });
}
