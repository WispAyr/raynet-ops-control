// Server-Sent Events manager for multi-screen real-time updates

type SSEClient = {
    id: string;
    controller: ReadableStreamDefaultController;
    eventId: string;
};

class SSEManager {
    private clients: Map<string, SSEClient[]> = new Map();

    addClient(eventId: string, clientId: string, controller: ReadableStreamDefaultController): void {
        if (!this.clients.has(eventId)) {
            this.clients.set(eventId, []);
        }
        this.clients.get(eventId)!.push({ id: clientId, controller, eventId });
    }

    removeClient(eventId: string, clientId: string): void {
        const clients = this.clients.get(eventId);
        if (clients) {
            const idx = clients.findIndex(c => c.id === clientId);
            if (idx !== -1) clients.splice(idx, 1);
            if (clients.length === 0) this.clients.delete(eventId);
        }
    }

    broadcast(eventId: string, type: string, data: unknown): void {
        const clients = this.clients.get(eventId);
        if (!clients) return;

        const payload = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
        const encoder = new TextEncoder();

        for (const client of clients) {
            try {
                client.controller.enqueue(encoder.encode(payload));
            } catch {
                this.removeClient(eventId, client.id);
            }
        }
    }

    broadcastAll(type: string, data: unknown): void {
        for (const eventId of this.clients.keys()) {
            this.broadcast(eventId, type, data);
        }
    }

    getClientCount(eventId: string): number {
        return this.clients.get(eventId)?.length ?? 0;
    }
}

// Global singleton
const globalForSSE = globalThis as typeof globalThis & { sseManager?: SSEManager };
export const sseManager = globalForSSE.sseManager ?? new SSEManager();
globalForSSE.sseManager = sseManager;
