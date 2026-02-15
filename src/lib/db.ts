import Database from 'better-sqlite3';
import path from 'path';
import bcryptjs from 'bcryptjs';

const DB_PATH = path.join(process.cwd(), 'raynet-ops.db');

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH);
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');
    initSchema(_db);
    seedDefaults(_db);
  }
  return _db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'operator' CHECK(role IN ('controller','operator','observer')),
      callsign TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      location TEXT,
      lat REAL,
      lng REAL,
      status TEXT NOT NULL DEFAULT 'planning' CHECK(status IN ('planning','active','debrief','closed')),
      start_date TEXT,
      end_date TEXT,
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS operators (
      id TEXT PRIMARY KEY,
      callsign TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      qualifications TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','deployed','offline','standby')),
      user_id TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('radio','antenna','battery','vehicle','generator','other')),
      serial_number TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','deployed','maintenance','retired')),
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS deployments (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      operator_id TEXT NOT NULL REFERENCES operators(id),
      role TEXT DEFAULT 'operator',
      checkpoint TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'assigned' CHECK(status IN ('assigned','active','stood-down')),
      transport TEXT DEFAULT 'foot',
      vehicle_callsign TEXT DEFAULT '',
      deployed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS resource_assignments (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      resource_id TEXT NOT NULL REFERENCES resources(id),
      assigned_to_operator_id TEXT REFERENCES operators(id),
      notes TEXT DEFAULT '',
      assigned_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      from_callsign TEXT NOT NULL,
      to_callsign TEXT DEFAULT 'ALL',
      channel TEXT DEFAULT 'NET',
      content TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'routine' CHECK(priority IN ('routine','priority','emergency')),
      msg_type TEXT NOT NULL DEFAULT 'voice' CHECK(msg_type IN ('voice','data','system','note')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS checkpoints (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      lat REAL,
      lng REAL,
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive','alert')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low','medium','high','critical')),
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in-progress','resolved','closed')),
      reported_by TEXT DEFAULT '',
      assigned_to TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS channels (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      frequency TEXT DEFAULT '',
      mode TEXT DEFAULT '',
      stakeholder TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_messages_event ON messages(event_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_deployments_event ON deployments(event_id);
    CREATE INDEX IF NOT EXISTS idx_checkpoints_event ON checkpoints(event_id);
    CREATE INDEX IF NOT EXISTS idx_incidents_event ON incidents(event_id);
    CREATE INDEX IF NOT EXISTS idx_channels_event ON channels(event_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
  `);

  // Schema migrations for existing DBs
  try { db.exec("ALTER TABLE deployments ADD COLUMN transport TEXT DEFAULT 'foot'"); } catch { /* already exists */ }
  try { db.exec("ALTER TABLE deployments ADD COLUMN vehicle_callsign TEXT DEFAULT ''"); } catch { /* already exists */ }
}

function seedDefaults(db: Database.Database) {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCount.count === 0) {
    const { v4: uuidv4 } = require('uuid');
    const hash = bcryptjs.hashSync('raynet2024', 10);

    // Default controller account
    db.prepare(`INSERT INTO users (id, username, password_hash, display_name, role, callsign) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(uuidv4(), 'controller', hash, 'Net Controller', 'controller', 'GC-CONTROL');

    // Default operator account
    db.prepare(`INSERT INTO users (id, username, password_hash, display_name, role, callsign) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(uuidv4(), 'operator', hash, 'Field Operator', 'operator', 'GC-OP1');

    // Default observer account
    db.prepare(`INSERT INTO users (id, username, password_hash, display_name, role, callsign) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(uuidv4(), 'observer', hash, 'Observer', 'observer', 'GC-OBS');

    // Seed some operators
    const ops = [
      { callsign: 'GM8ABC', name: 'John McAllister', quals: 'HF,VHF,Data' },
      { callsign: 'MM0XYZ', name: 'Sarah Campbell', quals: 'VHF,UHF,First Aid' },
      { callsign: 'GM3DEF', name: 'David Robertson', quals: 'HF,VHF,APRS' },
      { callsign: 'MM6GHI', name: 'Emma Wilson', quals: 'VHF,UHF' },
      { callsign: 'GM4JKL', name: 'Robert Burns', quals: 'HF,VHF,UHF,Data,First Aid' },
      { callsign: '2M0MNO', name: 'Claire Stewart', quals: 'VHF,First Aid' },
      { callsign: 'GM0PQR', name: 'Alan Mackenzie', quals: 'HF,VHF,APRS,Data' },
      { callsign: 'MM3STU', name: 'Fiona Douglas', quals: 'VHF,UHF,First Aid' },
    ];

    for (const op of ops) {
      db.prepare(`INSERT INTO operators (id, callsign, name, qualifications) VALUES (?, ?, ?, ?)`)
        .run(uuidv4(), op.callsign, op.name, op.quals);
    }

    // Seed some resources
    const resources = [
      { name: 'Yaesu FT-991A', type: 'radio', serial: 'FT991-001' },
      { name: 'Yaesu FT-70D', type: 'radio', serial: 'FT70-001' },
      { name: 'Yaesu FT-70D', type: 'radio', serial: 'FT70-002' },
      { name: 'Baofeng UV-5R', type: 'radio', serial: 'BF5R-001' },
      { name: 'Baofeng UV-5R', type: 'radio', serial: 'BF5R-002' },
      { name: 'Diamond X-50', type: 'antenna', serial: 'DX50-001' },
      { name: 'Nagoya NA-771', type: 'antenna', serial: 'NA77-001' },
      { name: '12V 100Ah LiFePO4', type: 'battery', serial: 'BAT-001' },
      { name: '12V 50Ah LiFePO4', type: 'battery', serial: 'BAT-002' },
      { name: 'Honda EU22i', type: 'generator', serial: 'GEN-001' },
      { name: 'Land Rover Defender', type: 'vehicle', serial: 'VEH-001' },
      { name: 'VW Transporter', type: 'vehicle', serial: 'VEH-002' },
    ];

    for (const r of resources) {
      db.prepare(`INSERT INTO resources (id, name, type, serial_number) VALUES (?, ?, ?, ?)`)
        .run(uuidv4(), r.name, r.type, r.serial);
    }
  }
}
