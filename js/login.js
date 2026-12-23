/* =========================================================
   ROYAL FLUSH — LOGIN SYSTEM
   Firebase Authentication + Cloud Firestore
   Firebase SDK 13.5.1
   ========================================================= */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  signInWithPopup,
  GoogleAuthProvider,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  doc,
  getDoc,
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

const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const submitButton = document.getElementById("submitButton");
const submitText = document.getElementById("submitText");

const guestButton = document.getElementById("guestButton");
const guestText = guestButton.querySelector("span:last-child");

const googleButton = document.getElementById("googleButton");

const messageElement = document.getElementById("loginMessage");

/* PROFILE MODAL */

const profileModal = document.getElementById("profileModal");
const profileForm = document.getElementById("profileForm");
const profileNameInput = document.getElementById("profileName");
const profileSubmit = document.getElementById("profileSubmit");
const profileMessage = document.getElementById("profileMessage");

/* =========================================================
   02. CONFIGURATION
   ========================================================= */

const STARTING_CHIPS = 10000;
const PROFILE_COLLECTION = "players";

let currentMode = "login";

let isProcessing = false;
let authFlowStarted = false;
let sessionRedirecting = false;

let pendingUser = null;

const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  prompt: "select_account"
});

/* =========================================================
   03. MESSAGE SYSTEM
   ========================================================= */

function showMessage(message = "", type = "success") {
  messageElement.textContent = message;

  messageElement.classList.remove(
    "show",
    "success",
    "error"
  );

  if (!message) return;

  messageElement.classList.add("show");
  messageElement.classList.add(type);
}

function showProfileMessage(message = "", type = "error") {
  profileMessage.textContent = message;

  profileMessage.classList.remove(
    "show",
    "success",
    "error"
  );

  if (!message) return;

  profileMessage.classList.add("show");
  profileMessage.classList.add(type);
}

/* =========================================================
   04. LOADING STATE
   ========================================================= */

function setLoading(loading, message = "") {
  isProcessing = loading;

  submitButton.disabled = loading;
  guestButton.disabled = loading;
  googleButton.disabled = loading;

  loginTab.disabled = loading;
  registerTab.disabled = loading;

  profileSubmit.disabled = loading;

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

    "auth/popup-closed-by-user":
      "A janela de autenticação foi fechada antes da conclusão.",

    "auth/popup-blocked":
      "O navegador bloqueou a janela de autenticação. Permita pop-ups e tente novamente.",

    "auth/cancelled-popup-request":
      "Uma solicitação de autenticação já está em andamento.",

    "permission-denied":
      "O acesso ao perfil foi bloqueado pelas regras do Firestore."
  };

  return messages[error.code] ||
    "Não foi possível concluir o acesso. Tente novamente.";
}

/* =========================================================
   07. PROFILE MODAL
   ========================================================= */

function openProfileModal(user) {
  pendingUser = user;

  profileNameInput.value = user.displayName || "";

  showProfileMessage("");

  profileModal.classList.add("active");
  profileModal.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

  setTimeout(() => {
    profileNameInput.focus();
  }, 150);
}

function closeProfileModal() {
  profileModal.classList.remove("active");
  profileModal.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";

  pendingUser = null;
}

/* =========================================================
   08. CREATE OR LOAD PLAYER PROFILE
   ========================================================= */

async function ensurePlayerProfile(user, requestedName = "") {
  const profileRef = doc(
    db,
    PROFILE_COLLECTION,
    user.uid
  );

  const cleanName = requestedName.trim();

  const profile = await runTransaction(
    db,
    async (transaction) => {

      const snapshot = await transaction.get(profileRef);

      /* EXISTING PROFILE */

      if (snapshot.exists()) {
        const existing = snapshot.data();

        const updates = {
          updatedAt: serverTimestamp()
        };

        if (cleanName) {
          updates.displayName = cleanName;
        } else if (!existing.displayName) {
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
    }
  );

  return profile;
}

/* =========================================================
   09. LOCAL SESSION CACHE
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
   10. REDIRECT TO LOBBY
   ========================================================= */

function redirectToLobby() {
  sessionRedirecting = true;

  window.location.replace("lobby.html");
}

/* =========================================================
   11. FINISH AUTHENTICATED ACCESS
   ========================================================= */

async function finishAccountLogin(user) {
  const profileRef = doc(
    db,
    PROFILE_COLLECTION,
    user.uid
  );

  const snapshot = await getDoc(profileRef);

  /*
   * Se ainda não existe perfil ou o perfil não possui
   * nome, o usuário precisa definir seu nome de jogador.
   */

  if (
    !snapshot.exists() ||
    !snapshot.data().displayName
  ) {
    openProfileModal(user);

    setLoading(false);

    return;
  }

  const profile = snapshot.data();

  /*
   * Sincroniza o nome do Firebase Authentication
   * com o nome já salvo no Firestore.
   */

  if (user.displayName !== profile.displayName) {
    await updateProfile(user, {
      displayName: profile.displayName
    });
  }

  saveLocalSession(user, profile);

  redirectToLobby();
}

/* =========================================================
   12. FINISH GUEST ACCESS
   ========================================================= */

async function finishGuestLogin(user) {
  const profile = await ensurePlayerProfile(user);

  saveLocalSession(user, profile);

  showMessage(
    "Acesso confirmado. Entrando no clube...",
    "success"
  );

  redirectToLobby();
}

/* =========================================================
   13. EMAIL LOGIN / REGISTRATION
   ========================================================= */

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (isProcessing) return;

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage(
      "Preencha o e-mail e a senha.",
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

  authFlowStarted = true;

  showMessage("");

  try {
    if (currentMode === "register") {

      /*
       * Primeiro criamos a conta.
       * O nome de jogador será solicitado no modal.
       */

      const credential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await finishAccountLogin(credential.user);

    } else {

      const credential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      await finishAccountLogin(credential.user);
    }

  } catch (error) {
    console.error(
      "Royal Flush Email Authentication:",
      error
    );

    showMessage(
      translateFirebaseError(error),
      "error"
    );

    authFlowStarted = false;

    setLoading(false);
  }
});

/* =========================================================
   14. GOOGLE LOGIN
   ========================================================= */

googleButton.addEventListener("click", async () => {
  if (isProcessing) return;

  setLoading(true, "CONECTANDO AO GOOGLE...");

  authFlowStarted = true;

  showMessage("");

  try {
    const credential = await signInWithPopup(
      auth,
      googleProvider
    );

    await finishAccountLogin(credential.user);

  } catch (error) {
    console.error(
      "Royal Flush Google Authentication:",
      error
    );

    showMessage(
      translateFirebaseError(error),
      "error"
    );

    authFlowStarted = false;

    setLoading(false);
  }
});

/* =========================================================
   15. GUEST LOGIN
   ========================================================= */

guestButton.addEventListener("click", async () => {
  if (isProcessing) return;

  setLoading(true, "ENTRANDO COMO VISITANTE...");

  authFlowStarted = true;

  showMessage(
    "Preparando suas 10.000 fichas virtuais...",
    "success"
  );

  try {
    let user = auth.currentUser;

    /*
     * Uma conta autenticada não pode ser confundida
     * com uma identidade anônima.
     */

    if (user && !user.isAnonymous) {
      showMessage(
        "Você já está conectado a uma conta. Utilize essa conta ou encerre a sessão antes de entrar como visitante.",
        "error"
      );

      authFlowStarted = false;

      setLoading(false);

      return;
    }

    /*
     * Cria uma identidade anônima apenas quando
     * ainda não existe uma identidade de visitante.
     */

    if (!user) {
      const credential = await signInAnonymously(auth);

      user = credential.user;
    }

    if (!user || !user.isAnonymous) {
      throw new Error(
        "Não foi possível estabelecer uma identidade de visitante."
      );
    }

    await finishGuestLogin(user);

  } catch (error) {
    console.error(
      "Royal Flush Guest Authentication:",
      error
    );

    showMessage(
      translateFirebaseError(error),
      "error"
    );

    authFlowStarted = false;

    setLoading(false);
  }
});

/* =========================================================
   16. SAVE PLAYER PROFILE NAME
   ========================================================= */

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (isProcessing || !pendingUser) return;

  const requestedName = profileNameInput.value.trim();

  if (requestedName.length < 3) {
    showProfileMessage(
      "Seu nome precisa ter pelo menos 3 caracteres."
    );

    return;
  }

  if (requestedName.length > 24) {
    showProfileMessage(
      "Seu nome pode ter no máximo 24 caracteres."
    );

    return;
  }

  setLoading(true);

  profileSubmit.textContent = "SALVANDO PERFIL...";

  showProfileMessage("");

  try {
    const user = pendingUser;

    /*
     * Atualiza o nome no Firebase Authentication.
     */

    await updateProfile(user, {
      displayName: requestedName
    });

    /*
     * Cria ou atualiza o perfil no Firestore.
     * O saldo existente é preservado.
     */

    const profile = await ensurePlayerProfile(
      user,
      requestedName
    );

    saveLocalSession(user, profile);

    closeProfileModal();

    redirectToLobby();

  } catch (error) {
    console.error(
      "Royal Flush Profile Creation:",
      error
    );

    showProfileMessage(
      translateFirebaseError(error)
    );

    setLoading(false);

    profileSubmit.textContent =
      "CONFIRMAR NOME E CONTINUAR";
  }
});

/* =========================================================
   17. RESTORE EXISTING SESSION
   ========================================================= */

onAuthStateChanged(auth, async (user) => {

  /*
   * Não interfere em um login iniciado manualmente.
   */

  if (
    !user ||
    authFlowStarted ||
    isProcessing ||
    sessionRedirecting
  ) {
    return;
  }

  authFlowStarted = true;

  sessionRedirecting = true;

  try {

    /*
     * Visitante já autenticado:
     * recupera seu perfil e mantém seu saldo.
     */

    if (user.isAnonymous) {
      const profile = await ensurePlayerProfile(user);

      saveLocalSession(user, profile);

      redirectToLobby();

      return;
    }

    /*
     * Conta Google ou e-mail já autenticada:
     * verifica se possui nome de jogador.
     */

    sessionRedirecting = false;

    await finishAccountLogin(user);

  } catch (error) {
    console.error(
      "Royal Flush Session Restoration:",
      error
    );

    authFlowStarted = false;
    sessionRedirecting = false;

    showMessage(
      translateFirebaseError(error),
      "error"
    );

    setLoading(false);
  }
});

/* =========================================================
   18. INITIAL STATE
   ========================================================= */

setMode("login");
