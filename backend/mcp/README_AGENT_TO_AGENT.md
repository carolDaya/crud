# Agent-to-Agent (local) using bridge WebSocket

Este README explica cómo probar un flujo agent-to-agent local usando el bridge WebSocket incluido en `ws_mcp_bridge.js` y un agente runtime de ejemplo `agent_runtime.js`.

Requisitos
- Node.js (14+)

Pasos rápidos
1. Arrancar el bridge (desde la carpeta `backend`):

```powershell
node ./mcp/ws_mcp_bridge.js
```

Deberías ver: `Bridge WS listening on ws://localhost:9090`

2. Arrancar un agente runtime (puedes abrir otra terminal):

```powershell
# agent A
node ./mcp/agent_runtime.js web-A

# agent B
node ./mcp/agent_runtime.js web-B
```

3. Abrir la UI frontend en dos pestañas, registrar cada pestaña con `web-A` y `web-B` (o cualquier agentId), y enviar mensajes.

Comportamiento
- Cuando un agente recibe un `agent_message`, por defecto responde con un "echo" al remitente.
- Si configuras la variable de entorno `AZURE_INFERENCE_TOKEN` y envías un mensaje con `payload.topic = 'request_llm'` y `payload.body` con el prompt, el agente intentará llamar al LLM y regresar la respuesta.

Notas de producción
- Añadir autenticación al registro de agentes.
- Persistencia de mensajes offline (Redis o base de datos) si se requiere entrega garantizada.
- Usar WSS y validar tokens para seguridad.
