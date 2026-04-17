import { useState } from 'react';
import { LogIn, User, Lock } from 'lucide-react';
import axios from 'axios';

export default function Login() {
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post('http://localhost:3001/api/login', { employee_id: employeeId, password });
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      window.location.href = '/'; 
    } catch (err) {
      setError(err.response?.data?.error || 'حدث خطأ أثناء تسجيل الدخول');
    }
  };
  return (
    <div className="auth-container">
      <div className="auth-card glass-panel animate-fade-in">
        <div className="auth-logo">
          <div className="dash-card-icon" style={{margin: '0 auto 1rem', width: '70px', height: '70px'}}><LogIn size={32} /></div>
          <h1 className="gradient-text">نظام حجز القاعات</h1>
          <p style={{color: 'var(--text-secondary)'}}>الأكاديمية العربية (AASTMT)</p>
        </div>
        {error && <div style={{color: 'var(--status-rejected)', marginBottom: '1rem', background: 'rgba(239, 68, 68, 0.1)', padding: '0.75rem', borderRadius: '8px', fontSize: '0.9rem'}}>{error}</div>}
        <form onSubmit={handleLogin}>
          <div className="input-group">
            <label className="input-label" style={{textAlign: 'right'}}>الرقم الوظيفي</label>
            <div style={{position: 'relative'}}>
              <User size={18} style={{position: 'absolute', right: '12px', top: '14px', color: 'var(--text-secondary)'}} />
              <input type="text" className="input-field" style={{paddingRight: '2.5rem'}} value={employeeId} onChange={e => setEmployeeId(e.target.value)} required />
            </div>
          </div>
          <div className="input-group">
            <label className="input-label" style={{textAlign: 'right'}}>كلمة المرور</label>
            <div style={{position: 'relative'}}>
              <Lock size={18} style={{position: 'absolute', right: '12px', top: '14px', color: 'var(--text-secondary)'}} />
              <input type="password" className="input-field" style={{paddingRight: '2.5rem'}} value={password} onChange={e => setPassword(e.target.value)} required />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" style={{width: '100%', marginTop: '1.5rem', padding: '1rem'}}>تسجيل الدخول</button>
          <div style={{marginTop: '2rem', fontSize: '0.8rem', color: 'var(--text-secondary)'}}>
            <p>مثال بيانات:</p>1000 مدير فرع / 2000 مسؤول / 3000 أدمن / 4000 سكرتير<br/>(الباسورد: 123456)
          </div>
        </form>
      </div>
    </div>
  );
}
