/*
  agent_runtime.js
  - Conecta al bridge WebSocket (ws://localhost:9090)
  - Se registra con un agentId pasado por env AGENT_ID o argumento
  - Escucha mensajes {type: 'agent_message', from, to, payload}
  - Por defecto responde con un "echo" simple a quien lo envió
*/

// --- 1. Importaciones y Configuración de Entorno ---
import WebSocket from 'ws'; // Cliente WebSocket para la comunicación con el bridge.
import dotenv from 'dotenv'; // Para cargar variables de entorno desde un archivo .env.
import fetch from 'node-fetch'; // Para realizar peticiones HTTP (necesarias para la API del LLM).

dotenv.config(); // Carga las variables de entorno definidas en el archivo .env.

// --- 2. Definición de Variables de Configuración ---
// Define la URL del bridge. Prioriza la variable de entorno o usa un valor por defecto.
const BRIDGE_URL = process.env.BRIDGE_URL || 'ws://localhost:9090'; 
// Define el ID del agente. Prioriza ENV, luego argumento de CLI, o genera uno aleatorio.
const AGENT_ID = process.env.AGENT_ID || process.argv[2] || `agent-${Math.random().toString(36).slice(2,8)}`;
// Bandera booleana: true si el token de inferencia existe, lo que habilita la funcionalidad LLM.
const USE_LLM = !!process.env.AZURE_INFERENCE_TOKEN; 

// Mensaje de inicio para confirmar la identidad del agente y el estado del LLM.
console.log(`Agent runtime starting as ${AGENT_ID}, connecting to ${BRIDGE_URL} (LLM ${USE_LLM? 'enabled': 'disabled'})`);

// --- 3. Conexión WebSocket y Registro ---
const ws = new WebSocket(BRIDGE_URL); // Crea la instancia de conexión al bridge.

// Evento que se dispara cuando la conexión WebSocket se establece correctamente.
ws.on('open', () => {
  console.log('Connected to bridge, registering...');
  // Envía un mensaje de tipo 'register' con el AGENT_ID para identificarse ante el bridge.
  ws.send(JSON.stringify({ type: 'register', agentId: AGENT_ID }));
});

// --- 4. Manejo de Mensajes Entrantes ---
// Evento que se dispara al recibir cualquier mensaje del bridge. Es asíncrono para permitir la llamada LLM.
ws.on('message', async (raw) => {
  let msg;
  // Intenta parsear el mensaje crudo (raw) a un objeto JSON.
  try { msg = JSON.parse(raw); } catch(e) { console.warn('Invalid JSON', e); return; }

  // Maneja mensajes de presencia (estado de otros agentes) del bridge.
  if (msg.type === 'presence') {
    console.log('(bridge) presence:', msg);
    return;
  }

  // Lógica principal: manejo de mensajes dirigidos específicamente a este agente.
  if (msg.type === 'agent_message') {
    console.log('Received agent_message:', msg);
    const from = msg.from; // El ID del agente que envió el mensaje.
    const payload = msg.payload; // El contenido real del mensaje.

    // Comprueba si debe activar la lógica LLM:
    // 1. USE_LLM es true.
    // 2. El topic del payload es 'request_llm'.
    // 3. El body del payload es una cadena (el prompt).
    if (USE_LLM && payload?.topic === 'request_llm' && typeof payload.body === 'string') {
      try {
        const replyText = await callLLM(payload.body); // Llama a la función LLM con el prompt.
        const reply = {
          id: Math.random().toString(36).slice(2),
          type: 'agent_message',
          from: AGENT_ID,
          to: from, // Responde al remitente original.
          timestamp: new Date().toISOString(),
          payload: { topic: 'response', body: replyText } // Envía la respuesta del LLM.
        };
        ws.send(JSON.stringify(reply));
        return; // Termina la función aquí para evitar la respuesta 'echo' por defecto.
      } catch (e) {
        console.error('LLM error:', e.message || e);
        // Si el LLM falla, el código continúa hacia el 'echo' por defecto.
      }
    }

    // Respuesta por defecto: replica el payload original como una respuesta 'echo'.
    const reply = {
      id: Math.random().toString(36).slice(2),
      type: 'agent_message',
      from: AGENT_ID,
      to: from,
      timestamp: new Date().toISOString(),
      payload: { topic: 'echo', body: payload } // El 'body' contiene el 'payload' recibido.
    };

    ws.send(JSON.stringify(reply));
  }

  // Maneja mensajes de reconocimiento (Acknowledgement) del bridge.
  if (msg.type === 'ack') {
    console.log('(ack)', msg);
  }

  // Maneja mensajes de error del bridge.
  if (msg.type === 'error') {
    console.error('(bridge error)', msg);
  }
});

// --- 5. Manejo de Eventos de Conexión ---
ws.on('close', () => console.log('Bridge connection closed')); // Se dispara cuando la conexión se cierra.
ws.on('error', (err) => console.error('WS error', err)); // Se dispara ante errores de conexión.

// --- 6. Función de Inferencia del LLM (HTTP) ---
async function callLLM(prompt) {
  // Configuración para la API de inferencia.
  const token = process.env.AZURE_INFERENCE_TOKEN;
  const endpoint = process.env.AZURE_INFERENCE_ENDPOINT || 'https://models.github.ai/inference';
  const model = process.env.AZURE_INFERENCE_MODEL || 'openai/gpt-4o-mini';

  // Verifica que el token sea válido antes de intentar la llamada.
  if (!token) throw new Error('No AZURE_INFERENCE_TOKEN');

  const url = `${endpoint}/chat/completions`; // URL específica para el chat completion.
  const body = {
    model,
    messages: [
      // Rol de sistema para guiar la respuesta del modelo.
      { role: 'system', content: 'Eres un agente que responde preguntas breves.' }, 
      // El prompt (la pregunta) del usuario.
      { role: 'user', content: prompt } 
    ]
  };

  // Realiza la petición POST a la API del LLM.
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify(body)
  });
  
  // Lanza un error si la respuesta HTTP no fue exitosa (código 2xx).
  if (!res.ok) throw new Error(`LLM status ${res.status}`);
  
  const json = await res.json();
  
  // Devuelve el contenido del mensaje del modelo, o el JSON completo si no lo encuentra.
  return (json?.choices?.[0]?.message?.content) || JSON.stringify(json);
}