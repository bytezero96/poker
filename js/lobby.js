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
