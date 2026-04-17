import { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, Plus, DoorOpen, List, X, Loader, CheckCircle2, AlertCircle } from 'lucide-react';

export default function Dashboard() {
  const [rooms, setRooms] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [bookingStatus, setBookingStatus] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  
  const user = JSON.parse(localStorage.getItem('user'));
  const isBranchManager = user?.role === 'Branch_Manager';
  const isManager = user?.role === 'Manager';
  const isAdmin = user?.role === 'Admin';
  const isSecretary = user?.role === 'Secretary';
  
  // They can see tables if they are Branch Manager or Manager OR we show them their own requests if Admin/Secretary
  const canSeeAllSchedules = isBranchManager || isManager;

  const [formData, setFormData] = useState({
    room_id: '', date: '', start_time: '10:00', end_time: '12:00', type: 'Exceptional',
    purpose: '', event_manager_name: '', technical_requirements: ''
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const [roomsRes, reservationsRes] = await Promise.all([
        axios.get('http://localhost:3001/api/rooms', config),
        axios.get('http://localhost:3001/api/reservations', config)
      ]);
      setRooms(roomsRes.data); setReservations(reservationsRes.data);
    } catch (err) {
      if (err.response?.status === 401) { localStorage.clear(); window.location.href = '/login'; }
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const handleBook = async (e) => {
    e.preventDefault();
    setBookingStatus(null);
    try {
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const res = await axios.post('http://localhost:3001/api/reservations', formData, config);
      setBookingStatus('success'); setStatusMessage(res.data.message);
      fetchData(); setTimeout(() => setShowModal(false), 2000);
    } catch (err) {
      setBookingStatus('error'); setStatusMessage(err.response?.data?.error || 'خطأ غير معروف');
    }
  };

  const updateStatus = async (id, status, oldRes) => {
     try {
       const token = localStorage.getItem('token');
       let suggestion = '';
       if(status === 'Rejected') {
           // Fetch alternative
           const altRes = await axios.post('http://localhost:3001/api/reservations/find-alternative', {
               room_id: oldRes.room_id, date: oldRes.date, start_time: oldRes.start_time, end_time: oldRes.end_time
           }, { headers: { Authorization: `Bearer ${token}` }});
           suggestion = altRes.data.suggestion;
           if(confirm(`سيتم رفض الطلب. النظام يقترح البديل التالي لإرساله للموظف:\n\n${suggestion}\n\nتأكيد الرفض مع البديل؟`)){
               await axios.patch(`http://localhost:3001/api/reservations/${id}/status`, { status, suggested_alternative: suggestion }, {
                   headers: { Authorization: `Bearer ${token}` }
               });
           } else return;
       } else {
           await axios.patch(`http://localhost:3001/api/reservations/${id}/status`, { status }, {
               headers: { Authorization: `Bearer ${token}` }
           });
       }
       fetchData();
     } catch (err) { alert('فشل تحديث الحالة'); }
  };

  return (
    <div className="animate-fade-in">
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem'}}>
        <div>
          <h1 style={{fontSize: '1.8rem'}}>مرحباً، {user?.name} 👋</h1>
          <p style={{color: 'var(--text-secondary)'}}>إليك ملخص {canSeeAllSchedules ? 'الجداول' : 'طلباتك'}</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setBookingStatus(null); setShowModal(true); }}>
          <Plus size={18} /> طلب حجز قاعة
        </button>
      </div>

      <div className="glass-panel" style={{padding: '1.5rem'}}>
        <h2 style={{marginBottom: '1rem'}}>{canSeeAllSchedules ? 'الجداول العامة' : 'الطلبات المقدمة مني'}</h2>
        {loading ? <div style={{textAlign: 'center', padding: '2rem'}}><Loader className="animate-spin" size={32} /></div> : (
          <div style={{overflowX: 'auto'}}>
            <table style={{width: '100%', borderCollapse: 'collapse', textAlign: 'right'}}>
              <thead>
                <tr style={{borderBottom: '1px solid var(--glass-border)'}}>
                  <th style={{padding: '1rem'}}>القاعة</th>
                  <th style={{padding: '1rem'}}>التاريخ</th>
                  <th style={{padding: '1rem'}}>الوقت</th>
                  <th style={{padding: '1rem'}}>بواسطة</th>
                  <th style={{padding: '1rem'}}>الحالة</th>
                  {canSeeAllSchedules && <th style={{padding: '1rem'}}>الإجراء</th>}
                </tr>
              </thead>
              <tbody>
                {reservations.map(res => (
                  <tr key={res.id} style={{borderBottom: '1px solid var(--glass-border)'}}>
                    <td style={{padding: '1rem'}}>{res.room_name}</td>
                    <td style={{padding: '1rem'}}>{res.date}</td>
                    <td style={{padding: '1rem'}}>{res.start_time} - {res.end_time}</td>
                    <td style={{padding: '1rem'}}>{res.booked_by}</td>
                    <td style={{padding: '1rem'}}>
                      <span className={`badge badge-${res.status.toLowerCase()}`}>
                        {res.status === 'Approved' ? 'مقبول' : res.status === 'Rejected' ? 'مرفوض' : 'قيد المراجعة'}
                      </span>
                      {res.suggested_alternative && res.status === 'Rejected' && (
                          <div style={{fontSize: '0.8rem', color: 'var(--accent-primary)', marginTop: '0.5rem'}}>{res.suggested_alternative}</div>
                      )}
                    </td>
                    {canSeeAllSchedules && (
                      <td style={{padding: '1rem', display: 'flex', gap: '0.5rem'}}>
                        {isManager && res.status === 'Pending_Manager' && (
                           <>
                             <button onClick={() => updateStatus(res.id, 'Approved', res)} className="btn" style={{padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'rgba(16, 185, 129, 0.2)', color: 'var(--status-approved)'}}>قبول</button>
                             <button onClick={() => updateStatus(res.id, 'Rejected', res)} className="btn" style={{padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'rgba(239, 68, 68, 0.2)', color: 'var(--status-rejected)'}}>رفض</button>
                           </>
                        )}
                        {isBranchManager && res.status === 'Pending_Branch_Manager' && (
                           <>
                             <button onClick={() => updateStatus(res.id, 'Approved', res)} className="btn" style={{padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'rgba(16, 185, 129, 0.2)', color: 'var(--status-approved)'}}>قبول</button>
                             <button onClick={() => updateStatus(res.id, 'Rejected', res)} className="btn" style={{padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'rgba(239, 68, 68, 0.2)', color: 'var(--status-rejected)'}}>رفض</button>
                           </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem'
        }}>
          <div className="glass-panel animate-fade-in" style={{width: '100%', maxWidth: '500px', background: 'var(--bg-secondary)', padding: '2rem', maxHeight: '90vh', overflowY: 'auto'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem'}}>
              <h2>نماذج الحجز (Blind Booking)</h2>
              <button onClick={() => setShowModal(false)} style={{background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer'}}><X size={24} /></button>
            </div>
            {bookingStatus === 'success' && <div style={{padding: '1rem', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--status-approved)', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem'}}><CheckCircle2 size={20} /> {statusMessage}</div>}
            {bookingStatus === 'error' && <div style={{padding: '1rem', background: 'rgba(239, 68, 68, 0.1)', color: 'var(--status-rejected)', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem'}}><AlertCircle size={20} /> {statusMessage}</div>}

            <form onSubmit={handleBook}>
              <div className="input-group">
                <label className="input-label">اختر القاعة</label>
                <select className="input-field" value={formData.room_id} required onChange={(e) => setFormData({...formData, room_id: e.target.value})}>
                  <option value="">-- اختر --</option>
                  {rooms.filter(r => !isSecretary || r.type === 'Multi_Purpose').map(r => (
                    <option key={r.id} value={r.id}>{r.name} ({r.type})</option>
                  ))}
                </select>
              </div>
              <div style={{display: 'flex', gap: '1rem'}}>
                <div className="input-group" style={{flex: 2}}>
                  <label className="input-label">تاريخ الحجز</label>
                  <input type="date" className="input-field" required value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})}/>
                </div>
              </div>
              <div style={{display: 'flex', gap: '1rem'}}>
                <div className="input-group" style={{flex: 1}}>
                  <label className="input-label">من الساعة</label>
                  <input type="time" className="input-field" required value={formData.start_time} onChange={e => setFormData({...formData, start_time: e.target.value})}/>
                </div>
                <div className="input-group" style={{flex: 1}}>
                  <label className="input-label">إلى الساعة</label>
                  <input type="time" className="input-field" required value={formData.end_time} onChange={e => setFormData({...formData, end_time: e.target.value})}/>
                </div>
              </div>
              <button type="submit" className="btn btn-primary" style={{width: '100%', marginTop: '1rem'}}>تأكيد طلب الحجز</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
