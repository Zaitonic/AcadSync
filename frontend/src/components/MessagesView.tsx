import { useEffect, useState } from 'react';
import { useAuth } from '../store/auth';
import api from '../api/client';
import type { Message } from '../types';
import { formatDateTime, initials, toast } from '../utils';
import { Modal } from './Modal';

const SUBJECT_PRESETS = [
  'Documents',
  'Scholarship',
  'Submission requirements',
  'Diploma',
  'Information update',
  'Others concerns',
];

export function MessagesView() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'inbox' | 'sent' | 'important' | 'spam'>('inbox');
  const [messages, setMessages] = useState<Message[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCompose, setShowCompose] = useState(false);
  const [toId, setToId] = useState('');
  const [subject, setSubject] = useState('');
  const [isOtherSubject, setIsOtherSubject] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState('All Subjects');
  const [search, setSearch] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState<Message | null>(null);

  useEffect(() => {
    fetchMessages();
    fetchContacts();
  }, [activeTab]);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/messages/${activeTab}`);
      setMessages(data.data.items);
    } finally {
      setLoading(false);
    }
  };

  const filteredMessages = messages.filter(m => {
    const matchesSubject = subjectFilter === 'All Subjects' || m.subject === subjectFilter;
    const matchesSearch = !search || 
      m.subject.toLowerCase().includes(search.toLowerCase()) || 
      m.body.toLowerCase().includes(search.toLowerCase()) ||
      m.from_name.toLowerCase().includes(search.toLowerCase()) ||
      m.to_name.toLowerCase().includes(search.toLowerCase());
    return matchesSubject && matchesSearch;
  });

  const uniqueSubjects = Array.from(new Set(messages.map(m => m.subject))).sort();

  const fetchContacts = async () => {
    const { data } = await api.get('/users/contacts');
    setContacts(data.data);
  };

  const handleSend = async () => {
    if (!toId || !subject.trim() || !body.trim()) {
      toast('Please fill in all fields', 'error', 'fa-exclamation-circle');
      return;
    }
    setSending(true);
    try {
      await api.post('/messages', { to_id: toId, subject, body });
      toast('Message sent!', 'success', 'fa-check-circle');
      setShowCompose(false);
      setToId(''); setSubject(''); setBody(''); setIsOtherSubject(false);
      if (activeTab === 'sent') fetchMessages();
    } catch (e: any) {
      toast(e.response?.data?.detail || 'Failed to send', 'error', 'fa-times-circle');
    } finally {
      setSending(false);
    }
  };

  const markRead = async (m: Message) => {
    if (!m.is_read && m.to_id === user?.id) {
      await api.patch(`/messages/${m.id}/read`);
    }
    setSelectedMsg(m);
  };

  const toggleImportant = async (e: React.MouseEvent, m: Message) => {
    e.stopPropagation();
    try {
      await api.patch(`/messages/${m.id}/important`);
      toast(m.is_important ? 'Removed from important' : 'Marked as important', 'success', 'fa-star');
      fetchMessages();
    } catch (err) {
      toast('Failed to update', 'error', 'fa-times');
    }
  };

  const toggleSpam = async (e: React.MouseEvent, m: Message) => {
    e.stopPropagation();
    try {
      await api.patch(`/messages/${m.id}/spam`);
      toast(m.is_spam ? 'Moved to inbox' : 'Marked as spam', 'info', 'fa-ban');
      fetchMessages();
    } catch (err) {
      toast('Failed to update', 'error', 'fa-times');
    }
  };

  const renderMsgItem = (m: Message) => {
    const isReceived = m.to_id === user?.id;
    return (
      <div key={m.id} className={`msg-card-item ${!m.is_read && isReceived ? 'unread' : ''}`} onClick={() => markRead(m)}>
        <div style={{ display: 'flex', gap: '14px', alignItems: 'start' }}>
          <div className="avatar" style={{ width: '40px', height: '40px', fontSize: '12px', flexShrink: 0 }}>
            {initials(isReceived ? m.from_name : m.to_name)}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <span style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {isReceived ? m.from_name : `To: ${m.to_name}`}
              </span>
              <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{formatDateTime(m.created_at)}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#4f46e5', background: '#eef2ff', padding: '2px 8px', borderRadius: '4px', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                {m.subject}
              </span>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: (!m.is_read && isReceived) ? 600 : 400 }}>
              {m.body}
            </div>
          </div>
          <div className="msg-actions" style={{ display: 'flex', gap: '4px' }}>
            {isReceived && (
              <>
                <button onClick={(e) => toggleImportant(e, m)} className="action-btn" style={{ color: m.is_important ? '#f59e0b' : 'var(--text-muted)' }}>
                  <i className={m.is_important ? 'fas fa-star' : 'far fa-star'}></i>
                </button>
                <button onClick={(e) => toggleSpam(e, m)} className="action-btn hover-red" style={{ color: m.is_spam ? '#ef4444' : 'var(--text-muted)' }}>
                  <i className="fas fa-ban"></i>
                </button>
              </>
            )}
          </div>
        </div>
        {!m.is_read && isReceived && <div className="unread-indicator"></div>}
      </div>
    );
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: 900, margin: 0, letterSpacing: '-0.02em' }}>Messages</h2>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>Campus Communication Hub</p>
        </div>
        <button className="btn-primary" style={{ padding: '12px 24px', borderRadius: '14px', boxShadow: '0 4px 12px rgba(79,70,229,0.3)' }} onClick={() => setShowCompose(true)}>
          <i className="fas fa-plus" style={{ marginRight: '8px' }}></i>Compose
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '24px', flex: 1, minHeight: 0 }}>
        {/* Unified Sidebar + List Container */}
        <div className="card" style={{ display: 'flex', padding: 0, overflow: 'hidden', border: '1px solid var(--border)' }}>
          {/* Sidebar */}
          <div style={{ width: '220px', background: '#f9fafb', borderRight: '1px solid var(--border)', padding: '20px 12px' }}>
            {[
              { id: 'inbox', label: 'Inbox', icon: 'fa-inbox', color: '#4f46e5' },
              { id: 'sent', label: 'Sent', icon: 'fa-paper-plane', color: '#10b981' },
              { id: 'important', label: 'Important', icon: 'fa-star', color: '#f59e0b' },
              { id: 'spam', label: 'Spam', icon: 'fa-ban', color: '#ef4444' },
            ].map(tab => (
              <button key={tab.id} onClick={() => { setActiveTab(tab.id as any); setSubjectFilter('All Subjects'); }} style={{
                display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '12px 16px', border: 'none', borderRadius: '12px',
                background: activeTab === tab.id ? 'white' : 'transparent', color: activeTab === tab.id ? tab.color : 'var(--text-secondary)',
                fontSize: '13px', fontWeight: activeTab === tab.id ? 800 : 600, cursor: 'pointer', textAlign: 'left', marginBottom: '6px',
                boxShadow: activeTab === tab.id ? '0 2px 8px rgba(0,0,0,0.05)' : 'none', transition: 'all 0.2s'
              }}>
                <i className={`fas ${tab.icon}`} style={{ width: '18px', fontSize: '16px' }}></i> {tab.label}
              </button>
            ))}
          </div>

          {/* List Area */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'white' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', gap: '12px', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <i className="fas fa-search" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '12px' }}></i>
                <input className="input" style={{ paddingLeft: '36px', height: '36px', fontSize: '13px', borderRadius: '10px' }} placeholder="Search messages..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select className="input" style={{ width: '160px', height: '36px', fontSize: '12px', borderRadius: '10px', padding: '0 10px' }} value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)}>
                <option>All Subjects</option>
                {uniqueSubjects.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {loading ? (
                <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <i className="fas fa-circle-notch fa-spin fa-2x" style={{ marginBottom: '12px' }}></i>
                  <div>Syncing messages...</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {filteredMessages.length > 0 ? filteredMessages.map(m => renderMsgItem(m)) : (
                    <div style={{ padding: '80px 40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                      <i className="fas fa-envelope-open" style={{ fontSize: '48px', opacity: 0.1, marginBottom: '16px' }}></i>
                      <div style={{ fontSize: '14px', fontWeight: 600 }}>No messages found in {activeTab}</div>
                      <p style={{ fontSize: '12px', marginTop: '4px' }}>Try adjusting your search or filters</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Contacts Panel */}
        <div className="card" style={{ padding: '24px', height: 'fit-content', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#fff7ed', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <i className="fas fa-address-book"></i>
            </div>
            Quick Contacts
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {contacts.slice(0, 10).map(ct => (
              <button key={ct.id} className="contact-item-btn" onClick={() => { setToId(ct.id); setShowCompose(true); }}>
                <div className="avatar" style={{ width: '36px', height: '36px', fontSize: '11px' }}>{initials(ct.name)}</div>
                <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ct.name}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'capitalize' }}>{ct.role}</div>
                </div>
                <i className="fas fa-chevron-right" style={{ fontSize: '10px', color: 'var(--text-muted)', opacity: 0.3 }}></i>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Compose Modal */}
      {showCompose && (
        <Modal onClose={() => { setShowCompose(false); setIsOtherSubject(false); }} title="Compose Message" icon="fa-pen" iconColor="#4f46e5">
          <div style={{ marginBottom: 16 }}>
            <label className="label">To</label>
            <select className="input" value={toId} onChange={e => setToId(e.target.value)}>
              <option value="">Select recipient...</option>
              {contacts.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.id})</option>
              ))}
            </select>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label className="label">Subject</label>
            {user?.role === 'student' && !isOtherSubject ? (
              <select className="input" value={subject} onChange={e => {
                if (e.target.value === 'OTHER') { setIsOtherSubject(true); setSubject(''); }
                else { setSubject(e.target.value); }
              }}>
                <option value="">Select a subject...</option>
                {SUBJECT_PRESETS.map(s => <option key={s} value={s}>{s}</option>)}
                <option value="OTHER">Other...</option>
              </select>
            ) : (
              <div style={{ display: 'flex', gap: '8px' }}>
                <input className="input" placeholder="Type custom subject" value={subject} onChange={e => setSubject(e.target.value)} autoFocus />
                {user?.role === 'student' && (
                  <button className="btn-secondary" style={{ padding: '0 12px' }} onClick={() => { setIsOtherSubject(false); setSubject(''); }}>Back</button>
                )}
              </div>
            )}
          </div>
          <div style={{ marginBottom: 20 }}>
            <label className="label">Message</label>
            <textarea className="input" rows={5} placeholder="Write your message..." value={body} onChange={e => setBody(e.target.value)} style={{ resize: 'none' }} />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => setShowCompose(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleSend} disabled={sending}>
              {sending ? <i className="fas fa-spinner fa-spin"></i> : <><i className="fas fa-paper-plane" style={{ marginRight: 6 }}></i>Send</>}
            </button>
          </div>
        </Modal>
      )}

      {/* Read Message Modal */}
      {selectedMsg && (
        <Modal onClose={() => { setSelectedMsg(null); fetchMessages(); }} title={selectedMsg.subject} icon="fa-envelope-open" iconColor="#4f46e5" width={600}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, fontSize: 12, color: 'var(--text-secondary)' }}>
            <div><strong>From:</strong> {selectedMsg.from_name} ({selectedMsg.from_id})</div>
            <div><strong>To:</strong> {selectedMsg.to_name} ({selectedMsg.to_id})</div>
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 16 }}>{formatDateTime(selectedMsg.created_at)}</div>
          <div style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text-primary)', padding: 16, background: 'var(--bg-surface)', borderRadius: 12, minHeight: 100 }}>
            {selectedMsg.body}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
            <button className="btn-primary" onClick={() => {
              setToId(selectedMsg.from_id === user?.id ? selectedMsg.to_id : selectedMsg.from_id);
              setSubject(`Re: ${selectedMsg.subject}`);
              setSelectedMsg(null);
              setShowCompose(true);
            }}>
              <i className="fas fa-reply" style={{ marginRight: 6 }}></i>Reply
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
