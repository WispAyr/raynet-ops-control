'use client';

import { useEffect, useState, useCallback } from 'react';

interface Event { id: string; name: string; status: string; location: string; }
interface Deployment {
    id: string; callsign: string; operator_name: string; role: string;
    checkpoint: string; status: string;
}

const STATUS_COLORS: Record<string, string> = {
    assigned: 'var(--primary)',
    active: 'var(--success)',
    'stood-down': 'var(--text-muted)',
};

export default function StatusBoardPage() {
    const [events, setEvents] = useState<Event[]>([]);
    const [activeEvent, setActiveEvent] = useState<string>('');
    const [deployments, setDeployments] = useState<Deployment[]>([]);
    const [time, setTime] = useState('');
    const [messageCount, setMessageCount] = useState(0);

    useEffect(() => {
        fetch('/api/events').then(r => r.json()).then((evts: Event[]) => {
            setEvents(evts);
            const active = evts.find(e => e.status === 'active');
            if (active) setActiveEvent(active.id);
            else if (evts.length > 0) setActiveEvent(evts[0].id);
        });
    }, []);

    const loadData = useCallback(async () => {
        if (!activeEvent) return;
        const res = await fetch(`/api/events/${activeEvent}`);
        if (!res.ok) return;
        const data = await res.json();
        setDeployments(data.deployments.filter((d: Deployment) => d.status !== 'stood-down'));
        setMessageCount(data.messages.length);
    }, [activeEvent]);

    useEffect(() => { loadData(); }, [loadData]);

    // SSE for live updates
    useEffect(() => {
        if (!activeEvent) return;
        const es = new EventSource(`/api/events/${activeEvent}/stream`);
        es.addEventListener('message', () => loadData());
        es.addEventListener('deployment', () => loadData());
        es.addEventListener('deployment_update', () => loadData());
        return () => es.close();
    }, [activeEvent, loadData]);

    // Clock
    useEffect(() => {
        function tick() {
            const now = new Date();
            setTime(now.toISOString().slice(0, 19).replace('T', ' ') + ' UTC');
        }
        tick();
        const interval = setInterval(tick, 1000);
        return () => clearInterval(interval);
    }, []);

    const selectedEvent = events.find(e => e.id === activeEvent);

    return (
        <div className="statusboard">
            {/* Header */}
            <div className="statusboard-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-lg)' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-md)', background: 'linear-gradient(135deg, var(--primary), #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#fff', fontSize: '1.1rem' }}>R</div>
                    <div>
                        <div className="statusboard-title">
                            {selectedEvent?.name || 'No Event Selected'}
                        </div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                            RAYNET Glasgow &amp; Clyde Valley — Status Board
                        </div>
                    </div>
                    {selectedEvent?.status === 'active' && <span className="live-badge" style={{ fontSize: '0.82rem', padding: '4px 14px' }}>Live</span>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xl)' }}>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '1.3rem', fontWeight: 600, color: 'var(--text-primary)' }}>{time}</div>
                        <div style={{ display: 'flex', gap: 'var(--space-lg)', fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                            <span>Operators: <strong style={{ color: 'var(--primary)' }}>{deployments.length}</strong></span>
                            <span>Messages: <strong style={{ color: 'var(--text-secondary)' }}>{messageCount}</strong></span>
                        </div>
                    </div>
                    <select
                        className="form-select"
                        style={{ padding: '8px 12px', fontSize: '0.85rem', width: '250px' }}
                        value={activeEvent}
                        onChange={e => setActiveEvent(e.target.value)}
                    >
                        {events.map(evt => (
                            <option key={evt.id} value={evt.id}>{evt.name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Operator Grid */}
            <div className="statusboard-body">
                {deployments.map(dep => (
                    <div key={dep.id} className="statusboard-operator" style={{
                        borderLeft: `4px solid ${STATUS_COLORS[dep.status] || 'var(--text-muted)'}`,
                    }}>
                        <div className="statusboard-callsign">{dep.callsign}</div>
                        <div style={{ fontSize: '1rem', color: 'var(--text-primary)', fontWeight: 500 }}>{dep.operator_name}</div>
                        <div className="statusboard-role">{dep.role}</div>
                        {dep.checkpoint && <div className="statusboard-checkpoint">📍 {dep.checkpoint}</div>}
                        <div style={{ marginTop: 'auto', paddingTop: 'var(--space-sm)' }}>
                            <span className={`badge ${dep.status === 'active' ? 'badge-success' : dep.status === 'assigned' ? 'badge-primary' : 'badge-neutral'}`} style={{ fontSize: '0.75rem' }}>
                                <span className={`status-dot ${dep.status === 'active' ? 'status-dot--active' : 'status-dot--deployed'}`} style={{ marginRight: '4px' }}></span>
                                {dep.status}
                            </span>
                        </div>
                    </div>
                ))}
                {deployments.length === 0 && (
                    <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '300px', flexDirection: 'column', gap: 'var(--space-md)' }}>
                        <div style={{ fontSize: '3rem', opacity: 0.3 }}>📡</div>
                        <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem' }}>No operators deployed</p>
                        <p style={{ color: 'var(--text-disabled)', fontSize: '0.85rem' }}>Deploy operators from the Dispatch Console</p>
                    </div>
                )}
            </div>
        </div>
    );
}
