import { useState, useEffect } from 'react';
import { useAuth } from '../store/auth';
import api from '../api/client';
import { toast } from '../utils';

export function SettingsView() {
  const { user, prefs, updatePrefs, refreshUser } = useAuth();

  // Profile state
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [bio, setBio] = useState(user?.bio || '');

  // Password state
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');

  // Email configuration state (Admin only)
  const isAdmin = user?.role === 'admin';
  const [emailProvider, setEmailProvider] = useState('smtp');
  const [apiKey, setApiKey] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderName, setSenderName] = useState('');
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUsername, setSmtpUsername] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');
  const [emailStatus, setEmailStatus] = useState<any>(null);
  const [testEmail, setTestEmail] = useState('');
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [newDomain, setNewDomain] = useState('');
  const [addingDomain, setAddingDomain] = useState(false);

  const fetchEmailSettings = async () => {
    if (!isAdmin) return;
    setLoadingSettings(true);
    try {
      const res = await api.get('/admin/email-settings');
      if (res.data.success) {
        const d = res.data.data;
        setEmailProvider(d.email_provider || 'smtp');
        setApiKey(d.api_key || '');
        setSenderEmail(d.sender_email || '');
        setSenderName(d.sender_name || '');
        setSmtpHost(d.smtp_host || 'smtp.gmail.com');
        setSmtpPort(d.smtp_port || 587);
        setSmtpUsername(d.smtp_username || '');
        setSmtpPassword(d.smtp_password || '');
        setEmailStatus(d);
      }
    } catch (e) {
      console.error("Failed to load email settings", e);
    } finally {
      setLoadingSettings(false);
    }
  };

  const fetchEmailLogs = async () => {
    if (!isAdmin) return;
    try {
      const res = await api.get('/admin/email-settings/logs');
      if (res.data.success) {
        setEmailLogs(res.data.data);
      }
    } catch (e) {
      console.error("Failed to load email logs", e);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      fetchEmailSettings();
      fetchEmailLogs();
    }
  }, [user]);

  const saveEmailSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await api.post('/admin/email-settings', {
        email_provider: emailProvider,
        api_key: apiKey,
        sender_email: senderEmail,
        sender_name: senderName,
        smtp_host: smtpHost,
        smtp_port: smtpPort,
        smtp_username: smtpUsername,
        smtp_password: smtpPassword
      });
      if (res.data.success) {
        toast('Email settings saved!', 'success', 'fa-check-circle');
        fetchEmailSettings();
      }
    } catch (e) {
      toast('Failed to update email settings', 'error', 'fa-times-circle');
    } finally {
      setSavingSettings(false);
    }
  };

  const addDomain = async () => {
    if (!newDomain) return;
    setAddingDomain(true);
    try {
      const res = await api.post('/admin/email-settings/domain', { domain: newDomain });
      if (res.data.success || res.data.domain) {
        toast(`Domain ${newDomain} registered.`, 'success', 'fa-info-circle');
        setNewDomain('');
        fetchEmailSettings();
      } else {
        toast(res.data.error || 'Failed to add domain', 'error', 'fa-times-circle');
      }
    } catch (e) {
      toast('Failed to add domain', 'error', 'fa-times-circle');
    } finally {
      setAddingDomain(false);
    }
  };

  const verifyDomain = async (domainName: string) => {
    try {
      const res = await api.put('/admin/email-settings/domain/authenticate', { domain: domainName });
      if (res.data.success) {
        toast('Domain authenticated!', 'success', 'fa-check-circle');
        fetchEmailSettings();
      } else {
        toast(res.data.error || 'Verification pending.', 'error', 'fa-exclamation-triangle');
      }
    } catch (e) {
      toast('Verification failed.', 'error', 'fa-times-circle');
    }
  };

  const sendTest = async () => {
    if (!testEmail) return;
    setSendingTest(true);
    try {
      const res = await api.post('/admin/email-settings/test', { test_email: testEmail });
      if (res.data.success) {
        toast('Test email sent!', 'success', 'fa-paper-plane');
        fetchEmailLogs();
      } else {
        toast(res.data.error || 'Failed to send', 'error', 'fa-times-circle');
      }
    } catch (e) {
      toast('Error sending test email', 'error', 'fa-times-circle');
    } finally {
      setSendingTest(false);
    }
  };

  const clearLogs = async () => {
    try {
      await api.delete('/admin/email-settings/logs');
      toast('Email logs cleared', 'success', 'fa-trash');
      setEmailLogs([]);
    } catch (e) {
      toast('Failed to clear logs', 'error', 'fa-times-circle');
    }
  };

  const saveProfile = async () => {
    try {
      await api.patch('/users/me', { name, email, phone, bio });
      toast('Profile updated successfully', 'success', 'fa-check-circle');
      refreshUser();
    } catch {
      toast('Failed to update profile', 'error', 'fa-times-circle');
    }
  };

  const changePw = async () => {
    if (!curPw || !newPw) return;
    try {
      await api.post('/users/me/change-password', { current_password: curPw, new_password: newPw });
      toast('Password changed successfully', 'success', 'fa-check-circle');
      setCurPw(''); setNewPw('');
    } catch (e: any) {
      toast(e.response?.data?.detail || 'Failed to change password', 'error', 'fa-times-circle');
    }
  };

  const providerBtnStyle = (active: boolean) => ({
    padding: '10px 18px',
    borderRadius: '8px',
    border: active ? '2px solid #4f46e5' : '2px solid var(--border)',
    background: active ? 'rgba(79,70,229,0.1)' : 'var(--bg-surface)',
    color: active ? '#4f46e5' : 'var(--text-secondary)',
    fontWeight: active ? 800 : 600,
    fontSize: '13px',
    cursor: 'pointer',
    transition: 'all 0.2s',
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  });

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <h2 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '24px' }}>Settings</h2>

      <div className="card fade-in" style={{ padding: '24px', marginBottom: '24px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '16px', color: 'var(--text-primary)' }}><i className="fas fa-user" style={{ marginRight: '8px', color: '#4f46e5' }}></i>Profile Information</h3>
        <div className="settings-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
          <div>
            <label className="label">Full Name</label>
            <input className="input" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div>
            <label className="label">Email Address</label>
            <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label">Phone Number</label>
            <input className="input" value={phone} onChange={e => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="label">Department / Section</label>
            <input className="input" value={user?.department_section} disabled style={{ opacity: 0.7 }} />
          </div>
        </div>
        <div style={{ marginBottom: '16px' }}>
          <label className="label">Bio</label>
          <textarea className="input" rows={3} value={bio} onChange={e => setBio(e.target.value)} style={{ resize: 'none' }}></textarea>
        </div>
        <button className="btn-primary" onClick={saveProfile}>Save Profile</button>
      </div>

      <div className="card fade-in" style={{ padding: '24px', marginBottom: '24px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '16px', color: 'var(--text-primary)' }}><i className="fas fa-palette" style={{ marginRight: '8px', color: '#ec4899' }}></i>Appearance</h3>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px', background: 'var(--bg-surface)', borderRadius: '14px', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>Dark Mode</div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Switch to dark theme for easier reading at night</div>
          </div>
          <label className="toggle-switch">
            <input type="checkbox" checked={prefs.dark_mode} onChange={e => updatePrefs({ dark_mode: e.target.checked })} />
            <span className="toggle-slider"></span>
          </label>
        </div>
        <div>
          <label className="label">Accent Color</label>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            {['indigo', 'violet', 'rose', 'teal', 'amber'].map(c => (
              <button key={c} onClick={() => updatePrefs({ accent_color: c })} style={{ width: '36px', height: '36px', borderRadius: '50%', background: `var(--${c}, ${c === 'indigo' ? '#4f46e5' : c === 'violet' ? '#7c3aed' : c === 'rose' ? '#e11d48' : c === 'teal' ? '#0d9488' : '#d97706'})`, border: prefs.accent_color === c ? '3px solid white' : '2px solid transparent', boxShadow: prefs.accent_color === c ? '0 0 0 2px #4f46e5, 0 4px 12px rgba(79,70,229,0.3)' : 'none', cursor: 'pointer', transition: 'all 0.25s', transform: prefs.accent_color === c ? 'scale(1.15)' : 'scale(1)' }} aria-label={`Set ${c} accent`} />
            ))}
          </div>
        </div>
      </div>

      <div className="card fade-in" style={{ padding: '24px', marginBottom: '24px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '16px', color: 'var(--text-primary)' }}><i className="fas fa-bell" style={{ marginRight: '8px', color: '#10b981' }}></i>Notification Preferences</h3>
        {[
          ['notifications_email', 'Email alerts'],
          ['notifications_push', 'Push alerts'],
          ['notifications_sms', 'SMS placeholder'],
          ['notifications_messages', 'Message alerts'],
        ].map(([key, label]) => (
          <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>{label}</div>
            <label className="toggle-switch">
              <input type="checkbox" checked={(prefs as any)[key]} onChange={e => updatePrefs({ [key]: e.target.checked } as any)} />
              <span className="toggle-slider"></span>
            </label>
          </div>
        ))}
      </div>

      <div className="card fade-in" style={{ padding: '24px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '16px', color: 'var(--text-primary)' }}><i className="fas fa-lock" style={{ marginRight: '8px', color: '#f59e0b' }}></i>Security</h3>
        <div className="settings-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
          <div>
            <label className="label">Current Password</label>
            <input className="input" type="password" value={curPw} onChange={e => setCurPw(e.target.value)} />
          </div>
          <div>
            <label className="label">New Password</label>
            <input className="input" type="password" value={newPw} onChange={e => setNewPw(e.target.value)} />
          </div>
        </div>
        <button className="btn-secondary" onClick={changePw}>Update Password</button>
      </div>

      {/* ======================== ADMIN EMAIL SETTINGS ======================== */}
      {isAdmin && (
        <div className="card fade-in" style={{ padding: '24px', marginTop: '24px', marginBottom: '24px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '16px', color: 'var(--text-primary)' }}>
            <i className="fas fa-mail-bulk" style={{ marginRight: '8px', color: 'var(--indigo, #4f46e5)' }}></i>
            System Email Notifications
          </h3>
          
          {loadingSettings ? (
            <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading email settings...</div>
          ) : (
            <div>
              {/* Provider Selection */}
              <div style={{ marginBottom: '20px' }}>
                <label className="label" style={{ marginBottom: '8px', display: 'block' }}>Email Provider</label>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button style={providerBtnStyle(emailProvider === 'smtp')} onClick={() => setEmailProvider('smtp')}>
                    <i className="fab fa-google"></i> Gmail (SMTP)
                  </button>
                  <button style={providerBtnStyle(emailProvider === 'brevo')} onClick={() => setEmailProvider('brevo')}>
                    <i className="fas fa-server"></i> Brevo API
                  </button>
                  <button style={providerBtnStyle(emailProvider === 'sandbox')} onClick={() => setEmailProvider('sandbox')}>
                    <i className="fas fa-flask"></i> Sandbox (Test)
                  </button>
                </div>
              </div>

              {/* Status indicator */}
              {emailStatus && (
                <div style={{ 
                  background: emailStatus.key_valid ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)', 
                  border: `1px solid ${emailStatus.key_valid ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)'}`, 
                  padding: '10px 14px', 
                  borderRadius: '8px', 
                  fontSize: '13px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '8px', 
                  marginBottom: '16px',
                  color: emailStatus.key_valid ? '#10b981' : '#ef4444'
                }}>
                  <i className={`fas ${emailStatus.key_valid ? 'fa-check-circle' : 'fa-exclamation-triangle'}`}></i>
                  {emailStatus.key_message}
                </div>
              )}

              {/* ====== GMAIL SMTP CONFIG ====== */}
              {emailProvider === 'smtp' && (
                <div style={{ background: 'var(--bg-surface)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border)', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                    <i className="fab fa-google" style={{ color: '#ea4335', fontSize: '18px' }}></i>
                    <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>Gmail SMTP Configuration</span>
                  </div>
                  <div style={{ 
                    background: 'rgba(59,130,246,0.08)', 
                    border: '1px solid rgba(59,130,246,0.2)', 
                    padding: '10px 14px', 
                    borderRadius: '8px', 
                    fontSize: '12px', 
                    color: '#3b82f6', 
                    marginBottom: '14px',
                    lineHeight: '1.6'
                  }}>
                    <i className="fas fa-info-circle" style={{ marginRight: '6px' }}></i>
                    <strong>How to get a Gmail App Password:</strong><br/>
                    1. Go to <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" style={{ color: '#2563eb', textDecoration: 'underline' }}>myaccount.google.com/apppasswords</a><br/>
                    2. Select "Mail" and your device, then click "Generate"<br/>
                    3. Copy the 16-character password and paste it below<br/>
                    <span style={{ color: '#6b7280', fontSize: '11px' }}>(Requires 2-Step Verification enabled on your Google account)</span>
                  </div>
                  <div className="settings-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                    <div>
                      <label className="label">Gmail Address</label>
                      <input className="input" type="email" value={smtpUsername} onChange={e => setSmtpUsername(e.target.value)} placeholder="youremail@gmail.com" />
                    </div>
                    <div>
                      <label className="label">App Password</label>
                      <input className="input" type="password" value={smtpPassword} onChange={e => setSmtpPassword(e.target.value)} placeholder="xxxx xxxx xxxx xxxx" />
                    </div>
                    <div>
                      <label className="label">SMTP Host</label>
                      <input className="input" value={smtpHost} onChange={e => setSmtpHost(e.target.value)} placeholder="smtp.gmail.com" />
                    </div>
                    <div>
                      <label className="label">SMTP Port</label>
                      <input className="input" type="number" value={smtpPort} onChange={e => setSmtpPort(Number(e.target.value))} placeholder="587" />
                    </div>
                  </div>
                </div>
              )}

              {/* ====== BREVO CONFIG ====== */}
              {emailProvider === 'brevo' && (
                <div style={{ background: 'var(--bg-surface)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border)', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                    <i className="fas fa-server" style={{ color: '#4f46e5', fontSize: '18px' }}></i>
                    <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>Brevo API Configuration</span>
                  </div>
                  <div style={{ marginBottom: '14px' }}>
                    <label className="label">Brevo API Key</label>
                    <input className="input" type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="xkeysib-..." />
                  </div>
                </div>
              )}

              {/* ====== SANDBOX INFO ====== */}
              {emailProvider === 'sandbox' && (
                <div style={{ 
                  background: 'rgba(168,85,247,0.08)', 
                  border: '1px solid rgba(168,85,247,0.2)', 
                  padding: '14px', 
                  borderRadius: '10px', 
                  fontSize: '13px', 
                  color: '#a855f7', 
                  marginBottom: '16px' 
                }}>
                  <i className="fas fa-flask" style={{ marginRight: '6px' }}></i>
                  <strong>Sandbox Mode</strong> - Emails are simulated and logged locally. No real emails are sent. Great for development and testing.
                </div>
              )}

              {/* Common fields: sender name & email */}
              <div className="settings-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '16px' }}>
                <div>
                  <label className="label">Sender Display Name</label>
                  <input className="input" value={senderName} onChange={e => setSenderName(e.target.value)} placeholder="AcadSync Notifications" />
                </div>
                <div>
                  <label className="label">Sender Email (for Brevo/Sandbox)</label>
                  <input className="input" type="email" value={senderEmail} onChange={e => setSenderEmail(e.target.value)} placeholder="noreply@acadsync.edu.ph" />
                </div>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <button className="btn-primary" onClick={saveEmailSettings} disabled={savingSettings}>
                  {savingSettings ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>

              {/* ====== BREVO DOMAIN STATUS ====== */}
              {emailProvider === 'brevo' && emailStatus?.sender_domain && (
                <div style={{ marginTop: '20px', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '12px', color: 'var(--text-primary)' }}>Domain Status: {emailStatus.sender_domain}</h4>
                  
                  {emailStatus.domain_verified ? (
                    <div style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', padding: '12px 16px', borderRadius: '8px', color: '#10b981', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                      <i className="fas fa-shield-alt"></i>
                      <span>Domain <strong>{emailStatus.sender_domain}</strong> is verified and authorized to send.</span>
                    </div>
                  ) : (
                    <div>
                      <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)', padding: '12px 16px', borderRadius: '8px', color: '#d97706', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                        <i className="fas fa-exclamation-triangle"></i>
                        <span>Domain is unverified. Configure DNS records to enable delivery.</span>
                      </div>
                      {emailStatus.domain_info ? (
                        <div style={{ fontSize: '12px', background: 'var(--bg-surface)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border)', marginBottom: '16px' }}>
                          <p style={{ fontWeight: 'bold', margin: '0 0 12px 0', color: 'var(--text-primary)', fontSize: '13px' }}>Configure TXT Records at DNS Provider:</p>
                          <div style={{ display: 'grid', gap: '12px' }}>
                            <div style={{ background: '#0f172a', padding: '10px', borderRadius: '6px', color: '#cbd5e1' }}>
                              <strong style={{ color: 'white' }}>DKIM Record:</strong><br/>
                              Host: <code style={{ color: '#38bdf8' }}>{emailStatus.domain_info.dns_records?.dkim?.host}</code><br/>
                              Type: <code>TXT</code><br/>
                              Value: <span style={{ wordBreak: 'break-all', fontFamily: 'monospace', fontSize: '11px', color: '#a7f3d0' }}>{emailStatus.domain_info.dns_records?.dkim?.value}</span>
                            </div>
                            <div style={{ background: '#0f172a', padding: '10px', borderRadius: '6px', color: '#cbd5e1' }}>
                              <strong style={{ color: 'white' }}>Brevo Verification Code:</strong><br/>
                              Host: <code style={{ color: '#38bdf8' }}>{emailStatus.domain_info.dns_records?.brevo_code?.host}</code><br/>
                              Type: <code>TXT</code><br/>
                              Value: <span style={{ wordBreak: 'break-all', fontFamily: 'monospace', fontSize: '11px', color: '#a7f3d0' }}>{emailStatus.domain_info.dns_records?.brevo_code?.value}</span>
                            </div>
                          </div>
                          <button className="btn-secondary" style={{ marginTop: '14px', padding: '8px 14px' }} onClick={() => verifyDomain(emailStatus.sender_domain)}>
                            <i className="fas fa-check-circle" style={{ marginRight: '6px' }}></i>Authenticate Domain
                          </button>
                        </div>
                      ) : (
                        <div style={{ marginBottom: '16px' }}>
                          <button className="btn-secondary" onClick={() => { setNewDomain(emailStatus.sender_domain); addDomain(); }} disabled={addingDomain}>
                            {addingDomain ? 'Registering...' : `Register Domain ${emailStatus.sender_domain} on Brevo`}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ====== TEST EMAIL ====== */}
              <div style={{ marginTop: '20px', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: 'var(--text-primary)' }}>Send Test Email</h4>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>Send a test announcement to verify delivery works.</p>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input className="input" style={{ flex: 1 }} type="email" value={testEmail} onChange={e => setTestEmail(e.target.value)} placeholder="recipient@example.com" />
                  <button className="btn-primary" onClick={sendTest} disabled={sendingTest || !testEmail}>
                    {sendingTest ? 'Sending...' : 'Send Test'}
                  </button>
                </div>
              </div>

              {/* ====== EMAIL LOGS ====== */}
              <div style={{ marginTop: '24px', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>Recent Email Log</h4>
                  {emailLogs.length > 0 && (
                    <button className="btn-secondary" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={clearLogs}>Clear Logs</button>
                  )}
                </div>
                {emailLogs.length === 0 ? (
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>No email transactions logged yet.</p>
                ) : (
                  <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                      <thead>
                        <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)', textAlign: 'left' }}>
                          <th style={{ padding: '8px' }}>Timestamp</th>
                          <th style={{ padding: '8px' }}>Subject</th>
                          <th style={{ padding: '8px' }}>Recipients</th>
                          <th style={{ padding: '8px' }}>Status</th>
                          <th style={{ padding: '8px' }}>Mode</th>
                        </tr>
                      </thead>
                      <tbody>
                        {emailLogs.map((log, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-primary)' }}>
                            <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>{new Date(log.timestamp).toLocaleString()}</td>
                            <td style={{ padding: '8px' }}>{log.subject}</td>
                            <td style={{ padding: '8px', wordBreak: 'break-all' }}>{log.recipients.join(', ')}</td>
                            <td style={{ padding: '8px' }}>
                              <span style={{ color: log.status.toLowerCase().includes('success') ? '#10b981' : '#ef4444', fontWeight: 'bold' }}>
                                {log.status}
                              </span>
                              {log.error_details && <div style={{ fontSize: '10px', color: '#ef4444' }}>{log.error_details}</div>}
                            </td>
                            <td style={{ padding: '8px' }}>{log.mode}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}
        </div>
      )}
    </div>
  );
}
