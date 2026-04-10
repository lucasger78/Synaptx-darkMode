// js/config-loader.js
export async function getChatConfig() {
  try {
    const response = await fetch('/api/chat-config');
    if (!response.ok) throw new Error('Error loading config');
    return await response.json();
  } catch (error) {
    console.error("Using fallback config:", error);
    return {
      API_URL: "https://46hrjf5p10.execute-api.us-east-1.amazonaws.com/prod",
      BOT_IDS: {
        ventas: "kavora_ven_ej",
        turnos: "vitalena_turn_ej", 
        atencion: "lunaia_aten_ej",
        synaptx: "synaptx_aten_001"
      }
    };
  }
}