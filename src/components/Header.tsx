'use client';

import { useEffect, useState } from 'react';

export default function Header() {
    const [time, setTime] = useState('');

    useEffect(() => {
        function tick() {
            const now = new Date();
            setTime(now.toISOString().slice(0, 19).replace('T', ' ') + ' UTC');
        }
        tick();
        const interval = setInterval(tick, 1000);
        return () => clearInterval(interval);
    }, []);

    return (
        <header className="app-header">
            <div className="header-left">
                <div>
                    <div className="header-title">RAYNET Clyde Valley</div>
                    <div className="header-subtitle">Glasgow &amp; Clyde — Operations Control</div>
                </div>
            </div>
            <div className="header-right">
                <div className="header-status">
                    <span className="status-dot status-dot--active"></span>
                    <span style={{ color: 'var(--success)', fontWeight: 500 }}>System Online</span>
                </div>
                <div className="header-clock">{time}</div>
            </div>
        </header>
    );
}
