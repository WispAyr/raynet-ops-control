'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Event {
    id: string;
    name: string;
    description: string;
    location: string;
    status: string;
    start_date: string;
    end_date: string;
    created_at: string;
}

const STATUS_OPTIONS = ['all', 'planning', 'active', 'debrief', 'closed'];
const STATUS_BADGES: Record<string, string> = {
    planning: 'badge-primary',
    active: 'badge-success',
    debrief: 'badge-warning',
    closed: 'badge-neutral',
};

export default function EventsPage() {
    const [events, setEvents] = useState<Event[]>([]);
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({ name: '', description: '', location: '', start_date: '', end_date: '' });

    useEffect(() => {
        loadEvents();
    }, []);

    async function loadEvents() {
        const res = await fetch('/api/events');
        if (res.ok) setEvents(await res.json());
    }

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        const res = await fetch('/api/events', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
        });
        if (res.ok) {
            setForm({ name: '', description: '', location: '', start_date: '', end_date: '' });
            setShowCreate(false);
            loadEvents();
        }
    }

    const filtered = events
        .filter(e => filter === 'all' || e.status === filter)
        .filter(e => {
            if (!search) return true;
            const q = search.toLowerCase();
            return e.name.toLowerCase().includes(q) || e.location?.toLowerCase().includes(q);
        });

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">Events</h1>
                <div className="page-actions">
                    <button onClick={() => setShowCreate(true)} className="btn btn-primary">+ New Event</button>
                </div>
            </div>

            {/* Filters */}
            <div style={{ display: 'flex', gap: 'var(--space-md)', marginBottom: 'var(--space-lg)', alignItems: 'center' }}>
                <div className="search-box" style={{ flex: 1, maxWidth: '400px' }}>
                    <span className="search-icon">🔍</span>
                    <input
                        type="text"
                        placeholder="Search events..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>
                <div style={{ display: 'flex', gap: '4px' }}>
                    {STATUS_OPTIONS.map(s => (
                        <button
                            key={s}
                            onClick={() => setFilter(s)}
                            className={`btn btn-sm ${filter === s ? 'btn-primary' : 'btn-ghost'}`}
                        >
                            {s.charAt(0).toUpperCase() + s.slice(1)}
                        </button>
                    ))}
                </div>
            </div>

            {/* Event Grid */}
            <div className="event-grid">
                {filtered.map(event => (
                    <Link href={`/events/${event.id}`} key={event.id} style={{ textDecoration: 'none' }}>
                        <div className={`event-card ${event.status === 'active' ? 'event-card--active' : ''}`}>
                            <div className="event-card-header">
                                <div className="event-card-title">{event.name}</div>
                                <span className={`badge ${STATUS_BADGES[event.status] || 'badge-neutral'}`}>
                                    {event.status === 'active' && <span className="status-dot status-dot--active" style={{ marginRight: '4px' }}></span>}
                                    {event.status}
                                </span>
                            </div>
                            <div className="event-card-meta">
                                {event.location && <div className="event-card-meta-item">📍 {event.location}</div>}
                                {event.start_date && <div className="event-card-meta-item">📅 {new Date(event.start_date).toLocaleDateString()}</div>}
                            </div>
                            {event.description && (
                                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 'var(--space-sm)' }}>
                                    {event.description.slice(0, 150)}{event.description.length > 150 ? '...' : ''}
                                </p>
                            )}
                        </div>
                    </Link>
                ))}
                {filtered.length === 0 && (
                    <div className="glass-card" style={{ padding: 'var(--space-xl)', textAlign: 'center', gridColumn: '1 / -1' }}>
                        <p style={{ color: 'var(--text-muted)' }}>No events found</p>
                    </div>
                )}
            </div>

            {/* Create Modal */}
            {showCreate && (
                <div className="modal-overlay" onClick={() => setShowCreate(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 className="modal-title">Create New Event</h2>
                            <button onClick={() => setShowCreate(false)} className="btn btn-ghost btn-icon">✕</button>
                        </div>
                        <form onSubmit={handleCreate} className="flex-col gap-md">
                            <div className="form-group">
                                <label className="form-label">Event Name</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    placeholder="e.g. Kiltwalk Glasgow 2026"
                                    value={form.name}
                                    onChange={e => setForm({ ...form, name: e.target.value })}
                                    required
                                    autoFocus
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Description</label>
                                <textarea
                                    className="form-textarea"
                                    placeholder="Brief description of the event..."
                                    value={form.description}
                                    onChange={e => setForm({ ...form, description: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Location</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    placeholder="e.g. Glasgow Green, Glasgow"
                                    value={form.location}
                                    onChange={e => setForm({ ...form, location: e.target.value })}
                                />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                                <div className="form-group">
                                    <label className="form-label">Start Date</label>
                                    <input
                                        type="datetime-local"
                                        className="form-input"
                                        value={form.start_date}
                                        onChange={e => setForm({ ...form, start_date: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">End Date</label>
                                    <input
                                        type="datetime-local"
                                        className="form-input"
                                        value={form.end_date}
                                        onChange={e => setForm({ ...form, end_date: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="modal-actions">
                                <button type="button" onClick={() => setShowCreate(false)} className="btn btn-ghost">Cancel</button>
                                <button type="submit" className="btn btn-primary">Create Event</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
