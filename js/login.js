
/* =========================================================
   ROYAL FLUSH — LOGIN SYSTEM
   Firebase Authentication + Firestore
   ========================================================= */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  doc,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import { auth, db } from "./firebase/firebaseConfig.js";

/* ELEMENTS */

const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");

const loginForm = document.getElementById("loginForm");

const nameField = document.getElementById("nameField");
const displayNameInput = document.getElementById("displayName");

const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const submitButton = document.getElementById("submitButton");
const submitText = document.getElementById("submitText");

const guestButton = document.getElementById("guestButton");
const messageElement = document.getElementById("loginMessage");

/* STATE */

let currentMode = "login";
let isProcessing = false;

/* CONFIGURATION */

const STARTING_CHIPS = 10000;
const PROFILE_COLLECTION = "players";

/* MESSAGE */

function showMessage(message, type = "success") {
  messageElement.textContent = message;

  messageElement.classList.toggle(
    "error",
    type === "error"
  );
}

/* BUTTON STATE */

function setLoading(loading, message = "") {
  isProcessing = loading;

  submitButton.disabled = loading;
  guestButton.disabled = loading;

  submitText.textContent = loading
    ? message || "AGUARDE..."
    : currentMode === "login"
      ? "ENTRAR NA CONTA"
      : "CRIAR MINHA CONTA";

  guestButton.querySelector(".guest-copy strong").textContent =
    loading
      ? "Preparando seu acesso..."
      : "Entrar como visitante";
}

/* MODE */

function setMode(mode) {
  if (isProcessing) return;

  currentMode = mode;

  const isLogin = mode === "login";

  loginTab.classList.toggle("active", isLogin);
  registerTab.classList.toggle("active", !isLogin);

  nameField.classList.toggle("hidden", isLogin);

  displayNameInput.required = !isLogin;

  passwordInput.autocomplete = isLogin
    ? "current-password"
    : "new-password";

  submitText.textContent = isLogin
    ? "ENTRAR NA CONTA"
    : "CRIAR MINHA CONTA";

  showMessage("");
}

loginTab.addEventListener("click", () => {
  setMode("login");
});

registerTab.addEventListener("click", () => {
  setMode("register");
});

/* ERROR MESSAGES */

function translateFirebaseError(error) {
  const messages = {
    "auth/email-already-in-use":
      "Este e-mail já possui uma conta.",

    "auth/invalid-email":
      "Informe um endereço de e-mail válido.",

    "auth/weak-password":
      "A senha precisa ter pelo menos 6 caracteres.",

    "auth/user-not-found":
      "Não encontramos uma conta com esse e-mail.",

    "auth/wrong-password":
      "A senha informada está incorreta.",

    "auth/invalid-credential":
      "E-mail ou senha incorretos.",

    "auth/too-many-requests":
      "Muitas tentativas. Aguarde um pouco e tente novamente.",

    "auth/network-request-failed":
      "Falha de conexão. Verifique sua internet.",

    "auth/operation-not-allowed":
      "Este método de autenticação ainda não está habilitado no Firebase."
  };

  return messages[error.code] ||
    "Não foi possível concluir o acesso. Tente novamente.";
}

/* CREATE OR LOAD PROFILE */

async function ensurePlayerProfile(user, requestedName = "") {
  const profileRef = doc(
    db,
    PROFILE_COLLECTION,
    user.uid
  );

  const profile = await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(profileRef);

    if (snapshot.exists()) {
      const existing = snapshot.data();

      const updates = {
        updatedAt: serverTimestamp()
      };

      if (
        requestedName &&
        requestedName.trim() &&
        existing.displayName !== requestedName.trim()
      ) {
        updates.displayName = requestedName.trim();
      }

      transaction.update(profileRef, updates);

      return {
        ...existing,
        ...updates
      };
    }

    const playerName = requestedName.trim() ||
      user.displayName ||
      `Visitante ${user.uid.slice(-4).toUpperCase()}`;

    const newProfile = {
      uid: user.uid,
      displayName: playerName,
      email: user.email || null,
      isGuest: user.isAnonymous,
      chips: STARTING_CHIPS,
      handsPlayed: 0,
      handsWon: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    transaction.set(profileRef, newProfile);

    return newProfile;
  });

  return profile;
}

/* SAVE SESSION CACHE FOR EXISTING LOBBY */

function saveLocalSession(user, profile) {
  localStorage.setItem(
    "poker_demo_chips",
    String(profile.chips)
  );

  localStorage.setItem(
    "royalFlushPlayer",
    JSON.stringify({
      uid: user.uid,
      displayName: profile.displayName,
      isGuest: user.isAnonymous
    })
  );
}

/* COMPLETE LOGIN */

async function finishLogin(user, requestedName = "") {
  const profile = await ensurePlayerProfile(user, requestedName);

  if (requestedName && !user.isAnonymous) {
    await updateProfile(user, {
      displayName: requestedName.trim()
    });
  }

  saveLocalSession(user, profile);

  showMessage("Acesso confirmado. Entrando no clube...");

  window.location.replace("lobby.html");
}

/* EMAIL LOGIN / REGISTRATION */

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (isProcessing) return;

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const displayName = displayNameInput.value.trim();

  if (currentMode === "register" && !displayName) {
    showMessage("Informe o nome que aparecerá na mesa.", "error");
    return;
  }

  if (password.length < 6) {
    showMessage("A senha precisa ter pelo menos 6 caracteres.", "error");
    return;
  }

  setLoading(true);

  try {
    let userCredential;

    if (currentMode === "register") {
      userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(userCredential.user, {
        displayName
      });

      await finishLogin(userCredential.user, displayName);

    } else {
      userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      await finishLogin(userCredential.user);
    }

  } catch (error) {
    console.error("Royal Flush Auth:", error);

    showMessage(
      translateFirebaseError(error),
      "error"
    );

    setLoading(false);
  }
});

/* GUEST LOGIN */

guestButton.addEventListener("click", async () => {
  if (isProcessing) return;

  setLoading(true, "ENTRANDO COMO VISITANTE...");
  showMessage("Preparando suas 10.000 fichas virtuais...");

  try {
    let user = auth.currentUser;

    if (!user) {
      const credential = await signInAnonymously(auth);
      user = credential.user;
    }

    if (!user.isAnonymous) {
      showMessage(
        "Você já está conectado a uma conta. Saia dela antes de entrar como visitante.",
        "error"
      );

      setLoading(false);
      return;
    }

    await finishLogin(user);

  } catch (error) {
    console.error("Royal Flush Guest Login:", error);

    showMessage(
      translateFirebaseError(error),
      "error"
    );

    setLoading(false);
  }
});

/* EXISTING SESSION */

onAuthStateChanged(auth, async (user) => {
  if (!user || isProcessing) return;

  try {
    const profile = await ensurePlayerProfile(user);

    saveLocalSession(user, profile);

    window.location.replace("lobby.html");

  } catch (error) {
    console.error("Session restoration:", error);

    showMessage(
      "Não foi possível recuperar sua sessão. Tente novamente.",
      "error"
    );
  }
});
