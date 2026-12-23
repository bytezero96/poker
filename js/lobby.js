/* =========================================================
   ROYAL FLUSH — LOBBY ENGINE
   Vanilla JavaScript
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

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
     PLAYER BALANCE
  ======================================================= */

  // Saldo demonstrativo inicial.
  // Posteriormente será substituído pelo saldo do perfil Firebase.

  const DEFAULT_BALANCE = 24580;

  let playerBalance = DEFAULT_BALANCE;

  try {
    const savedBalance = localStorage.getItem("poker_demo_chips");

    if (savedBalance !== null) {
      const parsedBalance = Number(savedBalance);

      if (Number.isFinite(parsedBalance) && parsedBalance >= 0) {
        playerBalance = parsedBalance;
      }
    }
  } catch (error) {
    console.warn("Não foi possível consultar o saldo local.", error);
  }

  function formatChips(value) {
    return Math.floor(value).toLocaleString("pt-BR");
  }

  function updateBalanceDisplay() {
    lobbyBalance.textContent = formatChips(playerBalance);
  }

  updateBalanceDisplay();


  /* =======================================================
     TOAST
  ======================================================= */

  let toastTimeout;

  function showToast(message) {

    lobbyToast.textContent = message;
    lobbyToast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {
      lobbyToast.classList.remove("show");
    }, 2800);

  }


  /* =======================================================
     MODAL CONTROL
  ======================================================= */

  function openModal() {

    privateModal.classList.add("active");
    document.body.style.overflow = "hidden";

    privateFormView.classList.remove("hidden");
    inviteView.classList.add("hidden");

    privateTableForm.reset();

  }


  function closeModal() {

    privateModal.classList.remove("active");
    document.body.style.overflow = "";

  }


  openPrivateModal.addEventListener("click", openModal);

  closePrivateModal.addEventListener("click", closeModal);


  privateModal.addEventListener("click", (event) => {

    if (event.target === privateModal) {
      closeModal();
    }

  });


  document.addEventListener("keydown", (event) => {

    if (event.key === "Escape" && privateModal.classList.contains("active")) {
      closeModal();
    }

  });


  /* =======================================================
     PUBLIC ROOMS
  ======================================================= */

  const roomButtons = document.querySelectorAll("[data-room]");

  roomButtons.forEach((button) => {

    button.addEventListener("click", () => {

      const room = button.dataset.room;
      const roomName = button.dataset.name;
      const buyin = Number(button.dataset.buyin);

      if (!room || !roomName || !Number.isFinite(buyin)) {
        showToast("Não foi possível identificar esta sala.");
        return;
      }

      if (playerBalance < buyin) {

        showToast("Saldo insuficiente para entrar nesta sala.");
        return;

      }

      /*
        A mesa atual continua em index.html.

        Os parâmetros permitem que a página da mesa
        identifique a sala selecionada futuramente.
      */

      const params = new URLSearchParams({
        room: room,
        roomName: roomName,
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

  privateTableForm.addEventListener("submit", (event) => {

    event.preventDefault();

    const tableName = document
      .getElementById("privateTableName")
      .value
      .trim();

    const buyin = Number(
      document.getElementById("privateBuyin").value
    );

    const password = document
      .getElementById("privatePassword")
      .value
      .trim();

    if (!tableName) {

      showToast("Informe um nome para sua mesa.");
      return;

    }

    if (!Number.isFinite(buyin) || buyin <= 0) {

      showToast("Selecione um valor de entrada válido.");
      return;

    }

    if (playerBalance < buyin) {

      showToast("Você não possui fichas suficientes.");
      return;

    }

    const inviteCode = generateInviteCode();

    currentPrivateTable = {
      name: tableName,
      buyin: buyin,
      inviteCode: inviteCode,
      hasPassword: password.length > 0,
      createdAt: new Date().toISOString()
    };


    /*
      Nesta versão, os dados ficam somente no navegador
      que criou a mesa.

      Não armazenamos a senha em texto aberto.
      A integração Firebase será responsável por permitir
      que outros jogadores encontrem a mesma mesa.
    */

    try {

      localStorage.setItem(
        "royalFlush_privateTable",
        JSON.stringify(currentPrivateTable)
      );

    } catch (error) {

      console.warn("Não foi possível salvar a mesa localmente.", error);

    }


    generatedInviteCode.textContent = inviteCode;

    document.getElementById("inviteTableName").textContent = tableName;

    document.getElementById("inviteTableBuyin").textContent =
      `${formatChips(buyin)} fichas`;


    privateFormView.classList.add("hidden");
    inviteView.classList.remove("hidden");

  });


  /* =======================================================
     COPY INVITE CODE
  ======================================================= */

  copyInviteCode.addEventListener("click", async () => {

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

      // Alternativa para navegadores sem Clipboard API.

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

  finishPrivateCreation.addEventListener("click", () => {

    if (!currentPrivateTable) {
      showToast("Não foi possível concluir a criação.");
      return;
    }

    /*
      Encaminha para a mesa atual com os dados da sala.

      A criação e o acesso compartilhado da mesa privada
      serão conectados ao Firebase na próxima etapa.
    */

    const params = new URLSearchParams({
      room: "private",
      roomName: currentPrivateTable.name,
      buyin: String(currentPrivateTable.buyin),
      invite: currentPrivateTable.inviteCode
    });

    window.location.href = `index.html?${params.toString()}`;

  });


});

/* =========================================================
   ROYAL FLUSH — PLAYER PROFILE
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

  function loadStats() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

      return {
        ...defaultStats,
        ...(saved && typeof saved === "object" ? saved : {})
      };
    } catch {
      return { ...defaultStats };
    }
  }

  function saveStats(stats) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  }

  let stats = loadStats();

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

  function createProfileButton() {
    const headerRight = document.querySelector(".header-right");

    if (!headerRight || document.getElementById("profileOpenButton")) {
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

  function createProfileModal() {
    if (document.getElementById("playerProfileModal")) return;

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
      if (event.target === modal) closeProfile();
    });

    document.getElementById("closePlayerProfile")
      .addEventListener("click", closeProfile);
  }

  function renderAchievements() {
    const container = document.getElementById("profileAchievements");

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

  function renderProfile() {
    stats = loadStats();

    document.getElementById("profilePlayerName").textContent =
      stats.playerName;

    document.getElementById("profilePlayerId").textContent =
      `ID: ${stats.playerId}`;

    document.getElementById("profileWinRate").textContent =
      `${getWinRate()}%`;

    document.getElementById("profileHandsPlayed").textContent =
      formatNumber(stats.handsPlayed);

    document.getElementById("profileHandsWon").textContent =
      formatNumber(stats.handsWon);

    document.getElementById("profileHandsLost").textContent =
      formatNumber(stats.handsLost);

    document.getElementById("profileBestPot").textContent =
      `${formatNumber(stats.bestPot)} fichas`;

    document.getElementById("profileBestStreak").textContent =
      `${formatNumber(stats.bestWinStreak)} vitórias`;

    document.getElementById("profileBestHand").textContent =
      stats.bestHand;

    renderAchievements();
  }

  function openProfile() {
    createProfileModal();
    renderProfile();

    document.getElementById("playerProfileModal")
      .classList.add("active");

    document.body.style.overflow = "hidden";
  }

  function closeProfile() {
    const modal = document.getElementById("playerProfileModal");

    if (!modal) return;

    modal.classList.remove("active");
    document.body.style.overflow = "";
  }

  // API para o motor do poker atualizar as estatísticas.
  // Será utilizada na integração com game.js.
  window.RoyalFlushProfile = {
    getStats: loadStats,

    recordHand(result) {
      if (!result || !["win", "loss"].includes(result.result)) {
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
      if (document.getElementById("playerProfileModal")?.classList.contains("active")) {
        renderProfile();
      }
    }
  };

  function initializeProfile() {
    createProfileButton();
    createProfileModal();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeProfile);
  } else {
    initializeProfile();
  }
})();
