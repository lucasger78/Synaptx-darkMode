  // // Ajusta esta URL a tu API Gateway
  //   const API_URL = "https://46hrjf5p10.execute-api.us-east-1.amazonaws.com/prod";

  //   // Genera o recupera sessionId
  //   let sessionId = localStorage.getItem("sessionId");
  //   if (!sessionId) {
  //     sessionId = "sess-" + Date.now();
  //     localStorage.setItem("sessionId", sessionId);
  //   }

  //   const chatEl = document.getElementById("chat");
  //   const inputEl = document.getElementById("input");
  //   const sendBtn = document.getElementById("send");

  //   let history = [];

  //   function append(role, text) {
  //     const div = document.createElement("div");
  //     div.className = "message " + (role==="user"?"user":"bot");
  //     div.textContent = text;
  //     chatEl.appendChild(div);
  //     chatEl.scrollTop = chatEl.scrollHeight;
  //   }

  //   async function sendMessage() {
  //     const msg = inputEl.value.trim();
  //     if (!msg) return;
  //     append("user", msg);
  //     inputEl.value = "";

  //     const payload = {
  //       botId: "kavora_ven_ej",
  //       action: "chat",
  //       sessionId,
  //       message: msg,
  //       history
  //     };

  //     const resp = await fetch(API_URL + "/chat", {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify(payload)
  //     });
  //     const { reply, history: newHist } = await resp.json();
  //     history = newHist;
  //     append("assistant", reply);
  //   }

  //   sendBtn.addEventListener("click", sendMessage);
  //   inputEl.addEventListener("keydown", e => {
  //     if (e.key === "Enter") sendMessage();
  //   });

document.addEventListener("DOMContentLoaded", () => {
  // Ajusta esta URL a tu API Gateway
  const API_URL = "https://46hrjf5p10.execute-api.us-east-1.amazonaws.com/prod";

  // Genera o recupera sessionId
  let sessionId = localStorage.getItem("sessionId");
  if (!sessionId) {
    sessionId = "sess-" + Date.now();
    localStorage.setItem("sessionId", sessionId);
  }

  // Depuración: Verificar si los elementos existen
  const chatEl = document.getElementById("chat");
  const inputEl = document.getElementById("input");
  const sendBtn = document.getElementById("send");

  console.log("Elementos encontrados:", { chatEl, inputEl, sendBtn }); // Depuración

  if (!chatEl || !inputEl || !sendBtn) {
    console.error("Error: Uno o más elementos no se encontraron en el DOM");
    return; // Salir si los elementos no existen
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
      botId: "InmoDemo",
      action: "ping",
      sessionId: crypto.randomUUID(),
      message: "ping",
      history: []
    };

    try {
      console.log("Enviando payload:", payload); // Depuración
      const resp = await fetch(API_URL + "/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!resp.ok) {
        throw new Error(`HTTP error! status: ${resp.status}`);
      }
      const data = await resp.json();
      console.log("Respuesta de la API:", data); // Depuración
      const { reply, history: newHist } = data;
      history = newHist || history;
      append("assistant", reply || "No recibí una respuesta válida.");
    } catch (error) {
      console.error("Error en la solicitud:", error);
      append("bot", `Error: ${error.message}`);
    }
  }

  // Depuración: Verificar activación de listeners
  sendBtn.addEventListener("click", () => {
    console.log("Botón Enviar clickeado");
    sendMessage();
  });
  inputEl.addEventListener("keydown", e => {
    console.log("Tecla presionada:", e.key);
    if (e.key === "Enter") sendMessage();
  });
});