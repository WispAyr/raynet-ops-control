'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';

interface Event {
    id: string; name: string; description: string; location: string;
    lat: number | null; lng: number | null; status: string;
    start_date: string; end_date: string; created_at: string;
}
interface Deployment {
    id: string; event_id: string; operator_id: string; role: string;
    checkpoint: string; status: string; deployed_at: string;
    transport: string; vehicle_callsign: string;
    callsign: string; operator_name: string; qualifications: string;
}
interface Message {
    id: string; event_id: string; from_callsign: string; to_callsign: string;
    channel: string; content: string; priority: string; msg_type: string; created_at: string;
}
interface Checkpoint {
    id: string; event_id: string; name: string; lat: number; lng: number;
    description: string; status: string;
}
interface Incident {
    id: string; event_id: string; title: string; description: string;
    priority: string; status: string; reported_by: string; assigned_to: string;
    created_at: string; resolved_at: string;
}
interface Channel {
    id: string; event_id: string; name: string; frequency: string;
    mode: string; stakeholder: string; notes: string; created_at: string;
}
interface Operator {
    id: string; callsign: string; name: string; qualifications: string; status: string;
}
interface Vehicle {
    id: string; name: string; serial_number: string; type: string;
}

const TABS = ['Overview', 'Operators', 'Comms Log', 'Checkpoints', 'Channels', 'Incidents'];
const STATUS_FLOW: Record<string, { label: string; next: string; btnClass: string }> = {
    planning: { label: 'Activate Event', next: 'active', btnClass: 'btn-success' },
    active: { label: 'Begin Debrief', next: 'debrief', btnClass: 'btn-warning' },
    debrief: { label: 'Close Event', next: 'closed', btnClass: 'btn-danger' },
};

const PRIORITY_BADGE: Record<string, string> = {
    low: 'badge-neutral', medium: 'badge-primary', high: 'badge-warning', critical: 'badge-danger',
};

const TRANSPORT_ICONS: Record<string, string> = {
    foot: '🚶', vehicle: '🚗', 'cross-talk': '📡',
};

export default function EventDetailPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const [activeTab, setActiveTab] = useState('Overview');
    const [event, setEvent] = useState<Event | null>(null);
    const [deployments, setDeployments] = useState<Deployment[]>([]);
    const [messages, setMessages] = useState<Message[]>([]);
    const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
    const [incidents, setIncidents] = useState<Incident[]>([]);
    const [channels, setChannels] = useState<Channel[]>([]);
    const [allOperators, setAllOperators] = useState<Operator[]>([]);
    const [vehicles, setVehicles] = useState<Vehicle[]>([]);

    // Deploy operator form
    const [showDeploy, setShowDeploy] = useState(false);
    const [deployForm, setDeployForm] = useState({ operator_id: '', role: 'operator', checkpoint: '', transport: 'foot', vehicle_callsign: '' });

    // Add checkpoint form
    const [showAddCp, setShowAddCp] = useState(false);
    const [cpForm, setCpForm] = useState({ name: '', lat: '', lng: '', description: '' });
    const cpMapRef = useRef<HTMLDivElement>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cpMapInstanceRef = useRef<any>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cpMarkerRef = useRef<any>(null);

    // Add channel form
    const [showAddCh, setShowAddCh] = useState(false);
    const [chForm, setChForm] = useState({ name: '', frequency: '', mode: '', stakeholder: '', notes: '' });

    // Add incident form
    const [showAddInc, setShowAddInc] = useState(false);
    const [incForm, setIncForm] = useState({ title: '', description: '', priority: 'medium', reported_by: '' });

    const loadData = useCallback(async () => {
        const res = await fetch(`/api/events/${id}`);
        if (!res.ok) return;
        const data = await res.json();
        setEvent(data.event);
        setDeployments(data.deployments);
        setMessages(data.messages);
        setCheckpoints(data.checkpoints);
        setIncidents(data.incidents);
        setChannels(data.channels || []);
    }, [id]);

    useEffect(() => {
        loadData();
        fetch('/api/operators').then(r => r.json()).then(setAllOperators).catch(() => { });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetch('/api/resources').then(r => r.json()).then((res: any[]) => {
            setVehicles(res.filter((r: any) => r.type === 'vehicle'));
        }).catch(() => { });
    }, [loadData]);

    // SSE for live updates
    useEffect(() => {
        if (!event || event.status !== 'active') return;
        const es = new EventSource(`/api/events/${id}/stream`);
        es.addEventListener('message', () => loadData());
        es.addEventListener('deployment', () => loadData());
        es.addEventListener('deployment_update', () => loadData());
        es.addEventListener('incident', () => loadData());
        es.addEventListener('incident_update', () => loadData());
        return () => es.close();
    }, [event?.status, id, loadData]);

    // Checkpoint map picker
    useEffect(() => {
        if (!showAddCp || !cpMapRef.current) return;
        // Dynamic import to avoid SSR
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        // @ts-ignore - leaflet is loaded dynamically at runtime
        import('leaflet').then((L: any) => {
            if (cpMapInstanceRef.current) {
                cpMapInstanceRef.current.remove();
                cpMapInstanceRef.current = null;
            }

            // Load leaflet CSS
            if (!document.querySelector('link[href*="leaflet.css"]')) {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
                document.head.appendChild(link);
            }

            const center: [number, number] = [
                event?.lat || 55.8642,
                event?.lng || -4.2518
            ];

            const map = L.map(cpMapRef.current!, { zoomControl: true }).setView(center, 13);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap',
            }).addTo(map);

            // Show existing checkpoints
            checkpoints.forEach(cp => {
                if (cp.lat && cp.lng) {
                    L.circleMarker([cp.lat, cp.lng], {
                        radius: 6, color: '#10b981', fillColor: '#10b981', fillOpacity: 0.6,
                    }).addTo(map).bindTooltip(cp.name, { permanent: false });
                }
            });

            // Click to place
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            map.on('click', (e: any) => {
                const { lat, lng } = e.latlng;
                setCpForm(prev => ({ ...prev, lat: lat.toFixed(6), lng: lng.toFixed(6) }));

                if (cpMarkerRef.current) {
                    cpMarkerRef.current.setLatLng([lat, lng]);
                } else {
                    cpMarkerRef.current = L.marker([lat, lng], {
                        icon: L.divIcon({
                            className: '',
                            html: '<div style="width:20px;height:20px;background:#3b82f6;border:3px solid #fff;border-radius:50%;box-shadow:0 0 10px rgba(59,130,246,0.5)"></div>',
                            iconSize: [20, 20],
                            iconAnchor: [10, 10],
                        }),
                    }).addTo(map);
                }
            });

            // Pre-place marker if lat/lng already set
            if (cpForm.lat && cpForm.lng) {
                const lat = parseFloat(cpForm.lat);
                const lng = parseFloat(cpForm.lng);
                cpMarkerRef.current = L.marker([lat, lng], {
                    icon: L.divIcon({
                        className: '',
                        html: '<div style="width:20px;height:20px;background:#3b82f6;border:3px solid #fff;border-radius:50%;box-shadow:0 0 10px rgba(59,130,246,0.5)"></div>',
                        iconSize: [20, 20],
                        iconAnchor: [10, 10],
                    }),
                }).addTo(map);
            }

            cpMapInstanceRef.current = map;
            setTimeout(() => map.invalidateSize(), 100);
        });

        return () => {
            if (cpMapInstanceRef.current) {
                cpMapInstanceRef.current.remove();
                cpMapInstanceRef.current = null;
            }
            cpMarkerRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [showAddCp]);

    async function changeStatus(newStatus: string) {
        await fetch(`/api/events/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus }),
        });
        loadData();
    }

    async function deployOperator(e: React.FormEvent) {
        e.preventDefault();
        await fetch(`/api/events/${id}/deployments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(deployForm),
        });
        setShowDeploy(false);
        setDeployForm({ operator_id: '', role: 'operator', checkpoint: '', transport: 'foot', vehicle_callsign: '' });
        loadData();
    }

    async function standDown(depId: string) {
        await fetch(`/api/events/${id}/deployments`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deployment_id: depId, status: 'stood-down' }),
        });
        loadData();
    }

    async function addCheckpoint(e: React.FormEvent) {
        e.preventDefault();
        await fetch(`/api/events/${id}/checkpoints`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...cpForm, lat: parseFloat(cpForm.lat) || null, lng: parseFloat(cpForm.lng) || null }),
        });
        setShowAddCp(false);
        setCpForm({ name: '', lat: '', lng: '', description: '' });
        loadData();
    }

    async function addChannel(e: React.FormEvent) {
        e.preventDefault();
        await fetch(`/api/events/${id}/channels`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(chForm),
        });
        setShowAddCh(false);
        setChForm({ name: '', frequency: '', mode: '', stakeholder: '', notes: '' });
        loadData();
    }

    async function deleteChannel(channelId: string) {
        await fetch(`/api/events/${id}/channels`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ channel_id: channelId }),
        });
        loadData();
    }

    async function addIncident(e: React.FormEvent) {
        e.preventDefault();
        await fetch(`/api/events/${id}/incidents`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(incForm),
        });
        setShowAddInc(false);
        setIncForm({ title: '', description: '', priority: 'medium', reported_by: '' });
        loadData();
    }

    async function updateIncident(incId: string, status: string) {
        await fetch(`/api/events/${id}/incidents`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ incident_id: incId, status }),
        });
        loadData();
    }

    if (!event) {
        return <div style={{ padding: 'var(--space-xl)', color: 'var(--text-muted)' }}>Loading event...</div>;
    }

    const statusAction = STATUS_FLOW[event.status];
    const deployedCallsigns = new Set(deployments.filter(d => d.status !== 'stood-down').map(d => d.operator_id));
    const availableOps = allOperators.filter(op => !deployedCallsigns.has(op.id));
    const activeDeployments = deployments.filter(d => d.status !== 'stood-down');

    return (
        <div>
            {/* Event Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 'var(--space-lg)' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', marginBottom: '4px' }}>
                        <button onClick={() => router.push('/events')} className="btn btn-ghost btn-sm">← Back</button>
                        {event.status === 'active' && <span className="live-badge">Live</span>}
                    </div>
                    <h1 className="page-title">{event.name}</h1>
                    <div style={{ display: 'flex', gap: 'var(--space-lg)', marginTop: '4px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        {event.location && <span>📍 {event.location}</span>}
                        {event.start_date && <span>📅 {new Date(event.start_date).toLocaleString()}</span>}
                    </div>
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                    {statusAction && (
                        <button className={`btn ${statusAction.btnClass}`} onClick={() => changeStatus(statusAction.next)}>
                            {statusAction.label}
                        </button>
                    )}
                </div>
            </div>

            {/* Quick Stats */}
            <div className="stats-grid" style={{ marginBottom: 'var(--space-lg)', gridTemplateColumns: 'repeat(5, 1fr)' }}>
                <div className="stat-card">
                    <div className="stat-label">Operators</div>
                    <div className="stat-value">{activeDeployments.length}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Checkpoints</div>
                    <div className="stat-value">{checkpoints.length}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Channels</div>
                    <div className="stat-value">{channels.length}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Messages</div>
                    <div className="stat-value">{messages.length}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Open Incidents</div>
                    <div className="stat-value" style={{ color: incidents.filter(i => i.status === 'open' || i.status === 'in-progress').length > 0 ? 'var(--warning)' : undefined }}>
                        {incidents.filter(i => i.status === 'open' || i.status === 'in-progress').length}
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="tabs">
                {TABS.map(tab => (
                    <button key={tab} className={`tab ${activeTab === tab ? 'tab--active' : ''}`} onClick={() => setActiveTab(tab)}>
                        {tab}
                        {tab === 'Channels' && channels.length > 0 && <span style={{ marginLeft: '4px', fontSize: '0.68rem', opacity: 0.6 }}>({channels.length})</span>}
                    </button>
                ))}
            </div>

            {/* =========== Overview Tab =========== */}
            {activeTab === 'Overview' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-lg)' }}>
                    <div className="glass-card" style={{ padding: 'var(--space-lg)' }}>
                        <h3 style={{ marginBottom: 'var(--space-md)' }}>Event Details</h3>
                        <div className="flex-col gap-sm" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            <div><strong>Status:</strong> <span className={`badge ${event.status === 'active' ? 'badge-success' : event.status === 'planning' ? 'badge-primary' : 'badge-neutral'}`}>{event.status}</span></div>
                            {event.description && <div><strong>Description:</strong> {event.description}</div>}
                            {event.location && <div><strong>Location:</strong> {event.location}</div>}
                            {event.start_date && <div><strong>Start:</strong> {new Date(event.start_date).toLocaleString()}</div>}
                            {event.end_date && <div><strong>End:</strong> {new Date(event.end_date).toLocaleString()}</div>}
                            <div><strong>Created:</strong> {new Date(event.created_at).toLocaleString()}</div>
                        </div>
                    </div>
                    <div className="glass-card" style={{ padding: 'var(--space-lg)' }}>
                        <h3 style={{ marginBottom: 'var(--space-md)' }}>Deployed Operators</h3>
                        <div className="flex-col gap-sm">
                            {activeDeployments.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>No operators deployed</p>}
                            {activeDeployments.slice(0, 6).map(dep => (
                                <div key={dep.id} className="operator-card operator-card--deployed">
                                    <div className="operator-avatar">{dep.callsign.slice(0, 2)}</div>
                                    <div className="operator-info">
                                        <div className="operator-callsign">{TRANSPORT_ICONS[dep.transport] || '🚶'} {dep.callsign}</div>
                                        <div className="operator-name">{dep.role}{dep.checkpoint ? ` — ${dep.checkpoint}` : ''}{dep.vehicle_callsign ? ` (${dep.vehicle_callsign})` : ''}</div>
                                    </div>
                                    <span className="status-dot status-dot--deployed"></span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* =========== Operators Tab =========== */}
            {activeTab === 'Operators' && (
                <div>
                    <div className="flex-between" style={{ marginBottom: 'var(--space-md)' }}>
                        <h3>Deployed Operators ({activeDeployments.length})</h3>
                        <button className="btn btn-primary btn-sm" onClick={() => setShowDeploy(true)}>+ Deploy Operator</button>
                    </div>
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Transport</th>
                                <th>Callsign</th>
                                <th>Name</th>
                                <th>Role</th>
                                <th>Checkpoint</th>
                                <th>Vehicle</th>
                                <th>Status</th>
                                <th>Since</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {deployments.map(dep => (
                                <tr key={dep.id} style={{ opacity: dep.status === 'stood-down' ? 0.5 : 1 }}>
                                    <td style={{ fontSize: '1.1rem' }}>{TRANSPORT_ICONS[dep.transport] || '🚶'}</td>
                                    <td className="callsign">{dep.callsign}</td>
                                    <td>{dep.operator_name}</td>
                                    <td>{dep.role}</td>
                                    <td>{dep.checkpoint || '—'}</td>
                                    <td style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.72rem' }}>{dep.vehicle_callsign || '—'}</td>
                                    <td><span className={`badge ${dep.status === 'active' ? 'badge-success' : dep.status === 'assigned' ? 'badge-primary' : 'badge-neutral'}`}>{dep.status}</span></td>
                                    <td style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.78rem' }}>{new Date(dep.deployed_at).toLocaleTimeString()}</td>
                                    <td>
                                        {dep.status !== 'stood-down' && (
                                            <button className="btn btn-ghost btn-sm" onClick={() => standDown(dep.id)}>Stand Down</button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {/* Deploy Operator Modal */}
                    {showDeploy && (
                        <div className="modal-overlay" onClick={() => setShowDeploy(false)}>
                            <div className="modal-content" onClick={e => e.stopPropagation()}>
                                <div className="modal-header">
                                    <h2 className="modal-title">Deploy Operator</h2>
                                    <button onClick={() => setShowDeploy(false)} className="btn btn-ghost btn-icon">✕</button>
                                </div>
                                <form onSubmit={deployOperator} className="flex-col gap-md">
                                    <div className="form-group">
                                        <label className="form-label">Operator</label>
                                        <select className="form-select" value={deployForm.operator_id} onChange={e => setDeployForm({ ...deployForm, operator_id: e.target.value })} required>
                                            <option value="">Select operator...</option>
                                            {availableOps.map(op => (
                                                <option key={op.id} value={op.id}>{op.callsign} — {op.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                                        <div className="form-group">
                                            <label className="form-label">Role</label>
                                            <select className="form-select" value={deployForm.role} onChange={e => setDeployForm({ ...deployForm, role: e.target.value })}>
                                                <option value="operator">Operator</option>
                                                <option value="net-control">Net Control</option>
                                                <option value="checkpoint">Checkpoint</option>
                                                <option value="mobile">Mobile</option>
                                                <option value="logistics">Logistics</option>
                                                <option value="first-aid">First Aid</option>
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Transport</label>
                                            <select className="form-select" value={deployForm.transport} onChange={e => setDeployForm({ ...deployForm, transport: e.target.value })}>
                                                <option value="foot">🚶 On Foot</option>
                                                <option value="vehicle">🚗 In Vehicle</option>
                                                <option value="cross-talk">📡 Cross-talk</option>
                                            </select>
                                        </div>
                                    </div>
                                    {(deployForm.transport === 'vehicle' || deployForm.transport === 'cross-talk') && (
                                        <div className="form-group">
                                            <label className="form-label">Vehicle {deployForm.transport === 'cross-talk' ? '(nearby relay)' : ''}</label>
                                            <select className="form-select" value={deployForm.vehicle_callsign} onChange={e => setDeployForm({ ...deployForm, vehicle_callsign: e.target.value })}>
                                                <option value="">Select vehicle...</option>
                                                {vehicles.map(v => (
                                                    <option key={v.id} value={v.serial_number}>{v.name} ({v.serial_number})</option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                    <div className="form-group">
                                        <label className="form-label">Checkpoint / Location</label>
                                        <input type="text" className="form-input" placeholder="e.g. CP1 Glasgow Green" value={deployForm.checkpoint} onChange={e => setDeployForm({ ...deployForm, checkpoint: e.target.value })} />
                                    </div>
                                    <div className="modal-actions">
                                        <button type="button" onClick={() => setShowDeploy(false)} className="btn btn-ghost">Cancel</button>
                                        <button type="submit" className="btn btn-primary">Deploy</button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* =========== Comms Log Tab =========== */}
            {activeTab === 'Comms Log' && (
                <div>
                    <div className="flex-between" style={{ marginBottom: 'var(--space-md)' }}>
                        <h3>Communication Log ({messages.length} messages)</h3>
                    </div>
                    <div className="msg-log" style={{ maxHeight: '60vh', overflow: 'auto' }}>
                        {messages.map(msg => (
                            <div key={msg.id} className={`msg-entry msg-entry--${msg.priority}`}>
                                <span className="msg-time">{new Date(msg.created_at).toLocaleTimeString()}</span>
                                <span className="msg-from">{msg.from_callsign}</span>
                                <span className="msg-to">→ {msg.to_callsign}</span>
                                <span className="msg-content">{msg.content}</span>
                                <span className="msg-channel">[{msg.channel}]</span>
                                {msg.priority !== 'routine' && <span className={`badge badge-sm ${msg.priority === 'emergency' ? 'badge-danger' : 'badge-warning'}`} style={{ marginLeft: '8px' }}>{msg.priority}</span>}
                            </div>
                        ))}
                        {messages.length === 0 && <p style={{ color: 'var(--text-muted)', padding: 'var(--space-lg)', textAlign: 'center' }}>No messages yet</p>}
                    </div>
                </div>
            )}

            {/* =========== Checkpoints Tab =========== */}
            {activeTab === 'Checkpoints' && (
                <div>
                    <div className="flex-between" style={{ marginBottom: 'var(--space-md)' }}>
                        <h3>Checkpoints ({checkpoints.length})</h3>
                        <button className="btn btn-primary btn-sm" onClick={() => setShowAddCp(true)}>+ Add Checkpoint</button>
                    </div>
                    <div className="event-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
                        {checkpoints.map(cp => (
                            <div key={cp.id} className="glass-card" style={{ padding: 'var(--space-lg)' }}>
                                <div className="flex-between" style={{ marginBottom: 'var(--space-sm)' }}>
                                    <h4>{cp.name}</h4>
                                    <span className={`badge ${cp.status === 'active' ? 'badge-success' : cp.status === 'alert' ? 'badge-danger' : 'badge-neutral'}`}>{cp.status}</span>
                                </div>
                                {cp.description && <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{cp.description}</p>}
                                {cp.lat && cp.lng && (
                                    <p style={{ fontSize: '0.72rem', color: 'var(--text-disabled)', fontFamily: 'JetBrains Mono, monospace', marginTop: 'var(--space-xs)' }}>
                                        {cp.lat.toFixed(5)}, {cp.lng.toFixed(5)}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Add Checkpoint Modal with Map Picker */}
                    {showAddCp && (
                        <div className="modal-overlay" onClick={() => setShowAddCp(false)}>
                            <div className="modal-content" style={{ maxWidth: '700px' }} onClick={e => e.stopPropagation()}>
                                <div className="modal-header">
                                    <h2 className="modal-title">Add Checkpoint</h2>
                                    <button onClick={() => setShowAddCp(false)} className="btn btn-ghost btn-icon">✕</button>
                                </div>
                                <form onSubmit={addCheckpoint} className="flex-col gap-md">
                                    <div className="form-group">
                                        <label className="form-label">Name</label>
                                        <input type="text" className="form-input" placeholder="e.g. CP1 — Start Line" value={cpForm.name} onChange={e => setCpForm({ ...cpForm, name: e.target.value })} required autoFocus />
                                    </div>

                                    {/* Map Picker */}
                                    <div className="form-group">
                                        <label className="form-label">Location — click the map to place checkpoint</label>
                                        <div
                                            ref={cpMapRef}
                                            style={{
                                                height: '300px',
                                                borderRadius: 'var(--radius-md)',
                                                border: '1px solid var(--border)',
                                                overflow: 'hidden',
                                                cursor: 'crosshair',
                                            }}
                                        />
                                        {cpForm.lat && cpForm.lng && (
                                            <div style={{ marginTop: '6px', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem', color: 'var(--primary)' }}>
                                                📍 {cpForm.lat}, {cpForm.lng}
                                            </div>
                                        )}
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">Description</label>
                                        <textarea className="form-textarea" placeholder="Checkpoint details..." value={cpForm.description} onChange={e => setCpForm({ ...cpForm, description: e.target.value })} />
                                    </div>
                                    <div className="modal-actions">
                                        <button type="button" onClick={() => setShowAddCp(false)} className="btn btn-ghost">Cancel</button>
                                        <button type="submit" className="btn btn-primary">Add</button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* =========== Channels Tab =========== */}
            {activeTab === 'Channels' && (
                <div>
                    <div className="flex-between" style={{ marginBottom: 'var(--space-md)' }}>
                        <h3>Radio Channels ({channels.length})</h3>
                        <button className="btn btn-primary btn-sm" onClick={() => setShowAddCh(true)}>+ Add Channel</button>
                    </div>

                    {channels.length > 0 ? (
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Channel</th>
                                    <th>Frequency</th>
                                    <th>Mode</th>
                                    <th>Stakeholder</th>
                                    <th>Notes</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {channels.map(ch => (
                                    <tr key={ch.id}>
                                        <td><strong>{ch.name}</strong></td>
                                        <td style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.82rem' }}>{ch.frequency || '—'}</td>
                                        <td>{ch.mode ? <span className="badge badge-info" style={{ fontSize: '0.68rem' }}>{ch.mode}</span> : '—'}</td>
                                        <td>{ch.stakeholder ? <span className="badge badge-primary" style={{ fontSize: '0.68rem' }}>{ch.stakeholder}</span> : '—'}</td>
                                        <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{ch.notes || '—'}</td>
                                        <td>
                                            <button className="btn btn-ghost btn-sm" onClick={() => deleteChannel(ch.id)} style={{ color: 'var(--danger)' }}>Remove</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="glass-card" style={{ padding: 'var(--space-xl)', textAlign: 'center' }}>
                            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 'var(--space-md)' }}>No radio channels configured for this event</p>
                            <p style={{ color: 'var(--text-disabled)', fontSize: '0.78rem' }}>Add channels for RAYNET Net, Security, Medics, Organisers, etc.</p>
                        </div>
                    )}

                    {/* Add Channel Modal */}
                    {showAddCh && (
                        <div className="modal-overlay" onClick={() => setShowAddCh(false)}>
                            <div className="modal-content" onClick={e => e.stopPropagation()}>
                                <div className="modal-header">
                                    <h2 className="modal-title">Add Radio Channel</h2>
                                    <button onClick={() => setShowAddCh(false)} className="btn btn-ghost btn-icon">✕</button>
                                </div>
                                <form onSubmit={addChannel} className="flex-col gap-md">
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                                        <div className="form-group">
                                            <label className="form-label">Channel Name</label>
                                            <input type="text" className="form-input" placeholder="e.g. RAYNET Net" value={chForm.name} onChange={e => setChForm({ ...chForm, name: e.target.value })} required autoFocus />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Frequency</label>
                                            <input type="text" className="form-input" placeholder="e.g. 145.500 MHz" value={chForm.frequency} onChange={e => setChForm({ ...chForm, frequency: e.target.value })} />
                                        </div>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                                        <div className="form-group">
                                            <label className="form-label">Mode</label>
                                            <select className="form-select" value={chForm.mode} onChange={e => setChForm({ ...chForm, mode: e.target.value })}>
                                                <option value="">Select mode...</option>
                                                <option value="FM">FM</option>
                                                <option value="DMR">DMR</option>
                                                <option value="D-STAR">D-STAR</option>
                                                <option value="Broadnet">Broadnet</option>
                                                <option value="PMR446">PMR446</option>
                                                <option value="SSB">SSB</option>
                                                <option value="APRS">APRS</option>
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Stakeholder</label>
                                            <select className="form-select" value={chForm.stakeholder} onChange={e => setChForm({ ...chForm, stakeholder: e.target.value })}>
                                                <option value="">Select stakeholder...</option>
                                                <option value="RAYNET">RAYNET</option>
                                                <option value="Security">Security</option>
                                                <option value="Medics">Medics</option>
                                                <option value="Organisers">Organisers</option>
                                                <option value="Emergency Services">Emergency Services</option>
                                                <option value="Shared">Shared (Multiple)</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Notes</label>
                                        <input type="text" className="form-input" placeholder="e.g. Primary calling channel" value={chForm.notes} onChange={e => setChForm({ ...chForm, notes: e.target.value })} />
                                    </div>
                                    <div className="modal-actions">
                                        <button type="button" onClick={() => setShowAddCh(false)} className="btn btn-ghost">Cancel</button>
                                        <button type="submit" className="btn btn-primary">Add Channel</button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* =========== Incidents Tab =========== */}
            {activeTab === 'Incidents' && (
                <div>
                    <div className="flex-between" style={{ marginBottom: 'var(--space-md)' }}>
                        <h3>Incidents ({incidents.length})</h3>
                        <button className="btn btn-danger btn-sm" onClick={() => setShowAddInc(true)}>+ Report Incident</button>
                    </div>
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Priority</th>
                                <th>Title</th>
                                <th>Status</th>
                                <th>Reported By</th>
                                <th>Time</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {incidents.map(inc => (
                                <tr key={inc.id}>
                                    <td><span className={`badge ${PRIORITY_BADGE[inc.priority]}`}>{inc.priority}</span></td>
                                    <td><strong>{inc.title}</strong>{inc.description && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{inc.description.slice(0, 80)}</div>}</td>
                                    <td><span className={`badge ${inc.status === 'open' ? 'badge-warning' : inc.status === 'in-progress' ? 'badge-primary' : 'badge-success'}`}>{inc.status}</span></td>
                                    <td>{inc.reported_by || '—'}</td>
                                    <td style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.78rem' }}>{new Date(inc.created_at).toLocaleTimeString()}</td>
                                    <td>
                                        {inc.status === 'open' && <button className="btn btn-ghost btn-sm" onClick={() => updateIncident(inc.id, 'in-progress')}>Acknowledge</button>}
                                        {inc.status === 'in-progress' && <button className="btn btn-success btn-sm" onClick={() => updateIncident(inc.id, 'resolved')}>Resolve</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {showAddInc && (
                        <div className="modal-overlay" onClick={() => setShowAddInc(false)}>
                            <div className="modal-content" onClick={e => e.stopPropagation()}>
                                <div className="modal-header">
                                    <h2 className="modal-title">Report Incident</h2>
                                    <button onClick={() => setShowAddInc(false)} className="btn btn-ghost btn-icon">✕</button>
                                </div>
                                <form onSubmit={addIncident} className="flex-col gap-md">
                                    <div className="form-group">
                                        <label className="form-label">Title</label>
                                        <input type="text" className="form-input" placeholder="Brief incident title" value={incForm.title} onChange={e => setIncForm({ ...incForm, title: e.target.value })} required />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Description</label>
                                        <textarea className="form-textarea" value={incForm.description} onChange={e => setIncForm({ ...incForm, description: e.target.value })} />
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                                        <div className="form-group">
                                            <label className="form-label">Priority</label>
                                            <select className="form-select" value={incForm.priority} onChange={e => setIncForm({ ...incForm, priority: e.target.value })}>
                                                <option value="low">Low</option>
                                                <option value="medium">Medium</option>
                                                <option value="high">High</option>
                                                <option value="critical">Critical</option>
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Reported By</label>
                                            <input type="text" className="form-input" placeholder="Callsign" value={incForm.reported_by} onChange={e => setIncForm({ ...incForm, reported_by: e.target.value })} />
                                        </div>
                                    </div>
                                    <div className="modal-actions">
                                        <button type="button" onClick={() => setShowAddInc(false)} className="btn btn-ghost">Cancel</button>
                                        <button type="submit" className="btn btn-danger">Report Incident</button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
