
/* =========================================================
   ROYAL FLUSH — LOGIN SYSTEM
   Firebase Authentication + Cloud Firestore
   Firebase SDK 13.5.1
   ========================================================= */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  doc,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { auth, db } from "./firebase/firebaseConfig.js";

/* =========================================================
   01. ELEMENTS
   ========================================================= */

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
const guestText = guestButton.querySelector("span:last-child");

const messageElement = document.getElementById("loginMessage");

/* =========================================================
   02. CONFIGURATION
   ========================================================= */

const STARTING_CHIPS = 10000;
const PROFILE_COLLECTION = "players";

let currentMode = "login";
let isProcessing = false;
let sessionRedirecting = false;

/* =========================================================
   03. MESSAGE SYSTEM
   ========================================================= */

function showMessage(message = "", type = "success") {
  messageElement.textContent = message;

  messageElement.classList.remove("show", "success", "error");

  if (!message) return;

  messageElement.classList.add("show");

  if (type === "success") {
    messageElement.classList.add("success");
  } else {
    messageElement.classList.add("error");
  }
}

/* =========================================================
   04. LOADING STATE
   ========================================================= */

function setLoading(loading, message = "") {
  isProcessing = loading;

  submitButton.disabled = loading;
  guestButton.disabled = loading;

  loginTab.disabled = loading;
  registerTab.disabled = loading;

  if (loading) {
    submitText.textContent = message || "AGUARDE...";
    guestText.textContent = "Aguarde...";
    return;
  }

  submitText.textContent =
    currentMode === "login"
      ? "ENTRAR NA CONTA"
      : "CRIAR MINHA CONTA";

  guestText.textContent = "Entrar como visitante";
}

/* =========================================================
   05. AUTHENTICATION MODE
   ========================================================= */

function setMode(mode) {
  if (isProcessing) return;

  currentMode = mode;

  const isLogin = mode === "login";

  loginTab.classList.toggle("active", isLogin);
  registerTab.classList.toggle("active", !isLogin);

  nameField.style.display = isLogin ? "none" : "flex";

  displayNameInput.required = !isLogin;

  passwordInput.autocomplete = isLogin
    ? "current-password"
    : "new-password";

  passwordInput.value = "";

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

/* =========================================================
   06. FIREBASE ERROR TRANSLATION
   ========================================================= */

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
      "Este método de autenticação ainda não está habilitado no Firebase.",

    "auth/invalid-api-key":
      "A configuração do Firebase está incorreta.",

    "auth/unauthorized-domain":
      "Este domínio não está autorizado no Firebase.",

    "permission-denied":
      "O acesso ao perfil foi bloqueado pelas regras do Firestore."
  };

  return messages[error.code] ||
    "Não foi possível concluir o acesso. Tente novamente.";
}

/* =========================================================
   07. CREATE OR LOAD PLAYER PROFILE
   ========================================================= */

async function ensurePlayerProfile(user, requestedName = "") {
  const profileRef = doc(
    db,
    PROFILE_COLLECTION,
    user.uid
  );

  const cleanName = requestedName.trim();

  const profile = await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(profileRef);

    /* EXISTING PROFILE */

    if (snapshot.exists()) {
      const existing = snapshot.data();

      const updates = {
        updatedAt: serverTimestamp()
      };

      if (cleanName && existing.displayName !== cleanName) {
        updates.displayName = cleanName;
      }

      if (!existing.displayName) {
        updates.displayName =
          user.displayName ||
          `Jogador ${user.uid.slice(-4).toUpperCase()}`;
      }

      if (
        typeof existing.chips !== "number" ||
        !Number.isFinite(existing.chips)
      ) {
        updates.chips = STARTING_CHIPS;
      }

      transaction.update(profileRef, updates);

      return {
        ...existing,
        ...updates
      };
    }

    /* NEW PROFILE */

    const playerName =
      cleanName ||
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

/* =========================================================
   08. LOCAL SESSION CACHE
   ========================================================= */

function saveLocalSession(user, profile) {
  const chips = Number(profile.chips);

  localStorage.setItem(
    "poker_demo_chips",
    String(chips)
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

/* =========================================================
   09. COMPLETE LOGIN
   ========================================================= */

async function finishLogin(user, requestedName = "") {
  const profile = await ensurePlayerProfile(
    user,
    requestedName
  );

  if (
    requestedName.trim() &&
    !user.isAnonymous &&
    user.displayName !== requestedName.trim()
  ) {
    await updateProfile(user, {
      displayName: requestedName.trim()
    });
  }

  saveLocalSession(user, profile);

  showMessage(
    "Acesso confirmado. Entrando no clube...",
    "success"
  );

  window.location.replace("lobby.html");
}

/* =========================================================
   10. EMAIL LOGIN / REGISTRATION
   ========================================================= */

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (isProcessing) return;

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const displayName = displayNameInput.value.trim();

  if (currentMode === "register" && !displayName) {
    showMessage(
      "Informe o nome que aparecerá na mesa.",
      "error"
    );
    return;
  }

  if (
    currentMode === "register" &&
    displayName.length < 3
  ) {
    showMessage(
      "O nome de jogador precisa ter pelo menos 3 caracteres.",
      "error"
    );
    return;
  }

  if (password.length < 6) {
    showMessage(
      "A senha precisa ter pelo menos 6 caracteres.",
      "error"
    );
    return;
  }

  setLoading(true);

  try {
    if (currentMode === "register") {
      const credential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(credential.user, {
        displayName
      });

      await finishLogin(
        credential.user,
        displayName
      );

    } else {
      const credential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      await finishLogin(credential.user);
    }

  } catch (error) {
    console.error("Royal Flush Authentication:", error);

    showMessage(
      translateFirebaseError(error),
      "error"
    );

    setLoading(false);
  }
});

/* =========================================================
   11. GUEST LOGIN
   ========================================================= */

guestButton.addEventListener("click", async () => {
  if (isProcessing) return;

  setLoading(true, "ENTRANDO COMO VISITANTE...");

  showMessage(
    "Preparando suas 10.000 fichas virtuais...",
    "success"
  );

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

/* =========================================================
   12. RESTORE EXISTING SESSION
   ========================================================= */

onAuthStateChanged(auth, async (user) => {
  if (!user || isProcessing || sessionRedirecting) {
    return;
  }

  sessionRedirecting = true;

  try {
    const profile = await ensurePlayerProfile(user);

    saveLocalSession(user, profile);

    window.location.replace("lobby.html");

  } catch (error) {
    console.error("Royal Flush Session Restoration:", error);

    sessionRedirecting = false;

    showMessage(
      translateFirebaseError(error),
      "error"
    );
  }
});

/* =========================================================
   13. INITIAL STATE
   ========================================================= */

setMode("login");
