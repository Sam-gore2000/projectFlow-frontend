import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import toast from 'react-hot-toast';
import './AuthPages.css';

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'Employee' });
  const [loading, setLoading] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const { register } = useAuth();
  const navigate = useNavigate();
  const avatarRef = useRef(null);

  const handleAvatar = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image'); return; }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 6) { toast.error('Password must be at least 6 characters'); return; }
    setLoading(true);
    try {
      // Use FormData so avatar can be sent
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('email', form.email);
      fd.append('password', form.password);
      fd.append('role', form.role);
      if (avatarFile) fd.append('avatar', avatarFile);
      await register(fd);
      toast.success('Account created! Welcome 🎉');
      navigate('/home');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-bg"><div className="auth-grid"></div><div className="auth-glow"></div></div>
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">PF</div>
          <span className="auth-logo-text">ProjectFlow</span>
        </div>
        <h1 className="auth-title">Create account</h1>
        <p className="auth-subtitle">Join your team's workspace</p>

        <form onSubmit={handleSubmit} className="auth-form">
          {/* Avatar upload */}
          <div className="reg-avatar-row">
            <div className="reg-avatar-preview" onClick={() => avatarRef.current?.click()}>
              {avatarPreview
                ? <img src={avatarPreview} alt="avatar" className="reg-avatar-img" />
                : <div className="reg-avatar-placeholder">📷</div>
              }
            </div>
            <div className="reg-avatar-info">
              <div className="reg-avatar-label">Profile Photo <span style={{color:'var(--text-muted)'}}>(optional)</span></div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => avatarRef.current?.click()}>
                {avatarPreview ? 'Change Photo' : 'Upload Photo'}
              </button>
            </div>
            <input ref={avatarRef} type="file" hidden accept="image/*" onChange={handleAvatar} />
          </div>

          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input type="text" className="form-input" placeholder="Jane Smith"
              value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
          </div>
          <div className="form-group">
            <label className="form-label">Email *</label>
            <input type="email" className="form-input" placeholder="you@company.com"
              value={form.email} onChange={e => setForm({...form, email: e.target.value})} required />
          </div>
          <div className="form-group">
            <label className="form-label">Password *</label>
            <input type="password" className="form-input" placeholder="Min. 6 characters"
              value={form.password} onChange={e => setForm({...form, password: e.target.value})} required />
          </div>
          <div className="form-group">
            <label className="form-label">Role</label>
            <select className="form-input" value={form.role} onChange={e => setForm({...form, role: e.target.value})}>
              <option value="Employee">Employee</option>
              <option value="Manager">Manager</option>
              <option value="Admin">Admin</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
            {loading ? <><span className="spinner"></span> Creating...</> : 'Create Account'}
          </button>
        </form>
        <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </div>
    </div>
  );
}
