import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RemoteSqlite } from '../data/remoteSqlite.mjs';

// The same library opens a local file, so the calls can be checked without a Turso account
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fitmate_remote_'));
const db = new RemoteSqlite(path.join(dir, 'shared.db'));
test.after(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('The shared database answers like node:sqlite, and batched writes keep every character', () => {
  db.exec('CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT, price REAL);');
  db.prepare('INSERT INTO notes VALUES (?, ?, ?)').run(1, null, 1.5);
  assert.deepEqual({ ...db.prepare('SELECT * FROM notes WHERE id = ?').get(1) }, { id: 1, body: null, price: 1.5 });
  assert.equal(db.prepare('SELECT * FROM notes WHERE id = ?').get(9), undefined);

  const text = `Áo "Lê's"; DROP TABLE notes; -- ? $1 $& \n{"a":"b"}`;
  db.exec('BEGIN IMMEDIATE;');
  db.batchWrites(() => {
    db.prepare('INSERT INTO notes VALUES (?, ?, ?)').run(2, text, null);
    db.prepare('UPDATE notes SET body = ? WHERE id = ?').run('mới', 1);
  });
  db.exec('COMMIT;');
  assert.deepEqual(db.prepare('SELECT body FROM notes ORDER BY id').all().map((row) => row.body), ['mới', text]);
});

test('A failed batch leaves nothing behind after the rollback', () => {
  db.exec('BEGIN IMMEDIATE;');
  assert.throws(() => db.batchWrites(() => {
    db.prepare('INSERT INTO notes VALUES (?, ?, ?)').run(3, 'x', 0);
    db.prepare('INSERT INTO notes VALUES (?, ?, ?)').run(1, 'trùng', 0);
  }), /UNIQUE/);
  db.exec('ROLLBACK;');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM notes').get().n, 2);
});

test('Column names that Turso returns in capitals are restored', () => {
  assert.deepEqual({ ...db.prepare('SELECT id AS "KEY", body AS createdAt FROM notes WHERE id = 1').get() }, { key: 1, createdAt: 'mới' });
  assert.deepEqual(db.prepare('SELECT id AS "KEY" FROM notes ORDER BY id').all().map((row) => row.key), [1, 2]);
});
