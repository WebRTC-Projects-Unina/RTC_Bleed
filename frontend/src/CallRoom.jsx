import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Mic, MicOff, Video as Camera, VideoOff } from 'lucide-react';
import { connectRoom } from './mesh.js';
import { RoomChat } from './RoomChat.jsx';

const CHAT_HISTORY_LIMIT = 200;

const peerStatus = {
  new: 'Connessione in corso',
  connecting: 'Connessione in corso',
  connected: 'Connesso',
  disconnected: 'Connessione interrotta',
  failed: 'Connessione non riuscita',
  closed: 'Disconnesso',
};

function VideoTile({ handle, stream, local, cameraOff, state }) {
  const videoRef = useRef(null);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    video.srcObject = stream;

    if (stream) {
      video.play().catch(error => {
        if (error.name === 'NotAllowedError') setPlaybackBlocked(true);
      });
    }

    return () => {
      video.srcObject = null;
    };
  }, [stream]);

  return (
    <figure className="tile">
      <video ref={videoRef} autoPlay playsInline muted={local} onPlaying={() => setPlaybackBlocked(false)} />
      {(!stream || cameraOff) && (
        <div className="tile-placeholder" aria-hidden="true">{handle[0].toUpperCase()}</div>
      )}
      {playbackBlocked && (
        <button className="play-audio" onClick={() => videoRef.current.play().catch(() => {})}>
          Attiva audio
        </button>
      )}
      <figcaption>
        <strong>{local ? 'Tu' : `@${handle}`}</strong>
        <span>{peerStatus[state]}</span>
      </figcaption>
    </figure>
  );
}

export function CallRoom({ room, user, leave }) {
  const [localStream, setLocalStream] = useState(null);
  const [peers, setPeers] = useState([]);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [messages, setMessages] = useState([]);
  const connectionRef = useRef(null);
  const nextMessageId = useRef(0);

  const addMessage = useCallback(({ handle, text, local = false }) => {
    const message = { id: nextMessageId.current++, handle, text, local };
    setMessages(previous => [...previous, message].slice(-CHAT_HISTORY_LIMIT));
  }, []);

  useEffect(() => {
    let active = true;
    let capturedStream;

    async function joinRoom() {
      try {
        capturedStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        if (!active) {
          capturedStream.getTracks().forEach(track => track.stop());
          return;
        }

        setLocalStream(capturedStream);
        connectionRef.current = connectRoom(room.code, capturedStream, {
          onPeers: nextPeers => {
            if (active) setPeers(nextPeers);
          },
          onMessage: addMessage,
          onError: message => {
            if (active) leave(message);
          },
        });
      } catch {
        if (active) leave('Per entrare, consenti l’accesso a videocamera e microfono.');
      }
    }

    joinRoom();

    return () => {
      active = false;
      connectionRef.current?.disconnect();
      connectionRef.current = null;
      capturedStream?.getTracks().forEach(track => track.stop());
    };
  }, [room.code, leave, addMessage]);

  function sendChatMessage(text) {
    const result = connectionRef.current?.sendMessage(text) ?? { sent: 0, total: 0 };
    if (result.sent > 0) addMessage({ handle: user.handle, text, local: true });
    return result;
  }

  function toggleTrack(kind) {
    const track = localStream.getTracks().find(track => track.kind === kind);
    track.enabled = !track.enabled;
    if (kind === 'audio') setMuted(!track.enabled);
    else setCameraOff(!track.enabled);
  }

  const canSendMessage = peers.some(peer => peer.chatReady);

  return (
    <main className="call-layout">
      <header className="meeting-heading">
        <div>
          <h1>{room.name}</h1>
          <p>Codice <code>{room.code}</code></p>
        </div>
        <button className="leave" onClick={() => leave()}><ArrowLeft size={16} /> Lascia</button>
      </header>

      <div className="meeting">
        {!localStream && <p className="room-hint">In attesa di videocamera e microfono…</p>}
        {localStream && !peers.length && <p className="room-hint">In attesa di altri partecipanti.</p>}
        <div className="tiles">
          <VideoTile handle={user.handle} stream={localStream} local cameraOff={cameraOff} />
          {peers.map(peer => (
            <VideoTile key={peer.id} handle={peer.handle} stream={peer.stream} state={peer.state} />
          ))}
        </div>

        <div className="media-controls">
          <button
            className="control"
            disabled={!localStream}
            aria-pressed={muted}
            onClick={() => toggleTrack('audio')}
          >
            {muted ? <MicOff size={19} /> : <Mic size={19} />} Microfono
          </button>
          <button
            className="control"
            disabled={!localStream}
            aria-pressed={cameraOff}
            onClick={() => toggleTrack('video')}
          >
            {cameraOff ? <VideoOff size={19} /> : <Camera size={19} />} Videocamera
          </button>
        </div>
      </div>

      <RoomChat messages={messages} canSend={canSendMessage} onSend={sendChatMessage} />
    </main>
  );
}
