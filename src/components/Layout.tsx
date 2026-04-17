import { Link, NavLink } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/">
          <span className="brand-mark">GH</span>
          <span>
            GreenHand Impact
            <small>Golf scores with a charitable heartbeat</small>
          </span>
        </Link>

        <nav className="nav">
          <NavLink to="/">Home</NavLink>
          {user ? <NavLink to="/dashboard">Dashboard</NavLink> : <NavLink to="/auth">Subscribe</NavLink>}
          {user?.role === 'admin' ? <NavLink to="/admin">Admin</NavLink> : null}
        </nav>

        <div className="topbar-actions">
          {user ? (
            <>
              <div className="pill">
                {user.name}
                <span>{user.role}</span>
              </div>
              <button className="ghost-button" onClick={logout}>
                Logout
              </button>
            </>
          ) : (
            <Link className="button-link" to="/auth">
              Join the draw
            </Link>
          )}
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
