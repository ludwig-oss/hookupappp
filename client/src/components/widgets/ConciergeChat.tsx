import { useContext, useEffect, useRef, useState } from 'react';
import {
  streamSupportChat,
  supportAPI,
  type ConciergeAction,
  type QuickChip,
  type SupportChatMessage,
} from '../../api/support';
import { Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import './ConciergeChat.css';

export interface ConciergeChatProps {
  preload?: string;
  onAction?: (actionId: string) => void;
}

export default function ConciergeChat({ preload, onAction }: ConciergeChatProps) {
  const { user } = useContext(AuthContext);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [chips, setChips] = useState<QuickChip[]>([]);
  const [input, setInput] = useState(preload || '');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [ticketSent, setTicketSent] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const startedPreload = useRef(false);

  useEffect(() => {
    supportAPI
      .history()
      .then((data) => {
        setMessages(data.messages || []);
        setChips(data.chips || []);
      })
      .catch(() => setError('Could not load your concierge history.'));
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, draft]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    setError('');
    setInput('');
    setDraft('');
    setMessages((prev) => [
      ...prev,
      { id: `local-${Date.now()}`, role: 'user', content: message, actions: [], escalate: false, createdAt: new Date().toISOString() },
    ]);
    try {
      const result = await streamSupportChat(message, (token) => {
        setDraft((prev) => prev + token);
      });
      setDraft('');
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          role: 'assistant',
          content: result.content.replace(/\[\[.*?\]\]/g, '').trim(),
          actions: result.actions,
          escalate: result.escalate,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch {
      setError('The concierge could not answer just now. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!preload || startedPreload.current) return;
    startedPreload.current = true;
    void send(preload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preload]);

  const connectHuman = async (summary: string) => {
    try {
      await supportAPI.ticket(summary, /bill|charge|refund|subscri/i.test(summary) ? 'billing' : 'safety');
      setTicketSent(true);
    } catch {
      setError('Could not open a support ticket.');
    }
  };

  return (
    <div className="concierge-chat">
      <div className="concierge-welcome">
        <p className="concierge-kicker">Help & Concierge</p>
        <h2>Hey — I’m here with you.</h2>
        <p>Ask about matching, chats, verification, dates, or safety. I’ll keep it practical.</p>
        {(user?.role === 'GUIDE' || user?.role === 'ADMIN') && (
          <p>
            <span className="profile-photo-verified-badge">App Guide</span>
            {' '}
            <Link to="/guide">Open Guide portal</Link>
          </p>
        )}
      </div>

      {chips.length > 0 && (
        <div className="concierge-chips" role="list">
          {chips.map((chip) => (
            <button key={chip.id} type="button" onClick={() => void send(chip.prompt)} disabled={busy}>
              {chip.label}
            </button>
          ))}
        </div>
      )}

      <div className="concierge-thread" ref={listRef}>
        {messages.map((msg) => (
          <div key={msg.id} className={`concierge-bubble ${msg.role}`}>
            <p>{msg.content}</p>
            {msg.role === 'assistant' && msg.actions?.length > 0 && (
              <div className="concierge-actions">
                {msg.actions.map((action: ConciergeAction) => (
                  <button key={action.id} type="button" onClick={() => onAction?.(action.id)}>
                    {action.label}
                  </button>
                ))}
              </div>
            )}
            {msg.role === 'assistant' && msg.escalate && (
              <button type="button" className="concierge-human" onClick={() => void connectHuman(msg.content)}>
                Connect to Human Safety/Support Team
              </button>
            )}
          </div>
        ))}
        {draft && (
          <div className="concierge-bubble assistant">
            <p>{draft.replace(/\[\[.*?\]\]/g, '')}</p>
          </div>
        )}
      </div>

      {ticketSent && <p className="concierge-ticket">A priority ticket is open. A person from the team will follow up.</p>}
      {error && <p className="concierge-error">{error}</p>}

      <form
        className="concierge-input"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything about the app or a date…"
          aria-label="Message the concierge"
        />
        <button type="submit" disabled={busy || !input.trim()}>
          {busy ? '…' : 'Send'}
        </button>
      </form>
    </div>
  );
}
