import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { apiRequest, formatRequestError } from './client.js';
import './style.css';

const root = createRoot(document.getElementById('root'));

async function start() {
  root.render(<main className="loading">Caricamento…</main>);

  try {
    const { user } = await apiRequest('session');
    const { rooms } = await apiRequest('rooms');
    root.render(<App user={user} rooms={rooms} />);
  } catch (error) {
    if (error.status === 401) {
      root.render(<App />);
      return;
    }

    root.render(
      <main className="loading" role="alert">
        {formatRequestError(error)}
        <button onClick={() => location.reload()}>Riprova</button>
      </main>,
    );
  }
}

start();
