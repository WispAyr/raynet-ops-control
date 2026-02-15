'use client';

import { useEffect, useState } from 'react';

export default function StatusBar() {
    const [stats, setStats] = useState({
        operators: 0,
        deployed: 0,
        events_active: 0,
        messages_today: 0,
    });

    useEffect(() => {
        async function loadStats() {
            try {
                const res = await fetch('/api/stats');
                if (res.ok) {
                    const data = await res.json();
                    setStats(data);
                }
            } catch { }
        }
        loadStats();
        const interval = setInterval(loadStats, 10000);
        return () => clearInterval(interval);
    }, []);

    return (
        <footer className="app-statusbar">
            <div className="statusbar-left">
                <div className="statusbar-item">
                    <span>Operators</span>
                    <span className="statusbar-value">{stats.deployed}/{stats.operators}</span>
                </div>
                <div className="statusbar-item">
                    <span>Active Events</span>
                    <span className="statusbar-value">{stats.events_active}</span>
                </div>
                <div className="statusbar-item">
                    <span>Msgs Today</span>
                    <span className="statusbar-value">{stats.messages_today}</span>
                </div>
            </div>
            <div className="statusbar-right">
                <div className="statusbar-item">
                    <span>RAYNET Glasgow &amp; Clyde Valley Ops</span>
                </div>
            </div>
        </footer>
    );
}
