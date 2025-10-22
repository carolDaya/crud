import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AiChatService, BackendResponse } from '../../services/ai-chat.service'; 
import { HttpErrorResponse } from '@angular/common/http';
import { McpWsService } from '../../services/mcp-ws.service';

// Definición simple para el mensaje en el chat
interface ChatMessage {
  text: string;
  sender: 'user' | 'agent';
}

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="chat-container">
      <h2 class="text-xl font-bold p-3 bg-gray-100 border-b">🤖 Asistente de Conversación</h2>
      
      <!-- Contenedor de Mensajes -->
      <div class="messages" #messagesContainer>
        <div *ngFor="let msg of messages" class="message-row flex mb-2" [ngClass]="msg.sender">
          <div class="message-bubble p-3 rounded-xl max-w-xs md:max-w-md">
            <!-- Etiqueta opcional para distinguir roles -->
            <span class="sender-label font-semibold text-xs opacity-80 block mb-1">
                {{ msg.sender === 'user' ? 'Tú' : 'Agente' }}
            </span>
            <p class="whitespace-pre-wrap">{{ msg.text }}</p>
          </div>
        </div>
        <!-- Indicador de carga -->
        <div *ngIf="isLoading" class="agent message-row flex mb-2">
            <div class="message-bubble p-3 rounded-xl bg-gray-200 text-gray-700">
                <p>Escribiendo respuesta...</p>
            </div>
        </div>
      </div>
      
      <!-- Área de Input -->
      <div class="input-area flex p-3 border-t">
        <!-- Agent registration / target selection -->
        <input
          class="w-40 p-2 border rounded-l-md mr-2"
          placeholder="Tu agentId (p.ej. web-A)"
          [(ngModel)]="localAgentId"
        />
        <button class="px-3 py-2 mr-2 bg-green-600 text-white rounded" (click)="registerAgent()">Registrar</button>

        <input
          class="w-40 p-2 border rounded-l-md mr-2"
          placeholder="Enviar a (agentId) o vacío para broadcast"
          [(ngModel)]="targetAgentId"
        />

        <input 
          class="flex-grow p-2 border rounded-l-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          [(ngModel)]="userInput" 
          (keyup.enter)="sendMessage()" 
          placeholder="Escribe un mensaje aquí..."
          [disabled]="isLoading"
        />
        <button 
          class="px-4 py-2 bg-blue-600 text-white font-semibold rounded-r-md hover:bg-blue-700 disabled:opacity-50"
          (click)="sendMessage()" 
          [disabled]="!userInput.trim() || isLoading">
          {{ isLoading ? '...' : 'Enviar' }}
        </button>
        <button class="ml-2 px-3 py-2 bg-indigo-600 text-white rounded" (click)="sendAgentMessage()" [disabled]="!localAgentId">Enviar a agente</button>
      </div>
    </div>
  `,
  styles: [`
    /* Estilos base utilizando Tailwind-like classes para mejor estética */
    .chat-container {
      display: flex;
      flex-direction: column;
      height: 100%; /* Ocupa la altura completa de su contenedor (app-chat) */
      background-color: white;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
      overflow: hidden;
    }
    .messages {
      flex-grow: 1;
      overflow-y: auto;
      padding: 15px;
      background-color: #f7f7f7;
    }
    
    /* Layout de filas */
    .message-row.user { justify-content: flex-end; }
    .message-row.agent { justify-content: flex-start; }

    /* Burbujas de mensaje */
    .message-bubble {
      /* Estilos para burbujas */
      font-size: 0.95rem;
    }

    .user .message-bubble { 
      background-color: #007bff; 
      color: white; 
      border-bottom-right-radius: 4px; /* Un poco de corte para el último borde */
    }
    .agent .message-bubble { 
      background-color: #e2e2e2; 
      color: #333; 
      border-bottom-left-radius: 4px;
    }

    /* Etiqueta del remitente */
    .sender-label {
        font-size: 0.75rem;
        margin-bottom: 0px;
    }
    .user .sender-label {
        text-align: right;
    }
    .agent .sender-label {
        text-align: left;
        color: #007bff;
    }
  `]
})
export class ChatComponent implements OnInit {
  messages: ChatMessage[] = [];
  userInput: string = '';
  isLoading: boolean = false;
  localAgentId: string = '';
  targetAgentId: string = '';

  constructor(private chatService: AiChatService, private mcp: McpWsService) {}

  ngOnInit() {
    this.messages.push({
      text: '¡Hola! Soy un asistente simple. Pregúntame algo.',
      sender: 'agent',
    });
    // Try to connect to MCP bridge (optional)
    try { this.mcp.connect(); } catch (e) { console.warn('MCP bridge not available:', e); }

    // Subscribe to incoming MCP messages (agent-to-agent, acks, presence...)
    this.mcp.incoming$.subscribe((msg: any) => {
      if (!msg) return;
      if (msg.type === 'presence') {
        this.addAgentMessage(`(bridge) Registered as ${msg.agentId}`);
        return;
      }
      if (msg.type === 'agent_message') {
        const from = msg.from || 'agent';
        const body = typeof msg.payload === 'string' ? msg.payload : JSON.stringify(msg.payload);
        this.messages.push({ text: `From ${from}: ${body}`, sender: 'agent' });
        return;
      }
      if (msg.type === 'ack') {
        this.addAgentMessage(`(ack) ${msg.id}: ${msg.status}`);
        return;
      }
      // Default: show raw
      this.addAgentMessage(JSON.stringify(msg));
    });
  }

  sendMessage(): void {
    const prompt = this.userInput.trim();
    if (!prompt) return;

    this.messages.push({ text: prompt, sender: 'user' });
    this.userInput = '';
    this.isLoading = true;

    const lower = prompt.toLowerCase();

    // === Detectar comandos MCP ===
    const isListCommand = /\b(listar|mostrar)\b/.test(lower);
    const isCreateCommand = /\b(crear|agregar|añadir)\b/.test(lower);

    if (this.mcp && (isListCommand || isCreateCommand)) {
      if (isListCommand) {
        // Listar productos
        this.mcp.callTool('listar_productos', {})
          .then((res: any) => this.handleMcpResponse(res))
          .catch((err) => this.handleMcpError(err));
      } else if (isCreateCommand) {
        // Crear producto: extraer nombre del prompt
        // Ej: "crear producto Manzana"
        const nombreMatch = prompt.match(/crear|agregar|añadir\s+(.+)/i);
        const nombre = nombreMatch?.[1]?.trim() || 'Producto desde chat';
        const args = { nombre, descripcion: '', price: 1.0, stock: 1 };

        this.mcp.callTool('crear_producto', args)
          .then((res: any) => this.handleMcpResponse(res))
          .catch((err) => this.handleMcpError(err));
      }
      return; // No ir al LLM si era comando MCP
    }

    // === Comando por default: LLM ===
    this.chatService.sendPrompt(prompt).subscribe({
      next: (response: BackendResponse) => {
        this.addAgentMessage(response.reply || 'Error: El agente no devolvió respuesta.');
        this.isLoading = false;
        this.scrollToBottom();
      },
      error: (err: HttpErrorResponse) => {
        this.addAgentMessage(`❌ Error al conectar con el servidor: ${err.message}.`);
        this.isLoading = false;
        this.scrollToBottom();
      }
    });
}

  // Enviar un mensaje agent-to-agent usando el bridge
  sendAgentMessage(): void {
    if (!this.localAgentId) {
      this.addAgentMessage('Debes registrar primero tu agentId.');
      return;
    }
    const payload = { text: this.userInput || 'Mensaje de prueba desde agent' };
    try {
      const id = this.mcp.sendAgentMessage(this.targetAgentId || null, payload);
      this.addAgentMessage(`(sent) id=${id} -> ${this.targetAgentId || 'broadcast'}`);
      this.userInput = '';
    } catch (e: any) {
      this.addAgentMessage('Error al enviar mensaje agent: ' + (e?.message || e));
    }
  }

  registerAgent(): void {
    if (!this.localAgentId) return this.addAgentMessage('Introduce un agentId válido.');
    try {
      this.mcp.registerAgent(this.localAgentId);
      this.addAgentMessage(`Registrando como ${this.localAgentId}...`);
    } catch (e: any) {
      this.addAgentMessage('Error registro: ' + (e?.message || e));
    }
  }

// === Helpers ===
private handleMcpResponse(res: any) {
  const text = typeof res === 'object' ? JSON.stringify(res, null, 2) : String(res);
  this.addAgentMessage(text);
  this.isLoading = false;
  this.scrollToBottom();
}

private handleMcpError(err: any) {
  this.addAgentMessage('Error MCP: ' + (err?.message ?? err));
  this.isLoading = false;
  this.scrollToBottom();
}

private addAgentMessage(text: string) {
  this.messages.push({ text, sender: 'agent' });
}

private scrollToBottom(): void {
  setTimeout(() => {
    const messagesContainer = document.querySelector('.messages');
    if (messagesContainer) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
  }, 0);
}

}
