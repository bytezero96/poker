
/* =========================================================
   ROYAL FLUSH — LOBBY ENGINE
   Vanilla JavaScript
   Firebase Authentication + Cloud Firestore
========================================================= */

import { auth } from "./firebase/firebaseConfig.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getPlayerProfile
} from "./firebase/profile.js";


document.addEventListener("DOMContentLoaded", async () => {

  /* =======================================================
     ELEMENTS
  ======================================================= */

  const privateModal = document.getElementById("privateModal");

  const openPrivateModal = document.getElementById("openPrivateModal");
  const closePrivateModal = document.getElementById("closePrivateModal");

  const privateTableForm = document.getElementById("privateTableForm");

  const privateFormView = document.getElementById("privateFormView");
  const inviteView = document.getElementById("inviteView");

  const generatedInviteCode = document.getElementById("generatedInviteCode");
  const copyInviteCode = document.getElementById("copyInviteCode");
  const finishPrivateCreation = document.getElementById("finishPrivateCreation");

  const lobbyToast = document.getElementById("lobbyToast");
  const lobbyBalance = document.getElementById("lobbyBalance");


  /* =======================================================
     PLAYER BALANCE — FIREBASE
  ======================================================= */

  let playerBalance = 0;
  let balanceReady = false;
  let playerProfile = null;

  function formatChips(value) {
    return Math.floor(Number(value) || 0).toLocaleString("pt-BR");
  }

  function updateBalanceDisplay() {
    if (!lobbyBalance) return;

    lobbyBalance.textContent = balanceReady
      ? formatChips(playerBalance)
      : "Carregando...";
  }

  updateBalanceDisplay();


  /* =======================================================
     TOAST
  ======================================================= */

  let toastTimeout;

  function showToast(message) {

    if (!lobbyToast) return;

    lobbyToast.textContent = message;
    lobbyToast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {
      lobbyToast.classList.remove("show");
    }, 2800);

  }


  /* =======================================================
     AUTHENTICATION
  ======================================================= */

  function waitForAuthentication() {

    return new Promise((resolve, reject) => {

      const unsubscribe = onAuthStateChanged(
        auth,
        user => {

          unsubscribe();

          if (!user) {
            window.location.href = "login.html";
            reject(new Error("Usuário não autenticado."));
            return;
          }

          resolve(user);

        },
        error => {
          unsubscribe();
          reject(error);
        }
      );

    });

  }


  /* =======================================================
     LOAD FIREBASE PROFILE
  ======================================================= */

  async function loadPlayerBalance() {

    try {

      await waitForAuthentication();

      playerProfile = await getPlayerProfile();

      playerBalance = Math.max(
        0,
        Math.floor(Number(playerProfile.chips ?? 0))
      );

      balanceReady = true;

      updateBalanceDisplay();

      /*
        Se houver uma sessão ativa, recuperamos a mesa.
        Isso evita um segundo desconto de buy-in após
        atualização da página ou interrupção do navegador.
      */

      const activeSession = playerProfile.activeTableSession;

      if (activeSession?.sessionId) {

        showToast("Recuperando sua mesa...");

        const params = new URLSearchParams({
          room: activeSession.room,
          roomName: activeSession.roomName,
          buyin: String(activeSession.buyin)
        });

        window.location.href = `index.html?${params.toString()}`;

        return;

      }

      console.info(
        "Royal Flush: saldo carregado do Firestore.",
        playerBalance
      );

    } catch (error) {

      console.error("Erro ao carregar perfil:", error);

      balanceReady = false;

      updateBalanceDisplay();

      showToast(
        "Não foi possível carregar seu saldo. Atualize a página."
      );

    }

  }


  /* =======================================================
     VALIDATE BUY-IN
  ======================================================= */

  function canEnterTable(buyin) {

    if (!balanceReady) {

      showToast("Aguarde o carregamento do seu saldo.");

      return false;

    }

    if (!Number.isFinite(buyin) || buyin <= 0) {

      showToast("Valor de entrada inválido.");

      return false;

    }

    if (playerBalance < buyin) {

      showToast("Saldo insuficiente para entrar nesta sala.");

      return false;

    }

    return true;

  }


  /* =======================================================
     MODAL CONTROL
  ======================================================= */

  function openModal() {

    if (!privateModal) return;

    if (!balanceReady) {
      showToast("Aguarde o carregamento do seu saldo.");
      return;
    }

    privateModal.classList.add("active");
    document.body.style.overflow = "hidden";

    privateFormView?.classList.remove("hidden");
    inviteView?.classList.add("hidden");

    privateTableForm?.reset();

  }


  function closeModal() {

    privateModal?.classList.remove("active");
    document.body.style.overflow = "";

  }


  openPrivateModal?.addEventListener("click", openModal);

  closePrivateModal?.addEventListener("click", closeModal);


  privateModal?.addEventListener("click", event => {

    if (event.target === privateModal) {
      closeModal();
    }

  });


  document.addEventListener("keydown", event => {

    if (
      event.key === "Escape" &&
      privateModal?.classList.contains("active")
    ) {
      closeModal();
    }

  });


  /* =======================================================
     PUBLIC ROOMS
  ======================================================= */

  const roomButtons = document.querySelectorAll("[data-room]");

  roomButtons.forEach(button => {

    button.addEventListener("click", () => {

      const room = button.dataset.room;
      const roomName = button.dataset.name;
      const buyin = Math.floor(Number(button.dataset.buyin));

      if (!room || !roomName || !Number.isFinite(buyin)) {

        showToast("Não foi possível identificar esta sala.");

        return;

      }

      if (!canEnterTable(buyin)) {
        return;
      }

      /*
        O lobby não desconta o buy-in.

        A operação será feita pelo beginTableSession()
        no motor do jogo, através de uma transação Firebase.

        Isso evita descontos duplicados.
      */

      const params = new URLSearchParams({
        room,
        roomName,
        buyin: String(buyin)
      });

      window.location.href = `index.html?${params.toString()}`;

    });

  });


  /* =======================================================
     PRIVATE ROOM — INVITE CODE
  ======================================================= */

  function generateInviteCode() {

    const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    let code = "";

    for (let i = 0; i < 6; i++) {

      const randomIndex = Math.floor(
        Math.random() * characters.length
      );

      code += characters[randomIndex];

    }

    return `RF-${code}`;

  }


  /* =======================================================
     CREATE PRIVATE TABLE
  ======================================================= */

  let currentPrivateTable = null;

  privateTableForm?.addEventListener("submit", event => {

    event.preventDefault();

    const tableName = document
      .getElementById("privateTableName")
      ?.value.trim();

    const buyin = Math.floor(Number(
      document.getElementById("privateBuyin")?.value
    ));

    const password = document
      .getElementById("privatePassword")
      ?.value.trim();

    if (!tableName) {

      showToast("Informe um nome para sua mesa.");

      return;

    }

    if (!Number.isFinite(buyin) || buyin <= 0) {

      showToast("Selecione um valor de entrada válido.");

      return;

    }

    if (!canEnterTable(buyin)) {
      return;
    }

    const inviteCode = generateInviteCode();

    currentPrivateTable = {
      name: tableName,
      buyin,
      inviteCode,
      hasPassword: Boolean(password),
      createdAt: new Date().toISOString()
    };


    /*
      Nesta versão, a mesa privada continua local.

      O código de convite ainda não representa uma sala
      compartilhada entre diferentes jogadores.

      A senha não é armazenada em texto aberto.
    */

    try {

      localStorage.setItem(
        "royalFlush_privateTable",
        JSON.stringify(currentPrivateTable)
      );

    } catch (error) {

      console.warn(
        "Não foi possível salvar a mesa localmente.",
        error
      );

    }


    if (generatedInviteCode) {
      generatedInviteCode.textContent = inviteCode;
    }

    const inviteName = document.getElementById("inviteTableName");

    if (inviteName) {
      inviteName.textContent = tableName;
    }

    const inviteBuyin = document.getElementById("inviteTableBuyin");

    if (inviteBuyin) {
      inviteBuyin.textContent = `${formatChips(buyin)} fichas`;
    }

    privateFormView?.classList.add("hidden");
    inviteView?.classList.remove("hidden");

  });


  /* =======================================================
     COPY INVITE CODE
  ======================================================= */

  copyInviteCode?.addEventListener("click", async () => {

    if (!currentPrivateTable) {

      showToast("Nenhum convite disponível.");

      return;

    }

    try {

      await navigator.clipboard.writeText(
        currentPrivateTable.inviteCode
      );

      showToast("Código copiado com sucesso!");

    } catch (error) {

      const temporaryInput = document.createElement("textarea");

      temporaryInput.value = currentPrivateTable.inviteCode;

      document.body.appendChild(temporaryInput);

      temporaryInput.select();

      try {

        document.execCommand("copy");

        showToast("Código copiado com sucesso!");

      } catch (copyError) {

        showToast("Não foi possível copiar automaticamente.");

      }

      temporaryInput.remove();

    }

  });


  /* =======================================================
     FINISH PRIVATE TABLE CREATION
  ======================================================= */

  finishPrivateCreation?.addEventListener("click", () => {

    if (!currentPrivateTable) {

      showToast("Não foi possível concluir a criação.");

      return;

    }

    if (!canEnterTable(currentPrivateTable.buyin)) {
      return;
    }

    /*
      O desconto real acontecerá na mesa, pelo Firebase.
    */

    const params = new URLSearchParams({
      room: "private",
      roomName: currentPrivateTable.name,
      buyin: String(currentPrivateTable.buyin),
      invite: currentPrivateTable.inviteCode
    });

    window.location.href = `index.html?${params.toString()}`;

  });


  /* =======================================================
     INITIALIZATION
  ======================================================= */

  await loadPlayerBalance();

});


/* =========================================================
   ROYAL FLUSH — PLAYER PROFILE
   Estatísticas locais do jogador
========================================================= */

(() => {

  "use strict";

  const STORAGE_KEY = "royalFlush_profileStats";

  const defaultStats = {
    playerName: "Jogador",
    playerId: "RF-000001",
    memberSince: new Date().toISOString(),
    handsPlayed: 0,
    handsWon: 0,
    handsLost: 0,
    bestPot: 0,
    bestHand: "Nenhuma mão registrada",
    bestWinStreak: 0,
    currentWinStreak: 0
  };


  /* =======================================================
     STORAGE
  ======================================================= */

  function loadStats() {

    try {

      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY)
      );

      return {
        ...defaultStats,
        ...(saved && typeof saved === "object" ? saved : {})
      };

    } catch {

      return { ...defaultStats };

    }

  }


  function saveStats(stats) {

    try {

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(stats)
      );

    } catch (error) {

      console.warn(
        "Não foi possível salvar as estatísticas.",
        error
      );

    }

  }


  let stats = loadStats();


  /* =======================================================
     STATISTICS
  ======================================================= */

  function formatNumber(value) {

    return Number(value || 0).toLocaleString("pt-BR");

  }


  function getWinRate() {

    if (!stats.handsPlayed) return 0;

    return Math.round(
      (stats.handsWon / stats.handsPlayed) * 100
    );

  }


  function getAchievements() {

    return [
      {
        icon: "🏆",
        name: "Primeira vitória",
        unlocked: stats.handsWon >= 1
      },
      {
        icon: "🔥",
        name: "Sequência de 5",
        unlocked: stats.bestWinStreak >= 5
      },
      {
        icon: "👑",
        name: "Realeza",
        unlocked: stats.bestHand === "Royal Flush"
      },
      {
        icon: "🎯",
        name: "Veterano",
        unlocked: stats.handsPlayed >= 100
      },
      {
        icon: "💰",
        name: "Grande pote",
        unlocked: stats.bestPot >= 5000
      },
      {
        icon: "♠️",
        name: "Centurião",
        unlocked: stats.handsWon >= 50
      }
    ];

  }


  /* =======================================================
     PROFILE BUTTON
  ======================================================= */

  function createProfileButton() {

    const headerRight = document.querySelector(".header-right");

    if (
      !headerRight ||
      document.getElementById("profileOpenButton")
    ) {
      return;
    }

    const button = document.createElement("button");

    button.id = "profileOpenButton";
    button.className = "profile-open-button";
    button.type = "button";

    button.innerHTML = `
      <span class="profile-avatar">♠</span>
      <span>Meu Perfil</span>
    `;

    button.addEventListener("click", openProfile);

    const balanceBox = headerRight.querySelector(".balance-box");

    if (balanceBox) {

      balanceBox.insertAdjacentElement("afterend", button);

    } else {

      headerRight.appendChild(button);

    }

  }


  /* =======================================================
     PROFILE MODAL
  ======================================================= */

  function createProfileModal() {

    if (document.getElementById("playerProfileModal")) {
      return;
    }

    const modal = document.createElement("div");

    modal.id = "playerProfileModal";
    modal.className = "profile-modal";

    modal.innerHTML = `
      <div class="profile-modal-content" role="dialog"
           aria-modal="true" aria-labelledby="profilePlayerName">

        <button class="profile-modal-close"
                id="closePlayerProfile"
                type="button"
                aria-label="Fechar perfil">×</button>

        <div class="profile-heading">
          <div class="profile-large-avatar">♠</div>

          <div>
            <h2 id="profilePlayerName"></h2>
            <div class="profile-member-label">ROYAL FLUSH MEMBER</div>
            <div id="profilePlayerId"
                 style="margin-top:7px;color:#89959b;font-size:11px;"></div>
          </div>
        </div>

        <h3 class="profile-section-title">Estatísticas gerais</h3>

        <div class="profile-stats-grid">
          <div class="profile-stat-card">
            <span class="profile-stat-label">Taxa de vitória</span>
            <div class="profile-stat-value" id="profileWinRate">0%</div>
            <span class="profile-stat-caption">Das mãos disputadas</span>
          </div>

          <div class="profile-stat-card">
            <span class="profile-stat-label">Mãos jogadas</span>
            <div class="profile-stat-value" id="profileHandsPlayed">0</div>
            <span class="profile-stat-caption">Total de mãos registradas</span>
          </div>

          <div class="profile-stat-card">
            <span class="profile-stat-label">Mãos vencidas</span>
            <div class="profile-stat-value" id="profileHandsWon">0</div>
            <span class="profile-stat-caption">Vitórias registradas</span>
          </div>

          <div class="profile-stat-card">
            <span class="profile-stat-label">Mãos perdidas</span>
            <div class="profile-stat-value" id="profileHandsLost">0</div>
            <span class="profile-stat-caption">Derrotas registradas</span>
          </div>
        </div>

        <h3 class="profile-section-title">Recordes pessoais</h3>

        <div class="profile-stats-grid">
          <div class="profile-record-card">
            <div class="profile-record-label">Maior pote conquistado</div>
            <div class="profile-record-value" id="profileBestPot">0 fichas</div>
          </div>

          <div class="profile-record-card">
            <div class="profile-record-label">Maior sequência de vitórias</div>
            <div class="profile-record-value" id="profileBestStreak">0 vitórias</div>
          </div>
        </div>

        <h3 class="profile-section-title">Melhor mão conquistada</h3>

        <div class="profile-best-hand">
          <strong id="profileBestHand">Nenhuma mão registrada</strong>
          <span>Recorde pessoal</span>
        </div>

        <h3 class="profile-section-title">Conquistas</h3>

        <div class="profile-achievements" id="profileAchievements"></div>

        <h3 class="profile-section-title">Histórico de partidas</h3>

        <div class="profile-empty-history">
          O histórico de partidas estará disponível quando o registro
          de resultados estiver integrado ao motor do poker.
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.addEventListener("click", event => {

      if (event.target === modal) {
        closeProfile();
      }

    });

    document.getElementById("closePlayerProfile")
      .addEventListener("click", closeProfile);

  }


  /* =======================================================
     RENDER ACHIEVEMENTS
  ======================================================= */

  function renderAchievements() {

    const container = document.getElementById("profileAchievements");

    if (!container) return;

    container.innerHTML = getAchievements().map(achievement => `
      <div class="profile-achievement ${achievement.unlocked ? "unlocked" : ""}">
        <div class="profile-achievement-icon">${achievement.icon}</div>
        <div class="profile-achievement-name">${achievement.name}</div>
        <div class="profile-achievement-status">
          ${achievement.unlocked ? "DESBLOQUEADA" : "BLOQUEADA"}
        </div>
      </div>
    `).join("");

  }


  /* =======================================================
     RENDER PROFILE
  ======================================================= */

  function renderProfile() {

    stats = loadStats();

    const setText = (id, value) => {

      const element = document.getElementById(id);

      if (element) {
        element.textContent = value;
      }

    };

    setText("profilePlayerName", stats.playerName);
    setText("profilePlayerId", `ID: ${stats.playerId}`);
    setText("profileWinRate", `${getWinRate()}%`);

    setText(
      "profileHandsPlayed",
      formatNumber(stats.handsPlayed)
    );

    setText(
      "profileHandsWon",
      formatNumber(stats.handsWon)
    );

    setText(
      "profileHandsLost",
      formatNumber(stats.handsLost)
    );

    setText(
      "profileBestPot",
      `${formatNumber(stats.bestPot)} fichas`
    );

    setText(
      "profileBestStreak",
      `${formatNumber(stats.bestWinStreak)} vitórias`
    );

    setText("profileBestHand", stats.bestHand);

    renderAchievements();

  }


  /* =======================================================
     OPEN / CLOSE PROFILE
  ======================================================= */

  function openProfile() {

    createProfileModal();
    renderProfile();

    document.getElementById("playerProfileModal")
      ?.classList.add("active");

    document.body.style.overflow = "hidden";

  }


  function closeProfile() {

    const modal = document.getElementById("playerProfileModal");

    if (!modal) return;

    modal.classList.remove("active");
    document.body.style.overflow = "";

  }


  /* =======================================================
     PUBLIC PROFILE API
  ======================================================= */

  window.RoyalFlushProfile = {

    getStats: loadStats,

    recordHand(result) {

      if (
        !result ||
        !["win", "loss"].includes(result.result)
      ) {
        return;
      }

      stats = loadStats();

      stats.handsPlayed++;

      if (result.result === "win") {

        stats.handsWon++;
        stats.currentWinStreak++;

        stats.bestWinStreak = Math.max(
          stats.bestWinStreak,
          stats.currentWinStreak
        );

        if (Number(result.pot) > stats.bestPot) {
          stats.bestPot = Number(result.pot);
        }

        if (result.handRank) {

          const handOrder = [
            "High Card",
            "One Pair",
            "Two Pair",
            "Three of a Kind",
            "Straight",
            "Flush",
            "Full House",
            "Four of a Kind",
            "Straight Flush",
            "Royal Flush"
          ];

          const currentIndex = handOrder.indexOf(stats.bestHand);
          const newIndex = handOrder.indexOf(result.handRank);

          if (
            stats.bestHand === "Nenhuma mão registrada" ||
            (newIndex !== -1 && newIndex > currentIndex)
          ) {
            stats.bestHand = result.handRank;
          }

        }

      } else {

        stats.handsLost++;
        stats.currentWinStreak = 0;

      }

      saveStats(stats);

    },


    updatePlayer(name, id) {

      stats = loadStats();

      if (name) stats.playerName = name;
      if (id) stats.playerId = id;

      saveStats(stats);

    },


    refresh() {

      if (
        document.getElementById("playerProfileModal")
          ?.classList.contains("active")
      ) {
        renderProfile();
      }

    }

  };


  /* =======================================================
     INITIALIZATION
  ======================================================= */

  function initializeProfile() {

    createProfileButton();
    createProfileModal();

  }


  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      initializeProfile
    );

  } else {

    initializeProfile();

  }

})();
