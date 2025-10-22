
  /*
  ws_mcp_server_sdk.js

  MCP server using @modelcontextprotocol/sdk over WebSocket.
  - Exposes two tools: crear_producto and listar_productos
  - Uses an in-memory store for products (demo/testing)
  - Implements a small WebSocket transport adapter that satisfies the SDK Protocol transport API

  Run: node ws_mcp_server_sdk.js
  */

import { WebSocketServer } from 'ws'; // Crear un servidor WebSocket.
import { z } from 'zod'; // valida esquemas de entrada (inputSchema de las tools).
import path from 'path'; // Módulo para manejar rutas de archivos.
import { fileURLToPath, pathToFileURL } from 'url'; // construir la ruta al módulo del SDK
import Product from '../src/models/product.js'; // modelo Product de Sequelize 

// --- Carga dinámica del SDK de MCP ---
// Asegurar que la importación funciona correctamente en entornos Node.js con módulos ES.
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  // Determina la ruta al módulo McpServer dentro del SDK instalado.
  const sdkMcpPath = path.join(__dirname, '..', 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm', 'server', 'mcp.js');
  // Carga el módulo McpServer de forma dinámica.
  const { McpServer } = await import(pathToFileURL(sdkMcpPath).href);

  const PORT = 8080; // Puerto en el que escuchará el servidor WebSocket.

  // Use Sequelize Product model for persistence (table: productos)

  /**
   * @class WsTransport
   * Adaptador de transporte de WebSocket que cumple con la interfaz de transporte
   * requerida por McpServer. Permite que el servidor MCP se comunique a través de WebSockets.
   */
  class WsTransport {
  constructor(ws) {
    this.ws = ws; // La instancia del WebSocket conectado.
    // Callbacks asignados por el Protocolo después de connect()
    this.onmessage = undefined; // Función para manejar mensajes entrantes de MCP.
    this.onerror = undefined; // Función para manejar errores.
    this.onclose = undefined; // Función para manejar el cierre de la conexión.
    this.sessionId = undefined; // Identificador de sesión (opcional, pero parte de la interfaz).
  }

  /**
    * Configura los listeners de eventos de WebSocket y los mapea a los callbacks de MCP.
    */
  async start() {
    // Maneja los datos de WebSocket, los parsea a JSON y los pasa al protocolo.
    this.ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      // Pasa el mensaje al Protocolo MCP.
      if (this.onmessage) this.onmessage(msg, { requestInfo: {} });
    } catch (err) {
      // Manejo de errores de parseo o del protocolo.
      if (this.onerror) this.onerror(err);
    }
    });
    // Llama al callback onclose del protocolo cuando el WebSocket se cierra.
    this.ws.on('close', () => { if (this.onclose) this.onclose(); });
    // Llama al callback onerror del protocolo en caso de errores de WebSocket.
    this.ws.on('error', (err) => { if (this.onerror) this.onerror(err); });
  }

  /**
    * Envía un mensaje del protocolo MCP a través del WebSocket.
    * @param {Object} message El mensaje MCP a serializar y enviar.
    */
  async send(message, _extra) {
    return new Promise((resolve, reject) => {
    try {
      const json = JSON.stringify(message);
      // Envía el mensaje y resuelve/rechaza la promesa según el resultado.
      this.ws.send(json, (err) => err ? reject(err) : resolve());
    } catch (e) {
      reject(e);
    }
    });
  }

  /**
    * Cierra la conexión WebSocket.
    */
  async close() {
    try { this.ws.close(); } catch (e) { /* ignorar errores al cerrar */ }
  }
  }

  // ----------------------------------------------------
  // --- Configuración del Servidor MCP y Herramientas ---
  // ----------------------------------------------------

  // Crea la instancia principal del servidor MCP.
  const mcp = new McpServer({ name: 'ws-mcp-server', version: '1.0.0' }, {});

  // --- Herramienta: crear_producto ---
  mcp.registerTool('crear_producto', {
  title: 'Crear Producto',
  description: 'Crea un producto con nombre, descripcion opcional, price y stock opcional',
  // Define el esquema de entrada usando Zod para validación automática.
  inputSchema: {
    nombre: z.string(),
    descripcion: z.string().optional(),
    price: z.number(),
    stock: z.number().optional()
  }
  }, async (args) => { // Función de ejecución de la herramienta (el "Handler").
  try {
    // Usa Sequelize para crear un nuevo registro en la base de datos.
    const created = await Product.create({
    nombre: args.nombre,
    descripcion: args.descripcion || '',
    price: args.price,
    stock: args.stock ?? 0 // Usa 0 si stock es nulo/indefinido.
    });
    // Convierte la instancia de Sequelize a un objeto plano para el resultado de MCP.
    const createdObj = created.get ? created.get({ plain: true }) : created;
    
    // Devuelve el resultado en el formato de respuesta de la herramienta MCP.
    return {
    content: [{ type: 'text', text: `Producto creado: ${createdObj.nombre} (id:${createdObj.id ?? createdObj.dataValues?.id ?? 'N/A'})` }],
    structuredContent: createdObj // Objeto de datos estructurados para el cliente/modelo.
    };
  } catch (err) {
    console.error('Error creating product in DB:', err);
    // Lanza un error para notificar al cliente MCP sobre la falla.
    throw new Error('DB error: ' + (err?.message ?? String(err)));
  }
  });

  // --- Herramienta: listar_productos ---
  mcp.registerTool('listar_productos', {
  title: 'Listar Productos',
  description: 'Devuelve la lista de productos',
  inputSchema: {} // No necesita argumentos.
  }, async () => { // Función de ejecución.
  try {
    // Usa Sequelize para encontrar todos los productos.
    const rows = await Product.findAll();
    // Mapea las instancias de Sequelize a objetos planos.
    const plain = rows.map(r => (r.get ? r.get({ plain: true }) : r));
    
    // Devuelve la lista en formato de texto (JSON formateado) y como structuredContent.
    return { 
    content: [{ type: 'text', text: JSON.stringify(plain, null, 2) }], 
    structuredContent: plain 
    };
  } catch (err) {
    console.error('Error listing products from DB:', err);
    throw new Error('DB error: ' + (err?.message ?? String(err)));
  }
  });

  // ----------------------------------------------------
  // --- Inicio del Servidor WebSocket ---
  // ----------------------------------------------------

  // Crea y levanta el servidor WebSocket en el puerto definido.
  const wss = new WebSocketServer({ port: PORT }, () => console.log(`SDK MCP WebSocket server listening on ws://localhost:${PORT}`));

  // Maneja las nuevas conexiones de clientes WebSocket.
  wss.on('connection', async (ws) => {
  console.log('Client connected (SDK server)');
  const transport = new WsTransport(ws); // Crea un nuevo transporte para esta conexión.
  try {
    // Conecta el servidor MCP al transporte, iniciando la sesión del protocolo.
    await mcp.connect(transport);
    console.log('MCP session initialized with client');
  } catch (err) {
    console.error('Failed to connect MCP server to transport:', err);
    transport.close(); // Cierra la conexión si falla la inicialización de MCP.
  }

  ws.on('close', () => console.log('Client disconnected')); // Mensaje al desconectar el cliente.
  });

  // Maneja errores generales del servidor WebSocket.
  wss.on('error', (err) => console.error('WebSocket Server error:', err));