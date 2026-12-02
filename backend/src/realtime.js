import { createHmac } from 'node:crypto';
import { readSession } from './auth.js';
import { getSavedRoom } from './rooms.js';

const TURN_CREDENTIAL_TTL_SECONDS = 12 * 60 * 60;

function createIceConfiguration(userId) {
  const turnHost = process.env.TURN_PUBLIC_IP;
  const expiresAt = Math.floor(Date.now() / 1000) + TURN_CREDENTIAL_TTL_SECONDS;
  const username = `${expiresAt}:${userId}`;
  const credential = createHmac('sha1', process.env.TURN_SHARED_SECRET)
    .update(username)
    .digest('base64');

  return {
    iceTransportPolicy: process.env.ICE_TRANSPORT_POLICY === 'relay' ? 'relay' : 'all',
    iceServers: [
      { urls: `stun:${turnHost}:3478` },
      {
        urls: [
          `turn:${turnHost}:3478?transport=udp`,
          `turn:${turnHost}:3478?transport=tcp`,
        ],
        username,
        credential,
      },
    ],
  };
}

async function authorizeRoomSocket(socket, next) {
  try {
    const { headers, auth } = socket.handshake;
    const user = await readSession(headers);
    if (!user) return next(new Error('Accedi per continuare.'));

    const savedRoom = await getSavedRoom(user.id, auth.code);
    if (!savedRoom) return next(new Error('Stanza non disponibile.'));

    socket.data.user = user;
    socket.data.roomChannel = `room:${savedRoom.code}`;
    next();
  } catch (error) {
    console.error(error);
    next(new Error('Impossibile aprire la stanza.'));
  }
}

export function registerRealtime(io) {
  io.use(authorizeRoomSocket);

  io.on('connection', socket => {
    const { user, roomChannel } = socket.data;
    const memberIds = io.sockets.adapter.rooms.get(roomChannel) ?? []; //recupera gli ID dei socket già nella stanza. Se la stanza è vuota, ?? [] usa una lista vuota.
    const peers = Array.from(memberIds, id => ({
      id,
      handle: io.sockets.sockets.get(id).data.user.handle,
    }));

    socket.join([roomChannel, `session:${user.token_hash}`]);
    socket.emit('room:ready', { peers, ice: createIceConfiguration(user.id) });

    socket.on('rtc:signal', signal => {
      const recipient = io.sockets.sockets.get(signal?.to); // ottengo il vero destinatario
      if (!recipient?.rooms.has(roomChannel) || recipient === socket) return; // ignoro se il destinatario non è in nessuna room

      const { description, candidate } = signal;
      recipient.emit('rtc:signal', {
        from: socket.id,
        handle: user.handle,
        description,
        candidate,
      });
    });

    const expiryTimer = setTimeout(() => socket.disconnect(true), user.expires_at - Date.now());
    socket.on('disconnecting', () => {
      clearTimeout(expiryTimer);
      socket.to(roomChannel).emit('room:peer-left', socket.id);
    });
  });
}
