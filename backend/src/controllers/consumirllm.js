import dotenv from 'dotenv';
import ModelClient, { isUnexpected } from "@azure-rest/ai-inference";
import { AzureKeyCredential } from "@azure/core-auth";
// Cargar variables de entorno
dotenv.config();
// --- Configuración del Cliente de Azure AI Inference ---
// Ajusta estas variables para que coincidan con tu configuración real.
// En un entorno real, es buena práctica inicializar el cliente fuera del handler
// para reutilizarlo, pero lo inicializamos aquí para mantener el ejemplo autocontenido.
const ENDPOINT = "https://models.github.ai/inference"; // Reemplaza con tu endpoint real
const MODEL = "openai/gpt-4o-mini"; // Usamos un modelo más común como default, puedes cambiarlo
const TOKEN_ENV_VAR = "AZURE_INFERENCE_TOKEN"; // Nombre de la variable de entorno para el token
// -----------------------------------------------------
/**
 * Proxy de chat usando ModelClient de @azure-rest/ai-inference.
 * Espera body: { message: string }
 */
export const postChat = async (req, res) => {
    const { message } = req.body;
    const token = process.env[TOKEN_ENV_VAR];
    // 1. Validación de Token
    if (!token) {
        return res.status(500).json({ error: `${TOKEN_ENV_VAR} no configurada en el servidor.` });
    }
    // 2. Validación del Mensaje
    if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: 'Se requiere un mensaje de texto válido (`message: string`) en el body.' });
    }
    try {
        // Inicializar el cliente (usando AzureKeyCredential con el token/key)
        const client = ModelClient(ENDPOINT, new AzureKeyCredential(token));
        // 3. Llamada a la API de Chat Completions
        const response = await client.path("/chat/completions").post({
            body: {
                messages: [
                    // Puedes incluir un mensaje de sistema para definir el comportamiento del asistente
                    { role: "system", content: "You are a helpful and concise assistant." },
                    { role: "user", content: message }
                ],
                model: MODEL,
                max_tokens: 800 // Limitar tokens para evitar respuestas demasiado largas
            }
        });
        // 4. Manejo de Errores (Respuesta Inesperada)
        if (isUnexpected(response)) {
            // El cliente de Azure usa un patrón de error específico que se captura aquí.
            console.error('LLM Error (Azure SDK):', response.status, response.body.error);
            return res.status(502).json({
                error: 'Error desde el proveedor LLM',
                details: response.body.error // Objeto de error de la API
            });
        }
        // 5. Extracción y Retorno del Contenido
        // Estructura esperada es response.body.choices[0].message.content
        const content = response.body?.choices?.[0]?.message?.content ?? JSON.stringify(response.body);
        return res.json({ reply: content });
    }
    catch (error) {
        // 6. Manejo de Errores Internos (ej. problemas de red, inicialización del cliente)
        const err = error;
        console.error('Error en postChat:', err.message, err.stack);
        return res.status(500).json({ error: 'Error interno al comunicarse con el LLM', details: err.message });
    }
};
//# sourceMappingURL=chat.js.map