import { useEffect, useState } from 'react';
import { useAuth } from '../store/auth';
import api from '../api/client';
import type { Schedule } from '../types';
import { toast, getTodayName } from '../utils';
import { Modal } from './Modal';

interface PendingSchedule {
  course_code: string;
  course_name: string;
  section_name: string;
  section_id: number;
}

export function ScheduleView() {
  const { user } = useAuth();
  const [schedule, setSchedule] = useState<Schedule[]>([]);
  const [pending, setPending] = useState<PendingSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ course_code: '', course_label: '', day_of_week: 'Monday', start_time: '08:00', end_time: '09:30', room_location: '', section_or_instructor: '' });
  const [saving, setSaving] = useState(false);
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const isIns = user?.role === 'instructor' || user?.role === 'program_head';

  useEffect(() => { 
    fetchData(); 
    if (isIns) fetchPending();
  }, []);

  const fetchData = async () => {
    try { 
      const { data } = await api.get('/schedules'); 
      setSchedule(data.data || []); 
    } catch(e) {}
    finally { setLoading(false); }
  };

  const fetchPending = async () => {
    try {
      const { data } = await api.get('/schedules/pending');
      setPending(data.data || []);
    } catch(e) {}
  };

  const removeSchedule = async (id: number) => {
    if (!confirm('Remove this class?')) return;
    try { 
      await api.delete(`/schedules/${id}`); 
      fetchData(); 
      if (isIns) fetchPending();
    }
    catch { toast('Error removing class', 'error', 'fa-times-circle'); }
  };

  const handleAdd = async () => {
    if (!form.course_code || !form.course_label || !form.room_location || !form.section_or_instructor) {
      toast('Please fill in all fields', 'error', 'fa-exclamation-circle'); return;
    }
    setSaving(true);
    try {
      await api.post('/schedules', form);
      toast('Class added!', 'success', 'fa-check-circle');
      setShowAdd(false);
      setForm({ course_code: '', course_label: '', day_of_week: 'Monday', start_time: '08:00', end_time: '09:30', room_location: '', section_or_instructor: '' });
      fetchData();
      if (isIns) fetchPending();
    } catch (e: any) { toast(e.response?.data?.detail || 'Failed to add', 'error', 'fa-times-circle'); }
    finally { setSaving(false); }
  };

  const openSetSchedule = (p: PendingSchedule) => {
    setForm({
      course_code: p.course_code,
      course_label: p.course_name,
      section_or_instructor: p.section_name,
      day_of_week: 'Monday',
      start_time: '08:00',
      end_time: '09:30',
      room_location: ''
    });
    setShowAdd(true);
  };

  const renderSchedPill = (s: Schedule) => {
    const now = new Date();
    const hm = now.toTimeString().slice(0, 5);
    const active = s.day_of_week === getTodayName() && hm >= s.start_time && hm <= s.end_time;
    return (
    <div key={s.id} className="sched-pill" style={{ position: 'relative', overflow: 'hidden', minHeight: '80px', boxShadow: active ? '0 0 0 3px rgba(34,197,94,.35), 0 8px 24px rgba(34,197,94,.18)' : undefined }}>
      {active && <div style={{ position: 'absolute', top: 8, left: 8, background: '#22c55e', color: 'white', borderRadius: 999, padding: '2px 7px', fontSize: 8, fontWeight: 900 }}>LIVE</div>}
      <button onClick={() => removeSchedule(s.id)} style={{ position: 'absolute', top: '6px', right: '6px', background: 'rgba(0,0,0,0.1)', border: 'none', color: 'rgba(255,255,255,0.7)', cursor: 'pointer', padding: '4px', borderRadius: '4px' }}>
        <i className="fas fa-times" style={{ fontSize: '10px' }}></i>
      </button>
      <div style={{ fontSize: '9px', opacity: 0.8, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>{s.start_time}-{s.end_time}</div>
      <div style={{ fontSize: '13px', fontWeight: 800, marginBottom: '2px', lineHeight: 1.2 }}>{s.course_code}</div>
      <div style={{ fontSize: '10px', opacity: 0.9, marginBottom: '8px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.course_label}</div>
      <div style={{ fontSize: '9px', background: 'rgba(0,0,0,0.15)', padding: '3px 6px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
        <i className="fas fa-map-marker-alt"></i> {s.room_location}
      </div>
      <div style={{ fontSize: '9px', marginTop: '6px', opacity: 0.8, display: 'flex', alignItems: 'center', gap: '4px' }}>
        <i className={isIns ? 'fas fa-users' : 'fas fa-chalkboard-teacher'}></i> {s.section_or_instructor}
      </div>
    </div>
  );
  };

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 4px' }}>Class Schedule</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>{isIns ? 'Set and manage your teaching hours' : 'Your enrolled classes'} this semester</p>
        </div>
      </div>

      {loading ? <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>Loading...</div> : (
        <div className="card fade-in" style={{ overflow: 'hidden', marginBottom: '32px' }}>
          <div className="schedule-grid-header" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)' }}>
            {days.map(day => (
              <div key={day} style={{ padding: '14px', textAlign: 'center', borderRight: '1px solid var(--border)', fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                {day === getTodayName() ? <span style={{ background: '#4f46e5', color: 'white', padding: '4px 12px', borderRadius: '20px', fontSize: '11px' }}>{day}</span> : day}
              </div>
            ))}
          </div>
          <div className="schedule-grid-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', minHeight: '400px' }}>
            {days.map((day, i) => {
              const slots = schedule.filter(s => s.day_of_week === day);
              return (
                <div key={day} className="schedule-day-col" style={{ borderRight: i === 6 ? 'none' : '1px solid var(--border)', padding: '12px', background: day === getTodayName() ? 'rgba(79,70,229,0.02)' : 'none' }}>
                  {slots.length > 0 ? slots.map(renderSchedPill) : <div style={{ textAlign: 'center', padding: '24px 8px', color: 'var(--text-muted)', fontSize: '10px', opacity: 0.5 }}>No class</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isIns && pending.length > 0 && (
        <div className="fade-in" style={{ paddingBottom: '40px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <div style={{ width: '4px', height: '20px', background: '#f59e0b', borderRadius: '2px' }}></div>
            <h3 style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
              Action Required: Pending Class Schedules ({pending.length})
            </h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
            {pending.map((p, idx) => (
              <div key={idx} className="card" style={{ padding: '20px', borderLeft: '4px solid #f59e0b', display: 'flex', flexDirection: 'column', gap: '16px', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                    <span style={{ background: '#fffbeb', color: '#92400e', padding: '3px 10px', borderRadius: '20px', fontSize: '10px', fontWeight: 800 }}>{p.course_code}</span>
                    <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)' }}>{p.section_name}</span>
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-primary)', marginTop: '8px' }}>{p.course_name}</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>Please set your preferred day and time for this class.</p>
                </div>
                <button className="btn-primary" style={{ width: '100%', padding: '10px', fontSize: '12px', background: '#f59e0b', border: 'none' }} onClick={() => openSetSchedule(p)}>
                  <i className="fas fa-calendar-plus" style={{ marginRight: 8 }}></i>Set Class Schedule
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {showAdd && (
        <Modal onClose={() => setShowAdd(false)} title="Set Class Schedule" icon="fa-calendar-check" width={500}>
          <div style={{ background: 'var(--bg-surface)', padding: '12px', borderRadius: '12px', marginBottom: '20px', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: '10px', fontWeight: 800, color: 'var(--text-muted)', marginBottom: '4px' }}>SUBJECT & SECTION</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>{form.course_code}: {form.course_label}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Target Section: {form.section_or_instructor}</div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label className="label">Day of Week</label>
            <select className="input" value={form.day_of_week} onChange={e => setForm({ ...form, day_of_week: e.target.value })}>
              {days.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <div style={{ flex: 1 }}><label className="label">Start Time</label><input type="time" className="input" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} /></div>
            <div style={{ flex: 1 }}><label className="label">End Time</label><input type="time" className="input" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} /></div>
          </div>
          <div style={{ marginBottom: 20 }}>
            <label className="label">Room / Location</label>
            <input className="input" placeholder="e.g. Room 401" value={form.room_location} onChange={e => setForm({ ...form, room_location: e.target.value })} />
          </div>
          
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleAdd} disabled={saving}>
              {saving ? <i className="fas fa-spinner fa-spin"></i> : <><i className="fas fa-check" style={{ marginRight: 6 }}></i>Set Schedule</>}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
