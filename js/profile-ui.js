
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

/* =========================================================
   UTILITÁRIOS
   ========================================================= */

function formatChips(value) {
  return Math.max(0, Number(value) || 0).toLocaleString("pt-BR");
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

/* =========================================================
   SALDO
   Não altera o stack temporário da mesa.
   ========================================================= */

function updateBalance(profile) {
  const balance = formatChips(profile.chips);

  const lobbyBalance = document.getElementById("lobbyBalance");
  const headerBalance = document.getElementById("headerBalance");

  if (lobbyBalance) {
    lobbyBalance.textContent = balance;
  }

  if (headerBalance) {
    headerBalance.textContent = balance;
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

  // Evita acumular eventos ao atualizar o perfil.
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

  document.addEventListener("keydown", handleEscape);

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
      button.classList.toggle(
        "selected",
        button.dataset.avatar === safeFilename
      );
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

  const name = currentProfile.displayName || "Jogador";

  document.getElementById("profileDisplayName").value =
    currentProfile.displayName || "";

  document.getElementById("profilePreviewName").textContent =
    name;

  document.getElementById("profilePreviewEmail").textContent =
    currentProfile.email || "Conta de visitante";

  document.getElementById("profileCurrentBalance").textContent =
    formatChips(currentProfile.chips);

  selectAvatar(currentProfile.avatar);

  document.getElementById("profileSaveMessage").textContent = "";

  document.getElementById("playerProfileModal")
    .classList.add("active");
}

/* =========================================================
   FECHAR PERFIL
   ========================================================= */

function closeProfileModal() {
  document.getElementById("playerProfileModal")
    ?.classList.remove("active");
}

function handleEscape(event) {
  if (event.key === "Escape") {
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

  const displayName = document.getElementById(
    "profileDisplayName"
  ).value.trim();

  const selectedAvatar = normalizeAvatar(
    document.querySelector(".profile-avatar-option.selected")
      ?.dataset.avatar
  );

  if (displayName.length < 2) {
    message.textContent =
      "Informe um nome com pelo menos 2 caracteres.";

    return;
  }

  if (displayName.length > 24) {
    message.textContent =
      "O nome pode ter no máximo 24 caracteres.";

    return;
  }

  profileLoading = true;

  button.disabled = true;
  button.textContent = "Salvando...";
  message.textContent = "";

  try {
    // Primeiro salva os dados no Firestore.
    const updatedProfile = await updatePlayerProfile({
      displayName,
      avatar: selectedAvatar
    });

    currentProfile = updatedProfile;

    // Sincroniza o nome e a foto no Firebase Authentication.
    // Uma falha aqui não invalida a gravação já feita no Firestore.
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

    document.getElementById("profilePreviewName").textContent =
      displayName;

    document.getElementById("profilePreviewEmail").textContent =
      currentProfile.email || "Conta de visitante";

    document.getElementById("profileCurrentBalance").textContent =
      formatChips(currentProfile.chips);

    message.textContent = "Perfil atualizado com sucesso.";

  } catch (error) {
    console.error("Erro ao salvar perfil:", error);

    message.textContent =
      "Não foi possível salvar. Tente novamente.";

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
  createProfileButton(currentProfile);
}

/* =========================================================
   AUTENTICAÇÃO E CARREGAMENTO
   ========================================================= */

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  try {
    currentProfile = await getPlayerProfile();

    refreshProfileUI();
    createModal();

  } catch (error) {
    console.error(
      "Erro ao carregar perfil do jogador:",
      error
    );
  }
});
