import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
// Asumiendo que environment.ts existe y tiene 'endpoint'
import { environment } from '../../environments/environment';

// Definimos el tipo de respuesta que esperamos del backend de Express
export interface BackendResponse {
  reply: string;
}

@Injectable({
  providedIn: 'root',
})
export class AiChatService {
  private chatUrl: string;

  // Asumiendo que el puerto del backend es 3000 o está en environment
  private readonly API_BASE = environment.endpoint || 'http://localhost:3000/';

  constructor(private http: HttpClient) {
    // Configura la URL del endpoint de chat
    this.chatUrl = `${this.API_BASE}api/chat`;
  }

  /**
   * Envía el mensaje del usuario al backend y espera la respuesta de texto.
   */
  sendPrompt(prompt: string): Observable<BackendResponse> {
    const body = { message: prompt };
    
    // El método POST solo espera el tipo { reply: string }
    return this.http.post<BackendResponse>(this.chatUrl, body);
  }
}
