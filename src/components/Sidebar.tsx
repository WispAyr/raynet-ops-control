'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface User {
    id: string;
    username: string;
    display_name: string;
    role: string;
    callsign: string | null;
}

const NAV_ITEMS = [
    { href: '/dashboard', icon: '📊', label: 'Dashboard' },
    { href: '/events', icon: '📅', label: 'Events' },
    { href: '/operators', icon: '👤', label: 'Operators' },
    { href: '/resources', icon: '📻', label: 'Resources' },
    { href: '/dispatch', icon: '🎯', label: 'Dispatch' },
    { href: '/map', icon: '🗺️', label: 'Map' },
    { href: '/statusboard', icon: '📺', label: 'Status Board' },
];

export default function Sidebar() {
    const pathname = usePathname();
    const router = useRouter();
    const [user, setUser] = useState<User | null>(null);

    useEffect(() => {
        fetch('/api/auth/me')
            .then(r => r.ok ? r.json() : null)
            .then(data => {
                if (data?.user) setUser(data.user);
                else router.push('/');
            })
            .catch(() => router.push('/'));
    }, [router]);

    async function handleLogout() {
        await fetch('/api/auth/logout', { method: 'POST' });
        router.push('/');
    }

    const initials = user?.display_name
        ? user.display_name.split(' ').map(w => w[0]).join('').slice(0, 2)
        : '??';

    return (
        <nav className="app-sidebar">
            <div className="sidebar-logo">R</div>

            <div className="sidebar-nav">
                {NAV_ITEMS.map(item => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={`sidebar-link ${pathname === item.href || pathname.startsWith(item.href + '/') ? 'sidebar-link--active' : ''}`}
                    >
                        <span className="sidebar-icon">{item.icon}</span>
                        <span className="sidebar-label">{item.label}</span>
                    </Link>
                ))}
            </div>

            <div className="sidebar-user">
                <button
                    onClick={handleLogout}
                    className="sidebar-avatar"
                    title={`${user?.display_name} (${user?.role}) — Click to logout`}
                >
                    {initials}
                </button>
                <div className="sidebar-label" style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {user?.callsign || user?.display_name}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                        {user?.role}
                    </div>
                </div>
            </div>
        </nav>
    );
}
