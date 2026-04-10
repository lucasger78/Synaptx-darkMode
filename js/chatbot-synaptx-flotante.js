document.addEventListener('DOMContentLoaded', function() {
  // Crear elementos del DOM
  const chatbotBtn = document.createElement('button');
  chatbotBtn.id = 'chatbot-button';
  const img = document.createElement('img');
  img.src = 'images/chat.png'; // Verifica que esta ruta sea correcta
  chatbotBtn.appendChild(img);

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
    if (!text) return; // Evita agregar mensajes vacíos
    const div = document.createElement("div");
    div.className = "message " + (role === "user" ? "user" : "bot");
    div.textContent = text;
    chatEl.appendChild(div);
    chatEl.scrollTop = chatEl.scrollHeight;
    console.log(`Mensaje agregado: ${role} - ${text}`); // Depuración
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
      console.log("Enviando payload:", payload); // Depuración
      const resp = await fetch(API_URL + "/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const text = await resp.text(); // Obtener el cuerpo de la respuesta como texto
      console.log("Respuesta cruda:", text); // Depuración
      console.log("Cabeceras de respuesta:", Object.fromEntries(resp.headers)); // Depuración adicional
      if (!resp.ok) {
        throw new Error(`HTTP error! status: ${resp.status} - ${text || 'Sin detalles adicionales'}`);
      }
      const data = JSON.parse(text);
      console.log("Respuesta parseada:", data); // Depuración
      const { reply, history: newHist } = data;
      history = newHist || history; // Evita que history sea undefined
      append("bot", reply || "No recibí una respuesta válida.");
    } catch (error) {
      console.error("Error en la solicitud:", error);
      append("bot", `Error: ${error.message}`);
    }
  }

  sendBtn.addEventListener("click", sendMessage);
  inputEl.addEventListener("keydown", e => {
    if (e.key === "Enter") sendMessage();
  });
});
  // Mensaje inicial
//   setTimeout(() => {
//     append("bot", "¡Hola! Soy Charly. En qué te puedo ayudar?");
//   }, 1000);
// }
