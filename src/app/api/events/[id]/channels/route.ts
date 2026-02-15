import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const db = getDb();
    const channels = db.prepare('SELECT * FROM channels WHERE event_id = ? ORDER BY created_at ASC').all(id);
    return NextResponse.json(channels);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const body = await req.json();
    const db = getDb();
    const chId = uuidv4();

    db.prepare(`
    INSERT INTO channels (id, event_id, name, frequency, mode, stakeholder, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(chId, id, body.name, body.frequency || '', body.mode || '', body.stakeholder || '', body.notes || '');

    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(chId);
    return NextResponse.json(channel, { status: 201 });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const { channel_id } = await req.json();
    const db = getDb();
    db.prepare('DELETE FROM channels WHERE id = ? AND event_id = ?').run(channel_id, id);
    return NextResponse.json({ ok: true });
}
