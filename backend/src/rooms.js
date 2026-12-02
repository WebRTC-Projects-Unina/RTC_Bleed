import { randomInt } from 'node:crypto';
import { db } from './db.js';
import { requireSession } from './auth.js';

const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const ROOM_CODE_LENGTH = 10;
const MAX_ROOM_CODE_ATTEMPTS = 3;

export async function getSavedRoom(userId, code) {
  const { rows: [room] } = await db.query(`
    SELECT rooms.code, rooms.name
    FROM rooms JOIN saved_rooms ON saved_rooms.room_code = rooms.code
    WHERE saved_rooms.user_id = $1 AND rooms.code = $2
  `, [userId, code]);
  return room;
}

async function createSavedRoom(userId, name) {
  for (let attempt = 0; attempt < MAX_ROOM_CODE_ATTEMPTS; attempt += 1) {
    const code = Array.from({ length: ROOM_CODE_LENGTH }, () => {
      return ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
    }).join('');

    // Crea la stanza e la aggiunge all'elenco dell'utente in un'unica operazione.
    const { rowCount } = await db.query(`
      WITH created AS (
        INSERT INTO rooms (code, name) VALUES ($1, $2)
        ON CONFLICT DO NOTHING RETURNING code
      )
      INSERT INTO saved_rooms (user_id, room_code)
      SELECT $3, code FROM created RETURNING room_code
    `, [code, name, userId]);

    if (rowCount) return { code, name };
  }

  throw new Error('Impossibile allocare un codice stanza');
}

export function registerRooms(app) {
  app.use('/api/rooms', requireSession);

  // Restituisce le stanze già salvate dall’utente, ordinate per nome.
  app.get('/api/rooms', async (req, res) => {
    const { rows: rooms } = await db.query(`
      SELECT rooms.code, rooms.name
      FROM rooms JOIN saved_rooms ON saved_rooms.room_code = rooms.code
      WHERE saved_rooms.user_id = $1
      ORDER BY lower(rooms.name), rooms.code
    `, [req.session.id]);

    res.json({ rooms });
  });

  // Riceve un nome, crea una nuova stanza con un codice casuale e la salva nell’elenco dell’utente.
  app.post('/api/rooms', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) return res.status(400).json({ error: 'Inserisci il nome della stanza.' });

    const room = await createSavedRoom(req.session.id, name);
    res.status(201).json({ room });
  });

  // 	Riceve il codice di una stanza esistente e aggiunge quella stanza all’elenco dell’utente. Se il codice è sconosciuto, risponde con 404.
  app.post('/api/rooms/add', async (req, res) => {
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const { rows: [room] } = await db.query('SELECT code, name FROM rooms WHERE code = $1', [code]);
    if (!room) return res.status(404).json({ error: 'Codice stanza sconosciuto.' });

    await db.query(`
      INSERT INTO saved_rooms (user_id, room_code) VALUES ($1, $2)
      ON CONFLICT DO NOTHING
    `, [req.session.id, code]);

    res.json({ room });
  });
}
