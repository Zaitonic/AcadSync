import { useEffect, useState } from 'react';
import { useAuth } from '../store/auth';
import api from '../api/client';
import type { Announcement } from '../types';
import { formatDateTime, toast } from '../utils';
import { Modal } from './Modal';

export function AnnouncementsView() {
  const { user } = useAuth();
  const [anns, setAnns] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState<Announcement | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [annType, setAnnType] = useState('CAMPUS');
  const [target, setTarget] = useState('ALL');
  const [targetClass, setTargetClass] = useState('');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterType, setFilterType] = useState('ALL');

  useEffect(() => { fetchAnns(); }, []);

  const fetchAnns = async () => {
    try { const { data } = await api.get('/announcements'); setAnns(data.data.items); }
    finally { setLoading(false); }
  };

  const handleSave = async () => {
    if (!title.trim() || !body.trim()) { toast('Please fill in all fields', 'error', 'fa-exclamation-circle'); return; }
    setSaving(true);
    try {
      const payload = { title, body, type: annType, target_audience: target, target_class: targetClass, is_pinned: pinned };
      if (showEdit) {
        await api.patch(`/announcements/${showEdit.id}`, payload);
        toast('Announcement updated!', 'success', 'fa-check-circle');
      } else {
        await api.post('/announcements', payload);
        toast('Announcement posted!', 'success', 'fa-check-circle');
      }
      setShowCreate(false); setShowEdit(null);
      setTitle(''); setBody(''); setAnnType('CAMPUS'); setTarget('ALL'); setTargetClass(''); setPinned(false);
      fetchAnns();
    } catch (e: any) { toast(e.response?.data?.detail || 'Failed to save', 'error', 'fa-times-circle'); }
    finally { setSaving(false); }
  };

  const getDepartment = (s: string) => {
    const upper = s.toUpperCase();
    if (["BSCS", "BSIT", "ICS", "IT"].some(x => upper.includes(x))) return "ICS";
    if (["BSBA", "IBE"].some(x => upper.includes(x))) return "IBE";
    if (["BSE", "ITE"].some(x => upper.includes(x))) return "ITE";
    return s;
  };

  const openEdit = (a: Announcement) => {
    setTitle(a.title);
    setBody(a.body);
    setAnnType(a.type);
    setTarget(a.target_audience);
    setTargetClass(a.target_class || '');
    setPinned(!!a.is_pinned);
    setShowEdit(a);
  };

  const handleDelete = async () => {
    if (!showDeleteConfirm) return;
    try {
      await api.delete(`/announcements/${showDeleteConfirm}`);
      toast('Announcement deleted', 'info', 'fa-trash');
      setShowDeleteConfirm(null);
      fetchAnns();
    } catch (e: any) { toast('Failed to delete', 'error', 'fa-times-circle'); }
  };

  const canManage = (a: Announcement) => {
    if (!user) return false;
    return user.role === 'admin' || user.id === a.author_id;
  };

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 4px' }}>Announcements</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>Stay updated with campus news</p>
        </div>
        {(user?.role === 'admin' || user?.role === 'instructor' || user?.role === 'program_head') && (
          <div className="page-header-actions">
            <button className="btn-primary" onClick={() => {
              setShowCreate(true);
              setPinned(false);
              if (user.role !== 'admin') {
                setAnnType('ACADEMIC');
                setTarget('STUDENTS');
              }
            }}>
              <i className="fas fa-plus" style={{ marginRight: '6px' }}></i>Post Announcement
            </button>
          </div>
        )}
      </div>

      {loading ? <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>Loading...</div> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            {['ALL', 'URGENT', 'CAMPUS', 'ACADEMIC', 'FACULTY'].map(t => (
              <button key={t} className={`btn-${filterType === t ? 'primary' : 'secondary'}`} style={{ padding: '6px 10px', fontSize: 11 }} onClick={() => setFilterType(t)}>{t}</button>
            ))}
          </div>
          {anns.filter(a => filterType === 'ALL' || a.type === filterType).map(a => (
            <div key={a.id} className="card fade-in" style={{ padding: '12px 16px', position: 'relative', overflow: 'hidden', display: 'flex', gap: '16px', alignItems: 'center' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: `var(--${a.color || 'indigo'})`, opacity: 0.1, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className={`fas ${a.type === 'URGENT' ? 'fa-exclamation-triangle' : a.type === 'ACADEMIC' ? 'fa-graduation-cap' : 'fa-bullhorn'}`} style={{ color: `var(--${a.color || 'indigo'})`, fontSize: '14px', opacity: 1 }}></i>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.is_pinned && <i className="fas fa-thumbtack" style={{ color: '#f59e0b', marginRight: 6 }}></i>}{a.title}</div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', flexShrink: 0 }}>{formatDateTime(a.created_at)}</div>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: 700, color: `var(--${a.color || 'indigo'})`, fontSize: '10px', textTransform: 'uppercase' }}>{a.type}</span>
                  <span style={{ opacity: 0.5 }}>•</span>
                  <span>{a.author_name}</span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px', lineHeight: 1.4 }}>{a.body}</div>
              </div>
              {canManage(a) && (
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button onClick={() => openEdit(a)} style={{ background: 'none', color: 'var(--text-muted)', border: 'none', padding: '8px', cursor: 'pointer', flexShrink: 0, transition: 'color 0.2s' }}>
                    <i className="fas fa-pencil-alt" style={{ fontSize: '12px' }}></i>
                  </button>
                  <button onClick={() => setShowDeleteConfirm(a.id)} style={{ background: 'none', color: 'var(--text-muted)', border: 'none', padding: '8px', cursor: 'pointer', flexShrink: 0, transition: 'color 0.2s' }} className="hover-red">
                    <i className="fas fa-trash-alt" style={{ fontSize: '12px' }}></i>
                  </button>
                </div>
              )}
            </div>
          ))}
          {anns.filter(a => filterType === 'ALL' || a.type === filterType).length === 0 && <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}><i className="fas fa-bullhorn" style={{ fontSize: '32px', marginBottom: '12px', display: 'block', opacity: 0.5 }}></i>No announcements</div>}
        </div>
      )}

      {/* Create/Edit Modal */}
      {(showCreate || showEdit) && (
        <Modal onClose={() => { setShowCreate(false); setShowEdit(null); setTitle(''); setBody(''); setTargetClass(''); setPinned(false); }} 
          title={showEdit ? 'Edit Announcement' : 'Post Announcement'} icon="fa-bullhorn">
          <div style={{ marginBottom: 16 }}>
            <label className="label">Title</label>
            <input className="input" placeholder="Announcement title" value={title} onChange={e => setTitle(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            {user?.role === 'admin' ? (
              <>
                <div style={{ flex: 1 }}>
                  <label className="label">Type</label>
                  <select className="input" value={annType} onChange={e => setAnnType(e.target.value)}>
                    <option value="CAMPUS">Campus</option><option value="ACADEMIC">Academic</option>
                    <option value="URGENT">Urgent</option><option value="FACULTY">Faculty</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label className="label">Target Audience</label>
                  <select className="input" value={target} onChange={e => setTarget(e.target.value)}>
                    <option value="ALL">All</option><option value="STUDENTS">Students Only</option><option value="FACULTY">Faculty Only</option>
                  </select>
                </div>
              </>
            ) : user?.role === 'program_head' ? (
              <>
                <div style={{ flex: 1 }}>
                  <label className="label">Target Audience</label>
                  <select className="input" value={target} onChange={e => setTarget(e.target.value)}>
                    <option value="STUDENTS">Students (Department)</option>
                    <option value="FACULTY">Faculty (Professors)</option>
                  </select>
                </div>
                {target === 'STUDENTS' && (
                  <div style={{ flex: 1 }}>
                    <label className="label">Target Department</label>
                    <div style={{ padding: '10px 14px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '10px', fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {getDepartment(user.department_section)}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div style={{ flex: 1 }}>
                <label className="label">Target Class / Section</label>
                <input className="input" placeholder="e.g. BSIT 4A (leave blank for all your students)" value={targetClass} onChange={e => setTargetClass(e.target.value)} />
              </div>
            )}
          </div>
          <div style={{ marginBottom: 20 }}>
            <label className="label">Content</label>
            <textarea className="input" rows={5} placeholder="Write your announcement..." value={body} onChange={e => setBody(e.target.value)} style={{ resize: 'none' }} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, fontSize: 12, color: 'var(--text-secondary)', fontWeight: 700 }}>
            <input type="checkbox" checked={pinned} onChange={e => setPinned(e.target.checked)} />
            Pin to top of feed
          </label>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => { setShowCreate(false); setShowEdit(null); }}>Cancel</button>
            <button className="btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? <i className="fas fa-spinner fa-spin"></i> : <><i className="fas fa-paper-plane" style={{ marginRight: 6 }}></i>{showEdit ? 'Update' : 'Post'}</>}
            </button>
          </div>
        </Modal>
      )}

      {/* Custom Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <Modal onClose={() => setShowDeleteConfirm(null)} title="Confirm Deletion" icon="fa-trash-alt" iconColor="#ef4444">
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '24px' }}>
            Are you sure you want to delete this announcement? This action cannot be undone.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => setShowDeleteConfirm(null)}>Cancel</button>
            <button className="btn-danger" onClick={handleDelete} style={{ background: '#ef4444', color: 'white', border: 'none' }}>
              Delete Announcement
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
