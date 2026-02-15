'use client';

import { useEffect, useState } from 'react';

interface Resource {
    id: string; name: string; type: string; serial_number: string;
    status: string; notes: string; created_at: string;
}

const TYPE_ICONS: Record<string, string> = {
    radio: '📻', antenna: '📡', battery: '🔋', vehicle: '🚗', generator: '⚡', other: '📦',
};

export default function ResourcesPage() {
    const [resources, setResources] = useState<Resource[]>([]);
    const [filterType, setFilterType] = useState('all');
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({ name: '', type: 'radio', serial_number: '', notes: '' });

    useEffect(() => { loadResources(); }, []);

    async function loadResources() {
        const res = await fetch('/api/resources');
        if (res.ok) setResources(await res.json());
    }

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        const res = await fetch('/api/resources', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
        });
        if (res.ok) {
            setForm({ name: '', type: 'radio', serial_number: '', notes: '' });
            setShowCreate(false);
            loadResources();
        }
    }

    const types = ['all', 'radio', 'antenna', 'battery', 'vehicle', 'generator', 'other'];
    const filtered = resources.filter(r => filterType === 'all' || r.type === filterType);

    const typeCounts = types.reduce((acc, t) => {
        acc[t] = t === 'all' ? resources.length : resources.filter(r => r.type === t).length;
        return acc;
    }, {} as Record<string, number>);

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">Resource Inventory</h1>
                <div className="page-actions">
                    <button onClick={() => setShowCreate(true)} className="btn btn-primary">+ Add Resource</button>
                </div>
            </div>

            <div style={{ display: 'flex', gap: '4px', marginBottom: 'var(--space-lg)', flexWrap: 'wrap' }}>
                {types.map(t => (
                    <button
                        key={t}
                        onClick={() => setFilterType(t)}
                        className={`btn btn-sm ${filterType === t ? 'btn-primary' : 'btn-ghost'}`}
                    >
                        {t !== 'all' && <span>{TYPE_ICONS[t]}</span>}
                        {t.charAt(0).toUpperCase() + t.slice(1)} ({typeCounts[t]})
                    </button>
                ))}
            </div>

            <table className="data-table">
                <thead>
                    <tr>
                        <th>Type</th>
                        <th>Name</th>
                        <th>Serial</th>
                        <th>Status</th>
                        <th>Notes</th>
                    </tr>
                </thead>
                <tbody>
                    {filtered.map(r => (
                        <tr key={r.id}>
                            <td><span style={{ fontSize: '1.2rem' }}>{TYPE_ICONS[r.type] || '📦'}</span> {r.type}</td>
                            <td style={{ fontWeight: 500 }}>{r.name}</td>
                            <td style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.78rem' }}>{r.serial_number || '—'}</td>
                            <td>
                                <span className={`badge ${r.status === 'available' ? 'badge-success' : r.status === 'deployed' ? 'badge-primary' : r.status === 'maintenance' ? 'badge-warning' : 'badge-neutral'}`}>
                                    {r.status}
                                </span>
                            </td>
                            <td style={{ color: 'var(--text-muted)' }}>{r.notes || '—'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {showCreate && (
                <div className="modal-overlay" onClick={() => setShowCreate(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 className="modal-title">Add Resource</h2>
                            <button onClick={() => setShowCreate(false)} className="btn btn-ghost btn-icon">✕</button>
                        </div>
                        <form onSubmit={handleCreate} className="flex-col gap-md">
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                                <div className="form-group">
                                    <label className="form-label">Name</label>
                                    <input type="text" className="form-input" placeholder="e.g. Yaesu FT-991A" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required autoFocus />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Type</label>
                                    <select className="form-select" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                                        <option value="radio">Radio</option>
                                        <option value="antenna">Antenna</option>
                                        <option value="battery">Battery</option>
                                        <option value="vehicle">Vehicle</option>
                                        <option value="generator">Generator</option>
                                        <option value="other">Other</option>
                                    </select>
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Serial Number</label>
                                <input type="text" className="form-input" value={form.serial_number} onChange={e => setForm({ ...form, serial_number: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Notes</label>
                                <textarea className="form-textarea" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
                            </div>
                            <div className="modal-actions">
                                <button type="button" onClick={() => setShowCreate(false)} className="btn btn-ghost">Cancel</button>
                                <button type="submit" className="btn btn-primary">Add Resource</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
