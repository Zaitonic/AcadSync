import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../store/auth';
import { initials } from '../utils';
import api from '../api/client';
import { connectRealtime } from '../realtime';
import type { NotificationItem } from '../types';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onMenuClick: () => void;
}

export function Header({ activeTab, setActiveTab, onMenuClick }: HeaderProps) {
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchNotifications();
    const socket = connectRealtime((message) => {
      if (message.event === 'notification_created') {
        setNotifications(prev => [message.payload, ...prev].slice(0, 50));
        setUnread(prev => prev + 1);
      }
    });
    return () => socket?.close();
  }, [user?.id]);

  const fetchNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.data.items || []);
      setUnread(data.data.unread_count || 0);
    } catch {}
  };

  const markAllNotifications = async () => {
    try {
      await api.post('/notifications/mark-all-read');
      setUnread(0);
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch {}
  };

  if (!user) return null;

  const tabLabels: Record<string, string> = {
    overview: 'Overview',
    announcements: 'Announcements',
    inbox: 'Messages',
    schedule: 'Class Schedule',
    assignments: 'Assignments',
    attendance: 'Attendance',
    grades: 'Grades',
    analytics: 'Analytics',
    settings: 'Settings',
    'user-management': 'User Management',
  };

  return (
    <header className="app-header">
      <div style={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
        {/* Hamburger — visible on mobile only via CSS */}
        <button className="hamburger-btn" onClick={onMenuClick} aria-label="Open menu">
          <i className="fas fa-bars"></i>
        </button>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {tabLabels[activeTab] || 'Overview'}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Welcome back, {user.name?.split(' ')[0] || ''}</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
        <div ref={notifRef} style={{ position: 'relative' }}>
          <button className="notif-bell" onClick={() => setNotifOpen(!notifOpen)} aria-label="Notifications">
            <i className="fas fa-bell" style={{ fontSize: '17px' }}></i>
            {unread > 0 && <span style={{ position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: '50%', background: '#ef4444' }} />}
          </button>
          {notifOpen && (
            <div style={{ position: 'absolute', top: '46px', right: 0, width: '340px', maxWidth: 'calc(100vw - 24px)', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px', boxShadow: '0 16px 40px rgba(0,0,0,0.18)', zIndex: 100, overflow: 'hidden', animation: 'popUp 0.2s ease' }}>
              <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>Notifications</div>
                <button className="btn-secondary" style={{ padding: '5px 8px', fontSize: 10 }} onClick={markAllNotifications}>Mark read</button>
              </div>
              <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>No notifications yet</div>
                ) : notifications.map(n => (
                  <button key={n.id} onClick={() => { if (n.link) setActiveTab(n.link); setNotifOpen(false); }} style={{ width: '100%', textAlign: 'left', padding: '12px 16px', border: 'none', borderBottom: '1px solid var(--border)', background: n.is_read ? 'transparent' : 'rgba(99,102,241,.06)', cursor: 'pointer' }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)' }}>{n.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.4 }}>{n.body}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 6 }}>{new Date(n.created_at).toLocaleString()}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div ref={profileRef} style={{ position: 'relative' }}>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }} onClick={() => setProfileOpen(!profileOpen)}>
            <div className="profile-text-desktop" style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>{user.name}</div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{user.id}</div>
            </div>
            <div className="avatar" style={{ width: '38px', height: '38px', fontSize: '13px', boxShadow: '0 2px 8px rgba(79,70,229,0.25)' }}>
              {user.avatar || initials(user.name)}
            </div>
          </button>

          {profileOpen && (
            <div style={{ position: 'absolute', top: '52px', right: '0', width: '230px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px', boxShadow: '0 16px 40px rgba(0,0,0,0.15)', zIndex: 100, overflow: 'hidden', animation: 'popUp 0.2s ease' }}>
              <div style={{ padding: '16px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
                <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)' }}>{user.name}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{user.email || user.id}</div>
              </div>
              <div style={{ padding: '8px 0' }}>
                <button className="profile-item" onClick={() => { setActiveTab('settings'); setProfileOpen(false); }}>
                  <i className="fas fa-user-circle" style={{ width: '16px', color: '#4f46e5' }}></i> My Profile
                </button>
                <button className="profile-item" onClick={() => { setActiveTab('settings'); setProfileOpen(false); }}>
                  <i className="fas fa-cog" style={{ width: '16px', color: '#64748b' }}></i> Preferences
                </button>
                <div style={{ height: '1px', background: 'var(--border)', margin: '8px 0' }}></div>
                <button className="profile-item" style={{ color: '#dc2626' }} onClick={logout}>
                  <i className="fas fa-sign-out-alt" style={{ width: '16px' }}></i> Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
