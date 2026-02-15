import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET() {
    const db = getDb();
    const today = new Date().toISOString().slice(0, 10);

    const operators = db.prepare('SELECT COUNT(*) as count FROM operators').get() as { count: number };
    const deployed = db.prepare("SELECT COUNT(*) as count FROM operators WHERE status = 'deployed'").get() as { count: number };
    const events_active = db.prepare("SELECT COUNT(*) as count FROM events WHERE status = 'active'").get() as { count: number };
    const messages_today = db.prepare("SELECT COUNT(*) as count FROM messages WHERE created_at >= ?").get(today) as { count: number };

    return NextResponse.json({
        operators: operators.count,
        deployed: deployed.count,
        events_active: events_active.count,
        messages_today: messages_today.count,
    });
}
