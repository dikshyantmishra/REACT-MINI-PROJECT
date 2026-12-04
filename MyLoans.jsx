import { useEffect, useState, useCallback } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

const fmt = (d) => new Date(d).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });

export default function MyLoans() {
  const { token } = useAuth();
  const [loans, setLoans] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setLoans(await api('/library/loans/mine', { token }));
    } catch (err) {
      setError(err.message);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const giveBack = async (bookId) => {
    try {
      await api(`/library/${bookId}/return`, { method: 'POST', token });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <h2>My loans</h2>
      {error && <div className="alert alert-error">{error}</div>}
      {loans.length === 0 ? (
        <p className="muted">You have not borrowed any books yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Book</th><th>Issued</th><th>Due</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {loans.map((l) => {
                const overdue = !l.returnedAt && new Date(l.dueDate) < new Date();
                return (
                  <tr key={l._id}>
                    <td><b>{l.book?.title || 'Deleted book'}</b><br /><span className="muted small">{l.book?.author}</span></td>
                    <td>{fmt(l.issuedAt)}</td>
                    <td>{fmt(l.dueDate)}</td>
                    <td>{l.returnedAt ? <span className="ok">Returned {fmt(l.returnedAt)}</span> : overdue ? <span className="bad">Overdue</span> : <span className="warn">Borrowed</span>}</td>
                    <td>{!l.returnedAt && <button className="btn btn-outline" onClick={() => giveBack(l.book._id)}>Return</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
