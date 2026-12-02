import pg from 'pg';

// Il pool legge la configurazione dalle variabili di ambiente PG.
export const db = new pg.Pool();
db.on('error', error => console.error('Connessione PostgreSQL interrotta', error.message));

export async function initDb() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id uuid PRIMARY KEY,
      handle text UNIQUE NOT NULL,
      password_hash text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash text PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at timestamptz NOT NULL
    );
    CREATE TABLE IF NOT EXISTS rooms (
      code text PRIMARY KEY,
      name text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS saved_rooms (
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      room_code text NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
      PRIMARY KEY (user_id, room_code)
    );
  `);
}
