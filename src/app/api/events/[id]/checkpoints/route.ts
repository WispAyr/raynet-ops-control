import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const db = getDb();
    const checkpoints = db.prepare('SELECT * FROM checkpoints WHERE event_id = ? ORDER BY name').all(id);
    return NextResponse.json(checkpoints);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const body = await req.json();
    const db = getDb();
    const cpId = uuidv4();

    db.prepare(`INSERT INTO checkpoints (id, event_id, name, lat, lng, description) VALUES (?, ?, ?, ?, ?, ?)`)
        .run(cpId, id, body.name || 'Checkpoint', body.lat || null, body.lng || null, body.description || '');

    const cp = db.prepare('SELECT * FROM checkpoints WHERE id = ?').get(cpId);
    return NextResponse.json(cp, { status: 201 });
}
