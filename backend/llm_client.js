// llm_client.js
import { Client as McpClient } from '@modelcontextprotocol/sdk/client/index.js';
import { WebSocketClientTransport } from '@modelcontextprotocol/sdk/client/ws.js';

// 🔹 Configura la URL del servidor MCP WebSocket
// Si tu servidor corre localmente en el puerto 8080, por ejemplo:
const transport = new WebSocketClientTransport("ws://localhost:8080");

// 🔹 Crear el cliente MCP
const mcpClient = new McpClient({ transport });

async function runMcpClient() {
  console.log("🛠️ Cliente MCP: Conectando al servidor...");

  try {
    // 🔹 Conectar al servidor
    await mcpClient.connect();
    console.log("✅ Conexión establecida con el servidor MCP.");

    // 🔹 Llamada 1: Crear producto
    const createCall = {
      toolName: "crear_producto",
      args: {
        nombre: "Teclado Mecánico RGB",
        descripcion: "Switches Blue, diseño compacto",
        price: 85.99,
        stock: 25,
      },
    };
    const createResult = await mcpClient.call(createCall);
    console.log("🎉 Crear producto:", createResult.content[0]?.text || createResult);

    // 🔹 Llamada 2: Listar productos
    const listCall = { toolName: "listar_productos", args: {} };
    const listResult = await mcpClient.call(listCall);
    console.log("📋 Lista de productos:", listResult.content[0]?.text || listResult);

  } catch (error) {
    console.error("❌ Error en el cliente MCP:", error);
  } finally {
    await mcpClient.close();
    console.log("🛑 Cliente MCP cerrado.");
  }
}

// 🔹 Ejecutar cliente
runMcpClient();
