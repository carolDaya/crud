import { Injectable } from '@angular/core';
import { Subject, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class McpWsService {
  private ws: WebSocket | null = null;
  private callbacks = new Map<string, (msg:any)=>void>();
  private incomingSubject = new Subject<any>();
  public incoming$: Observable<any> = this.incomingSubject.asObservable();
  public agentId: string | null = null;

  connect(url = 'ws://localhost:9090') {
    if (this.ws) return;
    this.ws = new WebSocket(url);
    this.ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        const id = msg.id;
        if (id && this.callbacks.has(id)) {
          const cb = this.callbacks.get(id)!;
          cb(msg);
          this.callbacks.delete(id);
        } else {
          // Propagar mensajes no correlacionados (p.ej. agent_message, presence, acks)
          this.incomingSubject.next(msg);
        }
      } catch (e) { console.error('Invalid bridge message', e); }
    };
    this.ws.onclose = () => { this.ws = null; };
    this.ws.onerror = (err) => console.error('Bridge WS error', err);
  }

  listTools(): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.ws) { return reject(new Error('Not connected to bridge')); }
      const id = cryptoRandomId();
      this.callbacks.set(id, (msg)=>resolve(msg));
      this.ws!.send(JSON.stringify({ type: 'listTools', id }));
      setTimeout(()=>{ if (this.callbacks.has(id)) { this.callbacks.delete(id); reject(new Error('Timeout')); } }, 5000);
    });
  }

  callTool(name: string, args: any): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.ws) return reject(new Error('Not connected to bridge'));
      const id = cryptoRandomId();
      this.callbacks.set(id, (msg)=>{
        if (msg.type === 'result') resolve(msg.result);
        else reject(new Error(msg.message || 'Error'));
      });
      this.ws!.send(JSON.stringify({ type: 'callTool', id, name, args }));
      setTimeout(()=>{ if (this.callbacks.has(id)) { this.callbacks.delete(id); reject(new Error('Timeout')); } }, 10000);
    });
  }

  // Register this client as an agent with the bridge
  registerAgent(agentId: string) {
    if (!this.ws) throw new Error('Not connected to bridge');
    this.agentId = agentId;
    this.ws.send(JSON.stringify({ type: 'register', agentId }));
  }

  // Send an agent-to-agent message via the bridge
  sendAgentMessage(to: string | null, payload: any): string {
    if (!this.ws) throw new Error('Not connected to bridge');
    const id = cryptoRandomId();
    const msg: any = {
      id,
      type: 'agent_message',
      from: this.agentId,
      to,
      timestamp: new Date().toISOString(),
      payload
    };
    this.ws.send(JSON.stringify(msg));
    return id;
  }
}

function cryptoRandomId() {
  // Simple random id for this demo
  return Math.random().toString(36).slice(2);
}
