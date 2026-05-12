import React, { useState, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.jsx';
import toast from 'react-hot-toast';
import './ProfilePage.css';

const API_BASE = 'http://localhost:5000';

export default function ProfilePage() {
  const { user, login } = useAuth();
  const qc = useQueryClient();
  const avatarRef = useRef(null);
  const [tab, setTab] = useState('info');
  const [form, setForm] = useState({ name: user?.name || '' });
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [saving, setSaving] = useState(false);
  const [changingPass, setChangingPass] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);

  const { data: perfData } = useQuery({
    queryKey: ['myPerfProfile'],
    queryFn: () => api.get('/performance/me').then(r => r.data)
  });
  const perf = perfData?.performance;

  const avatarUrl = avatarPreview || (user?.avatar ? `${API_BASE}${user.avatar}` : null);
  const initials = user?.name?.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5MB'); return; }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleProfile = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Name required'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      if (avatarFile) fd.append('avatar', avatarFile);
      const { data } = await api.put('/auth/profile', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      // Update stored user
      const updatedUser = { ...user, name: form.name, avatar: data.user?.avatar || user.avatar };
      localStorage.setItem('pf_user', JSON.stringify(updatedUser));
      qc.invalidateQueries(['notifications']);
      toast.success('Profile updated!');
      setAvatarFile(null);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to update'); }
    finally { setSaving(false); }
  };

  const handlePassword = async (e) => {
    e.preventDefault();
    if (!passForm.currentPassword) { toast.error('Current password required'); return; }
    if (passForm.newPassword.length < 6) { toast.error('New password must be at least 6 characters'); return; }
    if (passForm.newPassword !== passForm.confirmPassword) { toast.error('Passwords do not match'); return; }
    setChangingPass(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword
      });
      toast.success('Password changed successfully!');
      setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to change password'); }
    finally { setChangingPass(false); }
  };

  return (
    <div className="profile-page page-enter">
      <div className="page-header">
        <h1 className="page-title">My Profile</h1>
      </div>

      <div className="profile-layout">
        {/* Left column */}
        <div className="profile-left">
          {/* Avatar card */}
          <div className="card profile-avatar-card">
            <div className="profile-avatar-wrap">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="profile-avatar-img" />
              ) : (
                <div className="profile-avatar-placeholder">{initials}</div>
              )}
              <button className="profile-avatar-edit-btn" onClick={() => avatarRef.current?.click()} title="Change photo">
                📷
              </button>
            </div>
            <input ref={avatarRef} type="file" hidden accept="image/*" onChange={handleAvatarChange} />
            <div className="profile-name">{user?.name}</div>
            <div className="profile-email">{user?.email}</div>
            <span className={`profile-role-badge role-${user?.role?.toLowerCase()}`}>{user?.role}</span>
            {avatarFile && (
              <div className="profile-avatar-hint">
                ✓ New photo selected — click Save to apply
              </div>
            )}
          </div>

          {/* Performance snapshot */}
          {perf && (
            <div className="card profile-perf-card">
              <h3 className="section-title" style={{marginBottom:'14px'}}>📊 My Performance</h3>
              <div className="profile-perf-score gradient-text">{perf.performance_score}<span style={{fontSize:'16px',color:'var(--text-muted)'}}>/10</span></div>
              <div className="profile-perf-stats">
                {[
                  ['Assigned',   perf.tasks_assigned,   'var(--text-secondary)'],
                  ['Completed',  perf.tasks_completed,  'var(--success)'],
                  ['Overdue',    perf.overdue_tasks,    perf.overdue_tasks > 0 ? 'var(--danger)' : 'var(--text-muted)'],
                  ['Rate',       `${perf.completion_rate}%`, perf.completion_rate >= 70 ? 'var(--success)' : 'var(--warning)'],
                ].map(([l,v,c]) => (
                  <div key={l} className="profile-perf-stat">
                    <div className="profile-perf-val" style={{color:c}}>{v}</div>
                    <div className="profile-perf-lbl">{l}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="profile-right">
          <div className="profile-tabs">
            <button className={`profile-tab ${tab==='info'?'active':''}`} onClick={() => setTab('info')}>Personal Info</button>
            <button className={`profile-tab ${tab==='password'?'active':''}`} onClick={() => setTab('password')}>Change Password</button>
          </div>

          {tab === 'info' && (
            <div className="card profile-form-card">
              <h3 style={{fontSize:'15px',fontWeight:600,marginBottom:'18px'}}>Edit Profile</h3>
              <form onSubmit={handleProfile}>
                {/* Avatar upload area */}
                <div className="profile-photo-upload" onClick={() => avatarRef.current?.click()}>
                  <div className="profile-photo-preview">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="Avatar" style={{width:'60px',height:'60px',borderRadius:'50%',objectFit:'cover'}} />
                    ) : (
                      <div className="profile-photo-placeholder">{initials}</div>
                    )}
                  </div>
                  <div className="profile-photo-text">
                    <div className="profile-photo-label">Profile Photo</div>
                    <div className="profile-photo-hint">Click to upload · JPG, PNG, GIF up to 5MB</div>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm">Upload Photo</button>
                </div>

                <div className="form-group">
                  <label className="form-label">Full Name *</label>
                  <input className="form-input" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Your full name" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input className="form-input" value={user?.email} disabled style={{opacity:0.5,cursor:'not-allowed'}} />
                  <span className="form-error" style={{color:'var(--text-muted)'}}>Email cannot be changed</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Role</label>
                  <input className="form-input" value={user?.role} disabled style={{opacity:0.5,cursor:'not-allowed'}} />
                  <span className="form-error" style={{color:'var(--text-muted)'}}>Role can only be changed by Admin</span>
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving} style={{marginTop:'4px'}}>
                  {saving ? <><span className="spinner"></span> Saving...</> : '✓ Save Changes'}
                </button>
              </form>
            </div>
          )}

          {tab === 'password' && (
            <div className="card profile-form-card">
              <h3 style={{fontSize:'15px',fontWeight:600,marginBottom:'18px'}}>Change Password</h3>
              <form onSubmit={handlePassword}>
                <div className="form-group">
                  <label className="form-label">Current Password</label>
                  <input type="password" className="form-input" value={passForm.currentPassword}
                    onChange={e => setPassForm({...passForm, currentPassword: e.target.value})}
                    placeholder="Enter current password" required />
                </div>
                <div className="form-group">
                  <label className="form-label">New Password</label>
                  <input type="password" className="form-input" value={passForm.newPassword}
                    onChange={e => setPassForm({...passForm, newPassword: e.target.value})}
                    placeholder="Min. 6 characters" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Confirm New Password</label>
                  <input type="password" className="form-input" value={passForm.confirmPassword}
                    onChange={e => setPassForm({...passForm, confirmPassword: e.target.value})}
                    placeholder="Repeat new password" required />
                </div>
                {passForm.newPassword && passForm.confirmPassword && passForm.newPassword !== passForm.confirmPassword && (
                  <div className="form-error" style={{marginBottom:'12px'}}>⚠ Passwords do not match</div>
                )}
                <button type="submit" className="btn btn-primary" disabled={changingPass} style={{marginTop:'4px'}}>
                  {changingPass ? <><span className="spinner"></span> Changing...</> : '🔐 Change Password'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
