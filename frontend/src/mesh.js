import { io } from 'socket.io-client';
import { backendUrl } from './client.js';

// invocata quando voglio entrare in una stanza
// tre funzioni. onPeers aggiorna i partecipanti nell’interfaccia, onMessage
// aggiunge un messaggio ricevuto e onError fa uscire dalla stanza se cade la connessione al backend.
export function connectRoom(code, localStream, { onPeers, onMessage, onError }) {
  const socket = io(backendUrl.origin, {
    auth: { code },
    withCredentials: true, // long polling
    autoConnect: false,
    reconnection: false,
  });
  const peers = new Map();
  let iceConfiguration;

  function publishPeers() {
    // modifica la gui in base ai peer connessi
    onPeers(Array.from(peers.values(), peer => ({
      id: peer.id,
      handle: peer.handle,
      stream: peer.stream,
      state: peer.failed ? 'failed' : peer.connection.connectionState,
      chatReady: peer.chatChannel?.readyState === 'open',
    })));
  }
  
  // Questa funzione associa un RTCDataChannel a un partecipante e configura gli eventi relativi a quel canale.
  function attachChatChannel(peer, channel) {
    peer.chatChannel = channel;// RTCDataChannel
    channel.onopen = publishPeers;
    channel.onclose = publishPeers;
    channel.onmessage = ({ data }) => {
      if (peers.has(peer.id)) onMessage({ handle: peer.handle, text: data });
    };
    publishPeers();
  }

  // Questa funzione viene utilizzata per inviare informazioni di signaling a un altro partecipante, passando attraverso il backend.
  // SDP o ICE
  function sendSignal(to, signal) {
    if (socket.connected) socket.emit('rtc:signal', { to, ...signal });// ...signal è lo Spread Operator, che copia tutte le proprietà enumerabili proprie dell'oggetto signal nel nuovo oggetto.
  }

  // Viene istanziata una nuova connessione WebRTC dedicata a uno specifico partecipante.
  function createPeer(id, handle) {
    const connection = new RTCPeerConnection(iceConfiguration);
    const peer = { id, handle, connection, pendingCandidates: [], stream: null };
    peers.set(id, peer);

    // for each, audio e video
    for (const track of localStream.getTracks()) {
      connection.addTrack(track, localStream);
    }

    connection.ontrack = ({ streams }) => {
      peer.stream = streams[0];
      publishPeers();
    };
    connection.ondatachannel = ({ channel }) => attachChatChannel(peer, channel);

    // Ogni volta che il browser individua un nuovo candidato ICE locale,
    // lo comunica al partecipante remoto attraverso Socket.IO.
    // fa Trickle ICE
    connection.onicecandidate = ({ candidate }) => {
      if (candidate) sendSignal(id, { candidate });
    };
    connection.onconnectionstatechange = publishPeers;

    publishPeers();
    return peer;
  }

  function markPeerFailed(peer) {
    peer.failed = true;
    publishPeers();
  }

  async function sendLocalDescription(peer) {
    // Il browser sceglie se creare un'offerta o una risposta in base allo stato della connessione.
    await peer.connection.setLocalDescription();
    sendSignal(peer.id, { description: peer.connection.localDescription });
  }

  function handleRoomReady({ peers: members, ice }) {
    iceConfiguration = ice;

    for (const { id, handle } of members) {
      // Chi entra crea il canale chat prima dell'offerta, così l'SDP lo include.
      const peer = createPeer(id, handle);
      attachChatChannel(peer, peer.connection.createDataChannel('chat'));
      sendLocalDescription(peer).catch(() => markPeerFailed(peer)); // se la negaziazione fallisce, parte markPeerFailed
    }
  }

  async function handleSignal({ from, handle, description, candidate }) {
    const peer = peers.get(from) ?? createPeer(from, handle);
    const { connection, pendingCandidates } = peer;

    try {
      if (description) {
        await connection.setRemoteDescription(description);

        // I candidati possono arrivare prima della descrizione remota.
        for (const pendingCandidate of pendingCandidates.splice(0)) {
          await connection.addIceCandidate(pendingCandidate);
        }

        if (description.type === 'offer') await sendLocalDescription(peer);
      } else if (connection.remoteDescription) {
        await connection.addIceCandidate(candidate);
      } else {
        pendingCandidates.push(candidate);
      }
    } catch {
      markPeerFailed(peer);
    }
  }

  function removePeer(id) {
    const peer = peers.get(id);
    peers.delete(id);
    peer?.connection.close();
    publishPeers();
  }

  function sendMessage(text) {
    let sent = 0;
    for (const { chatChannel } of peers.values()) {
      if (chatChannel?.readyState !== 'open') continue;

      try {
        chatChannel.send(text);
        sent += 1;
      } catch {
        // Un errore su un canale non interrompe l'invio agli altri peer.
      }
    }
    return { sent, total: peers.size };
  }

  function disconnect() {
    socket.removeAllListeners();
    socket.disconnect();
    for (const { connection } of peers.values()) {
      connection.close();
    }
    peers.clear();
  }

  socket.on('room:ready', handleRoomReady);
  socket.on('rtc:signal', handleSignal);
  socket.on('room:peer-left', removePeer);
  socket.on('connect_error', error => onError(error.message));
  socket.on('disconnect', () => onError('Connessione alla stanza interrotta.'));
  socket.connect();

  return { sendMessage, disconnect };
}
