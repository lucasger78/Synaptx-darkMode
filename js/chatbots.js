// chatbots.js
const API_URL = "https://46hrjf5p10.execute-api.us-east-1.amazonaws.com/prod";

function initChatbot(chatId, inputId, sendId, botId) {
  const chatEl = document.getElementById(chatId);
  const inputEl = document.getElementById(inputId);
  const sendBtn = document.getElementById(sendId);

  let sessionId = localStorage.getItem(`sessionId_${botId}`);
  if (!sessionId) {
    sessionId = `${botId}_sess-${Date.now()}`;
    localStorage.setItem(`sessionId_${botId}`, sessionId);
  }

  let history = [];

  function append(role, text) {
    const div = document.createElement("div");
    div.className = "message " + (role === "user" ? "user" : "bot");
    div.textContent = text;
    chatEl.appendChild(div);
    chatEl.scrollTop = chatEl.scrollHeight;
  }

  async function sendMessage() {
    const msg = inputEl.value.trim();
    if (!msg) return;
    append("user", msg);
    inputEl.value = "";

    const payload = {
      botId: botId,
      action: "chat",
      sessionId,
      message: msg,
      history
    };

    const resp = await fetch(API_URL + "/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const { reply, history: newHist } = await resp.json();
    history = newHist;
    append("assistant", reply);
  }

  sendBtn.addEventListener("click", sendMessage);
  inputEl.addEventListener("keydown", e => {
    if (e.key === "Enter") sendMessage();
  });
}

// Inicializar los cuatro chatbots
initChatbot("chat1", "input1", "send1", "kavora_ven_ej"); // ventas
initChatbot("chat2", "input2", "send2", "vitalena_turn_ej"); //turnos
initChatbot("chat3", "input3", "send3", "lunaia_aten_ej"); //atencion al cliente
initChatbot("chat4", "input4", "send4", "synaptx_aten_001"); // Sinaptx Atención