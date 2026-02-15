import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';
import { sseManager } from '@/lib/sse';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const deployments = db.prepare(`
    SELECT d.*, o.callsign, o.name as operator_name, o.qualifications
    FROM deployments d
    JOIN operators o ON d.operator_id = o.id
    WHERE d.event_id = ?
    ORDER BY d.deployed_at DESC
  `).all(id);
  return NextResponse.json(deployments);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const db = getDb();
  const depId = uuidv4();

  db.prepare(`
    INSERT INTO deployments (id, event_id, operator_id, role, checkpoint, status, transport, vehicle_callsign)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(depId, id, body.operator_id, body.role || 'operator', body.checkpoint || '', body.status || 'assigned', body.transport || 'foot', body.vehicle_callsign || '');

  // Update operator status
  db.prepare("UPDATE operators SET status = 'deployed' WHERE id = ?").run(body.operator_id);

  const deployment = db.prepare(`
    SELECT d.*, o.callsign, o.name as operator_name, o.qualifications
    FROM deployments d
    JOIN operators o ON d.operator_id = o.id
    WHERE d.id = ?
  `).get(depId);

  sseManager.broadcast(id, 'deployment', deployment);

  return NextResponse.json(deployment, { status: 201 });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const db = getDb();

  if (body.deployment_id && body.status) {
    db.prepare('UPDATE deployments SET status = ?, checkpoint = COALESCE(?, checkpoint), role = COALESCE(?, role) WHERE id = ?')
      .run(body.status, body.checkpoint || null, body.role || null, body.deployment_id);

    if (body.status === 'stood-down') {
      const dep = db.prepare('SELECT operator_id FROM deployments WHERE id = ?').get(body.deployment_id) as { operator_id: string } | undefined;
      if (dep) {
        db.prepare("UPDATE operators SET status = 'available' WHERE id = ?").run(dep.operator_id);
      }
    }

    const deployment = db.prepare(`
      SELECT d.*, o.callsign, o.name as operator_name, o.qualifications
      FROM deployments d
      JOIN operators o ON d.operator_id = o.id
      WHERE d.id = ?
    `).get(body.deployment_id);

    sseManager.broadcast(id, 'deployment_update', deployment);

    return NextResponse.json(deployment);
  }

  return NextResponse.json({ error: 'deployment_id and status required' }, { status: 400 });
}
