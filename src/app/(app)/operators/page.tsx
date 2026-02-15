'use client';

import { useEffect, useState, useCallback } from 'react';

interface Operator {
    id: string; callsign: string; name: string; qualifications: string;
    phone: string; email: string; status: string; created_at: string;
}

const STATUS_COLORS: Record<string, string> = {
    available: 'status-dot--active',
    deployed: 'status-dot--deployed',
    standby: 'status-dot--standby',
    offline: 'status-dot--offline',
};

const SKILL_OPTIONS = ['HF', 'VHF', 'UHF', 'Broadnet', 'APRS', 'Data', 'First Aid', 'RAYNET Advanced', 'D-STAR', 'DMR'];

export default function OperatorsPage() {
    const [operators, setOperators] = useState<Operator[]>([]);
    const [search, setSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({ callsign: '', name: '', qualifications: '', phone: '', email: '' });
    const [flippedId, setFlippedId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    useEffect(() => { loadOps(); }, []);

    async function loadOps() {
        const res = await fetch('/api/operators');
        if (res.ok) setOperators(await res.json());
    }

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        const res = await fetch('/api/operators', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
        });
        if (res.ok) {
            setForm({ callsign: '', name: '', qualifications: '', phone: '', email: '' });
            setShowCreate(false);
            loadOps();
        }
    }

    const flipCard = useCallback((op: Operator) => {
        if (flippedId === op.id) {
            setFlippedId(null);
            return;
        }
        setEditForm({
            qualifications: op.qualifications || '',
            phone: op.phone || '',
            email: op.email || '',
        });
        setFlippedId(op.id);
    }, [flippedId]);

    async function saveOperator(opId: string) {
        setSaving(true);
        await fetch(`/api/operators/${opId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(editForm),
        });
        setSaving(false);
        setFlippedId(null);
        loadOps();
    }

    function toggleSkill(skill: string) {
        const current = editForm.qualifications ? editForm.qualifications.split(',').map(s => s.trim()).filter(Boolean) : [];
        const idx = current.indexOf(skill);
        if (idx >= 0) {
            current.splice(idx, 1);
        } else {
            current.push(skill);
        }
        setEditForm({ ...editForm, qualifications: current.join(', ') });
    }

    const filtered = operators
        .filter(o => filterStatus === 'all' || o.status === filterStatus)
        .filter(o => {
            if (!search) return true;
            const q = search.toLowerCase();
            return o.callsign.toLowerCase().includes(q) || o.name.toLowerCase().includes(q);
        });

    const counts = {
        all: operators.length,
        available: operators.filter(o => o.status === 'available').length,
        deployed: operators.filter(o => o.status === 'deployed').length,
        standby: operators.filter(o => o.status === 'standby').length,
        offline: operators.filter(o => o.status === 'offline').length,
    };

    const activeSkills = editForm.qualifications ? editForm.qualifications.split(',').map(s => s.trim()).filter(Boolean) : [];

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">Operator Registry</h1>
                <div className="page-actions">
                    <button onClick={() => setShowCreate(true)} className="btn btn-primary">+ Add Operator</button>
                </div>
            </div>

            {/* Stats */}
            <div className="stats-grid" style={{ marginBottom: 'var(--space-lg)', gridTemplateColumns: 'repeat(5, 1fr)' }}>
                {(['all', 'available', 'deployed', 'standby', 'offline'] as const).map(s => (
                    <button
                        key={s}
                        onClick={() => setFilterStatus(s)}
                        className="stat-card"
                        style={{ cursor: 'pointer', border: filterStatus === s ? '1px solid var(--primary)' : undefined, textAlign: 'left' }}
                    >
                        <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {s !== 'all' && <span className={`status-dot ${STATUS_COLORS[s]}`}></span>}
                            {s}
                        </div>
                        <div className="stat-value" style={{ fontSize: '1.5rem' }}>{counts[s]}</div>
                    </button>
                ))}
            </div>

            {/* Search */}
            <div className="search-box" style={{ marginBottom: 'var(--space-lg)', maxWidth: '400px' }}>
                <span className="search-icon">🔍</span>
                <input type="text" placeholder="Search by callsign or name..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>

            {/* Operator Flip Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 'var(--space-md)' }}>
                {filtered.map(op => {
                    const quals = op.qualifications ? op.qualifications.split(',').map(q => q.trim()).filter(Boolean) : [];
                    const isFlipped = flippedId === op.id;

                    return (
                        <div key={op.id} className={`operator-flip-container ${isFlipped ? 'flipped' : ''}`}>
                            <div className="operator-flip-inner">
                                {/* ---- FRONT FACE ---- */}
                                <div
                                    className={`operator-flip-front ${op.status === 'deployed' ? 'operator-front--deployed' : ''}`}
                                    onClick={() => flipCard(op)}
                                >
                                    <div className="front-header">
                                        <div className="operator-avatar">{op.callsign.slice(0, 2)}</div>
                                        <div style={{ flex: 1 }}>
                                            <div className="operator-callsign">{op.callsign}</div>
                                            <div className="operator-name">{op.name}</div>
                                        </div>
                                        <span className={`status-dot ${STATUS_COLORS[op.status] || 'status-dot--offline'}`}></span>
                                    </div>

                                    <div className="front-body">
                                        {quals.length > 0 ? (
                                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                                {quals.map(q => (
                                                    <span key={q} className="badge badge-info" style={{ fontSize: '0.62rem' }}>{q}</span>
                                                ))}
                                            </div>
                                        ) : (
                                            <span style={{ fontSize: '0.72rem', color: 'var(--text-disabled)', fontStyle: 'italic' }}>No skills added — click to edit</span>
                                        )}
                                        {op.phone && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>📞 {op.phone}</div>}
                                        {op.email && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>✉️ {op.email}</div>}
                                    </div>

                                    <div className="front-footer">
                                        <span className={`badge ${op.status === 'available' ? 'badge-success' : op.status === 'deployed' ? 'badge-primary' : 'badge-neutral'}`} style={{ fontSize: '0.68rem' }}>
                                            {op.status}
                                        </span>
                                        <span className="flip-hint">Click to edit ↻</span>
                                    </div>
                                </div>

                                {/* ---- BACK FACE ---- */}
                                <div className="operator-flip-back">
                                    <div className="back-header">
                                        <h4>✎ {op.callsign} — {op.name}</h4>
                                        <button className="btn btn-ghost btn-sm" style={{ padding: '2px 8px', fontSize: '0.72rem' }} onClick={() => setFlippedId(null)}>✕</button>
                                    </div>

                                    <div className="back-body">
                                        {/* Skills toggle chips */}
                                        <div className="form-group">
                                            <label className="form-label">Skills &amp; Equipment</label>
                                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                                {SKILL_OPTIONS.map(skill => {
                                                    const active = activeSkills.includes(skill);
                                                    return (
                                                        <button
                                                            key={skill}
                                                            type="button"
                                                            onClick={() => toggleSkill(skill)}
                                                            className={`badge ${active ? 'badge-primary' : 'badge-neutral'}`}
                                                            style={{ cursor: 'pointer', fontSize: '0.65rem', transition: 'all 150ms ease', opacity: active ? 1 : 0.6 }}
                                                        >
                                                            {active ? '✓ ' : ''}{skill}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="form-group">
                                            <label className="form-label">Phone</label>
                                            <input
                                                type="text"
                                                className="form-input"
                                                placeholder="Mobile number"
                                                value={editForm.phone || ''}
                                                onChange={e => setEditForm({ ...editForm, phone: e.target.value })}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Email</label>
                                            <input
                                                type="email"
                                                className="form-input"
                                                placeholder="Email address"
                                                value={editForm.email || ''}
                                                onChange={e => setEditForm({ ...editForm, email: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div className="back-footer">
                                        <button className="btn btn-ghost btn-sm" onClick={() => setFlippedId(null)}>Cancel</button>
                                        <button className="btn btn-primary btn-sm" disabled={saving} onClick={() => saveOperator(op.id)}>
                                            {saving ? 'Saving...' : 'Save'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Create Modal */}
            {showCreate && (
                <div className="modal-overlay" onClick={() => setShowCreate(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 className="modal-title">Add Operator</h2>
                            <button onClick={() => setShowCreate(false)} className="btn btn-ghost btn-icon">✕</button>
                        </div>
                        <form onSubmit={handleCreate} className="flex-col gap-md">
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                                <div className="form-group">
                                    <label className="form-label">Callsign</label>
                                    <input type="text" className="form-input" placeholder="e.g. GM8ABC" value={form.callsign} onChange={e => setForm({ ...form, callsign: e.target.value })} required autoFocus />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Name</label>
                                    <input type="text" className="form-input" placeholder="Full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Qualifications (comma separated)</label>
                                <input type="text" className="form-input" placeholder="e.g. HF, VHF, Broadnet, First Aid" value={form.qualifications} onChange={e => setForm({ ...form, qualifications: e.target.value })} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                                <div className="form-group">
                                    <label className="form-label">Phone</label>
                                    <input type="text" className="form-input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Email</label>
                                    <input type="email" className="form-input" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                                </div>
                            </div>
                            <div className="modal-actions">
                                <button type="button" onClick={() => setShowCreate(false)} className="btn btn-ghost">Cancel</button>
                                <button type="submit" className="btn btn-primary">Add Operator</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
