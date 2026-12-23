
/* =========================================================
   ROYAL FLUSH — PROFILE UI
   Perfil compartilhado entre Lobby e Mesa
   Firebase Authentication + Cloud Firestore
   ========================================================= */

import { auth } from "../firebase/firebaseConfig.js";

import {
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getPlayerProfile,
  updatePlayerProfile
} from "../firebase/profile.js";

/* =========================================================
   CONFIGURAÇÕES
   ========================================================= */

const AVATARS = [
  "cyberpremium.png",
  "beauty.png",
  "peaky.png",
  "cybergirl.png",
  "cyberman.png",
  "richman.png"
];

const DEFAULT_AVATAR = "cyberpremium.png";

let currentProfile = null;
let profileLoading = false;
let authInitialized = false;

/* =========================================================
   UTILITÁRIOS
   ========================================================= */

function formatChips(value) {
  const chips = Number(value);

  return Math.max(
    0,
    Number.isFinite(chips) ? Math.floor(chips) : 0
  ).toLocaleString("pt-BR");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function normalizeAvatar(value) {
  if (!value) return DEFAULT_AVATAR;

  const filename = String(value).split("/").pop();

  return AVATARS.includes(filename)
    ? filename
    : DEFAULT_AVATAR;
}

function avatarPath(filename) {
  return `assets/avatars/${normalizeAvatar(filename)}`;
}

function getPlayerName() {
  return currentProfile?.displayName || "Jogador";
}

/* =========================================================
   SALDO
   Atualiza somente o saldo persistido.
   Não altera o stack temporário da mesa.
   ========================================================= */

function updateBalance(profile) {
  if (!profile) return;

  const balance = formatChips(profile.chips);

  const lobbyBalance = document.getElementById("lobbyBalance");
  const headerBalance = document.getElementById("headerBalance");
  const profileBalance = document.getElementById(
    "profileCurrentBalance"
  );

  if (lobbyBalance) {
    lobbyBalance.textContent = balance;
  }

  if (headerBalance) {
    headerBalance.textContent = balance;
  }

  if (profileBalance) {
    profileBalance.textContent = balance;
  }
}

/* =========================================================
   IDENTIDADE DO JOGADOR NA MESA
   ========================================================= */

function updateHumanIdentity(profile) {
  if (!profile) return;

  const nameElement = document.getElementById("humanName");
  const avatarElement = document.getElementById("humanAvatar");

  const displayName = profile.displayName || "Você";
  const avatar = avatarPath(profile.avatar);

  if (nameElement) {
    nameElement.textContent = displayName;
  }

  if (avatarElement) {
    avatarElement.src = avatar;
    avatarElement.alt = displayName;
  }
}

/* =========================================================
   BOTÃO DE PERFIL
   ========================================================= */

function createProfileButton(profile) {
  const header = document.querySelector(
    ".header-right, .topbar-right"
  );

  if (!header) return;

  let button = document.getElementById("profileOpenButton");

  if (!button) {
    button = document.createElement("button");

    button.id = "profileOpenButton";
    button.className = "profile-open-button";
    button.type = "button";

    header.appendChild(button);
  }

  const name = profile.displayName || "Jogador";

  button.setAttribute("aria-label", "Abrir meu perfil");

  button.innerHTML = `
    <img
      src="${avatarPath(profile.avatar)}"
      alt=""
      class="profile-button-avatar"
    >

    <span class="profile-button-name">
      ${escapeHTML(name)}
    </span>
  `;

  button.onclick = openProfileModal;
}

/* =========================================================
   MODAL
   ========================================================= */

function createModal() {
  if (document.getElementById("playerProfileModal")) return;

  const modal = document.createElement("div");

  modal.id = "playerProfileModal";
  modal.className = "player-profile-modal";

  modal.innerHTML = `
    <div
      class="player-profile-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="playerProfileTitle"
    >

      <button
        class="player-profile-close"
        type="button"
        aria-label="Fechar perfil"
      >
        &times;
      </button>

      <div class="player-profile-heading">
        <span class="profile-eyebrow">ROYAL FLUSH</span>

        <h2 id="playerProfileTitle">
          Meu perfil
        </h2>

        <p>Gerencie sua identidade na mesa.</p>
      </div>

      <div class="player-profile-identity">

        <img
          id="profilePreviewAvatar"
          src="${avatarPath(DEFAULT_AVATAR)}"
          alt="Avatar do jogador"
        >

        <div>
          <strong id="profilePreviewName">Jogador</strong>
          <span id="profilePreviewEmail">Conta Royal Flush</span>
        </div>

      </div>

      <label
        class="profile-field-label"
        for="profileDisplayName"
      >
        Nome de jogador
      </label>

      <input
        id="profileDisplayName"
        class="profile-text-input"
        type="text"
        maxlength="24"
        minlength="2"
        autocomplete="nickname"
      >

      <span class="profile-field-label">
        Escolha seu avatar
      </span>

      <div
        class="profile-avatar-options"
        id="profileAvatarOptions"
      ></div>

      <div class="profile-balance-card">
        <span>SEU SALDO</span>

        <strong id="profileCurrentBalance">
          10.000
        </strong>

        <small>Fichas disponíveis</small>
      </div>

      <p
        id="profileSaveMessage"
        class="profile-save-message"
        aria-live="polite"
      ></p>

      <button
        id="profileSaveButton"
        class="profile-save-button"
        type="button"
      >
        Salvar alterações
      </button>

    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector(".player-profile-close")
    .addEventListener("click", closeProfileModal);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closeProfileModal();
    }
  });

  document.getElementById("profileSaveButton")
    .addEventListener("click", saveProfile);

  createAvatarOptions();
}

/* =========================================================
   AVATARES
   ========================================================= */

function createAvatarOptions() {
  const options = document.getElementById(
    "profileAvatarOptions"
  );

  if (!options) return;

  options.innerHTML = "";

  AVATARS.forEach((filename) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "profile-avatar-option";
    button.dataset.avatar = filename;

    button.setAttribute(
      "aria-label",
      `Selecionar avatar ${filename.replace(".png", "")}`
    );

    const image = document.createElement("img");

    image.src = avatarPath(filename);
    image.alt = "";
    image.loading = "lazy";

    button.appendChild(image);

    button.addEventListener("click", () => {
      selectAvatar(filename);
    });

    options.appendChild(button);
  });
}

function selectAvatar(filename) {
  const safeFilename = normalizeAvatar(filename);

  document.querySelectorAll(".profile-avatar-option")
    .forEach((button) => {
      const selected = button.dataset.avatar === safeFilename;

      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });

  const preview = document.getElementById(
    "profilePreviewAvatar"
  );

  if (preview) {
    preview.src = avatarPath(safeFilename);
  }
}

/* =========================================================
   ABRIR PERFIL
   ========================================================= */

function openProfileModal() {
  if (!currentProfile) return;

  createModal();

  const nameInput = document.getElementById("profileDisplayName");
  const previewName = document.getElementById("profilePreviewName");
  const previewEmail = document.getElementById("profilePreviewEmail");
  const balance = document.getElementById("profileCurrentBalance");
  const message = document.getElementById("profileSaveMessage");
  const modal = document.getElementById("playerProfileModal");

  if (!nameInput || !previewName || !previewEmail || !balance || !modal) {
    return;
  }

  nameInput.value = currentProfile.displayName || "";

  previewName.textContent = getPlayerName();

  previewEmail.textContent =
    currentProfile.email || "Conta de visitante";

  balance.textContent = formatChips(currentProfile.chips);

  selectAvatar(currentProfile.avatar);

  if (message) {
    message.textContent = "";
    message.className = "profile-save-message";
  }

  modal.classList.add("active");

  nameInput.focus();
}

/* =========================================================
   FECHAR PERFIL
   ========================================================= */

function closeProfileModal() {
  document.getElementById("playerProfileModal")
    ?.classList.remove("active");
}

function handleEscape(event) {
  if (
    event.key === "Escape" &&
    document.getElementById("playerProfileModal")?.classList.contains("active")
  ) {
    closeProfileModal();
  }
}

/* =========================================================
   SALVAR PERFIL
   ========================================================= */

async function saveProfile() {
  if (!currentProfile || profileLoading) return;

  const button = document.getElementById("profileSaveButton");
  const message = document.getElementById("profileSaveMessage");
  const nameInput = document.getElementById("profileDisplayName");

  if (!button || !message || !nameInput) return;

  const displayName = nameInput.value.trim();

  const selectedAvatar = normalizeAvatar(
    document.querySelector(".profile-avatar-option.selected")
      ?.dataset.avatar
  );

  if (displayName.length < 2) {
    message.textContent =
      "Informe um nome com pelo menos 2 caracteres.";

    message.classList.add("error");
    return;
  }

  if (displayName.length > 24) {
    message.textContent =
      "O nome pode ter no máximo 24 caracteres.";

    message.classList.add("error");
    return;
  }

  profileLoading = true;

  button.disabled = true;
  button.textContent = "Salvando...";

  message.textContent = "";
  message.classList.remove("error", "success");

  try {
    // Salva primeiro no Firestore.
    const updatedProfile = await updatePlayerProfile({
      displayName,
      avatar: selectedAvatar
    });

    currentProfile = {
      ...currentProfile,
      ...updatedProfile,
      displayName,
      avatar: selectedAvatar
    };

    // Sincroniza o nome e a foto no Firebase Authentication.
    // A gravação no Firestore permanece válida se o Auth falhar.
    if (auth.currentUser) {
      try {
        await updateProfile(auth.currentUser, {
          displayName,
          photoURL: avatarPath(selectedAvatar)
        });
      } catch (authError) {
        console.warn(
          "Perfil salvo no Firestore, mas não sincronizado no Auth:",
          authError
        );
      }
    }

    refreshProfileUI();

    const previewName = document.getElementById("profilePreviewName");
    const previewEmail = document.getElementById("profilePreviewEmail");
    const previewBalance = document.getElementById("profileCurrentBalance");
    const previewAvatar = document.getElementById("profilePreviewAvatar");

    if (previewName) {
      previewName.textContent = displayName;
    }

    if (previewEmail) {
      previewEmail.textContent =
        currentProfile.email || "Conta de visitante";
    }

    if (previewBalance) {
      previewBalance.textContent = formatChips(currentProfile.chips);
    }

    if (previewAvatar) {
      previewAvatar.src = avatarPath(selectedAvatar);
    }

    message.textContent = "Perfil atualizado com sucesso.";
    message.classList.add("success");

  } catch (error) {
    console.error("Erro ao salvar perfil:", error);

    message.textContent =
      "Não foi possível salvar. Tente novamente.";

    message.classList.add("error");

  } finally {
    profileLoading = false;

    button.disabled = false;
    button.textContent = "Salvar alterações";
  }
}

/* =========================================================
   ATUALIZAR INTERFACE
   ========================================================= */

function refreshProfileUI() {
  if (!currentProfile) return;

  updateBalance(currentProfile);
  updateHumanIdentity(currentProfile);
  createProfileButton(currentProfile);
}

/* =========================================================
   SINCRONIZAÇÃO DO SALDO COM A MESA
   Recebe o saldo atualizado pelo game.js após cada mão.
   ========================================================= */

window.addEventListener("royalflush:balance-updated", (event) => {
  const chips = Number(event.detail?.chips);

  if (!Number.isFinite(chips) || chips < 0 || !currentProfile) {
    return;
  }

  currentProfile.chips = Math.floor(chips);

  refreshProfileUI();
});

/* =========================================================
   AUTENTICAÇÃO E CARREGAMENTO
   ========================================================= */

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    currentProfile = null;

    if (authInitialized) {
      window.location.href = "login.html";
    }

    authInitialized = true;
    return;
  }

  authInitialized = true;

  try {
    const profile = await getPlayerProfile();

    if (!profile) {
      throw new Error("Perfil do jogador não encontrado.");
    }

    currentProfile = {
      ...profile,
      displayName: profile.displayName || user.displayName || "Jogador",
      email: profile.email || user.email || "",
      avatar: normalizeAvatar(profile.avatar || user.photoURL),
      chips: Math.max(0, Math.floor(Number(profile.chips) || 0))
    };

    refreshProfileUI();
    createModal();

  } catch (error) {
    console.error("Erro ao carregar perfil do jogador:", error);

    const message = document.getElementById("profileSaveMessage");

    if (message) {
      message.textContent =
        "Não foi possível carregar os dados do perfil.";
    }
  }
});

/* =========================================================
   EVENTOS GLOBAIS
   ========================================================= */

document.addEventListener("keydown", handleEscape);
