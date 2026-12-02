import { useCallback, useState } from 'react';
import { ArrowRight, DoorOpen, Hash, LogOut, Plus, Radio, Video } from 'lucide-react';
import { apiRequest, formatRequestError } from './client.js';
import { CallRoom } from './CallRoom.jsx';

function ApiForm({ path, children, className }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);

    try {
      await apiRequest(path, data);
      location.reload();
    } catch (failure) {
      setError(formatRequestError(failure));
      setBusy(false);
    }
  }

  return (
    <form className={className} onSubmit={submit}>
      <fieldset disabled={busy}>{children}</fieldset>
      {error && <p className="feedback error" role="alert">{error}</p>}
    </form>
  );
}

function Brand() {
  return (
    <span className="brand">
      <Radio size={23} aria-hidden="true" />
      RTC Bleed
    </span>
  );
}

function AuthScreen() {
  const [registering, setRegistering] = useState(false);

  return (
    <main className="auth-layout">
      <div className="auth-brand"><Brand /></div>
      <section className="auth-card">
        <span className="auth-icon"><Video size={25} /></span>
        <h1>{registering ? 'Crea un account' : 'Accedi'}</h1>
        <ApiForm key={registering} path={registering ? 'register' : 'login'}>
          <label htmlFor="handle">ID utente</label>
          <input id="handle" name="handle" autoComplete="username" placeholder="es. alice" required />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={registering ? 12 : undefined}
            maxLength={128}
            autoComplete={registering ? 'new-password' : 'current-password'}
            placeholder={registering ? 'Almeno 12 caratteri' : undefined}
          />

          <button className="primary wide">
            {registering ? 'Registrati' : 'Accedi'} <ArrowRight size={17} />
          </button>
        </ApiForm>

        <div className="auth-switch">
          <span>{registering ? 'Hai già un account?' : 'Prima volta qui?'}</span>
          <button className="text-button" onClick={() => setRegistering(!registering)}>
            {registering ? 'Accedi' : 'Crea un account'}
          </button>
        </div>
      </section>
    </main>
  );
}

function RoomsScreen({ rooms, error, onEnterRoom }) {
  return (
    <main className="home">
      <div className="home-heading"><h1>Le mie stanze</h1></div>
      {error && <p className="feedback error" role="alert">{error}</p>}

      <div className="home-grid">
        <section className="saved-rooms" aria-label="Stanze salvate">
          {!rooms.length && (
            <div className="empty-rooms">
              <DoorOpen size={26} />
              <p>Le stanze che crei o aggiungi compariranno qui.</p>
            </div>
          )}
          {rooms.map(room => (
            <article className="room-row" key={room.code}>
              <span className="room-icon"><Video size={21} /></span>
              <div>
                <h2>{room.name}</h2>
                <p>Codice <code>{room.code}</code></p>
              </div>
              <button className="secondary" onClick={() => onEnterRoom(room)}>
                Entra <ArrowRight size={17} />
              </button>
            </article>
          ))}
        </section>

        <aside className="actions">
          <ApiForm className="action-form" path="rooms">
            <label htmlFor="name">Crea una stanza</label>
            <input id="name" name="name" placeholder="Nome della stanza" required />
            <button className="secondary wide"><Plus size={16} /> Crea stanza</button>
          </ApiForm>

          <ApiForm className="action-form" path="rooms/add">
            <label htmlFor="code">Aggiungi con codice</label>
            <input id="code" name="code" placeholder="Codice di 10 caratteri" required />
            <button className="secondary wide"><Hash size={16} /> Aggiungi stanza</button>
          </ApiForm>
        </aside>
      </div>
    </main>
  );
}

export default function App({ user, rooms }) {
  const [activeRoom, setActiveRoom] = useState(null);
  const [roomError, setRoomError] = useState('');

  const leaveRoom = useCallback((message = '') => {
    setActiveRoom(null);
    setRoomError(message);
  }, []);

  if (!user) return <AuthScreen />;

  return (
    <div className={activeRoom ? 'portal in-room' : 'portal'}>
      <header className="topbar">
        <Brand />
        <div className="user-controls">
          <span className="account">@{user.handle}</span>
          <ApiForm path="logout">
            <button className="logout"><LogOut size={17} /> Esci</button>
          </ApiForm>
        </div>
      </header>

      {activeRoom ? (
        <CallRoom room={activeRoom} user={user} leave={leaveRoom} />
      ) : (
        <RoomsScreen rooms={rooms} error={roomError} onEnterRoom={setActiveRoom} />
      )}
    </div>
  );
}
