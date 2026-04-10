// index.mjs — LAMBDA con soporte Web Chat + WhatsApp
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import fs from "fs";
import { pathToFileURL } from "url";
import OpenAI from "openai";

async function streamToString(stream) {
  const chunks = [];
  for await (const c of stream) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks).toString("utf8");
}

const s3 = new S3Client();

// ─── CORS HEADERS ────────────────────────────────────────────────────────────
// Cambiá el origen por tu dominio en producción, ej: "https://tusitio.com"
const CORS_ORIGIN = process.env.ALLOWED_ORIGIN || "*";

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": CORS_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

// ─── CHATWOOT ─────────────────────────────────────────────────────────────────
const CW_HEADERS = {
  "Content-Type": "application/json",
  api_access_token: process.env.CHATWOOT_API_TOKEN
};

async function chatwootFindOrCreateConversation(phone) {
  const base = process.env.CHATWOOT_BASE_URL;
  const accountId = process.env.CHATWOOT_ACCOUNT_ID;
  const inboxId = process.env.CHATWOOT_INBOX_ID;

  const search = await fetch(
    `${base}/api/v1/accounts/${accountId}/contacts/search?q=${phone}`,
    { headers: CW_HEADERS }
  );
  const searchData = await search.json();
  let contact = searchData?.payload?.[0];

  if (!contact) {
    const res = await fetch(
      `${base}/api/v1/accounts/${accountId}/contacts`,
      {
        method: "POST",
        headers: CW_HEADERS,
        body: JSON.stringify({
          inbox_id: inboxId,
          name: phone,
          phone_number: `+${phone}`,
          identifier: phone
        })
      }
    );
    const data = await res.json();
    contact = data?.payload?.contact;
  }

  if (!contact?.id) throw new Error("Chatwoot: no contact");

  const convos = await fetch(
    `${base}/api/v1/accounts/${accountId}/contacts/${contact.id}/conversations`,
    { headers: CW_HEADERS }
  );
  const convosData = await convos.json();

  let convo = convosData?.payload?.find(
    c => c.inbox_id == inboxId && c.status !== "resolved"
  );

  if (!convo) {
    const res = await fetch(
      `${base}/api/v1/accounts/${accountId}/conversations`,
      {
        method: "POST",
        headers: CW_HEADERS,
        body: JSON.stringify({
          inbox_id: inboxId,
          source_id: phone,
          contact_id: contact.id
        })
      }
    );
    convo = await res.json();
  }

  return convo.id;
}

async function chatwootSendMessage(conversationId, content, type = "incoming") {
  const base = process.env.CHATWOOT_BASE_URL;
  const accountId = process.env.CHATWOOT_ACCOUNT_ID;

  await fetch(
    `${base}/api/v1/accounts/${accountId}/conversations/${conversationId}/messages`,
    {
      method: "POST",
      headers: CW_HEADERS,
      body: JSON.stringify({ content, message_type: type })
    }
  );
}

// ─── CARGA DE ARCHIVOS DEL BOT DESDE S3 ──────────────────────────────────────
async function loadBotFiles(botId) {
  const baseKey = `bots/${botId}/`;
  let config, prompt, functions = {};

  console.log(`📦 Cargando archivos del botId: ${botId}`);

  const cfg = await s3.send(new GetObjectCommand({
    Bucket: process.env.BOTS_BUCKET,
    Key: `${baseKey}config.json`
  }));
  config = JSON.parse(await streamToString(cfg.Body));

  const prm = await s3.send(new GetObjectCommand({
    Bucket: process.env.BOTS_BUCKET,
    Key: `${baseKey}prompt.txt`
  }));
  prompt = await streamToString(prm.Body);

  try {
    const fn = await s3.send(new GetObjectCommand({
      Bucket: process.env.BOTS_BUCKET,
      Key: `${baseKey}functions.mjs`
    }));
    const fnText = await streamToString(fn.Body);
    const tmp = `/tmp/${botId}-functions.mjs`;
    fs.writeFileSync(tmp, fnText, "utf8");
    const mod = await import(`${pathToFileURL(tmp).href}?v=${Date.now()}`);
    functions = mod.default ?? mod;
  } catch {
    functions = {};
  }

  return { config, prompt, functions };
}

// ─── LÓGICA PRINCIPAL DEL CHAT ────────────────────────────────────────────────
async function processChat({ botId, sessionId, message }) {
  const { config, prompt, functions } = await loadBotFiles(botId);
  const openai = new OpenAI({
    apiKey: config.openai_api_key || process.env.OPENAI_API_KEY
  });

  let history = [];
  if (functions.loadHistory) {
    history = await functions.loadHistory(botId, sessionId).catch(() => []);
  }

  // Inyectar fecha actual
  const hoy = new Date();
  const dd = String(hoy.getDate()).padStart(2, "0");
  const mm = String(hoy.getMonth() + 1).padStart(2, "0");
  const yyyy = hoy.getFullYear();
  const fechaHoy = `${dd}/${mm}/${yyyy}`;
  let systemPrompt = prompt.replace("{{current_date}}", fechaHoy);

  // Detección de comprobante
  const tieneComprobante =
    message.includes("[IMAGEN_ADJUNTA]") ||
    message.includes("[COMPROBANTE_ADJUNTO]") ||
    message.toLowerCase().includes("adjunto") ||
    message.toLowerCase().includes("comprobante");

  if (tieneComprobante && functions.confirmarComprobante) {
    const msgConDNI = history.slice().reverse().find(
      m => m.role === "user" && /\b\d{7,8}\b/.test(m.content)
    );

    if (msgConDNI) {
      const dni = msgConDNI.content.match(/\b\d{7,8}\b/)[0];
      await functions.confirmarComprobante(dni, config.supabase || config);

      if (functions.buscarTurnoPorDNI) {
        const turno = await functions.buscarTurnoPorDNI(dni, config.supabase || config);
        if (turno) {
          const [y, mo, d] = turno.fecha_turno.split("-");
          const fechaLegible = `${d}/${mo}/${y}`;
          const confirmacion = `¡Perfecto! Comprobante recibido. Tu turno está CONFIRMADO para el ${fechaLegible} a las ${turno.hora} para ${turno.servicios}. ¡Te esperamos!`;

          if (functions.saveHistory) {
            await functions.saveHistory(
              botId, sessionId,
              [...history,
                { role: "user", content: message },
                { role: "assistant", content: confirmacion }
              ],
              0
            );
          }
          return { reply: confirmacion };
        }
      }
    }
  }

  // Inicializar history con system prompt si no existe
  if (!history[0] || history[0].role !== "system") {
    history = [{ role: "system", content: systemPrompt }, ...history];
  }

  if (functions.memory) {
    history = await functions.memory(history, message, config);
  } else {
    history.push({ role: "user", content: message });
  }

  let historyWithSystem = history;
  if (history[0]?.role === "system") {
    systemPrompt = history[0].content;
    history = history.slice(1);
    historyWithSystem = [{ role: "system", content: systemPrompt }, ...history];
  } else {
    historyWithSystem = [{ role: "system", content: systemPrompt }, ...history];
  }

  const completion = await openai.chat.completions.create({
    model: config.model,
    messages: [{ role: "system", content: systemPrompt }, ...history],
    temperature: config.temperature,
    max_tokens: config.max_tokens
  });

  let reply = completion.choices[0].message.content;

  // Procesar reserva si hay JSON de acción
  const jsonMatch = reply.match(/\{[\s\S]*?"action"\s*:\s*"reserve"[\s\S]*?\}/);
  if (jsonMatch && functions.processReservation) {
    try {
      const result = await functions.processReservation(
        jsonMatch[0], config.supabase || config, true, historyWithSystem
      );
      reply = result.reply;
    } catch (err) {
      console.error("❌ Error processReservation:", err.message);
    }
  }

  reply = reply.replace(/\{[\s\S]*?"action"\s*:\s*"reserve"[\s\S]*?\}/g, "").trim();

  if (functions.saveHistory) {
    await functions.saveHistory(
      botId, sessionId,
      [{ role: "system", content: systemPrompt }, ...history, { role: "assistant", content: reply }],
      completion.usage.total_tokens
    );
  }

  return { reply };
}

// ─── HANDLER PRINCIPAL ────────────────────────────────────────────────────────
export const handler = async (event) => {
  const rawPath = event.rawPath || event.path || "";
  const method = event.requestContext?.http?.method || event.httpMethod;

  // ── OPTIONS (preflight CORS) ──────────────────────────────────────
  // Necesario para que los navegadores puedan hacer POST desde la web
  if (method === "OPTIONS") {
    return { statusCode: 200, headers: CORS_HEADERS, body: "" };
  }

  let body = {};
  try {
    body = event.body ? JSON.parse(event.body) : {};
  } catch {}

  // ── WHATSAPP VERIFY (GET) ─────────────────────────────────────────
  if (method === "GET" && rawPath.includes("/whatsapp")) {
    const qs = event.queryStringParameters || {};
    if (
      qs["hub.mode"] === "subscribe" &&
      qs["hub.verify_token"] === process.env.WHATSAPP_VERIFY_TOKEN
    ) {
      return { statusCode: 200, body: qs["hub.challenge"] };
    }
    return { statusCode: 403, body: "Forbidden" };
  }

  // ── WHATSAPP MESSAGE (POST) ───────────────────────────────────────
  if (method === "POST" && rawPath.includes("/whatsapp")) {
    const msg = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!msg) return { statusCode: 200, body: "" };

    const userNumber = msg.from;
    let userText = msg.text?.body || "";
    if (msg.image || msg.document) userText += " [IMAGEN_ADJUNTA]";

    const conversationId = await chatwootFindOrCreateConversation(userNumber);
    await chatwootSendMessage(conversationId, userText, "incoming");

    const botId = process.env.BOT_ID || "Bot-WABA";
    const { reply } = await processChat({ botId, sessionId: userNumber, message: userText });

    await chatwootSendMessage(conversationId, reply, "outgoing");

    if (reply && process.env.WHATSAPP_TOKEN && process.env.PHONE_NUMBER_ID) {
      await fetch(
        `https://graph.facebook.com/v18.0/${process.env.PHONE_NUMBER_ID}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: userNumber,
            type: "text",
            text: { body: reply }
          })
        }
      );
    }

    return { statusCode: 200, body: "" };
  }

  // ── WEB CHAT (POST /chat) ─────────────────────────────────────────
  // Esta es la ruta que usa el chat web. El historial se maneja
  // en DynamoDB (loadHistory/saveHistory), no en el cliente.
  if (method === "POST" && rawPath.includes("/chat")) {
    const botId = body.botId;
    const sessionId = body.sessionId;
    const userMessage = body.message;

    if (!botId || !sessionId || !userMessage) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: "Faltan campos: botId, sessionId, message" })
      };
    }

    try {
      const { reply } = await processChat({ botId, sessionId, message: userMessage });
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify({ reply })
      };
    } catch (err) {
      console.error("❌ Error en /chat:", err.message);
      return {
        statusCode: 500,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: "Error interno del servidor" })
      };
    }
  }

  return {
    statusCode: 400,
    headers: CORS_HEADERS,
    body: JSON.stringify({ error: "Ruta no válida" })
  };
};
