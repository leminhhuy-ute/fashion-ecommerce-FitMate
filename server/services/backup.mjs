import fs from 'node:fs';
import path from 'node:path';
import { getRawSqliteConnection, loadDb } from '../data/store.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP = 14;

/** Writes one consistent copy of the database into `dir` and keeps the newest ones. Returns the new file. */
export function backupDatabase(dir, now = new Date()) {
  loadDb(); // Throws when the data is damaged, so a bad copy never pushes out a good one
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `fitmate-${now.toISOString().replace(/[:.]/g, '-')}.db`);
  getRawSqliteConnection().prepare('VACUUM INTO ?').run(file);
  const copies = fs.readdirSync(dir).filter((name) => /^fitmate-.*\.db$/.test(name)).sort();
  for (const name of copies.slice(0, -KEEP)) fs.rmSync(path.join(dir, name));
  return file;
}

/** Backs up at start and then daily, when FITMATE_BACKUP_DIR is set. */
export function startBackups(dir = process.env.FITMATE_BACKUP_DIR) {
  if (!dir) return;
  const run = () => {
    try {
      console.log('Database backup written to', backupDatabase(path.resolve(dir)));
    } catch (error) {
      console.error('Database backup failed:', error.message);
    }
  };
  run();
  setInterval(run, DAY_MS).unref();
}
