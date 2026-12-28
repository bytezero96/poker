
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

/* =========================================================
   CONFIGURAÇÕES
   ========================================================= */

const COLLECTION = "players";
const STARTING_CHIPS = 10000;

const MIN_DISPLAY_NAME = 2;
const MAX_DISPLAY_NAME = 24;

const VALID_AVATARS = [
  "cyberpremium.png",
  "beauty.png",
  "peaky.png",
  "cybergirl.png",
  "cyberman.png",
  "richman.png"
];

/* =========================================================
   UTILITÁRIOS
   ========================================================= */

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

function normalizeInteger(value, label, minimum = 0) {
  const number = Number(value);

  if (!Number.isSafeInteger(number) || number < minimum) {
    throw new Error(`${label} inválido.`);
  }

  return number;
}

function normalizeDisplayName(value) {
  if (typeof value !== "string") {
    throw new Error("Nome de jogador inválido.");
  }

  const name = value.trim();

  if (
    name.length < MIN_DISPLAY_NAME ||
    name.length > MAX_DISPLAY_NAME
  ) {
    throw new Error(
      `O nome deve possuir entre ${MIN_DISPLAY_NAME} e ${MAX_DISPLAY_NAME} caracteres.`
    );
  }

  return name;
}

function normalizeAvatar(value) {
  const filename = String(value || "").split("/").pop();

  if (!VALID_AVATARS.includes(filename)) {
    throw new Error("Avatar inválido.");
  }

  return `assets/avatars/${filename}`;
}

function createSessionId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `RF-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function normalizeTableId(value, room, roomName) {
  const tableId = String(
    value || `${room}:${roomName}`
  ).trim();

  if (!tableId || tableId.length > 150) {
    throw new Error("Identificador da mesa inválido.");
  }

  return tableId;
}

function normalizeProfileBalance(value) {
  const balance = Number(value ?? STARTING_CHIPS);

  if (!Number.isSafeInteger(balance) || balance < 0) {
    throw new Error("Saldo da conta inconsistente.");
  }

  return balance;
}

/* =========================================================
   PLAYER PROFILE
   ========================================================= */

export async function getPlayerProfile() {
  const user = getCurrentUser();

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

export async function updatePlayerProfile(data = {}) {
  const user = getCurrentUser();

  const allowed = {};

  if (Object.prototype.hasOwnProperty.call(data, "displayName")) {
    allowed.displayName = normalizeDisplayName(data.displayName);
  }

  if (Object.prototype.hasOwnProperty.call(data, "avatar")) {
    allowed.avatar = normalizeAvatar(data.avatar);
  }

  if (Object.keys(allowed).length === 0) {
    throw new Error("Nenhuma alteração de perfil informada.");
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

  const value = normalizeInteger(
    chips,
    "Saldo",
    0
  );

  await runTransaction(db, async (transaction) => {
    const ref = playerRef(user.uid);
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Perfil não encontrado.");
    }

    transaction.update(ref, {
      chips: value,
      updatedAt: serverTimestamp()
    });
  });

  return value;
}

/* =========================================================
   ADD / REMOVE ACCOUNT CHIPS
   Mantida para compatibilidade com o projeto.
   ========================================================= */

export async function addPlayerChips(amount) {
  const user = getCurrentUser();

  const value = normalizeInteger(
    amount,
    "Valor da movimentação"
  );

  if (value === 0) {
    throw new Error("O valor da movimentação não pode ser zero.");
  }

  return runTransaction(db, async (transaction) => {
    const ref = playerRef(user.uid);
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Perfil não encontrado.");
    }

    const profile = snapshot.data();
    const current = normalizeProfileBalance(profile.chips);

    const next = current + value;

    if (!Number.isSafeInteger(next)) {
      throw new Error("O saldo ultrapassa o limite permitido.");
    }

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
   Permite recuperar a sessão existente.
   ========================================================= */

export async function beginTableSession({
  room,
  roomName,
  buyin,
  tableId
}) {
  const user = getCurrentUser();

  const normalizedRoom = String(room || "").trim();

  const normalizedName = String(
    roomName || "Mesa"
  ).trim();

  const normalizedBuyin = normalizeInteger(
    buyin,
    "Buy-in",
    1
  );

  if (!normalizedRoom || normalizedRoom.length > 80) {
    throw new Error("Mesa inválida.");
  }

  if (!normalizedName || normalizedName.length > 100) {
    throw new Error("Nome da mesa inválido.");
  }

  const normalizedTableId = normalizeTableId(
    tableId,
    normalizedRoom,
    normalizedName
  );

  const ref = playerRef(user.uid);
  const newSessionId = createSessionId();

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Perfil do jogador não encontrado.");
    }

    const profile = snapshot.data();
    const currentSession = profile.activeTableSession;

    /* -----------------------------------------------
       RECUPERAR SESSÃO EXISTENTE
       ----------------------------------------------- */

    if (currentSession) {
      const existingTableId = normalizeTableId(
        currentSession.tableId,
        currentSession.room,
        currentSession.roomName
      );

      const sameTable =
        existingTableId === normalizedTableId &&
        currentSession.room === normalizedRoom &&
        Number(currentSession.buyin) === normalizedBuyin;

      if (!sameTable) {
        throw new Error(
          "Você já possui uma mesa em andamento. Retorne à sessão anterior antes de entrar em outra."
        );
      }

      const existingStack = normalizeInteger(
        currentSession.stack,
        "Stack da sessão"
      );

      if (!currentSession.sessionId) {
        throw new Error("Sessão existente sem identificador válido.");
      }

      return {
        ...currentSession,
        tableId: existingTableId,
        stack: existingStack,
        resumed: true
      };
    }

    /* -----------------------------------------------
       CRIAR NOVA SESSÃO
       ----------------------------------------------- */

    const balance = normalizeProfileBalance(profile.chips);

    if (balance < normalizedBuyin) {
      throw new Error(
        "Saldo insuficiente para entrar nesta mesa."
      );
    }

    const session = {
      sessionId: newSessionId,
      tableId: normalizedTableId,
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

  if (
    typeof sessionId !== "string" ||
    !sessionId.trim()
  ) {
    throw new Error("Identificador da sessão ausente.");
  }

  const normalizedStack = normalizeInteger(
    stack,
    "Stack",
    0
  );

  const ref = playerRef(user.uid);

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Perfil não encontrado.");
    }

    const session = snapshot.data().activeTableSession;

    if (!session || session.sessionId !== sessionId) {
      throw new Error(
        "Sessão de mesa não encontrada ou encerrada."
      );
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

  if (
    typeof sessionId !== "string" ||
    !sessionId.trim()
  ) {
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
        balance: normalizeProfileBalance(profile.chips)
      };
    }

    if (session.sessionId !== sessionId) {
      throw new Error(
        "A sessão informada não corresponde à mesa atual."
      );
    }

    const currentBalance = normalizeProfileBalance(
      profile.chips
    );

    const remainingStack = normalizeInteger(
      session.stack,
      "Stack da sessão",
      0
    );

    const nextBalance = currentBalance + remainingStack;

    if (!Number.isSafeInteger(nextBalance)) {
      throw new Error("O saldo final ultrapassa o limite permitido.");
    }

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
