import { useEffect, useState, useCallback } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

export default function Books() {
  const { token } = useAuth();
  const [books, setBooks] = useState([]);
  const [stats, setStats] = useState(null);
  const [myLoans, setMyLoans] = useState([]);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [b, s, l] = await Promise.all([
        api(`/library?q=${encodeURIComponent(q)}`, { token }),
        api('/library/stats', { token }),
        api('/library/loans/mine', { token }),
      ]);
      setBooks(b);
      setStats(s);
      setMyLoans(l.filter((x) => !x.returnedAt).map((x) => x.book?._id));
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [q, token]);

  useEffect(() => {
    const t = setTimeout(load, 250); // debounce search
    return () => clearTimeout(t);
  }, [load]);

  const act = async (id, action) => {
    setMsg({ type: '', text: '' });
    try {
      await api(`/library/${id}/${action}`, { method: 'POST', token });
      setMsg({ type: 'success', text: action === 'borrow' ? 'Book borrowed. Due in 14 days.' : 'Book returned. Thank you!' });
      load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <>
      {stats && (
        <section className="stats">
          <div className="stat"><b>{stats.titles}</b><span>Titles</span></div>
          <div className="stat"><b>{stats.copies}</b><span>Total copies</span></div>
          <div className="stat"><b>{stats.available}</b><span>Available</span></div>
          <div className="stat"><b>{stats.borrowed}</b><span>On loan</span></div>
        </section>
      )}
      <div className="toolbar">
        <h2>Browse books</h2>
        <input className="search" placeholder="Search title, author, ISBN or category…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {msg.text && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : books.length === 0 ? (
        <p className="muted">No books found.</p>
      ) : (
        <div className="grid">
          {books.map((b) => {
            const mine = myLoans.includes(b._id);
            return (
              <article className="card book" key={b._id}>
                <span className="tag">{b.category}</span>
                <h3>{b.title}</h3>
                <p className="muted">{b.author}{b.year ? ` · ${b.year}` : ''}</p>
                <p className="small">{b.description}</p>
                <p className="small">ISBN {b.isbn}</p>
                <div className="book-foot">
                  <span className={b.availableCopies > 0 ? 'ok' : 'bad'}>{b.availableCopies}/{b.totalCopies} available</span>
                  {mine ? (
                    <button className="btn btn-outline" onClick={() => act(b._id, 'return')}>Return</button>
                  ) : (
                    <button className="btn" disabled={b.availableCopies === 0} onClick={() => act(b._id, 'borrow')}>Borrow</button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
