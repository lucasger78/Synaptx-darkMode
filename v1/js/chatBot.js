// js/chatBot.js
import OpenAIService from './openaiService.js';

const chatService = new OpenAIService();

// Tiempo de inactividad a 30 segundos (para pruebas)
const INACTIVITY_TIMEOUT_MS = 30000;

let lastUserMessageTime = 0;
let inactivityTimer = null;
let chatStartTime = 0; // Se asigna al iniciar el chat

// Variables globales para los datos del formulario (para guardado final)
window.chatUserName = "";
window.chatUserEmail = "";

// Variable global para indicar si hay una sesión activa
window.chatSessionActive = false;

function initializeChatBot() {
    console.log("Inicializando el chatbot...");

    const chatbotBubble = document.getElementById('chatbot-bubble');
    const chatbotContainer = document.getElementById('chatbot-container');
    const closeChatbot = document.getElementById('close-chatbot');

    chatbotBubble.addEventListener('click', () => {
        console.log("Clic en la burbuja del chatbot");
        chatbotContainer.style.display = 'flex';
        chatbotBubble.style.display = 'none'; // Oculta la burbuja
    });

    closeChatbot.addEventListener('click', async () => {
        console.log("Clic en el botón de cerrar el chatbot");
        chatbotContainer.style.display = 'none';
        chatbotBubble.style.display = 'flex'; // Muestra la burbuja
    
        // Llama a la función handleExitChat para finalizar la sesión
        if (window.chatSessionActive && typeof window.handleExitChat === 'function') {
            await window.handleExitChat(true);
        }
    });

    if (!chatbotBubble) {
        console.error("No se encontró el elemento #chatbot-bubble");
        return;
    }

    if (!chatbotContainer) {
        console.error("No se encontró el elemento #chatbot-container");
        return;
    }

    if (!closeChatbot) {
        console.error("No se encontró el elemento #close-chatbot");
        return;
    }

    console.log("Elementos del chatbot encontrados correctamente.");

    const startChatBtn = document.getElementById('start-chat-btn');
    if (startChatBtn) {
        startChatBtn.addEventListener('click', validateAndStartChat);
        console.log("Botón 'Comenzar Chat' configurado correctamente.");
    } else {
        console.error("No se encontró el botón 'Comenzar Chat'");
    }

    const sendButton = document.getElementById('send-message');
    if (sendButton) {
        sendButton.addEventListener('click', handleSendMessage);
        console.log("Botón 'Enviar' configurado correctamente.");
    } else {
        console.error("No se encontró el botón 'Enviar'");
    }

    const messageInput = document.getElementById('message-input');
    if (messageInput) {
        messageInput.addEventListener('keypress', e => {
            if (e.key === 'Enter') {
                handleSendMessage();
            }
        });
        console.log("Campo de entrada de mensajes configurado correctamente.");
    } else {
        console.error("No se encontró el campo de entrada de mensajes");
    }

    const exitButton = document.getElementById('exit-chat');
    if (exitButton) {
        exitButton.addEventListener('click', () => handleExitChat(true));
        console.log("Botón 'Salir' configurado correctamente.");
    } else {
        console.error("No se encontró el botón 'Salir'");
    }
}


async function handleSendMessage() {
    const input = document.getElementById('message-input');
    const message = input.value.trim();
    if (!message) {
        console.warn("No se puede enviar un mensaje vacío.");
        return;
    }

    console.log("Enviando mensaje del usuario:", message);
    addMessage(message, 'user');
    input.value = '';

    // Cada nuevo mensaje reabre la sesión: autosave de salida se permite nuevamente
    // (finalSaveDone se omite en esta solución)
    
    lastUserMessageTime = Date.now();
    resetInactivityTimer();

    try {
        console.log("Enviando el mensaje al servicio OpenAI...");
        const response = await chatService.sendChatMessage(message);

        if (response.sessionId) {
            chatService.sessionId = response.sessionId;
            console.log("SessionId guardado:", chatService.sessionId);
        }

        const messageForUser = response.messageForUser;
        console.log("Respuesta del modelo:", messageForUser);

        if (messageForUser) {
            addMessage(messageForUser, 'bot');
        } else {
            addMessage("Error: no se pudo procesar la respuesta.", 'bot');
        }
    } catch (error) {
        console.error('Error en sendChatMessage:', error);
        addMessage("Error en el procesamiento.", 'bot');
    }
}

function updateLocalStorageLog() {
    const log = chatService.getHistory();
    localStorage.setItem('chatLog', JSON.stringify(log));
}

// Función de guardado final, con parámetro isExit:
// - Si isExit es true, es una salida explícita: se actualizará y luego se limpiará el sessionId.
// - Si es false (autosave), se actualiza el registro sin limpiar el sessionId.
async function doFinalSave(isExit = false) {
    try {
        console.log("Iniciando guardado final" + (isExit ? " (salida)" : " (autosave)") + "...");
        const nameElem = document.getElementById('chatName');
        const emailElem = document.getElementById('chatEmail');
        // Usa las variables globales si los elementos no existen.
        const name = nameElem ? nameElem.value.trim() : window.chatUserName;
        const email = emailElem ? emailElem.value.trim() : window.chatUserEmail;
        const logStr = JSON.stringify(chatService.getHistory());
        console.log("Log final de la conversación para guardar:", logStr);

        const endTime = Date.now();
        const durationSeconds = Math.floor((endTime - chatStartTime) / 1000);

        const result = await chatService.saveFinalSession({
            name,
            email,
            startTime: new Date(chatStartTime).toISOString(),
            conversationDuration: durationSeconds,
            log: logStr,
            sessionId: chatService.sessionId // Se envía para actualizar el registro
        });
        console.log('Guardado final completado:', result);
        localStorage.removeItem('chatLog');

        if (isExit) {
            // Para salida explícita, se limpia el sessionId y se finaliza la sesión.
            chatService.sessionId = null;
            window.chatSessionActive = false;
        }
    } catch (err) {
        console.error('Error en guardado final:', err);
    }
}

// Autosave: se invoca por inactividad (no limpia el sessionId)
function resetInactivityTimer() {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(async () => {
        console.log('Inactividad detectada, realizando autosave...');
        await doFinalSave(false); // autosave: no limpiar sessionId
    }, INACTIVITY_TIMEOUT_MS);
}

// Finalización explícita del chat (por botón o enlaces)
// El parámetro isExit indica que es una salida definitiva.
async function handleExitChat(isExit = true) {
    await doFinalSave(isExit);
    if (isExit) {
        // Solo en salida, limpiamos el historial y reiniciamos la UI.
        chatService.clearHistory();
        document.getElementById('chat-interface').style.display = 'none';
        document.getElementById('chat-initial-form').style.display = 'block';
        document.getElementById('chat-messages').innerHTML = '';
    }
}

window.handleExitChat = handleExitChat; // Se expone para que otros scripts puedan llamarla

function finalizeChatOnUnload() {
    if (!window.chatSessionActive) return;
    // En unload, se realiza autosave (sin limpiar sessionId)
    const name = window.chatUserName;
    const email = window.chatUserEmail;
    const logStr = JSON.stringify(chatService.getHistory());
    const endTime = Date.now();
    const durationSeconds = Math.floor((endTime - chatStartTime) / 1000);

    const payload = {
        action: "saveFinal",
        name,
        email,
        startTime: new Date(chatStartTime).toISOString(),
        conversationDuration: durationSeconds,
        log: logStr,
        sessionId: chatService.sessionId || undefined
    };

    const url = chatService.apiUrl;
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    if (navigator.sendBeacon) {
        console.log("Enviando autosave final mediante sendBeacon en unload");
        navigator.sendBeacon(url, blob);
    } else {
        console.log("sendBeacon no disponible; intentando autosave final síncrono en unload");
        const xhr = new XMLHttpRequest();
        xhr.open("POST", url, false);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.send(JSON.stringify(payload));
    }
}

function validateAndStartChat() {
    const nameElem = document.getElementById('chatName');
    const emailElem = document.getElementById('chatEmail');
    if (!nameElem || !emailElem) {
        console.error("No se encontraron los campos de chat.");
        return;
    }
    const name = nameElem.value.trim();
    const email = emailElem.value.trim();

    if (!name || !validateChatField({ target: emailElem })) {
        console.log('Se requieren nombre y un email válido.');
        return;
    }
    window.chatUserName = name;
    window.chatUserEmail = email;
    startChat(name, email);
}

function startChat(name, email) {
    console.log(`Iniciando chat con: ${name}, ${email}`);
    document.getElementById('chat-initial-form').style.display = 'none';
    document.getElementById('chat-interface').style.display = 'flex';

    addMessage(`¡Hola ${name}! Soy el asistente virtual de Synaptx. ¿En qué puedo ayudarte hoy?`, 'bot');

    chatStartTime = Date.now();
    lastUserMessageTime = Date.now();
    window.chatSessionActive = true;
    resetInactivityTimer();
}

function addMessage(text, type) {
    const messagesContainer = document.getElementById('chat-messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}-message`;
    messageDiv.textContent = text;
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    updateLocalStorageLog();
}

function validateChatField(e) {
    const field = e.target;
    const value = field.value.trim();
    const errorDiv = getOrCreateErrorDiv(field);

    if (field.required && !value) {
        showError(errorDiv, 'Este campo es requerido');
        return false;
    }

    if (field.type === 'email' && !validateEmail(value)) {
        showError(errorDiv, 'Email inválido');
        return false;
    }

    errorDiv.textContent = '';
    return true;
}

function getOrCreateErrorDiv(field) {
    let errorDiv = field.nextElementSibling;
    if (!errorDiv || !errorDiv.classList.contains('error-message')) {
        errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        field.parentNode.insertBefore(errorDiv, field.nextSibling);
    }
    return errorDiv;
}

function showError(errorDiv, message) {
    errorDiv.textContent = message;
}

function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

window.initializeChatBot = initializeChatBot;
