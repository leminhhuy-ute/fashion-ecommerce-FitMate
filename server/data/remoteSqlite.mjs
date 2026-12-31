// The shared database on Turso, behind the same calls as node:sqlite. SQLite and Turso speak the same SQL, so the
// store works with either. Calls wait for the answer, like node:sqlite does.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Turso drops a connection that is quiet for about 10 seconds, and Vercel freezes servers between requests
const MAX_QUIET_MS = 4000;
const LOCK_WAIT_MS = 8000;

const EXPIRED = /STREAM_EXPIRED|stream has expired|stream not found|STREAM_CLOSED/i;
const LOCKED = /SQLITE_BUSY|database is locked/i;

const BATCH_BYTES = 400_000;

function literal(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL';
  if (typeof value === 'bigint') return String(value);
  if (typeof value !== 'string' || value.includes('\0')) throw new TypeError('Value cannot be stored in the database');
  return `'${value.replaceAll("'", "''")}'`;
}

// Only for the store's own INSERT, UPDATE and DELETE statements, where every ? is a parameter
function fillIn(sql, args) {
  let index = 0;
  const text = sql.replace(/\?/g, () => literal(args[index++]));
  if (index !== args.length) throw new TypeError(`Expected ${index} values, got ${args.length}`);
  return `${text.trim().replace(/;$/, '')};`;
}

// Turso rewrites SQL keywords in capitals, so the column "key" comes back as "KEY". The store's own names have no
// capitals-only column.
function restoreNames(row) {
  if (!row) return row;
  delete row._metadata;
  for (const name of Object.keys(row)) {
    if (!/^[A-Z_]+$/.test(name)) continue;
    row[name.toLowerCase()] = row[name];
    delete row[name];
  }
  return row;
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

export class RemoteSqlite {
  #url;
  #authToken;
  #conn = null;
  #lastUsed = 0;
  #inTransaction = false;
  #batch = null;

  constructor(url, authToken) {
    this.#url = url;
    this.#authToken = authToken || '';
  }

  #open() {
    if (this.#conn && !this.#inTransaction && Date.now() - this.#lastUsed > MAX_QUIET_MS) this.close();
    if (!this.#conn) {
      const Database = require('libsql');
      this.#conn = new Database(this.#url, { authToken: this.#authToken });
    }
    return this.#conn;
  }

  // A dropped connection is opened again. Inside a transaction it cannot be, because the earlier steps are gone.
  #call(work) {
    try {
      return work(this.#open());
    } catch (error) {
      if (this.#inTransaction || !EXPIRED.test(error.message)) throw error;
      this.close();
      return work(this.#open());
    } finally {
      this.#lastUsed = Date.now();
    }
  }

  exec(sql) {
    const begins = /^\s*BEGIN\b/i.test(sql);
    const giveUpAt = Date.now() + LOCK_WAIT_MS;
    for (;;) {
      try {
        this.#call((conn) => conn.exec(sql));
        break;
      } catch (error) {
        // Another server is saving: wait for it, as busy_timeout does for a local file
        if (!begins || !LOCKED.test(error.message) || Date.now() > giveUpAt) {
          // A failed COMMIT or ROLLBACK leaves nothing usable, so the next call starts on a new connection
          if (/^\s*(COMMIT|ROLLBACK;)/i.test(sql)) this.close();
          throw error;
        }
        sleep(40 + Math.random() * 60);
      }
    }
    if (begins) this.#inTransaction = true;
    else if (/^\s*(COMMIT|ROLLBACK\s*;)/i.test(sql)) this.#inTransaction = false;
  }

  /**
   * Sends all the writes made by `work` together instead of one trip each. Turso ends a transaction after 5 seconds,
   * and filling an empty database takes hundreds of writes. `work` must not read.
   */
  batchWrites(work) {
    this.#batch = [];
    try {
      work();
      let chunk = '';
      for (const sql of this.#batch) {
        if (chunk && chunk.length + sql.length > BATCH_BYTES) {
          this.exec(chunk);
          chunk = '';
        }
        chunk += sql;
      }
      if (chunk) this.exec(chunk);
    } finally {
      this.#batch = null;
    }
  }

  prepare(sql) {
    // Prepared again for every call: a kept statement stays tied to the connection state it was made in, so one made
    // before BEGIN would run outside the transaction.
    const run = (method, args) => this.#call((conn) => conn.prepare(sql)[method](args));
    return {
      run: (...args) => (this.#batch ? void this.#batch.push(fillIn(sql, args)) : run('run', args)),
      all: (...args) => run('all', args).map(restoreNames),
      get: (...args) => restoreNames(run('get', args)),
    };
  }

  close() {
    try { this.#conn?.close(); } catch {}
    this.#conn = null;
    this.#inTransaction = false;
  }
}
