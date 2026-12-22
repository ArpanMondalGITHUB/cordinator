import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import seedData from "../data/seed.json";


export type Db = Database.Database;
export type SeedData = typeof seedData;

const DB_PATH = path.join(process.cwd(),"data","quickops.db")

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS agents (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    skills          TEXT NOT NULL,
    capacity_points INTEGER NOT NULL CHECK (capacity_points >= 0)
  );

  CREATE TABLE IF NOT EXISTS requests (
    id                TEXT PRIMARY KEY,
    title             TEXT NOT NULL,
    priority          INTEGER NOT NULL CHECK (priority IN (1, 2, 3)),
    skill             TEXT NOT NULL CHECK (skill IN ('api', 'ui', 'data', 'security')),
    effort_points     INTEGER NOT NULL CHECK (effort_points IN (1, 2, 3, 4, 5)),
    created_at        TEXT NOT NULL,
    assigned_agent_id TEXT REFERENCES agents (id),
    unassigned_reason TEXT CHECK (unassigned_reason IN ('no_matching_skill', 'no_capacity')),
    CHECK (assigned_agent_id IS NULL OR unassigned_reason IS NULL)
  );
`;

export function openDb(dbPath: string = DB_PATH): Db {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  return db;
}

export function seedIfEmpty(db: Db, seed: SeedData = seedData): void {
  const insertAgent = db.prepare(`
    INSERT INTO agents (id, name, skills, capacity_points)
    VALUES (?, ?, ?, ?)
  `);
  const insertRequest = db.prepare(`
    INSERT INTO requests (id, title, priority, skill, effort_points, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const seedAll = db.transaction(() => {
    const hasAgents = db.prepare("SELECT 1 FROM agents LIMIT 1").get() !== undefined;
    if (hasAgents) return;

    for (const a of seed.agents) {
      insertAgent.run(a.id, a.name, JSON.stringify(a.skills), a.capacityPoints);
    }
    for (const r of seed.requests) {
      insertRequest.run(
        r.id,
        r.title,
        r.priority,
        r.skill,
        r.effortPoints,
        new Date(r.createdAt).toISOString()
      );
    }
  });

  seedAll.immediate();
}

const globalForDb = globalThis as typeof globalThis & { quickopsDb?: Db };

export function getDb(): Db {
  if (!globalForDb.quickopsDb) {
    const db = openDb();
    seedIfEmpty(db);
    globalForDb.quickopsDb = db;
  }
  return globalForDb.quickopsDb;
}