import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const body = await req.json();
    const db = getDb();

    const fields: string[] = [];
    const values: unknown[] = [];

    for (const [key, value] of Object.entries(body)) {
        if (['callsign', 'name', 'qualifications', 'phone', 'email', 'status'].includes(key)) {
            fields.push(`${key} = ?`);
            values.push(value);
        }
    }

    if (fields.length > 0) {
        values.push(id);
        db.prepare(`UPDATE operators SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    }

    const operator = db.prepare('SELECT * FROM operators WHERE id = ?').get(id);
    return NextResponse.json(operator);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const db = getDb();
    db.prepare('DELETE FROM operators WHERE id = ?').run(id);
    return NextResponse.json({ ok: true });
}
