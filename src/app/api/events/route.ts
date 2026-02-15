import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function GET() {
    const db = getDb();
    const events = db.prepare('SELECT * FROM events ORDER BY created_at DESC').all();
    return NextResponse.json(events);
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const id = uuidv4();
        const db = getDb();

        db.prepare(`
      INSERT INTO events (id, name, description, location, lat, lng, status, start_date, end_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
            id,
            body.name || 'Untitled Event',
            body.description || '',
            body.location || '',
            body.lat || null,
            body.lng || null,
            body.status || 'planning',
            body.start_date || null,
            body.end_date || null,
        );

        const event = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
        return NextResponse.json(event, { status: 201 });
    } catch (err) {
        return NextResponse.json({ error: 'Failed to create event' }, { status: 500 });
    }
}
