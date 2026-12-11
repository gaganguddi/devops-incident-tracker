import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ShieldIcon } from './Icons';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">
            <ShieldIcon />
            <span>Incident Tracker</span>
          </Link>
          <nav className="topnav" aria-label="Main">
            <NavLink to="/" end className="nav-link">Incidents</NavLink>
            <Link to="/incidents/new" className="btn btn-primary">+ Report incident</Link>
            <div className="user-chip" title={user.email}>
              <span className="avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
              <span className="user-name">{user.name}</span>
              <span className={`role role-${user.role}`}>{user.role}</span>
            </div>
            <button type="button" className="btn btn-ghost" onClick={logout}>Log out</button>
          </nav>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
