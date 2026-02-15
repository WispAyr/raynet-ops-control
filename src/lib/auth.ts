import { getDb } from './db';
import bcryptjs from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { cookies } from 'next/headers';

export type UserRole = 'controller' | 'operator' | 'observer';

export interface User {
    id: string;
    username: string;
    display_name: string;
    role: UserRole;
    callsign: string | null;
    created_at: string;
}

export interface Session {
    id: string;
    user_id: string;
    token: string;
    expires_at: string;
}

const SESSION_DURATION_HOURS = 24;
const COOKIE_NAME = 'raynet_session';

export async function login(username: string, password: string): Promise<{ user: User; token: string } | null> {
    const db = getDb();
    const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as any;
    if (!row) return null;

    const valid = bcryptjs.compareSync(password, row.password_hash);
    if (!valid) return null;

    // Clean up old sessions for this user
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.id);

    // Create new session
    const token = uuidv4();
    const expires = new Date(Date.now() + SESSION_DURATION_HOURS * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO sessions (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)')
        .run(uuidv4(), row.id, token, expires);

    const user: User = {
        id: row.id,
        username: row.username,
        display_name: row.display_name,
        role: row.role,
        callsign: row.callsign,
        created_at: row.created_at,
    };

    return { user, token };
}

export async function logout(token: string): Promise<void> {
    const db = getDb();
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export async function getSessionUser(token: string): Promise<User | null> {
    const db = getDb();
    const session = db.prepare(
        'SELECT s.*, u.id as uid, u.username, u.display_name, u.role, u.callsign, u.created_at as ucreated FROM sessions s JOIN users u ON s.user_id = u.id WHERE s.token = ? AND s.expires_at > datetime(\'now\')'
    ).get(token) as any;

    if (!session) return null;

    return {
        id: session.uid,
        username: session.username,
        display_name: session.display_name,
        role: session.role,
        callsign: session.callsign,
        created_at: session.ucreated,
    };
}

export async function getCurrentUser(): Promise<User | null> {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get(COOKIE_NAME)?.value;
        if (!token) return null;
        return getSessionUser(token);
    } catch {
        return null;
    }
}

export function requireRole(userRole: UserRole, requiredRoles: UserRole[]): boolean {
    return requiredRoles.includes(userRole);
}

export const COOKIE_OPTIONS = {
    name: COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_DURATION_HOURS * 60 * 60,
};
