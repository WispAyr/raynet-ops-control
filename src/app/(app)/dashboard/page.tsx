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

interface Stats {
    operators: number;
    deployed: number;
    events_active: number;
    messages_today: number;
}

export default function DashboardPage() {
    const [events, setEvents] = useState<Event[]>([]);
    const [stats, setStats] = useState<Stats>({ operators: 0, deployed: 0, events_active: 0, messages_today: 0 });

    useEffect(() => {
        fetch('/api/events').then(r => r.json()).then(setEvents).catch(() => { });
        fetch('/api/stats').then(r => r.json()).then(setStats).catch(() => { });
    }, []);

    const activeEvents = events.filter(e => e.status === 'active');
    const upcomingEvents = events.filter(e => e.status === 'planning');
    const recentEvents = events.filter(e => e.status === 'debrief' || e.status === 'closed').slice(0, 5);

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">Operations Dashboard</h1>
                <div className="page-actions">
                    <Link href="/events" className="btn btn-ghost">View All Events</Link>
                    <Link href="/dispatch" className="btn btn-primary">Open Dispatch</Link>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="stats-grid" style={{ marginBottom: 'var(--space-xl)' }}>
                <div className="stat-card">
                    <div className="stat-label">Total Operators</div>
                    <div className="stat-value">{stats.operators}</div>
                    <div className="stat-sub">{stats.deployed} currently deployed</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Active Events</div>
                    <div className="stat-value" style={{ color: stats.events_active > 0 ? 'var(--success)' : undefined }}>
                        {stats.events_active}
                    </div>
                    <div className="stat-sub">{upcomingEvents.length} in planning</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Messages Today</div>
                    <div className="stat-value">{stats.messages_today}</div>
                    <div className="stat-sub">across all events</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Deployment Rate</div>
                    <div className="stat-value">
                        {stats.operators > 0 ? Math.round((stats.deployed / stats.operators) * 100) : 0}%
                    </div>
                    <div className="stat-sub">{stats.deployed} of {stats.operators} operators</div>
                </div>
            </div>

            {/* Active Events */}
            {activeEvents.length > 0 && (
                <section style={{ marginBottom: 'var(--space-xl)' }}>
                    <div className="flex-between" style={{ marginBottom: 'var(--space-md)' }}>
                        <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="live-badge">Live</span>
                            Active Events
                        </h2>
                    </div>
                    <div className="event-grid">
                        {activeEvents.map(event => (
                            <Link href={`/events/${event.id}`} key={event.id} style={{ textDecoration: 'none' }}>
                                <div className="event-card event-card--active">
                                    <div className="event-card-header">
                                        <div className="event-card-title">{event.name}</div>
                                        <span className="badge badge-success">Active</span>
                                    </div>
                                    <div className="event-card-meta">
                                        {event.location && (
                                            <div className="event-card-meta-item">📍 {event.location}</div>
                                        )}
                                        {event.start_date && (
                                            <div className="event-card-meta-item">📅 {new Date(event.start_date).toLocaleDateString()}</div>
                                        )}
                                    </div>
                                    {event.description && (
                                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 'var(--space-sm)' }}>
                                            {event.description.slice(0, 120)}{event.description.length > 120 ? '...' : ''}
                                        </p>
                                    )}
                                </div>
                            </Link>
                        ))}
                    </div>
                </section>
            )}

            {/* Upcoming Events */}
            <section style={{ marginBottom: 'var(--space-xl)' }}>
                <h2 style={{ marginBottom: 'var(--space-md)' }}>Upcoming Events</h2>
                {upcomingEvents.length === 0 ? (
                    <div className="glass-card" style={{ padding: 'var(--space-xl)', textAlign: 'center' }}>
                        <p style={{ color: 'var(--text-muted)', marginBottom: 'var(--space-md)' }}>No upcoming events</p>
                        <Link href="/events" className="btn btn-primary">Create Event</Link>
                    </div>
                ) : (
                    <div className="event-grid">
                        {upcomingEvents.map(event => (
                            <Link href={`/events/${event.id}`} key={event.id} style={{ textDecoration: 'none' }}>
                                <div className="event-card">
                                    <div className="event-card-header">
                                        <div className="event-card-title">{event.name}</div>
                                        <span className="badge badge-primary">Planning</span>
                                    </div>
                                    <div className="event-card-meta">
                                        {event.location && (
                                            <div className="event-card-meta-item">📍 {event.location}</div>
                                        )}
                                        {event.start_date && (
                                            <div className="event-card-meta-item">📅 {new Date(event.start_date).toLocaleDateString()}</div>
                                        )}
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </section>

            {/* Recent/Closed Events */}
            {recentEvents.length > 0 && (
                <section>
                    <h2 style={{ marginBottom: 'var(--space-md)' }}>Recent Events</h2>
                    <div className="event-grid">
                        {recentEvents.map(event => (
                            <Link href={`/events/${event.id}`} key={event.id} style={{ textDecoration: 'none' }}>
                                <div className="event-card" style={{ opacity: 0.7 }}>
                                    <div className="event-card-header">
                                        <div className="event-card-title">{event.name}</div>
                                        <span className="badge badge-neutral">{event.status}</span>
                                    </div>
                                    <div className="event-card-meta">
                                        {event.location && (
                                            <div className="event-card-meta-item">📍 {event.location}</div>
                                        )}
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
