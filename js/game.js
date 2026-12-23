
document.addEventListener("DOMContentLoaded", () => {
    const betAmount = document.getElementById("betAmount");
    const betValue = document.getElementById("betValue");

    const chatForm = document.getElementById("chatForm");
    const chatInput = document.getElementById("chatInput");
    const chatMessages = document.getElementById("chatMessages");

    function addMessage(message) {
        const paragraph = document.createElement("p");
        paragraph.textContent = message;
        chatMessages.appendChild(paragraph);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    betAmount.addEventListener("input", () => {
        betValue.textContent = Number(betAmount.value)
            .toLocaleString("pt-BR");
    });

    document.querySelectorAll("[data-action]").forEach(button => {
        button.addEventListener("click", () => {
            const action = button.dataset.action;
            addMessage(`Teste de ação: ${action}`);
        });
    });

    chatForm.addEventListener("submit", event => {
        event.preventDefault();

        const message = chatInput.value.trim();
        if (!message) return;

        addMessage(`Você: ${message}`);
        chatInput.value = "";
    });
});
