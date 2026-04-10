// js/openaiService.js
class OpenAIService {
  constructor() {
    this.apiUrl = 'https://gvo7b87c1m.execute-api.us-east-1.amazonaws.com/prodv1/chat';
    this.conversationHistory = [];
    this.sessionId = null; // Se asigna al iniciar el chat
    console.log("OpenAIService iniciado con API URL:", this.apiUrl);
  }

  async sendChatMessage(message) {
    const payload = {
      action: "chat",
      message: message,
      sessionId: this.sessionId,
      history: this.conversationHistory
    };

    console.log("Enviando mensaje al backend:", message);
    console.log("Historial actual antes de enviar:", this.conversationHistory);

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (data.sessionId) {
      this.sessionId = data.sessionId;
      console.log("Nuevo sessionId recibido:", this.sessionId);
    }

    console.log("Respuesta recibida de la API:", data);

    if (!response.ok) {
      console.error("Error en la respuesta de la API:", data.error || "Error desconocido");
      throw new Error(data.error || "Error en la API");
    }

    let botResponse;
    if (data.message.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(data.message);
        botResponse = parsed.messageForUser || data.message;
        console.log("Mensaje parseado:", parsed);
      } catch (error) {
        console.error("Error parseando el mensaje:", error);
        botResponse = data.message;
      }
    } else {
      botResponse = data.message;
      console.log("Mensaje recibido (texto plano):", botResponse);
    }

    this.conversationHistory.push(
      { role: "user", content: message },
      { role: "assistant", content: botResponse }
    );

    console.log("Historial actualizado después de la respuesta:", JSON.stringify(this.conversationHistory));

    return {
      ...data,
      messageForUser: botResponse
    };
  }

  async savePartialSession({ name, email, log }) {
    if (!this.sessionId) {
      throw new Error("Se requiere sessionId para guardado parcial");
    }

    const payload = {
      action: "savePartial",
      sessionId: this.sessionId,
      name,
      email,
      log
    };
    console.log("Payload de guardado parcial enviado:", JSON.stringify(payload));

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    console.log("Respuesta recibida de guardado parcial:", JSON.stringify(data));

    if (!response.ok) {
      console.error("Error al guardar datos parciales:", data.error || "Error desconocido");
      throw new Error(data.error || "Error guardando datos parciales");
    }

    if (data.sessionId) {
      console.log("Nuevo sessionId en guardado parcial:", data.sessionId);
      this.sessionId = data.sessionId;
    }
    return data;
  }

  // El método saveFinalSession recibe opcionalmente sessionId para actualizar la misma entrada.
  async saveFinalSession({ name, email, startTime, conversationDuration, log, sessionId }) {
    console.log("Enviando datos de guardado final:", { name, email, startTime, conversationDuration, log, sessionId });
    
    const payload = {
      action: "saveFinal",
      name,
      email,
      startTime,
      conversationDuration,
      log
    };
    if (sessionId) {
      payload.sessionId = sessionId;
    }

    console.log("Payload de guardado final enviado:", JSON.stringify(payload));

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    console.log("Respuesta recibida de guardado final:", JSON.stringify(data));

    if (!response.ok) {
      console.error("Error al guardar datos finales:", data.error || "Error desconocido");
      throw new Error(data.error || "Error guardando datos finales");
    }
    return data;
  }

  async saveFormData({ name, email, company, message }) {
    console.log("Enviando datos del formulario:", { name, email, company, message });

    const payload = {
      action: "saveForm",
      name,
      email,
      company,
      message
    };

    console.log("Payload de guardar formulario enviado:", JSON.stringify(payload));

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    console.log("Respuesta recibida de guardar formulario:", JSON.stringify(data));
    if (!response.ok) {
      console.error("Error al guardar formulario:", data.error || "Error desconocido");
      throw new Error(data.error || "Error guardando formulario");
    }
    return data;
  }

  clearHistory() {
    console.log("Limpiando historial local.");
    this.conversationHistory = [];
    // Nota: aquí no se limpia sessionId para autosave; se limpia solo al salir.
  }

  getHistory() {
    console.log("Historial actual:", JSON.stringify(this.conversationHistory));
    return this.conversationHistory;
  }
}

export default OpenAIService;
