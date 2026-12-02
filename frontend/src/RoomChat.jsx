import { useEffect, useRef, useState } from 'react';

export function RoomChat({ messages, canSend, onSend }) {
  const [draft, setDraft] = useState('');
  const [feedback, setFeedback] = useState('');
  const logRef = useRef(null);

  useEffect(() => {
    const log = logRef.current;
    log.scrollTop = log.scrollHeight;
  }, [messages]);

  function submitMessage(event) {
    event.preventDefault();
    const { sent, total } = onSend(draft.trim());
    if (sent === 0) {
      setFeedback('Invio non riuscito. Riprova tra poco.');
      return;
    }

    setDraft('');
    setFeedback(sent < total ? `Messaggio inviato a ${sent} su ${total} partecipanti.` : '');
  }

  return (
    <aside className="room-chat" aria-labelledby="chat-heading">
      <h2 id="chat-heading">Chat di stanza</h2>
      <div className="chat-log" ref={logRef} role="log" aria-labelledby="chat-heading" tabIndex={0}>
        {!messages.length && <p className="chat-hint">Nessun messaggio.</p>}
        {messages.map(message => (
          <div className="chat-message" key={message.id}>
            <strong>{message.local ? 'Tu' : `@${message.handle}`}</strong>
            <p>{message.text}</p>
          </div>
        ))}
      </div>

      <form className="chat-form" onSubmit={submitMessage}>
        <div className="chat-compose">
          <input
            aria-label="Messaggio"
            placeholder="Scrivi un messaggio"
            value={draft}
            onChange={event => setDraft(event.target.value)}
          />
          <button className="primary" disabled={!canSend}>Invia</button>
        </div>
        {!canSend && <p className="chat-hint">In attesa di un altro partecipante connesso.</p>}
        <p className="chat-feedback" role="status">{feedback}</p>
      </form>
    </aside>
  );
}
