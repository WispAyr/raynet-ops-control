import { NextRequest, NextResponse } from 'next/server';
import { logout, COOKIE_OPTIONS } from '@/lib/auth';

export async function POST(req: NextRequest) {
    const token = req.cookies.get(COOKIE_OPTIONS.name)?.value;
    if (token) {
        await logout(token);
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.delete(COOKIE_OPTIONS.name);
    return response;
}
