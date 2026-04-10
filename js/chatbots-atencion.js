  // // Ajusta esta URL a tu API Gateway
  //   const API_URL = "https://46hrjf5p10.execute-api.us-east-1.amazonaws.com/prod";

  //   // Genera o recupera sessionId
  //   let sessionId = localStorage.getItem("sessionId");
  //   if (!sessionId) {
  //     sessionId = "sess-" + Date.now();
  //     localStorage.setItem("sessionId", sessionId);
  //   }

  //   const chatEl = document.getElementById("chat-atencion");
  //   const inputEl = document.getElementById("input-atencion");
  //   const sendBtn = document.getElementById("send-atencion");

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
  //       botId: "lunaia_aten_ej",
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
  const API_URL = "https://46hrjf5p10.execute-api.us-east-1.amazonaws.com/prod";

  let sessionId = localStorage.getItem("sessionId");
  if (!sessionId) {
    sessionId = "sess-" + Date.now();
    localStorage.setItem("sessionId", sessionId);
  }

  const chatEl = document.getElementById("chat-atencion");
  const inputEl = document.getElementById("input-atencion");
  const sendBtn = document.getElementById("send-atencion");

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
      botId: "lunaia_aten_ej",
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
});