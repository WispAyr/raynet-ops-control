import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function GET() {
    const db = getDb();
    const resources = db.prepare('SELECT * FROM resources ORDER BY type, name').all();
    return NextResponse.json(resources);
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const id = uuidv4();
        const db = getDb();

        db.prepare(`
      INSERT INTO resources (id, name, type, serial_number, status, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, body.name || '', body.type || 'other', body.serial_number || '', body.status || 'available', body.notes || '');

        const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(id);
        return NextResponse.json(resource, { status: 201 });
    } catch {
        return NextResponse.json({ error: 'Failed to create resource' }, { status: 500 });
    }
}
