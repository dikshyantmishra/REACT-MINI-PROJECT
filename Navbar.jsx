import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="nav-inner">
        <span className="brand">📚 Library System</span>
        <nav className="nav-links">
          {user ? (
            <>
              <NavLink to="/" end>Books</NavLink>
              <NavLink to="/my-loans">My Loans</NavLink>
              {isAdmin && <NavLink to="/admin">Manage</NavLink>}
              <span className="user-chip">{user.name} · {user.role}</span>
              <button className="btn btn-ghost" onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Login</NavLink>
              <NavLink to="/register">Register</NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
