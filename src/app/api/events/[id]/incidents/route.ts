import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';
import { sseManager } from '@/lib/sse';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const db = getDb();
    const incidents = db.prepare('SELECT * FROM incidents WHERE event_id = ? ORDER BY created_at DESC').all(id);
    return NextResponse.json(incidents);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const body = await req.json();
    const db = getDb();
    const incId = uuidv4();

    db.prepare(`
    INSERT INTO incidents (id, event_id, title, description, priority, status, reported_by, assigned_to)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
        incId, id,
        body.title || 'Untitled Incident',
        body.description || '',
        body.priority || 'medium',
        body.status || 'open',
        body.reported_by || '',
        body.assigned_to || '',
    );

    const incident = db.prepare('SELECT * FROM incidents WHERE id = ?').get(incId);
    sseManager.broadcast(id, 'incident', incident);
    return NextResponse.json(incident, { status: 201 });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const body = await req.json();
    const db = getDb();

    if (!body.incident_id) {
        return NextResponse.json({ error: 'incident_id required' }, { status: 400 });
    }

    const fields: string[] = [];
    const values: unknown[] = [];

    for (const [key, value] of Object.entries(body)) {
        if (['title', 'description', 'priority', 'status', 'assigned_to'].includes(key)) {
            fields.push(`${key} = ?`);
            values.push(value);
        }
    }

    if (body.status === 'resolved' || body.status === 'closed') {
        fields.push("resolved_at = datetime('now')");
    }

    if (fields.length > 0) {
        values.push(body.incident_id);
        db.prepare(`UPDATE incidents SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    }

    const incident = db.prepare('SELECT * FROM incidents WHERE id = ?').get(body.incident_id);
    sseManager.broadcast(id, 'incident_update', incident);
    return NextResponse.json(incident);
}
