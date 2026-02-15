import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function GET() {
    const db = getDb();
    const operators = db.prepare('SELECT * FROM operators ORDER BY callsign').all();
    return NextResponse.json(operators);
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const id = uuidv4();
        const db = getDb();

        db.prepare(`
      INSERT INTO operators (id, callsign, name, qualifications, phone, email, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
            id,
            body.callsign || '',
            body.name || '',
            body.qualifications || '',
            body.phone || '',
            body.email || '',
            body.status || 'available',
        );

        const operator = db.prepare('SELECT * FROM operators WHERE id = ?').get(id);
        return NextResponse.json(operator, { status: 201 });
    } catch {
        return NextResponse.json({ error: 'Failed to create operator' }, { status: 500 });
    }
}
