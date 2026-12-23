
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
const LOGIN_URL = "login.html";

let currentProfile = null;
let profileLoading = false;
let authInitialized = false;

/* =========================================================
   UTILITÁRIOS
   ========================================================= */

function formatChips(value) {
  const amount = Number(value);

  return Math.max(
    0,
    Number.isFinite(amount) ? amount : 0
  ).toLocaleString("pt-BR");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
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

function avatarPath(value) {
  return `assets/avatars/${normalizeAvatar(value)}`;
}

function getDisplayName(profile = currentProfile) {
  return profile?.displayName?.trim() || "Jogador";
}

function getAccountDescription(profile) {
  if (profile?.email) return profile.email;

  return profile?.isGuest
    ? "Conta de visitante"
    : "Conta Royal Flush";
}

/* =========================================================
   SALDO
   Atualiza apenas o saldo da conta.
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

  if (nameElement) {
    nameElement.textContent = getDisplayName(profile);
  }

  if (avatarElement) {
    avatarElement.src = avatarPath(profile.avatar);
    avatarElement.alt = getDisplayName(profile);

    avatarElement.onerror = () => {
      avatarElement.onerror = null;
      avatarElement.src = avatarPath(DEFAULT_AVATAR);
    };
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

  // Remove controles antigos que poderiam duplicar
  // o botão dinâmico de perfil.
  header.querySelectorAll(".profile-open-button").forEach((item) => {
    if (item.id !== "profileOpenButton") {
      item.remove();
    }
  });

  let button = document.getElementById("profileOpenButton");

  if (!button) {
    button = document.createElement("button");

    button.id = "profileOpenButton";
    button.className = "profile-open-button";
    button.type = "button";

    header.appendChild(button);
  }

  const name = getDisplayName(profile);

  button.setAttribute("aria-label", "Abrir meu perfil");
  button.setAttribute("title", "Meu perfil");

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

  const image = button.querySelector("img");

  if (image) {
    image.onerror = () => {
      image.onerror = null;
      image.src = avatarPath(DEFAULT_AVATAR);
    };
  }

  // Substitui o evento anterior sem acumular listeners.
  button.onclick = openProfileModal;
}

/* =========================================================
   CRIAÇÃO DO MODAL
   ========================================================= */

function createModal() {
  if (document.getElementById("playerProfileModal")) {
    return;
  }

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

        <span class="profile-eyebrow">
          ROYAL FLUSH
        </span>

        <h2 id="playerProfileTitle">
          Meu perfil
        </h2>

        <p>
          Gerencie sua identidade na mesa.
        </p>

      </div>

      <div class="player-profile-identity">

        <img
          id="profilePreviewAvatar"
          src="${avatarPath(DEFAULT_AVATAR)}"
          alt="Avatar do jogador"
        >

        <div>
          <strong id="profilePreviewName">
            Jogador
          </strong>

          <span id="profilePreviewEmail">
            Conta Royal Flush
          </span>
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
        placeholder="Digite seu nome"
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
          0
        </strong>

        <small>
          Fichas disponíveis
        </small>

      </div>

      <p
        id="profileSaveMessage"
        class="profile-save-message"
        role="status"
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

  const nameInput = document.getElementById("profileDisplayName");

  nameInput.addEventListener("input", () => {
    const previewName = document.getElementById(
      "profilePreviewName"
    );

    if (previewName) {
      previewName.textContent =
        nameInput.value.trim() || "Jogador";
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

    button.setAttribute("aria-pressed", "false");

    const image = document.createElement("img");

    image.src = avatarPath(filename);
    image.alt = "";
    image.loading = "lazy";

    image.onerror = () => {
      image.onerror = null;
      image.src = avatarPath(DEFAULT_AVATAR);
    };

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

  const name = getDisplayName(currentProfile);

  const nameInput = document.getElementById(
    "profileDisplayName"
  );

  const previewName = document.getElementById(
    "profilePreviewName"
  );

  const previewEmail = document.getElementById(
    "profilePreviewEmail"
  );

  const balance = document.getElementById(
    "profileCurrentBalance"
  );

  const message = document.getElementById(
    "profileSaveMessage"
  );

  nameInput.value = currentProfile.displayName || "";

  previewName.textContent = name;

  previewEmail.textContent =
    getAccountDescription(currentProfile);

  balance.textContent = formatChips(currentProfile.chips);

  message.textContent = "";

  selectAvatar(currentProfile.avatar);

  const modal = document.getElementById("playerProfileModal");

  modal.classList.add("active");

  // Evita que o clique no botão de perfil deixe o foco
  // perdido atrás do modal.
  requestAnimationFrame(() => {
    nameInput.focus();
  });
}

/* =========================================================
   FECHAR PERFIL
   ========================================================= */

function closeProfileModal() {
  const modal = document.getElementById("playerProfileModal");

  if (!modal) return;

  modal.classList.remove("active");
}

function handleEscape(event) {
  if (
    event.key === "Escape" &&
    document.getElementById("playerProfileModal")?.classList.contains("active")
  ) {
    closeProfileModal();
  }
}

document.addEventListener("keydown", handleEscape);

/* =========================================================
   SALVAR PERFIL
   ========================================================= */

async function saveProfile() {
  if (!currentProfile || profileLoading) return;

  const button = document.getElementById("profileSaveButton");
  const message = document.getElementById("profileSaveMessage");

  const nameInput = document.getElementById("profileDisplayName");

  const displayName = nameInput.value.trim();

  const selectedAvatar = normalizeAvatar(
    document.querySelector(
      ".profile-avatar-option.selected"
    )?.dataset.avatar
  );

  if (displayName.length < 2) {
    message.textContent =
      "Informe um nome com pelo menos 2 caracteres.";

    nameInput.focus();
    return;
  }

  if (displayName.length > 24) {
    message.textContent =
      "O nome pode ter no máximo 24 caracteres.";

    nameInput.focus();
    return;
  }

  profileLoading = true;

  button.disabled = true;
  button.textContent = "Salvando...";
  message.textContent = "";

  try {
    // Salva os dados principais no Firestore.
    const updatedProfile = await updatePlayerProfile({
      displayName,
      avatar: selectedAvatar
    });

    currentProfile = updatedProfile;

    // Sincroniza o nome no Firebase Authentication.
    // A foto também fica registrada no Auth como referência.
    if (auth.currentUser) {
      try {
        await updateProfile(auth.currentUser, {
          displayName,
          photoURL: avatarPath(selectedAvatar)
        });
      } catch (authError) {
        console.warn(
          "Não foi possível sincronizar o perfil no Authentication:",
          authError
        );
      }
    }

    // Atualiza o cabeçalho, o saldo e a identidade da mesa.
    refreshProfileUI();

    document.getElementById("profilePreviewName").textContent =
      displayName;

    document.getElementById("profilePreviewEmail").textContent =
      getAccountDescription(currentProfile);

    document.getElementById("profilePreviewAvatar").src =
      avatarPath(selectedAvatar);

    document.getElementById("profileCurrentBalance").textContent =
      formatChips(currentProfile.chips);

    message.textContent =
      "Perfil atualizado com sucesso.";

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
  updateHumanIdentity(currentProfile);
  createProfileButton(currentProfile);
}

/* =========================================================
   AUTENTICAÇÃO E CARREGAMENTO
   ========================================================= */

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    currentProfile = null;

    if (authInitialized) {
      window.location.replace(LOGIN_URL);
    }

    return;
  }

  authInitialized = true;

  try {
    currentProfile = await getPlayerProfile();

    refreshProfileUI();
    createModal();

  } catch (error) {
    console.error(
      "Erro ao carregar perfil do jogador:",
      error
    );

    // Não redireciona automaticamente em falhas temporárias
    // de rede ou leitura do Firestore.
  }
});
