import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Pool } from 'pg';
import { readConfig } from '../config.js';

async function migrate() {
  const config = readConfig();
  if (!config.databaseUrl) throw new Error('Set BRIDLE_DATABASE_URL to run migrations.');
  const pool = new Pool({ connectionString: config.databaseUrl, max: 1 });
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query('SELECT pg_advisory_xact_lock(203391, 1)');
      await db.query(`
        CREATE SCHEMA IF NOT EXISTS bridle;
        CREATE TABLE IF NOT EXISTS bridle.environment_binding (
          singleton boolean PRIMARY KEY CHECK (singleton),
          environment text NOT NULL CHECK (environment IN ('mock', 'sandbox'))
        );
        CREATE TABLE IF NOT EXISTS bridle.schema_migrations (
          filename text PRIMARY KEY,
          checksum text NOT NULL,
          applied_at timestamptz NOT NULL DEFAULT now()
        );
      `);
      await db.query(
        'INSERT INTO bridle.environment_binding VALUES (true, $1) ON CONFLICT (singleton) DO NOTHING',
        [config.environment],
      );
      const binding = await db.query<{ environment: string }>('SELECT environment FROM bridle.environment_binding');
      if (binding.rows[0]?.environment !== config.environment) throw new Error('Database belongs to another Bridle environment.');

      const directory = new URL('../../migrations/', import.meta.url);
      const files = (await readdir(directory)).filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/.test(name)).sort();
      const applied = await db.query<{ filename: string; checksum: string }>('SELECT filename, checksum FROM bridle.schema_migrations');
      const checksums = new Map(applied.rows.map((row) => [row.filename, row.checksum]));
      for (const file of checksums.keys()) if (!files.includes(file)) throw new Error('Applied migration is missing: ' + file);
      for (const file of files) {
        const sql = await readFile(new URL(file, directory), 'utf8');
        const checksum = createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
        if (checksums.has(file)) {
          if (checksums.get(file) !== checksum) throw new Error('Applied migration was edited: ' + file);
          continue;
        }
        await db.query(sql);
        await db.query('INSERT INTO bridle.schema_migrations (filename, checksum) VALUES ($1, $2)', [file, checksum]);
      }
      await db.query('COMMIT');
      console.log('Bridle database schema ready (' + config.environment + ').');
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally {
      db.release();
    }
  } finally {
    await pool.end();
  }
}

migrate().catch(() => {
  console.error('Bridle migrations failed. Check the dedicated database, connection and migration history.');
  process.exitCode = 1;
});
