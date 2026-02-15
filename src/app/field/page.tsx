'use client';

import { useEffect, useState, useRef } from 'react';

interface MyDeployment {
    id: string; event_id: string; operator_id: string; role: string; checkpoint: string;
    status: string; transport: string; vehicle_callsign: string;
    event_name?: string;
}
interface Channel {
    id: string; name: string; frequency: string; mode: string; stakeholder: string;
}
interface Incident {
    id: string; title: string; description: string; priority: string;
    status: string; created_at: string;
}
interface Operator {
    id: string; callsign: string; name: string; status: string;
}

type FieldTab = 'status' | 'comms' | 'tasks' | 'camera';

const STATUS_OPTIONS = [
    { value: 'available', label: 'Available', icon: '🟢', color: '#10b981' },
    { value: 'deployed', label: 'Deployed', icon: '🔵', color: '#3b82f6' },
    { value: 'standby', label: 'Standby', icon: '🟡', color: '#f59e0b' },
    { value: 'offline', label: 'Off Shift', icon: '⚫', color: '#6b7280' },
];

const PRIORITY_COLORS: Record<string, string> = {
    low: '#6b7280', medium: '#3b82f6', high: '#f59e0b', critical: '#ef4444',
};

export default function FieldApp() {
    const [tab, setTab] = useState<FieldTab>('status');
    const [operators, setOperators] = useState<Operator[]>([]);
    const [selectedOp, setSelectedOp] = useState<string>('');
    const [currentOp, setCurrentOp] = useState<Operator | null>(null);
    const [deployment, setDeployment] = useState<MyDeployment | null>(null);
    const [channels, setChannels] = useState<Channel[]>([]);
    const [incidents, setIncidents] = useState<Incident[]>([]);
    const [msgContent, setMsgContent] = useState('');
    const [msgPriority, setMsgPriority] = useState('routine');
    const [msgSent, setMsgSent] = useState(false);
    const [uploadStatus, setUploadStatus] = useState<string>('');
    const [uploadPreview, setUploadPreview] = useState<string>('');
    const [caption, setCaption] = useState('');
    const fileRef = useRef<HTMLInputElement>(null);

    // Load operators list for selection
    useEffect(() => {
        fetch('/api/operators').then(r => r.json()).then(setOperators).catch(() => { });
    }, []);

    // Load operator data when selected
    useEffect(() => {
        if (!selectedOp) return;
        const op = operators.find(o => o.id === selectedOp);
        setCurrentOp(op || null);

        // Find active deployment
        fetch('/api/events').then(r => r.json()).then((events: { id: string; name: string; status: string }[]) => {
            const activeEvents = events.filter(e => e.status === 'active');
            activeEvents.forEach(evt => {
                fetch(`/api/events/${evt.id}`).then(r => r.json()).then(data => {
                    const myDep = data.deployments?.find((d: MyDeployment) => d.operator_id === selectedOp && d.status !== 'stood-down');
                    if (myDep) {
                        setDeployment({ ...myDep, event_name: evt.name });
                        setChannels(data.channels || []);
                        setIncidents(data.incidents?.filter((i: Incident) => i.status === 'open' || i.status === 'in-progress') || []);
                    }
                });
            });
        });
    }, [selectedOp, operators]);

    async function updateStatus(newStatus: string) {
        if (!selectedOp) return;
        await fetch(`/api/operators/${selectedOp}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus }),
        });
        setCurrentOp(prev => prev ? { ...prev, status: newStatus } : null);
    }

    async function sendMessage(e: React.FormEvent) {
        e.preventDefault();
        if (!deployment || !currentOp) return;
        await fetch(`/api/events/${deployment.event_id}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                from_callsign: currentOp.callsign,
                to_callsign: 'NET-CONTROL',
                channel: 'FIELD',
                content: msgContent,
                priority: msgPriority,
                msg_type: 'voice',
            }),
        });
        setMsgContent('');
        setMsgSent(true);
        setTimeout(() => setMsgSent(false), 2000);
    }

    async function handleUpload() {
        const file = fileRef.current?.files?.[0];
        if (!file) return;
        setUploadStatus('Uploading...');

        const formData = new FormData();
        formData.append('file', file);
        formData.append('caption', caption);
        formData.append('event_id', deployment?.event_id || '');
        formData.append('from_callsign', currentOp?.callsign || 'FIELD');

        try {
            const res = await fetch('/api/uploads', { method: 'POST', body: formData });
            if (res.ok) {
                const data = await res.json();
                setUploadStatus('✅ Uploaded successfully');
                // Also send a message to comms log with the image
                if (deployment && currentOp) {
                    await fetch(`/api/events/${deployment.event_id}/messages`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            from_callsign: currentOp.callsign,
                            to_callsign: 'NET-CONTROL',
                            channel: 'FIELD',
                            content: `📷 ${caption || 'Photo from field'} — ${data.url}`,
                            priority: 'routine',
                            msg_type: 'data',
                        }),
                    });
                }
                setTimeout(() => { setUploadStatus(''); setUploadPreview(''); setCaption(''); }, 3000);
            } else {
                setUploadStatus('❌ Upload failed');
            }
        } catch {
            setUploadStatus('❌ Network error');
        }
    }

    function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => setUploadPreview(ev.target?.result as string);
            reader.readAsDataURL(file);
        }
    }

    // Operator selection screen
    if (!selectedOp) {
        return (
            <div className="field-container">
                <div className="field-header">
                    <div className="field-logo">📡</div>
                    <h1 className="field-title">RAYNET Field</h1>
                    <p className="field-subtitle">Select your callsign to begin</p>
                </div>
                <div className="field-op-list">
                    {operators.map(op => (
                        <button key={op.id} className="field-op-btn" onClick={() => setSelectedOp(op.id)}>
                            <span className="field-op-callsign">{op.callsign}</span>
                            <span className="field-op-name">{op.name}</span>
                            <span className={`field-op-status field-op-status--${op.status}`}>{op.status}</span>
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="field-container">
            {/* Header / Identity */}
            <div className="field-identity">
                <div className="field-identity-left">
                    <button className="field-back" onClick={() => { setSelectedOp(''); setDeployment(null); setCurrentOp(null); }}>←</button>
                    <div>
                        <div className="field-my-callsign">{currentOp?.callsign}</div>
                        <div className="field-my-name">{currentOp?.name}</div>
                    </div>
                </div>
                {deployment && (
                    <div className="field-event-badge">
                        <span className="field-event-dot"></span>
                        {deployment.event_name}
                    </div>
                )}
            </div>

            {/* Tab Content */}
            <div className="field-content">
                {/* ===== Status Tab ===== */}
                {tab === 'status' && (
                    <div className="field-section">
                        <h2 className="field-section-title">My Status</h2>
                        <div className="field-status-grid">
                            {STATUS_OPTIONS.map(s => (
                                <button
                                    key={s.value}
                                    className={`field-status-btn ${currentOp?.status === s.value ? 'field-status-btn--active' : ''}`}
                                    style={{ '--status-color': s.color } as React.CSSProperties}
                                    onClick={() => updateStatus(s.value)}
                                >
                                    <span className="field-status-icon">{s.icon}</span>
                                    <span className="field-status-label">{s.label}</span>
                                </button>
                            ))}
                        </div>

                        {deployment && (
                            <>
                                <h2 className="field-section-title" style={{ marginTop: '24px' }}>Current Assignment</h2>
                                <div className="field-assignment-card">
                                    <div className="field-assign-row"><span className="field-assign-label">Event</span><span className="field-assign-value">{deployment.event_name}</span></div>
                                    <div className="field-assign-row"><span className="field-assign-label">Role</span><span className="field-assign-value">{deployment.role}</span></div>
                                    <div className="field-assign-row"><span className="field-assign-label">Location</span><span className="field-assign-value">{deployment.checkpoint || 'Not assigned'}</span></div>
                                    <div className="field-assign-row"><span className="field-assign-label">Transport</span><span className="field-assign-value">{deployment.transport === 'foot' ? '🚶 On Foot' : deployment.transport === 'vehicle' ? '🚗 Vehicle' : '📡 Cross-talk'}</span></div>
                                    {deployment.vehicle_callsign && <div className="field-assign-row"><span className="field-assign-label">Vehicle</span><span className="field-assign-value">{deployment.vehicle_callsign}</span></div>}
                                </div>
                            </>
                        )}

                        {channels.length > 0 && (
                            <>
                                <h2 className="field-section-title" style={{ marginTop: '24px' }}>Radio Channels</h2>
                                <div className="field-channels">
                                    {channels.map(ch => (
                                        <div key={ch.id} className="field-channel-card">
                                            <div className="field-channel-name">{ch.name}</div>
                                            <div className="field-channel-freq">{ch.frequency}</div>
                                            {ch.mode && <span className="field-channel-mode">{ch.mode}</span>}
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                )}

                {/* ===== Comms Tab ===== */}
                {tab === 'comms' && (
                    <div className="field-section">
                        <h2 className="field-section-title">Quick Message to Net Control</h2>
                        {!deployment ? (
                            <p className="field-muted">You must be deployed to an active event to send messages.</p>
                        ) : (
                            <form onSubmit={sendMessage} className="field-msg-form">
                                <textarea
                                    className="field-msg-input"
                                    placeholder="Type your message..."
                                    value={msgContent}
                                    onChange={e => setMsgContent(e.target.value)}
                                    rows={4}
                                    required
                                />
                                <div className="field-msg-priority">
                                    {['routine', 'priority', 'emergency'].map(p => (
                                        <button
                                            key={p}
                                            type="button"
                                            className={`field-priority-btn ${msgPriority === p ? 'field-priority-btn--active' : ''} field-priority-btn--${p}`}
                                            onClick={() => setMsgPriority(p)}
                                        >
                                            {p}
                                        </button>
                                    ))}
                                </div>
                                <button type="submit" className="field-send-btn" disabled={!msgContent.trim()}>
                                    {msgSent ? '✓ Sent!' : 'Send to Net Control'}
                                </button>
                            </form>
                        )}
                    </div>
                )}

                {/* ===== Tasks Tab ===== */}
                {tab === 'tasks' && (
                    <div className="field-section">
                        <h2 className="field-section-title">Active Incidents / Taskings</h2>
                        {incidents.length === 0 ? (
                            <div className="field-empty">
                                <span className="field-empty-icon">✓</span>
                                <p>No active taskings</p>
                            </div>
                        ) : (
                            <div className="field-task-list">
                                {incidents.map(inc => (
                                    <div key={inc.id} className="field-task-card" style={{ borderLeftColor: PRIORITY_COLORS[inc.priority] || '#6b7280' }}>
                                        <div className="field-task-header">
                                            <span className="field-task-priority" style={{ background: PRIORITY_COLORS[inc.priority] }}>{inc.priority}</span>
                                            <span className="field-task-time">{new Date(inc.created_at).toLocaleTimeString()}</span>
                                        </div>
                                        <h3 className="field-task-title">{inc.title}</h3>
                                        {inc.description && <p className="field-task-desc">{inc.description}</p>}
                                        <div className="field-task-actions">
                                            {inc.status === 'open' && (
                                                <button className="field-action-btn field-action-btn--accept" onClick={() => {
                                                    fetch(`/api/events/${deployment?.event_id}/incidents`, {
                                                        method: 'PATCH',
                                                        headers: { 'Content-Type': 'application/json' },
                                                        body: JSON.stringify({ incident_id: inc.id, status: 'in-progress' }),
                                                    });
                                                    setIncidents(prev => prev.map(i => i.id === inc.id ? { ...i, status: 'in-progress' } : i));
                                                }}>Accept</button>
                                            )}
                                            {inc.status === 'in-progress' && (
                                                <button className="field-action-btn field-action-btn--complete" onClick={() => {
                                                    fetch(`/api/events/${deployment?.event_id}/incidents`, {
                                                        method: 'PATCH',
                                                        headers: { 'Content-Type': 'application/json' },
                                                        body: JSON.stringify({ incident_id: inc.id, status: 'resolved' }),
                                                    });
                                                    setIncidents(prev => prev.filter(i => i.id !== inc.id));
                                                }}>Complete</button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ===== Camera Tab ===== */}
                {tab === 'camera' && (
                    <div className="field-section">
                        <h2 className="field-section-title">Send Photo / Video</h2>
                        {!deployment ? (
                            <p className="field-muted">Deploy to an active event to send media.</p>
                        ) : (
                            <div className="field-camera">
                                <input
                                    ref={fileRef}
                                    type="file"
                                    accept="image/*,video/*"
                                    capture="environment"
                                    onChange={handleFileChange}
                                    style={{ display: 'none' }}
                                    id="field-camera-input"
                                />

                                {uploadPreview ? (
                                    <div className="field-preview-area">
                                        {uploadPreview.startsWith('data:video') ? (
                                            <video src={uploadPreview} controls className="field-preview-media" />
                                        ) : (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={uploadPreview} alt="Preview" className="field-preview-media" />
                                        )}
                                        <input
                                            type="text"
                                            className="field-caption-input"
                                            placeholder="Add caption..."
                                            value={caption}
                                            onChange={e => setCaption(e.target.value)}
                                        />
                                        <button className="field-send-btn" onClick={handleUpload}>
                                            📤 Send to Dispatch
                                        </button>
                                    </div>
                                ) : (
                                    <div className="field-camera-buttons">
                                        <label htmlFor="field-camera-input" className="field-camera-btn">
                                            <span className="field-camera-icon">📷</span>
                                            <span>Take Photo</span>
                                        </label>
                                        <label htmlFor="field-camera-input" className="field-camera-btn" onClick={() => {
                                            if (fileRef.current) fileRef.current.setAttribute('capture', 'environment');
                                        }}>
                                            <span className="field-camera-icon">🎥</span>
                                            <span>Record Video</span>
                                        </label>
                                    </div>
                                )}

                                {uploadStatus && (
                                    <div className="field-upload-status">{uploadStatus}</div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Bottom Navigation */}
            <nav className="field-nav">
                <button className={`field-nav-btn ${tab === 'status' ? 'field-nav-btn--active' : ''}`} onClick={() => setTab('status')}>
                    <span className="field-nav-icon">📊</span>
                    <span className="field-nav-label">Status</span>
                </button>
                <button className={`field-nav-btn ${tab === 'comms' ? 'field-nav-btn--active' : ''}`} onClick={() => setTab('comms')}>
                    <span className="field-nav-icon">💬</span>
                    <span className="field-nav-label">Comms</span>
                </button>
                <button className={`field-nav-btn ${tab === 'tasks' ? 'field-nav-btn--active' : ''}`} onClick={() => setTab('tasks')}>
                    <span className="field-nav-icon">📋</span>
                    <span className="field-nav-label">Tasks</span>
                    {incidents.length > 0 && <span className="field-nav-badge">{incidents.length}</span>}
                </button>
                <button className={`field-nav-btn ${tab === 'camera' ? 'field-nav-btn--active' : ''}`} onClick={() => setTab('camera')}>
                    <span className="field-nav-icon">📷</span>
                    <span className="field-nav-label">Camera</span>
                </button>
            </nav>
        </div>
    );
}
