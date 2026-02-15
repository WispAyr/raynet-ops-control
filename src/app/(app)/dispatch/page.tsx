'use client';

import { useEffect, useState, useRef, useCallback } from 'react';

interface Event { id: string; name: string; status: string; }
interface Deployment {
    id: string; operator_id: string; role: string; checkpoint: string;
    status: string; callsign: string; operator_name: string;
}
interface Message {
    id: string; from_callsign: string; to_callsign: string; channel: string;
    content: string; priority: string; msg_type: string; created_at: string;
}
interface Incident {
    id: string; title: string; priority: string; status: string; created_at: string;
}
interface Operator {
    id: string; callsign: string; name: string; status: string;
}

export default function DispatchPage() {
    const [events, setEvents] = useState<Event[]>([]);
    const [activeEvent, setActiveEvent] = useState<string>('');
    const [deployments, setDeployments] = useState<Deployment[]>([]);
    const [messages, setMessages] = useState<Message[]>([]);
    const [incidents, setIncidents] = useState<Incident[]>([]);
    const [allOperators, setAllOperators] = useState<Operator[]>([]);
    const [msgForm, setMsgForm] = useState({ from_callsign: 'CONTROL', to_callsign: 'ALL', channel: 'NET', content: '', priority: 'routine' });
    const [incForm, setIncForm] = useState({ title: '', priority: 'medium', reported_by: '' });
    const logEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        fetch('/api/events').then(r => r.json()).then((evts: Event[]) => {
            setEvents(evts);
            const active = evts.find(e => e.status === 'active');
            if (active) setActiveEvent(active.id);
            else if (evts.length > 0) setActiveEvent(evts[0].id);
        });
        fetch('/api/operators').then(r => r.json()).then(setAllOperators);
    }, []);

    const loadEventData = useCallback(async () => {
        if (!activeEvent) return;
        const res = await fetch(`/api/events/${activeEvent}`);
        if (!res.ok) return;
        const data = await res.json();
        setDeployments(data.deployments.filter((d: Deployment) => d.status !== 'stood-down'));
        setMessages(data.messages);
        setIncidents(data.incidents.filter((i: Incident) => i.status !== 'resolved' && i.status !== 'closed'));
    }, [activeEvent]);

    useEffect(() => { loadEventData(); }, [loadEventData]);

    // SSE for live updates
    useEffect(() => {
        if (!activeEvent) return;
        const es = new EventSource(`/api/events/${activeEvent}/stream`);
        es.addEventListener('message', () => loadEventData());
        es.addEventListener('deployment', () => loadEventData());
        es.addEventListener('deployment_update', () => loadEventData());
        es.addEventListener('incident', () => loadEventData());
        es.addEventListener('incident_update', () => loadEventData());
        return () => es.close();
    }, [activeEvent, loadEventData]);

    useEffect(() => {
        logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    async function sendMessage(e: React.FormEvent) {
        e.preventDefault();
        if (!msgForm.content.trim() || !activeEvent) return;
        await fetch(`/api/events/${activeEvent}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msgForm),
        });
        setMsgForm({ ...msgForm, content: '' });
        loadEventData();
    }

    async function addIncident(e: React.FormEvent) {
        e.preventDefault();
        if (!incForm.title.trim() || !activeEvent) return;
        await fetch(`/api/events/${activeEvent}/incidents`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(incForm),
        });
        setIncForm({ title: '', priority: 'medium', reported_by: '' });
        loadEventData();
    }

    async function resolveIncident(incId: string) {
        await fetch(`/api/events/${activeEvent}/incidents`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ incident_id: incId, status: 'resolved' }),
        });
        loadEventData();
    }

    const selectedEvent = events.find(e => e.id === activeEvent);
    const reversedMessages = [...messages].reverse();

    return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', margin: 'calc(-1 * var(--space-lg))', overflow: 'hidden' }}>
            {/* Dispatch Header */}
            <div style={{ padding: '8px var(--space-md)', background: 'var(--bg-deep)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
                    <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>🎯 Dispatch Console</h2>
                    <select
                        className="form-select"
                        style={{ width: '280px', padding: '6px 10px', fontSize: '0.82rem' }}
                        value={activeEvent}
                        onChange={e => setActiveEvent(e.target.value)}
                    >
                        {events.map(evt => (
                            <option key={evt.id} value={evt.id}>
                                {evt.status === 'active' ? '🔴 ' : ''}{evt.name}
                            </option>
                        ))}
                    </select>
                    {selectedEvent?.status === 'active' && <span className="live-badge">Live</span>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-lg)', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    <span>Operators: <strong style={{ color: 'var(--primary)' }}>{deployments.length}</strong></span>
                    <span>Messages: <strong style={{ color: 'var(--text-secondary)' }}>{messages.length}</strong></span>
                    <span>Incidents: <strong style={{ color: incidents.length > 0 ? 'var(--warning)' : 'var(--text-secondary)' }}>{incidents.length}</strong></span>
                </div>
            </div>

            {/* 3-Column Layout */}
            <div className="dispatch-layout" style={{ flex: 1 }}>
                {/* Left: Operators Panel */}
                <div className="dispatch-panel">
                    <div className="dispatch-panel-header">
                        <span className="dispatch-panel-title">Operators ({deployments.length})</span>
                    </div>
                    <div className="dispatch-panel-body">
                        <div className="flex-col gap-xs">
                            {deployments.map(dep => (
                                <div key={dep.id} className="operator-card operator-card--deployed" style={{ padding: '8px 10px' }}>
                                    <div className="operator-avatar" style={{ width: '32px', height: '32px', fontSize: '0.65rem' }}>
                                        {dep.callsign.slice(0, 2)}
                                    </div>
                                    <div className="operator-info">
                                        <div className="operator-callsign" style={{ fontSize: '0.78rem' }}>{dep.callsign}</div>
                                        <div className="operator-name">{dep.role}{dep.checkpoint ? ` · ${dep.checkpoint}` : ''}</div>
                                    </div>
                                    <span className={`status-dot ${dep.status === 'active' ? 'status-dot--active' : 'status-dot--deployed'}`}></span>
                                </div>
                            ))}
                            {deployments.length === 0 && (
                                <div style={{ padding: 'var(--space-lg)', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                                    No operators deployed
                                </div>
                            )}

                            {/* Undeployed operators */}
                            {allOperators.filter(o => o.status !== 'deployed').length > 0 && (
                                <>
                                    <div style={{ padding: '8px 0', fontSize: '0.7rem', color: 'var(--text-disabled)', textTransform: 'uppercase', letterSpacing: '0.06em', borderTop: '1px solid var(--border-subtle)', marginTop: 'var(--space-sm)' }}>
                                        Available ({allOperators.filter(o => o.status !== 'deployed').length})
                                    </div>
                                    {allOperators.filter(o => o.status !== 'deployed').map(op => (
                                        <div key={op.id} className="operator-card" style={{ padding: '6px 10px', opacity: 0.6 }}>
                                            <div className="operator-avatar" style={{ width: '28px', height: '28px', fontSize: '0.6rem' }}>
                                                {op.callsign.slice(0, 2)}
                                            </div>
                                            <div className="operator-info">
                                                <div className="operator-callsign" style={{ fontSize: '0.75rem' }}>{op.callsign}</div>
                                                <div className="operator-name">{op.name}</div>
                                            </div>
                                            <span className="status-dot status-dot--active"></span>
                                        </div>
                                    ))}
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* Centre: Communication Log */}
                <div className="dispatch-panel">
                    <div className="dispatch-panel-header">
                        <span className="dispatch-panel-title">Communication Log</span>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{messages.length} messages</span>
                    </div>
                    <div className="dispatch-panel-body" style={{ display: 'flex', flexDirection: 'column' }}>
                        {/* Message List */}
                        <div style={{ flex: 1, overflow: 'auto' }} className="msg-log">
                            {reversedMessages.map(msg => (
                                <div key={msg.id} className={`msg-entry msg-entry--${msg.priority}`}>
                                    <span className="msg-time">{new Date(msg.created_at).toLocaleTimeString()}</span>
                                    <span className="msg-from">{msg.from_callsign}</span>
                                    <span className="msg-to">→ {msg.to_callsign}</span>
                                    <span className="msg-content">{msg.content}</span>
                                    <span className="msg-channel">[{msg.channel}]</span>
                                </div>
                            ))}
                            <div ref={logEndRef} />
                        </div>

                        {/* Message Input */}
                        <form onSubmit={sendMessage} style={{ borderTop: '1px solid var(--border-subtle)', padding: 'var(--space-sm)', display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0, background: 'var(--bg-deep)' }}>
                            <div style={{ display: 'flex', gap: '6px' }}>
                                <input type="text" className="form-input" style={{ width: '100px', padding: '6px 8px', fontSize: '0.78rem' }} placeholder="From" value={msgForm.from_callsign} onChange={e => setMsgForm({ ...msgForm, from_callsign: e.target.value })} />
                                <input type="text" className="form-input" style={{ width: '80px', padding: '6px 8px', fontSize: '0.78rem' }} placeholder="To" value={msgForm.to_callsign} onChange={e => setMsgForm({ ...msgForm, to_callsign: e.target.value })} />
                                <input type="text" className="form-input" style={{ width: '70px', padding: '6px 8px', fontSize: '0.78rem' }} placeholder="Ch" value={msgForm.channel} onChange={e => setMsgForm({ ...msgForm, channel: e.target.value })} />
                                <select className="form-select" style={{ width: '90px', padding: '6px 8px', fontSize: '0.78rem' }} value={msgForm.priority} onChange={e => setMsgForm({ ...msgForm, priority: e.target.value })}>
                                    <option value="routine">Routine</option>
                                    <option value="priority">Priority</option>
                                    <option value="emergency">Emergency</option>
                                </select>
                            </div>
                            <div style={{ display: 'flex', gap: '6px' }}>
                                <input type="text" className="form-input" style={{ flex: 1, padding: '8px 10px' }} placeholder="Type message..." value={msgForm.content} onChange={e => setMsgForm({ ...msgForm, content: e.target.value })} autoComplete="off" />
                                <button type="submit" className="btn btn-primary btn-sm">Send</button>
                            </div>
                        </form>
                    </div>
                </div>

                {/* Right: Incidents & Tasks */}
                <div className="dispatch-panel">
                    <div className="dispatch-panel-header">
                        <span className="dispatch-panel-title">Active Incidents ({incidents.length})</span>
                    </div>
                    <div className="dispatch-panel-body" style={{ display: 'flex', flexDirection: 'column' }}>
                        <div style={{ flex: 1, overflow: 'auto' }}>
                            <div className="flex-col gap-sm">
                                {incidents.map(inc => (
                                    <div key={inc.id} className={`glass-card ${inc.priority === 'critical' ? 'glass-card--alert' : ''}`} style={{ padding: '10px 12px' }}>
                                        <div className="flex-between" style={{ marginBottom: '4px' }}>
                                            <span className={`badge ${inc.priority === 'critical' ? 'badge-danger' : inc.priority === 'high' ? 'badge-warning' : 'badge-primary'}`}>{inc.priority}</span>
                                            <button className="btn btn-success btn-sm" style={{ padding: '2px 8px', fontSize: '0.7rem' }} onClick={() => resolveIncident(inc.id)}>✓ Resolve</button>
                                        </div>
                                        <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{inc.title}</div>
                                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace', marginTop: '2px' }}>
                                            {new Date(inc.created_at).toLocaleTimeString()}
                                        </div>
                                    </div>
                                ))}
                                {incidents.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', textAlign: 'center', padding: 'var(--space-lg)' }}>No active incidents</p>}
                            </div>
                        </div>

                        {/* Quick Incident Report */}
                        <form onSubmit={addIncident} style={{ borderTop: '1px solid var(--border-subtle)', padding: 'var(--space-sm)', flexShrink: 0, background: 'var(--bg-deep)' }}>
                            <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
                                <input type="text" className="form-input" style={{ flex: 1, padding: '6px 8px', fontSize: '0.78rem' }} placeholder="Incident title..." value={incForm.title} onChange={e => setIncForm({ ...incForm, title: e.target.value })} />
                                <select className="form-select" style={{ width: '90px', padding: '6px 8px', fontSize: '0.78rem' }} value={incForm.priority} onChange={e => setIncForm({ ...incForm, priority: e.target.value })}>
                                    <option value="low">Low</option>
                                    <option value="medium">Med</option>
                                    <option value="high">High</option>
                                    <option value="critical">Critical</option>
                                </select>
                            </div>
                            <button type="submit" className="btn btn-danger btn-sm" style={{ width: '100%' }}>⚠ Report Incident</button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
