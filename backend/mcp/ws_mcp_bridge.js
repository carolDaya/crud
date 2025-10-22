import WebSocket, { WebSocketServer } from 'ws'; // Importa el cliente y el servidor WebSocket.
import { Client } from '@modelcontextprotocol/sdk/client/index.js'; // Importa el SDK del cliente del Model Context Protocol (MCP).

const MCP_SERVER_URL = 'ws://localhost:8080'; // URL del servidor MCP externo al que el bridge actuará como proxy.
const BRIDGE_PORT = 9090; // Puerto donde este servidor bridge escuchará las conexiones de los agentes.

// Mapa que almacena las conexiones WebSocket de los agentes: agentId -> clientSocket.
const agents = new Map();

// --- 2. Clase Adaptadora de Transporte para MCP (WsClientTransport) ---
// Adaptador necesario para que el cliente del SDK de MCP pueda usar un socket 'ws' estándar.
class WsClientTransport {
  // Inicializa con la conexión WebSocket a un servidor (ej. MCP_SERVER_URL).
  constructor(ws) { this.ws=ws; this.onmessage=this.onerror=this.onclose=undefined; }
  
  // Configura el listener de mensajes del socket para que invoque el callback 'onmessage' de MCP.
  async start() { this.ws.on('message', d=>{ if(this.onmessage) this.onmessage(JSON.parse(d)); }); }
  
  // Serializa y envía un mensaje JSON a través de la conexión.
  async send(msg) { this.ws.send(JSON.stringify(msg)); }
  
  // Cierra la conexión.
  async close() { this.ws.close(); }
}

// --- 3. Inicialización del Servidor Bridge WebSocket (WSS) ---
// Crea y arranca el servidor WebSocket en el puerto definido.
const wss = new WebSocketServer({ port: BRIDGE_PORT }, ()=>console.log(`Bridge WS listening on ws://localhost:${BRIDGE_PORT}`));

// --- 4. Manejo de Nuevas Conexiones de Agentes ---
// Evento que se dispara cuando un agente se conecta al bridge.
wss.on('connection', clientSocket => {
  // Por cada agente conectado, crea una conexión proxy al servidor MCP.
  const serverWs = new WebSocket(MCP_SERVER_URL);
  
  // Espera a que la conexión proxy con el servidor MCP esté abierta.
  serverWs.on('open', async ()=>{
    const transport = new WsClientTransport(serverWs); // Adapta el socket MCP para el SDK.
    const mcpClient = new Client({name:'bridge-client', version:'1.0.0'}, {}); // Inicializa el cliente MCP.
    await mcpClient.connect(transport); // Conecta el cliente MCP usando el transporte adaptado.

    // --- 5. Lógica de Mensajería y Enrutamiento ---
    // Listener principal para mensajes entrantes del agente conectado (clientSocket).
    clientSocket.on('message', async raw=>{
      let msg; 
      // Intenta parsear el mensaje. Retorna error si no es JSON válido.
      try { msg = JSON.parse(raw); } catch(e){ return clientSocket.send(JSON.stringify({type:'error',message:'JSON invalido'})); }

      // --- A. Registro de Agente (type: 'register') ---
      if (msg.type === 'register') {
        const agentId = msg.agentId;
        // Valida que el ID del agente esté presente.
        if (!agentId) return clientSocket.send(JSON.stringify({ type: 'error', message: 'register requiere agentId' }));
        
        clientSocket.agentId = agentId; // Almacena el ID en el objeto socket para futuras referencias.
        agents.set(agentId, clientSocket); // Registra el socket en el mapa global 'agents'.
        
        // Confirma el registro al agente.
        clientSocket.send(JSON.stringify({ type: 'presence', status: 'registered', agentId }));
        return;
      }

      // --- B. Mensaje Agente-a-Agente (type: 'agent_message') ---
      if (msg.type === 'agent_message') {
        try {
          const target = msg.to; // Destinatario del mensaje.
          
          if (!target) {
            // Si 'target' no está definido, realiza un Broadcast a todos los demás agentes.
            for (const [id, sock] of agents) {
              if (id !== clientSocket.agentId) { // No enviar al emisor.
                try { sock.send(JSON.stringify(msg)); } catch (e) {}
              }
            }
            // Confirma al emisor que el mensaje fue dispersado (broadcasted).
            clientSocket.send(JSON.stringify({ type: 'ack', id: msg.id, status: 'broadcasted' }));
            return;
          }

          // Si 'target' está definido, busca el socket específico.
          const targetSocket = agents.get(target);
          if (targetSocket) {
            targetSocket.send(JSON.stringify(msg)); // Entrega el mensaje al destinatario.
            clientSocket.send(JSON.stringify({ type: 'ack', id: msg.id, status: 'delivered' })); // Confirma entrega exitosa.
          } else {
            // El agente no está conectado.
            clientSocket.send(JSON.stringify({ type: 'ack', id: msg.id, status: 'offline' }));
          }
        } catch (e) {
          clientSocket.send(JSON.stringify({ type: 'error', message: e.message }));
        }
        return;
      }

      // --- C. Peticiones de Herramientas MCP (Proxy) ---
      // Si el mensaje no es de registro ni de comunicación agente-agente, se trata como una petición MCP.
      if(msg.type==='listTools'){
        // Llama al cliente MCP para obtener la lista de herramientas disponibles.
        const list = await mcpClient.listTools({});
        clientSocket.send(JSON.stringify({type:'toolsList',tools:list.tools})); // Devuelve la lista al agente.
      } else if(msg.type==='callTool'){
        try{
          // Llama a una herramienta MCP específica con los argumentos dados.
          const res = await mcpClient.callTool({name:msg.name,arguments:msg.args||{}});
          clientSocket.send(JSON.stringify({type:'result',id:msg.id,result:res})); // Devuelve el resultado de la ejecución.
        } catch(e){
          // Maneja errores durante la ejecución de la herramienta.
          clientSocket.send(JSON.stringify({type:'error',id:msg.id,message:e.message}));
        }
      } else {
        // Retorna un error si el tipo de mensaje no es reconocido.
        clientSocket.send(JSON.stringify({type:'error',message:'Tipo de mensaje desconocido'}));
      }
    });

    // --- 6. Cierre de Conexiones ---
    // Evento que se dispara cuando el agente se desconecta.
    clientSocket.on('close', ()=>{ 
      // Intenta cerrar las conexiones proxy al servidor MCP para liberar recursos.
      try{ mcpClient.close(); serverWs.close(); } catch(e){} 
      // Nota: Falta lógica para eliminar el agente del mapa 'agents' aquí, lo cual es crucial para la limpieza.
    });
  });
});