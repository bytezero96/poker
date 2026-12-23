
/* =========================================================
   ROYAL FLUSH — PLAYER PROFILE
   Firebase Authentication + Cloud Firestore
   ========================================================= */

import { auth, db } from "./firebaseConfig.js";

import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const COLLECTION = "players";
const STARTING_CHIPS = 10000;

function playerRef(uid) {
  return doc(db, COLLECTION, uid);
}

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

export async function updatePlayerProfile(data) {
  const user = auth.currentUser;

  if (!user) throw new Error("Usuário não autenticado.");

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

export async function updatePlayerChips(chips) {
  const user = auth.currentUser;

  if (!user) throw new Error("Usuário não autenticado.");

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

export async function addPlayerChips(amount) {
  const user = auth.currentUser;

  if (!user) throw new Error("Usuário não autenticado.");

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
