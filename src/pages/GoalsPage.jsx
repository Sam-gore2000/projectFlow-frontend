import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.jsx';
import toast from 'react-hot-toast';
import './GoalsPage.css';

const STATUS_OPTIONS = ['On track','At risk','Off track','Achieved','Paused'];
const STATUS_COLORS = { 'On track':'success', 'At risk':'warning', 'Off track':'danger', 'Achieved':'info', 'Paused':'todo' };

export default function GoalsPage() {
  const { user, isAdmin, isManager } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState('team');
  const [showModal, setShowModal] = useState(false);
  const [editGoal, setEditGoal] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['goals', tab],
    queryFn: () => api.get(`/goals?type=${tab}`).then(r => r.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/goals/${id}`),
    onSuccess: () => { qc.invalidateQueries(['goals']); toast.success('Goal deleted'); },
  });

  const goals = data?.goals || [];

  return (
    <div className="goals-page page-enter">
      <div className="page-header">
        <h1 className="page-title">Goals</h1>
        <button className="btn btn-primary" onClick={() => { setEditGoal(null); setShowModal(true); }}>
          + Create goal
        </button>
      </div>

      <div className="goals-tabs">
        <button className={`goals-tab ${tab==='team'?'active':''}`} onClick={() => setTab('team')}>Team goals</button>
        <button className={`goals-tab ${tab==='personal'?'active':''}`} onClick={() => setTab('personal')}>My goals</button>
      </div>

      <div className="goals-toolbar">
        <button className="btn btn-ghost btn-sm">⊞ Filters</button>
        <button className="btn btn-ghost btn-sm">↕ Sort</button>
        <button className="btn btn-ghost btn-sm">⊕ Group</button>
      </div>

      <div className="goals-table card">
        <div className="goals-table-head">
          <span>Name</span>
          <span>Status</span>
          <span>Progress</span>
          <span>Time period</span>
          <span>Owner</span>
          <span></span>
        </div>

        {isLoading ? (
          <div className="page-loading"><div className="spinner"></div></div>
        ) : goals.length === 0 ? (
          <div className="goals-empty">
            <div className="goals-empty-icon">🎯</div>
            <div className="goals-empty-title">No {tab} goals yet</div>
            <div className="goals-empty-desc">Create a goal to track your team's progress toward key objectives</div>
            <button className="btn btn-primary" onClick={() => { setEditGoal(null); setShowModal(true); }}>+ Create goal</button>
          </div>
        ) : goals.map(g => (
          <div key={g.id} className="goals-row">
            <div className="goals-row-name">
              <div className="goals-row-icon">🎯</div>
              <div>
                <div className="goals-name">{g.title}</div>
                {g.description && <div className="goals-desc">{g.description}</div>}
              </div>
            </div>
            <div>
              <span className={`badge badge-${STATUS_COLORS[g.status]||'todo'}`}>{g.status}</span>
            </div>
            <div className="goals-progress-cell">
              <div className="progress-bar goals-bar">
                <div className="progress-fill" style={{width:`${g.progress}%`,height:'6px',background:g.progress>=70?'var(--success)':g.progress>=40?'var(--warning)':'var(--danger)'}}></div>
              </div>
              <span className="goals-pct">{g.progress}%</span>
            </div>
            <span className="goals-period">{g.time_period || '—'}</span>
            <div className="goals-owner">
              <div className="avatar avatar-xs">{g.owner_name?.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
              <span>{g.owner_name}</span>
            </div>
            <div className="goals-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => { setEditGoal(g); setShowModal(true); }}>✎</button>
              {(g.owner_id === user.id || isAdmin) && (
                <button className="btn btn-ghost btn-sm" style={{color:'var(--danger)'}} onClick={() => { if(window.confirm('Delete goal?')) deleteMutation.mutate(g.id); }}>✕</button>
              )}
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <GoalModal
          goal={editGoal}
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); qc.invalidateQueries(['goals']); }}
        />
      )}
    </div>
  );
}

function GoalModal({ goal, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: goal?.title || '',
    description: goal?.description || '',
    type: goal?.type || 'team',
    status: goal?.status || 'On track',
    progress: goal?.progress || 0,
    time_period: goal?.time_period || '',
    due_date: goal?.due_date || '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Title required'); return; }
    setLoading(true);
    try {
      if (goal) { await api.put(`/goals/${goal.id}`, form); toast.success('Goal updated'); }
      else { await api.post('/goals', form); toast.success('Goal created'); }
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">{goal ? 'Edit Goal' : '+ Create Goal'}</h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label className="form-label">Goal Title *</label><input className="form-input" value={form.title} onChange={e => setForm({...form,title:e.target.value})} placeholder="e.g. Launch new product" required autoFocus /></div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-input" value={form.description} onChange={e => setForm({...form,description:e.target.value})} rows={2} /></div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px'}}>
            <div className="form-group"><label className="form-label">Type</label><select className="form-input" value={form.type} onChange={e => setForm({...form,type:e.target.value})}><option value="team">Team</option><option value="personal">Personal</option></select></div>
            <div className="form-group"><label className="form-label">Status</label><select className="form-input" value={form.status} onChange={e => setForm({...form,status:e.target.value})}>{STATUS_OPTIONS.map(s=><option key={s}>{s}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Progress ({form.progress}%)</label><input type="range" min="0" max="100" value={form.progress} onChange={e => setForm({...form,progress:parseInt(e.target.value)})} style={{width:'100%',accentColor:'var(--accent)'}} /></div>
            <div className="form-group"><label className="form-label">Time Period</label><input className="form-input" value={form.time_period} onChange={e => setForm({...form,time_period:e.target.value})} placeholder="e.g. Q2 2025" /></div>
            <div className="form-group"><label className="form-label">Due Date</label><input type="date" className="form-input" value={form.due_date} onChange={e => setForm({...form,due_date:e.target.value})} /></div>
          </div>
          <div style={{display:'flex',gap:'8px',justifyContent:'flex-end',marginTop:'12px'}}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading?<><span className="spinner"></span>Saving...</>:(goal?'Update':'Create')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
