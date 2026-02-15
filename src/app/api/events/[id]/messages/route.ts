import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';
import { sseManager } from '@/lib/sse';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const db = getDb();
    const messages = db.prepare('SELECT * FROM messages WHERE event_id = ? ORDER BY created_at DESC LIMIT 200').all(id);
    return NextResponse.json(messages);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const body = await req.json();
    const db = getDb();
    const msgId = uuidv4();

    db.prepare(`
    INSERT INTO messages (id, event_id, from_callsign, to_callsign, channel, content, priority, msg_type)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
        msgId, id,
        body.from_callsign || 'CONTROL',
        body.to_callsign || 'ALL',
        body.channel || 'NET',
        body.content || '',
        body.priority || 'routine',
        body.msg_type || 'voice',
    );

    const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(msgId);

    // Broadcast to all SSE clients listening to this event
    sseManager.broadcast(id, 'message', message);

    return NextResponse.json(message, { status: 201 });
}
