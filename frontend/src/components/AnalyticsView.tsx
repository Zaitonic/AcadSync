import { useEffect, useState } from 'react';
import api from '../api/client';

export function AnalyticsView() {
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    api.get('/admin/dashboard/stats').then(r => setStats(r.data.data)).catch(() => {});
  }, []);

  const roleBreakdown = stats?.role_breakdown || [
    { label: 'Students', value: stats?.total_students || 0, color: '#10b981' },
    { label: 'Faculty', value: stats?.total_instructors || 0, color: '#6366f1' },
    { label: 'Admins', value: stats?.total_admins || 0, color: '#f59e0b' },
  ];
  const usageBreakdown = stats?.usage_breakdown || [
    { label: 'Messages', value: stats?.unread_messages || 0 },
    { label: 'Submissions', value: stats?.submissions || 0 },
    { label: 'Announcements', value: stats?.total_announcements || 0 },
  ];
  const maxUsage = Math.max(...usageBreakdown.map((x: any) => x.value), 1);

  return (
    <div>
      <div className="page-header" style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 4px' }}>Platform Analytics</h2>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>Enrollment, faculty, coursework, attendance, and usage signals.</p>
      </div>

      {!stats ? <div style={{ padding: 32, color: 'var(--text-muted)' }}>Loading analytics...</div> : (
        <>
          <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 16, marginBottom: 20 }}>
            {[
              ['Students', stats.total_students, 'fa-user-graduate', '#10b981'],
              ['Professors', stats.total_instructors, 'fa-chalkboard-teacher', '#6366f1'],
              ['Courses', stats.total_courses, 'fa-book', '#ec4899'],
              ['Sections', stats.total_sections, 'fa-layer-group', '#f59e0b'],
            ].map(([label, value, icon, color]) => (
              <div key={label as string} className="card stat-card white">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>{label}</div>
                    <div style={{ fontSize: 30, fontWeight: 900, color: 'var(--text-primary)' }}>{value as number}</div>
                  </div>
                  <div style={{ width: 42, height: 42, borderRadius: 12, background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <i className={`fas ${icon}`} style={{ color: color as string }}></i>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }} className="overview-grid-bottom">
            <div className="card" style={{ padding: 24 }}>
              <h3 style={{ fontSize: 15, fontWeight: 800, marginBottom: 18 }}>Role Distribution</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
                <div style={{ width: 170, height: 170, borderRadius: '50%', background: `conic-gradient(#10b981 0 ${stats.total_students / Math.max(stats.total_users, 1) * 100}%, #6366f1 0 ${(stats.total_students + stats.total_instructors) / Math.max(stats.total_users, 1) * 100}%, #f59e0b 0 100%)`, boxShadow: 'inset 0 0 0 34px var(--bg-card)' }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {roleBreakdown.map((r: any) => (
                    <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text-secondary)' }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: r.color }} />
                      <strong style={{ color: 'var(--text-primary)' }}>{r.value}</strong> {r.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="card" style={{ padding: 24 }}>
              <h3 style={{ fontSize: 15, fontWeight: 800, marginBottom: 18 }}>System Usage</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {usageBreakdown.map((u: any) => (
                  <div key={u.label}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                      <span style={{ color: 'var(--text-secondary)' }}>{u.label}</span>
                      <strong style={{ color: 'var(--text-primary)' }}>{u.value}</strong>
                    </div>
                    <div style={{ height: 9, background: 'var(--bg-surface)', borderRadius: 999, overflow: 'hidden' }}>
                      <div style={{ width: `${(u.value / maxUsage) * 100}%`, height: '100%', background: '#6366f1', borderRadius: 999 }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: 24, marginTop: 20 }}>
            <h3 style={{ fontSize: 15, fontWeight: 800, marginBottom: 12 }}>Academic Health</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              <div style={{ padding: 16, border: '1px solid var(--border)', borderRadius: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 800 }}>ATTENDANCE RATE</div>
                <div style={{ fontSize: 26, fontWeight: 900, color: '#10b981' }}>{stats.attendance_rate}%</div>
              </div>
              <div style={{ padding: 16, border: '1px solid var(--border)', borderRadius: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 800 }}>SUBMISSIONS</div>
                <div style={{ fontSize: 26, fontWeight: 900, color: '#6366f1' }}>{stats.submissions}</div>
              </div>
              <div style={{ padding: 16, border: '1px solid var(--border)', borderRadius: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 800 }}>GRADED</div>
                <div style={{ fontSize: 26, fontWeight: 900, color: '#f59e0b' }}>{stats.graded_submissions}</div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
