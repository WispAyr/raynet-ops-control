import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, COOKIE_OPTIONS } from '@/lib/auth';

export async function GET(req: NextRequest) {
    const token = req.cookies.get(COOKIE_OPTIONS.name)?.value;
    if (!token) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const user = await getSessionUser(token);
    if (!user) {
        return NextResponse.json({ error: 'Session expired' }, { status: 401 });
    }

    return NextResponse.json({ user });
}
