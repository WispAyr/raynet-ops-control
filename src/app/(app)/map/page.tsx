'use client';

import { useEffect, useState, useRef } from 'react';

interface Event { id: string; name: string; location: string; lat: number | null; lng: number | null; status: string; }
interface Checkpoint { id: string; name: string; lat: number; lng: number; description: string; status: string; }
interface Deployment {
    id: string; callsign: string; operator_name: string; role: string; checkpoint: string; status: string;
}

export default function MapPage() {
    const [events, setEvents] = useState<Event[]>([]);
    const [activeEvent, setActiveEvent] = useState<string>('');
    const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
    const [deployments, setDeployments] = useState<Deployment[]>([]);
    const mapRef = useRef<HTMLDivElement>(null);
    const mapInstanceRef = useRef<any>(null);
    const markersRef = useRef<any[]>([]);

    useEffect(() => {
        fetch('/api/events').then(r => r.json()).then((evts: Event[]) => {
            setEvents(evts);
            const active = evts.find(e => e.status === 'active');
            if (active) setActiveEvent(active.id);
            else if (evts.length > 0) setActiveEvent(evts[0].id);
        });
    }, []);

    useEffect(() => {
        if (!activeEvent) return;
        fetch(`/api/events/${activeEvent}`).then(r => r.json()).then(data => {
            setCheckpoints(data.checkpoints);
            setDeployments(data.deployments.filter((d: Deployment) => d.status !== 'stood-down'));
        });
    }, [activeEvent]);

    useEffect(() => {
        if (!mapRef.current || mapInstanceRef.current) return;

        // Dynamic Leaflet import
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);

        const script = document.createElement('script');
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        script.onload = () => {
            const L = (window as any).L;
            const map = L.map(mapRef.current, {
                zoomControl: true,
            }).setView([55.8642, -4.2518], 13); // Glasgow centre

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors',
                maxZoom: 19,
            }).addTo(map);

            mapInstanceRef.current = map;
        };
        document.head.appendChild(script);

        return () => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
        };
    }, []);

    // Update markers when data changes
    useEffect(() => {
        const L = (window as any).L;
        if (!mapInstanceRef.current || !L) return;

        // Clear existing markers
        markersRef.current.forEach(m => m.remove());
        markersRef.current = [];

        const map = mapInstanceRef.current;

        // Add checkpoint markers
        checkpoints.forEach(cp => {
            if (cp.lat && cp.lng) {
                const color = cp.status === 'active' ? '#10b981' : cp.status === 'alert' ? '#ef4444' : '#64748b';
                const icon = L.divIcon({
                    className: '',
                    html: `<div style="
            width: 28px; height: 28px; border-radius: 50%; background: ${color};
            border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.4);
            display: flex; align-items: center; justify-content: center;
            font-size: 12px; font-weight: bold; color: white;
          ">CP</div>`,
                    iconSize: [28, 28],
                    iconAnchor: [14, 14],
                });

                const marker = L.marker([cp.lat, cp.lng], { icon })
                    .addTo(map)
                    .bindPopup(`
            <div style="font-family: Inter, sans-serif;">
              <strong>${cp.name}</strong>
              <br><span style="color: ${color}; text-transform: uppercase; font-size: 11px; font-weight: 600;">${cp.status}</span>
              ${cp.description ? `<br><span style="color: #666; font-size: 12px;">${cp.description}</span>` : ''}
            </div>
          `);
                markersRef.current.push(marker);
            }
        });

        // Fit bounds if we have markers
        if (markersRef.current.length > 0) {
            const group = L.featureGroup(markersRef.current);
            map.fitBounds(group.getBounds().pad(0.2));
        }
    }, [checkpoints, deployments]);

    return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', margin: 'calc(-1 * var(--space-lg))', overflow: 'hidden' }}>
            {/* Map Header */}
            <div style={{ padding: '8px var(--space-md)', background: 'var(--bg-deep)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: 'var(--space-md)', flexShrink: 0 }}>
                <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>🗺️ Operations Map</h2>
                <select
                    className="form-select"
                    style={{ width: '280px', padding: '6px 10px', fontSize: '0.82rem' }}
                    value={activeEvent}
                    onChange={e => setActiveEvent(e.target.value)}
                >
                    {events.map(evt => (
                        <option key={evt.id} value={evt.id}>{evt.name}</option>
                    ))}
                </select>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {checkpoints.length} checkpoints · {deployments.length} operators
                </span>
            </div>

            {/* Map Container */}
            <div style={{ flex: 1, position: 'relative' }}>
                <div ref={mapRef} style={{ width: '100%', height: '100%' }} />

                {/* Checkpoint Legend (overlay) */}
                <div style={{
                    position: 'absolute', top: 'var(--space-md)', right: 'var(--space-md)',
                    background: 'var(--glass-bg)', backdropFilter: 'blur(12px)',
                    border: '1px solid var(--glass-border)', borderRadius: 'var(--radius-lg)',
                    padding: 'var(--space-md)', zIndex: 1000, minWidth: '200px',
                }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 'var(--space-sm)' }}>
                        Checkpoints
                    </div>
                    {checkpoints.length === 0 && <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>No checkpoints</p>}
                    {checkpoints.map(cp => (
                        <div key={cp.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0', fontSize: '0.78rem' }}>
                            <span className={`status-dot ${cp.status === 'active' ? 'status-dot--active' : cp.status === 'alert' ? 'status-dot--alert' : 'status-dot--offline'}`}></span>
                            <span style={{ color: 'var(--text-primary)' }}>{cp.name}</span>
                        </div>
                    ))}

                    {deployments.length > 0 && (
                        <>
                            <div style={{ fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginTop: 'var(--space-md)', marginBottom: 'var(--space-sm)', borderTop: '1px solid var(--border-subtle)', paddingTop: 'var(--space-sm)' }}>
                                Deployed
                            </div>
                            {deployments.slice(0, 6).map(dep => (
                                <div key={dep.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '2px 0', fontSize: '0.75rem' }}>
                                    <span className="status-dot status-dot--deployed"></span>
                                    <span className="callsign" style={{ fontSize: '0.72rem' }}>{dep.callsign}</span>
                                    <span style={{ color: 'var(--text-muted)' }}>{dep.checkpoint || dep.role}</span>
                                </div>
                            ))}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
