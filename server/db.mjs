// Created: 15:41 09-Dec-2026
// Updated: 21:57 09-Dec-2026
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export function createDatabase(dbPath = process.env.AMAZON_FOOD_DB_PATH || path.join(ROOT_DIR, 'data', 'amazon-food.db')) {
  const dir = path.dirname(dbPath);
  if (dbPath !== ':memory:' && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT CHECK(category IN ('caqueta','futbol')) NOT NULL,
      prompt TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_index INTEGER NOT NULL,
      difficulty TEXT DEFAULT 'media',
      fact TEXT NOT NULL,
      active INTEGER DEFAULT 1,
      times_shown INTEGER DEFAULT 0,
      times_correct INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attempts (
      id TEXT PRIMARY KEY,
      jornada TEXT NOT NULL,
      participant_name TEXT NOT NULL,
      participant_doc TEXT NOT NULL,
      device_token TEXT NOT NULL,
      mesa TEXT,
      origen TEXT,
      question_ids_json TEXT NOT NULL,
      permutations_json TEXT NOT NULL,
      answers_json TEXT NOT NULL,
      current_index INTEGER DEFAULT 0,
      question_started_at INTEGER NOT NULL,
      status TEXT CHECK(status IN ('in_progress','won','lost','expired')) NOT NULL,
      voucher_code TEXT UNIQUE,
      category TEXT DEFAULT 'caqueta',
      cheat_reason TEXT,
      total_elapsed_ms INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      completed_at TEXT,
      redeemed_at TEXT,
      redeemed_by TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_attempts_jornada_doc ON attempts (jornada, participant_doc);
    CREATE INDEX IF NOT EXISTS idx_attempts_jornada_device ON attempts (jornada, device_token);
    CREATE INDEX IF NOT EXISTS idx_attempts_voucher ON attempts (voucher_code);

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price_cop INTEGER NOT NULL,
      prep_minutes INTEGER DEFAULT 15,
      badge TEXT,
      image_url TEXT NOT NULL,
      available INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT UNIQUE NOT NULL,
      mesa TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT,
      notes TEXT,
      items_json TEXT NOT NULL,
      total_cop INTEGER NOT NULL,
      status TEXT CHECK(status IN ('recibido','en_cocina','listo','entregado')) DEFAULT 'recibido',
      created_at TEXT NOT NULL
    );
  `);

  const existingCols = new Set(
    db.prepare('PRAGMA table_info(attempts)').all().map((c) => c.name)
  );
  if (!existingCols.has('category')) {
    db.exec("ALTER TABLE attempts ADD COLUMN category TEXT DEFAULT 'caqueta';");
  }
  if (!existingCols.has('cheat_reason')) {
    db.exec('ALTER TABLE attempts ADD COLUMN cheat_reason TEXT;');
  }
  if (!existingCols.has('total_elapsed_ms')) {
    db.exec('ALTER TABLE attempts ADD COLUMN total_elapsed_ms INTEGER DEFAULT 0;');
  }

  return db;
}
