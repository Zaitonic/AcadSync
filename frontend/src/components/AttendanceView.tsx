import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../store/auth';
import api from '../api/client';
import { connectRealtime } from '../realtime';
import type { AttendanceRecord, User } from '../types';
import { toast } from '../utils';

const statusColor: Record<string, { bg: string; fg: string; dot: string }> = {
  Pending: { bg: '#fef3c7', fg: '#b45309', dot: '#f59e0b' },
  Approved: { bg: '#dcfce7', fg: '#15803d', dot: '#22c55e' },
  Late: { bg: '#ffedd5', fg: '#c2410c', dot: '#f97316' },
  Absent: { bg: '#fee2e2', fg: '#b91c1c', dot: '#ef4444' },
  Rejected: { bg: '#fee2e2', fg: '#b91c1c', dot: '#ef4444' },
};

export function AttendanceView() {
  const { user } = useAuth();
  const [status, setStatus] = useState<any>(null);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [live, setLive] = useState<AttendanceRecord[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [override, setOverride] = useState({ student_id: '', attendance_date: new Date().toISOString().slice(0, 10), status: 'Approved', course_code: '', course_name: '', section: '', notes: '', reason: '' });
  const isStudent = user?.role === 'student';
  const isManager = user?.role === 'admin' || user?.role === 'registrar';
  const canAudit = user?.role === 'instructor' || user?.role === 'program_head' || isManager;

  useEffect(() => {
    fetchData();
    const socket = connectRealtime((message) => {
      if (['attendance_check_in', 'attendance_updated', 'attendance_reset'].includes(message.event)) fetchData();
    });
    return () => socket?.close();
  }, [user?.id]);

  const fetchData = async () => {
    if (isStudent) {
      const [statusRes, historyRes] = await Promise.all([api.get('/attendance/status'), api.get('/attendance/history')]);
      setStatus(statusRes.data.data);
      setHistory(historyRes.data.data || []);
    } else if (canAudit) {
      const liveRes = await api.get('/attendance/live');
      setLive(liveRes.data.data || []);
      try {
        const usersRes = await api.get('/users', { params: { role: 'student', per_page: 1000 } });
        setStudents(usersRes.data.data.items || []);
      } catch {}
    }
  };

  const checkIn = async () => {
    try {
      await api.post('/attendance/check-in');
      toast('Check-in sent for approval', 'success', 'fa-user-check');
      fetchData();
    } catch (e: any) {
      toast(e.response?.data?.detail || 'Check-in failed', 'error', 'fa-times-circle');
    }
  };

  const updateStatus = async (id: number, next: string) => {
    try {
      await api.patch(`/attendance/${id}/status`, { status: next });
      toast(`Marked ${next}`, 'success', 'fa-check');
      setSelected([]);
      fetchData();
    } catch (e: any) {
      toast(e.response?.data?.detail || 'Update failed', 'error');
    }
  };

  const bulkUpdate = async (next: string) => {
    if (!selected.length) return;
    await api.patch('/attendance/bulk-status', { record_ids: selected, status: next });
    toast(`Updated ${selected.length} records`, 'success');
    setSelected([]);
    fetchData();
  };

  const submitOverride = async () => {
    if (!override.student_id || !override.attendance_date || !override.status) {
      toast('Choose a student, date, and status', 'error');
      return;
    }
    try {
      await api.post('/attendance/override', override);
      toast('Attendance override saved', 'success');
      fetchData();
    } catch (e: any) {
      toast(e.response?.data?.detail || 'Override failed', 'error');
    }
  };

  const resetStudent = async (studentId: string) => {
    const reason = prompt('Reason for resetting this student attendance?');
    if (!reason) return;
    await api.delete(`/attendance/student/${studentId}`, { params: { reason } });
    toast('Attendance reset complete', 'info');
    fetchData();
  };

  const calendarDays = useMemo(() => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const offset = first.getDay();
    return Array.from({ length: offset + daysInMonth }, (_, i) => i < offset ? null : i - offset + 1);
  }, []);

  const byDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord[]>();
    history.forEach(r => {
      const key = r.attendance_date;
      map.set(key, [...(map.get(key) || []), r]);
    });
    return map;
  }, [history]);

  if (isStudent) {
    return (
      <div>
        <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 24 }}>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 4px' }}>Attendance</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>Check in to ongoing classes and review your attendance record.</p>
          </div>
          <button className="btn-primary" onClick={checkIn} disabled={!status?.active_class}>
            <i className="fas fa-user-check" style={{ marginRight: 8 }}></i>Check In
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 1fr) 2fr', gap: 20 }} className="overview-grid-bottom">
          <div className="card" style={{ padding: 24 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Current Class</div>
            {status?.active_class ? (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 18, fontWeight: 900, color: 'var(--text-primary)' }}>{status.active_class.course_name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>{status.active_class.course_code} · {status.active_class.room}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{status.active_class.start_time}-{status.active_class.end_time} · {status.active_class.professor}</div>
                <div style={{ marginTop: 18, fontSize: 12, color: status.pending_today ? '#b45309' : '#16a34a', fontWeight: 800 }}>
                  {status.pending_today ? 'Pending approval today' : status.checked_in_today ? 'Checked in today' : 'Ready for check-in'}
                </div>
              </div>
            ) : <div style={{ marginTop: 20, color: 'var(--text-muted)', fontSize: 13 }}>No scheduled class is available right now.</div>}
          </div>

          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Attendance Rate</div>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-primary)' }}>{status?.percentage || 0}%</div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 12, color: 'var(--text-secondary)' }}>{status?.total_present || 0} present of {status?.total_records || 0} records</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
              {calendarDays.map((day, i) => {
                if (!day) return <div key={i} />;
                const dateKey = new Date(new Date().getFullYear(), new Date().getMonth(), day).toISOString().slice(0, 10);
                const records = byDate.get(dateKey) || [];
                const dominant = records.find(r => r.status === 'Approved') || records[0];
                const color = dominant ? statusColor[dominant.status]?.dot : 'transparent';
                return (
                  <div key={i} style={{ minHeight: 42, border: '1px solid var(--border)', borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: 'var(--text-secondary)' }}>
                    {day}
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: color, marginTop: 4 }} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card" style={{ marginTop: 20, padding: 0, overflow: 'hidden' }}>
          {history.map(r => (
            <div key={r.id} style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>{r.course_name || r.course_code}</div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 3 }}>{new Date(r.attendance_date).toLocaleDateString()} · {r.check_in_at ? new Date(r.check_in_at).toLocaleTimeString() : 'Manual record'}</div>
              </div>
              <span style={{ alignSelf: 'center', padding: '4px 10px', borderRadius: 999, fontSize: 11, fontWeight: 800, background: statusColor[r.status]?.bg, color: statusColor[r.status]?.fg }}>{r.status}</span>
            </div>
          ))}
          {history.length === 0 && <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No attendance records yet</div>}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header" style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 4px' }}>{isManager ? 'Attendance Oversight' : 'Attendance Approval'}</h2>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>Audit live check-ins, apply bulk decisions, and create reason-logged overrides.</p>
      </div>

      <div className="card" style={{ padding: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{selected.length} selected · {live.filter(r => r.status === 'Pending').length} pending today</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {['Approved', 'Late', 'Absent', 'Rejected'].map(s => <button key={s} className="btn-secondary" onClick={() => bulkUpdate(s)}>{s}</button>)}
          </div>
        </div>
      </div>

      <div className="card" style={{ overflowX: 'auto', marginBottom: 20 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)' }}>
              <th style={{ padding: 12 }}></th>
              <th style={{ padding: 12, fontSize: 11, color: 'var(--text-muted)' }}>Student</th>
              <th style={{ padding: 12, fontSize: 11, color: 'var(--text-muted)' }}>Class</th>
              <th style={{ padding: 12, fontSize: 11, color: 'var(--text-muted)' }}>Check-in</th>
              <th style={{ padding: 12, fontSize: 11, color: 'var(--text-muted)' }}>Status</th>
              <th style={{ padding: 12, fontSize: 11, color: 'var(--text-muted)' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {live.map(r => (
              <tr key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: 12 }}><input type="checkbox" checked={selected.includes(r.id)} onChange={e => setSelected(e.target.checked ? [...selected, r.id] : selected.filter(id => id !== r.id))} /></td>
                <td style={{ padding: 12 }}><div style={{ fontWeight: 800, fontSize: 13 }}>{r.student_name}</div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.student_id} · {r.section}</div></td>
                <td style={{ padding: 12, fontSize: 12 }}>{r.course_name || r.course_code}</td>
                <td style={{ padding: 12, fontSize: 12, color: 'var(--text-secondary)' }}>{r.check_in_at ? new Date(r.check_in_at).toLocaleTimeString() : '-'}</td>
                <td style={{ padding: 12 }}><span style={{ padding: '4px 10px', borderRadius: 999, fontSize: 11, fontWeight: 800, background: statusColor[r.status]?.bg, color: statusColor[r.status]?.fg }}>{r.status}</span></td>
                <td style={{ padding: 12 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {['Approved', 'Late', 'Absent'].map(s => <button key={s} className="btn-secondary" style={{ padding: '6px 8px', fontSize: 11 }} onClick={() => updateStatus(r.id, s)}>{s}</button>)}
                    <button className="btn-danger" style={{ padding: '6px 8px', fontSize: 11 }} onClick={() => resetStudent(r.student_id)}>Reset</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {live.length === 0 && <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No check-ins for today yet</div>}
      </div>

      <div className="card" style={{ padding: 20 }}>
        <h3 style={{ fontSize: 15, fontWeight: 800, marginBottom: 16 }}>Manual Override</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <select className="input" value={override.student_id} onChange={e => setOverride({ ...override, student_id: e.target.value, section: students.find(s => s.id === e.target.value)?.department_section || override.section })}>
            <option value="">Select student</option>
            {students.map(s => <option key={s.id} value={s.id}>{s.name} · {s.department_section}</option>)}
          </select>
          <input className="input" type="date" value={override.attendance_date} onChange={e => setOverride({ ...override, attendance_date: e.target.value })} />
          <select className="input" value={override.status} onChange={e => setOverride({ ...override, status: e.target.value })}>{['Approved', 'Late', 'Absent', 'Pending', 'Rejected'].map(s => <option key={s}>{s}</option>)}</select>
          <input className="input" placeholder="Course code" value={override.course_code} onChange={e => setOverride({ ...override, course_code: e.target.value })} />
          <input className="input" placeholder="Course name" value={override.course_name} onChange={e => setOverride({ ...override, course_name: e.target.value })} />
          <input className="input" placeholder="Reason / note" value={override.reason} onChange={e => setOverride({ ...override, reason: e.target.value, notes: e.target.value })} />
        </div>
        <button className="btn-primary" style={{ marginTop: 14 }} onClick={submitOverride}>Save Override</button>
      </div>
    </div>
  );
}
