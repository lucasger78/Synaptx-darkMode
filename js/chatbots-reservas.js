const { google } = require("googleapis");
const sheets = google.sheets("v4");

module.exports.memory          = (h, u) => [...h, { role: "user", content: u }];
module.exports.loadHistory     = async () => [];
module.exports.saveHistory     = async () => {};
module.exports.logConversation = async () => {};
module.exports.sendWhatsAppReply = async () => {};

function columnLetter(n) {
  let s = "", q;
  while (n > 0) {
    q = (n - 1) % 26;
    s = String.fromCharCode(65 + q) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

async function appendReservation({ patient, details, date, time }, configGoogle) {
  console.log("📝 appendReservation llamado con args:", { patient, details, date, time });

  const parsedKey = configGoogle.private_key.replace(/\\n/g, "\n");

  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: configGoogle.client_email,
      private_key: parsedKey
    },
    scopes: ["https://www.googleapis.com/auth/spreadsheets"]
  });

  console.log("🔐 Inicializando cliente...");
  const client = await auth.getClient();

  const [DD, MM, YYYY] = date.split("/").map(Number);
  const base = new Date(2025, 6, 1);
  const dt = new Date(YYYY, MM - 1, DD);
  const delta = Math.floor((dt - base) / (24 * 3600 * 1000));
  const row = 2 + delta;
  const hour = Number(time.split(":")[0]);
  const colIdx = 2 + (hour - 9);
  const cellRef = `${columnLetter(colIdx)}${row}`;

  console.log("📍 Celda objetivo:", cellRef);
  console.log("🔎 Leyendo contenido actual de la celda...");

  const getRes = await sheets.spreadsheets.values.get({
    auth: client,
    spreadsheetId: configGoogle.sheet_id,
    range: `AgendaDentista!${cellRef}`
  });

  const existing = getRes.data.values?.[0]?.[0] || "";
  console.log("📄 Valor existente:", JSON.stringify(existing));

  if (existing.trim() !== "") {
    throw new Error(`El horario ${time} del ${date} ya está reservado por “${existing}”.`);
  }

  console.log(`✍️ Escribiendo "${patient}" en ${cellRef}...`);
  await sheets.spreadsheets.values.update({
    auth: client,
    spreadsheetId: configGoogle.sheet_id,
    range: `AgendaDentista!${cellRef}`,
    valueInputOption: "RAW",
    requestBody: { values: [[patient]] }
  });

  console.log("✅ Escritura completada.");
}

module.exports.processReservation = async (botReply, config) => {
  const match = botReply.match(/(\{[\s\S]*\})/);
  if (!match) {
    throw new Error("No encontré el JSON de reserva en la respuesta del bot.");
  }

  let payload;
  try {
    payload = JSON.parse(match[1]);
  } catch {
    throw new Error("El JSON de reserva no tiene un formato válido.");
  }

  const { action, patient, date, time, details } = payload;
  if (action !== "reserve" || !patient || !date || !time) {
    throw new Error("Faltan campos obligatorios en la reserva (action, patient, date, time).");
  }

  await appendReservation({ patient, details, date, time }, config.google);

  return `✅ Reserva confirmada para *${patient}* el *${date}* a las *${time}*.\nMotivo: ${details}`;
};
