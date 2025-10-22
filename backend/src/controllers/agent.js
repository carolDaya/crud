import dotenv from 'dotenv';
import ModelClient, { isUnexpected } from "@azure-rest/ai-inference";
import { AzureKeyCredential } from "@azure/core-auth";
import Product from '../models/product.js'; 

dotenv.config();

// --- Configuración del Cliente LLM ---
const ENDPOINT = process.env.AZURE_INFERENCE_ENDPOINT || "https://models.github.ai/inference";
const MODEL = "openai/gpt-4o-mini"; 
const TOKEN_ENV_VAR = "AZURE_INFERENCE_TOKEN"; 

// --- 3.1. Definición de Herramientas (Tools) ---
const toolDefinitions = [
    {
        type: "function",
        function: {
            name: "create_new_product",
            description: "Crea un nuevo registro de producto en la base de datos de inventario. Úsala cuando el usuario solicite explícitamente añadir un producto, proporcionando su nombre y precio.",
            parameters: {
                type: "object",
                properties: {
                    name: { type: "string", description: "El nombre completo del nuevo producto." },
                    price: { type: "number", description: "El precio del producto, debe ser un valor numérico positivo." }
                },
                required: ["name", "price"]
            }
        }
    }
];

// --- 3.2. Función de Acción Real con Sequelize ---
const createProductInDatabase = async (name, price) => {
    
    // Validación de argumentos antes de la DB
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return { success: false, message: "Error: El nombre del producto es obligatorio y no puede estar vacío." };
    }
    if (typeof price !== 'number' || price <= 0) {
        return { success: false, message: "Error: El precio debe ser un valor numérico positivo." };
    }
    
    try {
        // 🚀 ACCIÓN REAL: Usando el modelo de Sequelize
        // 🚨 CORRECCIÓN CLAVE: Usamos 'nombre' que es el campo en el modelo Sequelize.
        const newProduct = await Product.create({
            nombre: name, // Mapeo de 'name' (LLM arg) a 'nombre' (Sequelize field)
            price: price 
            // Las columnas 'descripcion' y 'stock' se llenan con sus valores por defecto ('' y 0).
        });
        
        return { 
            success: true, 
            message: `El producto '${newProduct.nombre}' fue creado exitosamente con un precio de ${newProduct.price}. Nuevo ID: ${newProduct.id}.` 
        };
    } catch (error) {
        console.error("Error al crear el producto en DB:", error.message);
        return { 
            success: false, 
            // Devolvemos el mensaje de error directo para que el LLM lo interprete
            message: `Error de base de datos: ${error.message}` 
        };
    }
};


// --- 3.3. Manejador Principal (Flujo de Dos Turnos) ---
export const postChat = async (req, res) => {
    const { message } = req.body;
    const token = process.env[TOKEN_ENV_VAR];

    if (!token) return res.status(500).json({ error: `${TOKEN_ENV_VAR} no configurada.` });
    if (!message || typeof message !== 'string') return res.status(400).json({ error: 'Se requiere un mensaje de texto válido.' });

    try {
        const client = ModelClient(ENDPOINT, new AzureKeyCredential(token));
        const conversationHistory = [
            { role: "system", content: "Eres un asistente de gestión de inventario útil. Si el usuario pide crear un producto, usa la herramienta 'create_new_product', de lo contrario, responde como un chat normal. Debes mantener tus respuestas amigables y concisas." },
            { role: "user", content: message }
        ];

        // --- TURNO 1: Decisión ---
        let response = await client.path("/chat/completions").post({
            body: {
                messages: conversationHistory,
                model: MODEL,
                tools: toolDefinitions 
            }
        });

        if (isUnexpected(response)) {
            // Manejo de errores de API
            const errorDetails = await response.json();
            console.error("Error inesperado en Turno 1:", errorDetails);
            return res.status(response.status).json({ error: 'Error del servicio LLM en el turno 1.' });
        }
        
        const firstChoice = response.body?.choices?.[0];
        
        // --- Interceptación y Ejecución de la Herramienta ---
        if (firstChoice?.message?.tool_calls?.length) {
            
            conversationHistory.push(firstChoice.message); 
            
            for (const toolCall of firstChoice.message.tool_calls) {
                if (toolCall.function.name === "create_new_product") {
                    
                    let toolResult;
                    try {
                        const args = JSON.parse(toolCall.function.arguments);
                        // 🔑 LLAMADA ASÍNCRONA REAL A LA BASE DE DATOS
                        toolResult = await createProductInDatabase(args.name, args.price); 
                        
                    } catch (e) {
                        toolResult = { success: false, message: `Error en el procesamiento de argumentos JSON: ${e.message}` };
                    }
                    
                    conversationHistory.push({
                        role: "tool",
                        tool_call_id: toolCall.id, 
                        name: toolCall.function.name,
                        content: JSON.stringify(toolResult) // Resultado de la acción DB
                    });
                }
            }
            
            // --- TURNO 2: Respuesta final del LLM ---
            response = await client.path("/chat/completions").post({
                body: {
                    messages: conversationHistory, // Incluye la llamada a la herramienta y el resultado de la DB
                    model: MODEL
                }
            });

            if (isUnexpected(response)) {
                const errorDetails = await response.json();
                console.error("Error inesperado en Turno 2:", errorDetails);
                return res.status(response.status).json({ error: 'Error del servicio LLM en el turno 2.' });
            }
        }
        
        // --- Retorno del Contenido Final ---
        const content = response.body?.choices?.[0]?.message?.content ?? 'No se recibió contenido de respuesta final.';
        return res.json({ reply: content });
    }
    catch (error) {
        console.error('Error interno en postChat:', error.message);
        return res.status(500).json({ error: 'Error interno del servidor.', details: error.message });
    }
};
