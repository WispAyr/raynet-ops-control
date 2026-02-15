import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const db = getDb();
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    if (!event) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const deployments = db.prepare(`
    SELECT d.*, o.callsign, o.name as operator_name, o.qualifications
    FROM deployments d
    JOIN operators o ON d.operator_id = o.id
    WHERE d.event_id = ?
    ORDER BY d.deployed_at DESC
  `).all(id);

    const messages = db.prepare('SELECT * FROM messages WHERE event_id = ? ORDER BY created_at DESC LIMIT 200').all(id);
    const checkpoints = db.prepare('SELECT * FROM checkpoints WHERE event_id = ? ORDER BY name').all(id);
    const incidents = db.prepare('SELECT * FROM incidents WHERE event_id = ? ORDER BY created_at DESC').all(id);
    const resource_assignments = db.prepare(`
    SELECT ra.*, r.name as resource_name, r.type as resource_type, r.serial_number
    FROM resource_assignments ra
    JOIN resources r ON ra.resource_id = r.id
    WHERE ra.event_id = ?
  `).all(id);

    const channels = db.prepare('SELECT * FROM channels WHERE event_id = ? ORDER BY created_at ASC').all(id);

    return NextResponse.json({ event, deployments, messages, checkpoints, incidents, resource_assignments, channels });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const body = await req.json();
    const db = getDb();

    const fields: string[] = [];
    const values: unknown[] = [];

    for (const [key, value] of Object.entries(body)) {
        if (['name', 'description', 'location', 'lat', 'lng', 'status', 'start_date', 'end_date'].includes(key)) {
            fields.push(`${key} = ?`);
            values.push(value);
        }
    }

    if (fields.length === 0) {
        return NextResponse.json({ error: 'No valid fields' }, { status: 400 });
    }

    values.push(id);
    db.prepare(`UPDATE events SET ${fields.join(', ')} WHERE id = ?`).run(...values);

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    return NextResponse.json(event);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const db = getDb();
    db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return NextResponse.json({ ok: true });
}
