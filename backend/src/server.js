import { createServer } from 'node:https';
import { readFileSync } from 'node:fs';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { initDb } from './db.js';
import { registerAuth } from './auth.js';
import { registerRooms } from './rooms.js';
import { registerRealtime } from './realtime.js';

const webOrigin = new URL(process.env.WEB_ORIGIN).origin;
const corsOptions = { origin: webOrigin, credentials: true };

const app = express();
app.disable('x-powered-by');

const server = createServer({
  key: readFileSync('/tls/server.key'),
  cert: readFileSync('/tls/server.crt'),
  minVersion: 'TLSv1.2',
}, app);

const io = new Server(server, { cors: corsOptions });

app.use('/api', cors(corsOptions), express.json());
app.get('/api/health', (_req, res) => res.json({ ok: true }));

registerAuth(app, tokenHash => {
  io.in(`session:${tokenHash}`).disconnectSockets(true);
});
registerRooms(app);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Risorsa non trovata.' }));

app.use((error, _req, res, _next) => {
  if (error.status === 400 || error.status === 413) {
    return res.status(error.status).json({ error: 'Richiesta non valida.' });
  }

  console.error(error);
  res.status(500).json({ error: 'Errore del server. Riprova.' });
});

registerRealtime(io);
await initDb();

server.listen(3443, '0.0.0.0', () => {
  console.info('API HTTPS e Socket.IO sulla porta 3443');
});
