import { useEffect, useState, useCallback } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

const empty = { title: '', author: '', isbn: '', category: '', publisher: '', year: '', totalCopies: 1, description: '' };

export default function Admin() {
  const { token } = useAuth();
  const [books, setBooks] = useState([]);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = useCallback(async () => {
    try {
      setBooks(await api('/library', { token }));
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const change = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    const body = { ...form, totalCopies: Number(form.totalCopies), year: form.year ? Number(form.year) : undefined };
    try {
      if (editingId) {
        await api(`/library/${editingId}`, { method: 'PUT', body, token });
        setMsg({ type: 'success', text: 'Record updated' });
      } else {
        await api('/library', { method: 'POST', body, token });
        setMsg({ type: 'success', text: 'Record added to library_data' });
      }
      setForm(empty);
      setEditingId(null);
      load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const edit = (b) => {
    setEditingId(b._id);
    setForm({ title: b.title, author: b.author, isbn: b.isbn, category: b.category || '', publisher: b.publisher || '', year: b.year || '', totalCopies: b.totalCopies, description: b.description || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (b) => {
    if (!window.confirm(`Delete "${b.title}"?`)) return;
    try {
      await api(`/library/${b._id}`, { method: 'DELETE', token });
      setMsg({ type: 'success', text: 'Record deleted' });
      load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <>
      <h2>Manage library records</h2>
      {msg.text && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}
      <form className="card form-grid" onSubmit={submit}>
        <h3 className="span-2">{editingId ? 'Edit record' : 'Add a new book'}</h3>
        <label>Title<input required value={form.title} onChange={change('title')} /></label>
        <label>Author<input required value={form.author} onChange={change('author')} /></label>
        <label>ISBN<input required value={form.isbn} onChange={change('isbn')} placeholder="978-0132350884" /></label>
        <label>Category<input value={form.category} onChange={change('category')} /></label>
        <label>Publisher<input value={form.publisher} onChange={change('publisher')} /></label>
        <label>Year<input type="number" value={form.year} onChange={change('year')} /></label>
        <label>Total copies<input type="number" min="1" required value={form.totalCopies} onChange={change('totalCopies')} /></label>
        <label className="span-2">Description<textarea rows="2" value={form.description} onChange={change('description')} /></label>
        <div className="span-2 row">
          <button className="btn">{editingId ? 'Save changes' : 'Add book'}</button>
          {editingId && <button type="button" className="btn btn-ghost" onClick={() => { setEditingId(null); setForm(empty); }}>Cancel</button>}
        </div>
      </form>

      <div className="table-wrap">
        <table>
          <thead><tr><th>Title</th><th>Author</th><th>ISBN</th><th>Copies</th><th></th></tr></thead>
          <tbody>
            {books.map((b) => (
              <tr key={b._id}>
                <td><b>{b.title}</b></td>
                <td>{b.author}</td>
                <td>{b.isbn}</td>
                <td>{b.availableCopies}/{b.totalCopies}</td>
                <td className="actions">
                  <button className="btn btn-outline" onClick={() => edit(b)}>Edit</button>
                  <button className="btn btn-danger" onClick={() => remove(b)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
