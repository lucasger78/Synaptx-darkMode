document.addEventListener('DOMContentLoaded', function() {
  // Crear elementos del DOM
  const chatbotBtn = document.createElement('button');
  chatbotBtn.id = 'chatbot-button';
  chatbotBtn.innerHTML = '<i class="fas fa-robot"></i>';
  
  const chatContainer = document.createElement('div');
  chatContainer.id = 'chat-container';
  
  const chatEl = document.createElement('div');
  chatEl.id = 'chat';
  
  const inputArea = document.createElement('div');
  inputArea.id = 'input-area';
  
  const inputEl = document.createElement('input');
  inputEl.id = 'input';
  inputEl.placeholder = 'Escribe algo...';
  
  const sendBtn = document.createElement('button');
  sendBtn.id = 'send';
  sendBtn.textContent = 'Enviar';
  
  // Ensamblar la estructura
  inputArea.appendChild(inputEl);
  inputArea.appendChild(sendBtn);
  chatContainer.appendChild(chatEl);
  chatContainer.appendChild(inputArea);
  document.body.appendChild(chatbotBtn);
  document.body.appendChild(chatContainer);

  // Mostrar/ocultar ventana
  chatbotBtn.addEventListener('click', () => {
    chatContainer.style.display = chatContainer.style.display === 'none' ? 'flex' : 'none';
  });

  // Configuración del chatbot
  const API_URL = "https://46hrjf5p10.execute-api.us-east-1.amazonaws.com/prod";
  let sessionId = localStorage.getItem("sessionId");
  if (!sessionId) {
    sessionId = "sess-" + Date.now();
    localStorage.setItem("sessionId", sessionId);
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
      botId: "synaptx_aten_001",
      action: "chat",
      sessionId,
      message: msg,
      history
    };

    try {
      const resp = await fetch(API_URL + "/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const { reply, history: newHist } = await resp.json();
      history = newHist;
      append("bot", reply);
    } catch (error) {
      append("bot", "Lo siento, hubo un error al conectar con el servidor.");
    }
  }

  sendBtn.addEventListener("click", sendMessage);
  inputEl.addEventListener("keydown", e => {
    if (e.key === "Enter") sendMessage();
  });

  // Mensaje inicial
  setTimeout(() => {
    append("bot", "¡Hola! Soy Charly. En qué te puedo ayudar?");
  }, 1000);
});