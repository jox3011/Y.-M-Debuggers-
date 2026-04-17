import { Outlet, Link } from 'react-router-dom';
import { Home, LogOut, UserCheck } from 'lucide-react';

export default function Layout() {
  const user = JSON.parse(localStorage.getItem('user'));
  const getRoleName = (role) => {
    const roles = {
      'Admin': 'الأدمن (Admin)',
      'Branch_Manager': 'مدير الفرع',
      'Manager': 'المسؤول',
      'Secretary': 'سكرتير'
    };
    return roles[role] || role;
  };
  const logout = () => {
    localStorage.removeItem('token'); localStorage.removeItem('user');
    window.location.href = '/login';
  };
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div>
          <h2 className="gradient-text">حجز القاعات</h2>
          <p style={{fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
            <UserCheck size={14} /> {getRoleName(user?.role)}
          </p>
        </div>
        <nav style={{display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1}}>
          <Link to="/" className="btn btn-secondary" style={{justifyContent: 'flex-start', border: 'none', background: 'rgba(255,255,255,0.05)'}}>
            <Home size={18} /> لوحة التحكم
          </Link>
        </nav>
        <div className="glass-panel" style={{padding: '1rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)'}}>
          <p style={{marginBottom: '1rem', fontSize: '0.9rem'}}>{user?.name}</p>
          <button onClick={logout} className="btn btn-secondary" style={{width: '100%', borderColor: 'rgba(239, 68, 68, 0.4)', color: '#fca5a5'}}>
            <LogOut size={16} /> تسجيل خروج
          </button>
        </div>
      </aside>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
