import { DynamoDBClient, UpdateItemCommand, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { marshall } from "@aws-sdk/util-dynamodb";
import OpenAI from "openai";
import { SYSTEM_PROMPT } from "./prompts.js";

const dynamodb = new DynamoDBClient({ region: "us-east-1" });
const SESSIONS_TABLE = "SynaptxSessions";
const FORMS_TABLE = "SynaptxForms";
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const handler = async (event) => {
    try {
        // Validar que event.body no sea undefined o null
        if (!event.body) {
            console.error("El cuerpo del evento (event.body) es nulo o indefinido.");
            return buildResponse(400, { error: "El cuerpo de la solicitud es inválido o está vacío." }, event);
        }

        // Parseamos el body
        const body = JSON.parse(event.body);

        console.log("Event body:", body);

        // "action" determinará la operación
        const action = body.action;

        switch (action) {
            case "chat":
                return await handleChat(body, event);

            case "savePartial":
                return await handleSavePartial(body, event);

            case "saveFinal":
                return await handleSaveFinal(body, event);

            case "saveForm":
                return await handleSaveForm(body, event);

            default:
                return buildResponse(400, { error: "Acción inválida o no especificada." }, event);
        }
    } catch (error) {
        console.error("Error general:", error);
        return buildResponse(500, { error: error.message }, event);
    }
};


// ---------------------------------------
// CHAT CON GPT
// ---------------------------------------

async function handleChat(body, event) {
    try {
        const { message, history, name_form, email_form } = body;
        
        // Obtener o generar sessionId
        const sessionId = body.sessionId || await getNewId('session');

        // Construir el historial de mensajes
        const messages = [
            { role: "system", content: SYSTEM_PROMPT },
            ...(history || []),
            { role: "user", content: message }
        ];

        console.log("Sending to OpenAI:", JSON.stringify(messages, null, 2));

        // Llamada al modelo de OpenAI
        const completion = await openai.chat.completions.create({
            model: "gpt-4",
            messages,
            max_tokens: 600,
            temperature: 0.2
        });

        const rawResponse = completion.choices[0].message.content;
        console.log("Raw OpenAI response:", rawResponse);

        // Parsear la respuesta del modelo con manejo exhaustivo de errores
        let botResponse;
        try {
            // 1. Limpiar formato markdown y caracteres problemáticos
            let cleanResponse = rawResponse
                .replace(/```json\n?/g, '')   // Eliminar ```json
                .replace(/```\n?/g, '')       // Eliminar ```
                .replace(/^\s*|\s*$/g, '')    // Eliminar espacios al inicio y final
                .replace(/\n/g, ' ')          // Convertir saltos de línea en espacios
                .replace(/\r/g, ' ')          // Convertir retornos de carro en espacios
                .replace(/\t/g, ' ')          // Convertir tabs en espacios
                .replace(/\s+/g, ' ');        // Normalizar espacios múltiples

            // 2. Detectar y corregir JSON malformado
            if (!cleanResponse.startsWith('{')) {
                // Si no empieza con {, buscar el primer {
                const jsonStart = cleanResponse.indexOf('{');
                if (jsonStart !== -1) {
                    cleanResponse = cleanResponse.substring(jsonStart);
                }
            }

            if (!cleanResponse.endsWith('}')) {
                // Si no termina con }, buscar el último }
                const jsonEnd = cleanResponse.lastIndexOf('}');
                if (jsonEnd !== -1) {
                    cleanResponse = cleanResponse.substring(0, jsonEnd + 1);
                }
            }

            // 3. Intentar parsear el JSON limpio
            try {
                botResponse = JSON.parse(cleanResponse);
            } catch (firstParseError) {
                // 4. Si falla, intentar reconstruir un JSON válido
                console.error("First parse attempt failed:", firstParseError);
                
                // Buscar messageForUser usando regex
                const messageMatch = cleanResponse.match(/"messageForUser"\s*:\s*"([^"]+)"/);
                if (messageMatch) {
                    botResponse = {
                        messageForUser: messageMatch[1],
                        dataForDB: {}
                    };
                } else {
                    // Si no podemos encontrar messageForUser, crear una respuesta genérica
                    console.error("Could not extract messageForUser, using fallback");
                    botResponse = {
                        messageForUser: "Por favor, contáctenos nuevamente más tarde. Disculpe las molestias.",
                        dataForDB: {}
                    };
                }
            }

            // 5. Validar estructura mínima requerida
            if (!botResponse || typeof botResponse !== 'object') {
                throw new Error("Invalid response structure: not an object");
            }

            if (!botResponse.messageForUser || typeof botResponse.messageForUser !== 'string') {
                throw new Error("Invalid response structure: missing or invalid messageForUser");
            }

            if (!botResponse.dataForDB || typeof botResponse.dataForDB !== 'object') {
                botResponse.dataForDB = {};
            }

        } catch (parseError) {
            console.error("Final parse error:", parseError);
            console.error("Response that failed to parse:", rawResponse);
            
            botResponse = {
                messageForUser: "Por favor, contáctenos nuevamente más tarde. Disculpe las molestias.",
                dataForDB: {}
            };
        }

        // Construir el registro para DynamoDB
        const item = {
            PK: "SESSION",
            SK: sessionId,
            name_form: name_form || "",
            email_form: email_form || "",
            name: botResponse.dataForDB?.name || "",
            email: botResponse.dataForDB?.email || "",
            phone: botResponse.dataForDB?.phone || "",
            role: botResponse.dataForDB?.role || "",
            companyName: botResponse.dataForDB?.companyName || "",
            industryCategory: botResponse.dataForDB?.industryCategory || "",
            industryDescription: botResponse.dataForDB?.industryDescription || "",
            location: botResponse.dataForDB?.location || "",
            employeesCount: botResponse.dataForDB?.employeesCount || 0,
            needsCategory: botResponse.dataForDB?.needsCategory || "",
            needsDescription: botResponse.dataForDB?.needsDescription || "",
            openQuestionNotes: botResponse.dataForDB?.openQuestionNotes || "",
            aiMaturityLevel: botResponse.dataForDB?.aiMaturityLevel || 0,
            interestLevel: botResponse.dataForDB?.interestLevel || 0,
            engagementLevel: botResponse.dataForDB?.engagementLevel || 0,
            urgencyLevel: botResponse.dataForDB?.urgencyLevel || 0,
            startTime: botResponse.dataForDB?.startTime || new Date().toISOString(),
            conversationDuration: botResponse.dataForDB?.conversationDuration || 0,
            log: JSON.stringify(history || [])
        };

        // Guardar en DynamoDB
        await dynamodb.send(new PutItemCommand({
            TableName: SESSIONS_TABLE,
            Item: marshall(item)
        }));

        // Devolver respuesta con sessionId
        return buildResponse(200, { 
            message: JSON.stringify({ messageForUser: botResponse.messageForUser }), 
            sessionId 
        }, event);

    } catch (error) {
        console.error("Error in handleChat:", error);
        return buildResponse(500, { 
            message: JSON.stringify({ 
                messageForUser: "Por favor, contáctenos nuevamente más tarde. Disculpe las molestias." 
            }),
            sessionId: body.sessionId || null
        }, event);
    }
}








// ---------------------------------------
// GUARDAR SESIÓN PARCIAL
// ---------------------------------------
async function handleSavePartial(body, event) {
    const { sessionId, name, email, log } = body;

    // En guardado parcial, DEBE existir un sessionId
    if (!sessionId) {
        return buildResponse(400, { 
            error: "Se requiere sessionId para guardado parcial" 
        }, event);
    }

    const item = {
        PK: "SESSION",
        SK: sessionId,
        name: name || "",
        email: email || "",
        log: log || "",
        lastUpdate: new Date().toISOString(),
        status: "partial"
    };

    await dynamodb.send(new PutItemCommand({
        TableName: SESSIONS_TABLE,
        Item: marshall(item)
    }));

    return buildResponse(200, { 
        message: "Datos parciales guardados correctamente.",
        sessionId: sessionId 
    }, event);
}

// ---------------------------------------
// GUARDAR SESIÓN FINAL
// ---------------------------------------
async function handleSaveFinal(body, event) {
    const { sessionId, name, email, log } = body;

    if (!sessionId) {
        return buildResponse(400, { 
            error: "Se requiere sessionId para guardar el estado final"
        }, event);
    }

    const item = {
        PK: "SESSION",
        SK: sessionId,
        name: name || "",
        email: email || "",
        log: log || "",
        lastUpdate: new Date().toISOString(),
        status: "final"
    };

    await dynamodb.send(new PutItemCommand({
        TableName: SESSIONS_TABLE,
        Item: marshall(item)
    }));

    return buildResponse(200, { 
        message: "Sesión finalizada correctamente.",
        sessionId 
    }, event);
}




// ---------------------------------------
// GUARDAR FORMULARIO
// ---------------------------------------
async function handleSaveForm(body, event) {
    const { name, email, company, message } = body;

    const formId = await getNewId('form');

    const item = {
        PK: "FORM",
        SK: formId,
        name: name || "",
        email: email || "",
        company: company || "",
        message: message || "",
        createdAt: new Date().toISOString()
    };

    await dynamodb.send(new PutItemCommand({
        TableName: FORMS_TABLE,
        Item: marshall(item)
    }));

    return buildResponse(200, { message: "Formulario guardado correctamente.", formId }, event);
}

// ---------------------------------------
// OBTENER NUEVO ID DESDE EL CONTADOR
// ---------------------------------------
async function getNewId(type) {
    const updateParams = {
        TableName: "synaptxCounter",
        Key: {
            PK: { S: "COUNTER" },
            SK: { N: "0" }
        },
        UpdateExpression: `ADD #val :inc`,
        ExpressionAttributeNames: {
            "#val": type === 'form' ? "lastFormId" : "lastSessionId"
        },
        ExpressionAttributeValues: {
            ":inc": { N: "1" }
        },
        ReturnValues: "UPDATED_NEW"
    };

    const result = await dynamodb.send(new UpdateItemCommand(updateParams));
    return parseInt(result.Attributes[type === 'form' ? 'lastFormId' : 'lastSessionId'].N, 10);
}

// ---------------------------------------
// CONSTRUYE RESPUESTA HTTP
// ---------------------------------------
function buildResponse(statusCode, bodyObj, event) {
    const allowedOrigins = [
        "https://www.synaptx.com.ar",
        "https://synaptx.com.ar"
    ];

    const origin = event.headers?.origin || "";
    const allowOrigin = allowedOrigins.includes(origin) ? origin : allowedOrigins[0];

    return {
        statusCode,
        headers: {
            "Access-Control-Allow-Origin": allowOrigin,
            "Access-Control-Allow-Headers": "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token",
            "Access-Control-Allow-Methods": "OPTIONS,POST,GET"
        },
        body: JSON.stringify(bodyObj),
    };
}
