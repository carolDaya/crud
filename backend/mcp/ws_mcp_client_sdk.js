import WebSocket from 'ws'; // Importa la librería 'ws' para manejar conexiones WebSocket.
import readline from 'readline'; // Importa 'readline' para manejar la entrada y salida de la consola.
import { Client } from '@modelcontextprotocol/sdk/client/index.js'; // Importa la clase Client del SDK de MCP.

const MCP_URL = 'ws://localhost:8080'; // URL del servidor MCP al que se intentará conectar.
// Configura la interfaz de lectura de línea para interactuar con el usuario.
const rl = readline.createInterface({ 
    input: process.stdin, 
    output: process.stdout 
});

/**
 * @function question
 * @param {string} q La pregunta a mostrar al usuario.
 * @returns {Promise<string>} Una promesa que se resuelve con la respuesta del usuario (limpia de espacios).
 * Envuelve rl.question en una promesa para usarla con async/await.
 */
function question(q) { 
    return new Promise(res => rl.question(q, a => res(a.trim()))); 
}

/**
 * @class WsTransportClient
 * Implementa la interfaz de transporte requerida por el SDK de MCP, usando WebSockets.
 * Esto aísla la lógica de conexión del cliente MCP.
 */
class WsTransportClient {
    /**
     * @param {WebSocket} ws La instancia de WebSocket conectada.
     */
    constructor(ws) { 
        this.ws = ws; 
        // Propiedades que el cliente MCP usará para manejar eventos
        this.onmessage = undefined; 
        this.onerror = undefined; 
        this.onclose = undefined; 
    }

    /**
     * Configura los oyentes de eventos de WebSocket para mapearlos a los callbacks internos del transporte.
     */
    async start() {
        // Cuando llega un mensaje, lo parseamos de JSON y llamamos a onmessage (usado por el cliente MCP).
        this.ws.on('message', data => { 
            if(this.onmessage) this.onmessage(JSON.parse(data)); 
        });
        // Cuando la conexión se cierra, llamamos a onclose.
        this.ws.on('close', () => { 
            if(this.onclose) this.onclose(); 
        });
    }

    /**
     * Envía un mensaje a través del WebSocket.
     * @param {Object} msg El mensaje a enviar (será serializado a JSON).
     */
    async send(msg) { 
        this.ws.send(JSON.stringify(msg)); 
    }

    /**
     * Cierra la conexión WebSocket.
     */
    async close() { 
        this.ws.close(); 
    }
}

/**
 * @async
 * @function main
 * Función principal que orquesta la conexión y la interacción del usuario.
 */
async function main() {
    // 1. Crear una nueva instancia de WebSocket para conectar al servidor MCP.
    const ws = new WebSocket(MCP_URL);

    // 2. Esperar a que la conexión WebSocket se abra.
    ws.on('open', async () => {
        // 3. Crear el transporte usando la conexión WebSocket.
        const transport = new WsTransportClient(ws);
        
        // 4. Crear la instancia del cliente MCP, proporcionando detalles del cliente.
        const client = new Client({ name:'client', version:'1.0.0' }, {});
        
        // 5. Conectar el cliente MCP usando el transporte. Esto inicia la comunicación MCP.
        await client.connect(transport);

        console.log('Conectado al MCP Server');

        // 6. Bucle principal para manejar la interacción con el usuario.
        while(true){
            // Solicitar un comando al usuario.
            const input = await question('> '); 
            
            // Comando para salir del programa.
            if(input.toLowerCase()==='salir') {
                rl.close(); // Cerrar la interfaz readline
                process.exit(0); // Salir del proceso
            }

            // --- Lógica para el comando 'crear' ---
            if(input.toLowerCase().includes('crear')){
                console.log('--- Creando Producto ---');
                // Solicitar los detalles del nuevo producto.
                const nombre = await question('Nombre: ');
                const priceStr = await question('Precio: ');
                // Parseamos el precio a número flotante.
                const price = parseFloat(priceStr); 
                const descripcion = await question('Descripción (opcional): ');
                const stockStr = await question('Stock (opcional): ');
                // Si se proporcionó stock, lo parseamos a entero, sino es 0.
                const stock = stockStr ? parseInt(stockStr,10) : 0; 

                // Llama a la herramienta 'crear_producto' en el servidor MCP con los argumentos proporcionados.
                const res = await client.callTool({ 
                    name:'crear_producto', 
                    arguments:{nombre, descripcion, price, stock} 
                });
                console.log(res); // Muestra la respuesta del servidor.
            
            // --- Lógica para el comando 'listar' ---
            } else if(input.toLowerCase().includes('listar')){
                console.log('--- Listando Productos ---');
                // Llama a la herramienta 'listar_productos' sin argumentos.
                const res = await client.callTool({ 
                    name:'listar_productos', 
                    arguments:{} 
                });
                console.log(res); // Muestra la lista de productos (o el resultado de la llamada).
            
            // --- Comando no reconocido ---
            } else {
                console.log('Comando no reconocido. Pruebe "crear" o "listar", o "salir" para terminar.');
            }
        }
    });

    // Manejo básico de error de conexión inicial.
    ws.on('error', (err) => {
        console.error('Error de conexión WebSocket:', err.message);
        rl.close();
        process.exit(1);
    });
}

main();