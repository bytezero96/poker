
/* =========================================================
   ROYAL FLUSH — PROFILE UI
   Perfil compartilhado entre Lobby e Mesa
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

const formatChips = (value) =>
  Math.max(0, Number(value) || 0).toLocaleString("pt-BR");

function avatarPath(filename) {
  const safeName = AVATARS.includes(filename)
    ? filename
    : DEFAULT_AVATAR;

  return `assets/avatars/${safeName}`;
}

function createProfileButton(profile) {
  const header = document.querySelector(".header-right, .topbar-right");

  if (!header) return;

  let button = document.querySelector("#profileOpenButton");

  if (!button) {
    button = document.createElement("button");
    button.id = "profileOpenButton";
    button.className = "profile-open-button";
    button.type = "button";
    button.setAttribute("aria-label", "Abrir meu perfil");
    header.appendChild(button);
  }

  const name = profile.displayName || "Jogador";

  button.innerHTML = `
    <img
      src="${avatarPath(profile.avatar)}"
      alt=""
      class="profile-button-avatar"
    >
    <span class="profile-button-name">${escapeHTML(name)}</span>
  `;

  button.addEventListener("click", openProfileModal);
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

function updateBalance(profile) {
  const balance = formatChips(profile.chips);

  ["lobbyBalance", "headerBalance", "humanStack"].forEach((id) => {
    const element = document.getElementById(id);

    if (element) element.textContent = balance;
  });
}

function createModal() {
  if (document.getElementById("playerProfileModal")) return;

  const modal = document.createElement("div");
  modal.id = "playerProfileModal";
  modal.className = "player-profile-modal";

  modal.innerHTML = `
    <div class="player-profile-panel" role="dialog"
      aria-modal="true" aria-labelledby="playerProfileTitle">

      <button class="player-profile-close" type="button"
        aria-label="Fechar perfil">&times;</button>

      <div class="player-profile-heading">
        <span class="profile-eyebrow">ROYAL FLUSH</span>
        <h2 id="playerProfileTitle">Meu perfil</h2>
        <p>Gerencie sua identidade na mesa.</p>
      </div>

      <div class="player-profile-identity">
        <img id="profilePreviewAvatar"
          src="${avatarPath(DEFAULT_AVATAR)}" alt="Avatar do jogador">
        <div>
          <strong id="profilePreviewName">Jogador</strong>
          <span id="profilePreviewEmail">Conta Royal Flush</span>
        </div>
      </div>

      <label class="profile-field-label" for="profileDisplayName">
        Nome de jogador
      </label>
      <input id="profileDisplayName" class="profile-text-input"
        type="text" maxlength="24" autocomplete="nickname">

      <span class="profile-field-label">Escolha seu avatar</span>
      <div class="profile-avatar-options" id="profileAvatarOptions"></div>

      <div class="profile-balance-card">
        <span>SEU SALDO</span>
        <strong id="profileCurrentBalance">10.000</strong>
        <small>Fichas disponíveis</small>
      </div>

      <p id="profileSaveMessage" class="profile-save-message"
        aria-live="polite"></p>

      <button id="profileSaveButton" class="profile-save-button"
        type="button">Salvar alterações</button>
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector(".player-profile-close")
    .addEventListener("click", closeProfileModal);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeProfileModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeProfileModal();
  });

  document.getElementById("profileSaveButton")
    .addEventListener("click", saveProfile);

  const options = document.getElementById("profileAvatarOptions");

  AVATARS.forEach((filename) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "profile-avatar-option";
    button.dataset.avatar = filename;
    button.setAttribute("aria-label", `Selecionar avatar ${filename}`);

    button.innerHTML = `
      <img src="${avatarPath(filename)}" alt="">
    `;

    button.addEventListener("click", () => {
      selectAvatar(filename);
    });

    options.appendChild(button);
  });
}

function selectAvatar(filename) {
  if (!AVATARS.includes(filename)) return;

  document.querySelectorAll(".profile-avatar-option").forEach((button) => {
    button.classList.toggle(
      "selected",
      button.dataset.avatar === filename
    );
  });

  document.getElementById("profilePreviewAvatar").src =
    avatarPath(filename);
}

function openProfileModal() {
  if (!currentProfile) return;

  createModal();

  document.getElementById("profileDisplayName").value =
    currentProfile.displayName || "";

  document.getElementById("profilePreviewName").textContent =
    currentProfile.displayName || "Jogador";

  document.getElementById("profilePreviewEmail").textContent =
    currentProfile.email || "Conta de visitante";

  document.getElementById("profileCurrentBalance").textContent =
    formatChips(currentProfile.chips);

  selectAvatar(
    AVATARS.includes(currentProfile.avatar)
      ? currentProfile.avatar
      : DEFAULT_AVATAR
  );

  document.getElementById("profileSaveMessage").textContent = "";

  document.getElementById("playerProfileModal").classList.add("active");
}

function closeProfileModal() {
  document.getElementById("playerProfileModal")
    ?.classList.remove("active");
}

async function saveProfile() {
  const button = document.getElementById("profileSaveButton");
  const message = document.getElementById("profileSaveMessage");

  const displayName = document.getElementById("profileDisplayName")
    .value.trim();

  const selectedAvatar = document.querySelector(
    ".profile-avatar-option.selected"
  )?.dataset.avatar || DEFAULT_AVATAR;

  if (displayName.length < 2) {
    message.textContent = "Informe um nome com pelo menos 2 caracteres.";
    return;
  }

  button.disabled = true;
  button.textContent = "Salvando...";
  message.textContent = "";

  try {
    currentProfile = await updatePlayerProfile({
      displayName,
      avatar: selectedAvatar
    });

    if (auth.currentUser) {
      await updateProfile(auth.currentUser, {
        displayName,
        photoURL: avatarPath(selectedAvatar)
      });
    }

    refreshProfileUI();
    message.textContent = "Perfil atualizado com sucesso.";
  } catch (error) {
    console.error("Erro ao salvar perfil:", error);
    message.textContent = "Não foi possível salvar. Tente novamente.";
  } finally {
    button.disabled = false;
    button.textContent = "Salvar alterações";
  }
}

function refreshProfileUI() {
  if (!currentProfile) return;

  updateBalance(currentProfile);
  createProfileButton(currentProfile);
}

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
    console.error("Erro ao carregar perfil:", error);
  }
});
