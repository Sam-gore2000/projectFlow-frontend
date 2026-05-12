import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../utils/api.jsx';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import './ProjectsPage.css';

const PROJECT_COLORS = ['#f06a99','#62d26f','#5ba4cf','#f8b84e','#9b8afb','#f96f6f','#00c896','#ff8c42'];

export default function ProjectsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { isManager, isAdmin } = useAuth();
  const canCreate = true; // all roles
  const [showModal, setShowModal] = useState(false);
  const [editProject, setEditProject] = useState(null);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({ queryKey: ['projects'], queryFn: () => api.get('/projects').then(r => r.data) });
  const { data: usersData } = useQuery({ queryKey: ['users'], queryFn: () => api.get('/auth/users').then(r => r.data), enabled: showModal });

  const projects = (data?.projects || []).filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) || p.description?.toLowerCase().includes(search.toLowerCase())
  );

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/projects/${id}`),
    onSuccess: () => { qc.invalidateQueries(['projects']); toast.success('Project deleted'); },
  });

  return (
    <div className="projects-browse page-enter">
      <div className="page-header">
        <h1 className="page-title">Browse projects</h1>
        {canCreate && (
          <button className="btn btn-primary" onClick={() => { setEditProject(null); setShowModal(true); }}>
            + Create project
          </button>
        )}
      </div>

      <div className="projects-search">
        <span>🔍</span>
        <input className="projects-search-input" placeholder="Find a project..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="page-loading"><div className="spinner"></div> Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">◫</div>
          <div className="empty-state-title">No projects found</div>
          <div className="empty-state-desc">{canCreate ? 'Create your first project to get started' : 'You haven\'t been added to any projects yet'}</div>
          {canCreate && <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Create project</button>}
        </div>
      ) : (
        <div className="projects-table card">
          <div className="projects-table-head">
            <span>Name</span>
            <span>Members</span>
            <span>Status</span>
            <span>Tasks</span>
            <span>Last modified</span>
            <span></span>
          </div>
          {projects.map((p, i) => {
            const color = PROJECT_COLORS[i % PROJECT_COLORS.length];
            const pct = p.total_tasks > 0 ? Math.round((p.completed_tasks / p.total_tasks) * 100) : 0;
            return (
              <div key={p.id} className="projects-table-row" onClick={() => navigate(`/projects/${p.id}`)}>
                <div className="proj-row-name">
                  {/* <div className="proj-row-icon" style={{background:color+'22',border:`2px solid ${color}`}}>
                    <span style={{color}}>{p.name[0].toUpperCase()}</span>
                  </div> */}
                  <div>
                    <div className="proj-row-title">{p.name}</div>
                    <div className="proj-row-sub">{p.description?.slice(0,50) || ''}</div>
                  </div>
                </div>
                <div className="proj-row-members">
                  <div className="proj-member-stack">
                    {Array(Math.min(p.member_count||0, 3)).fill(0).map((_,j) => (
                      <div key={j} className="avatar avatar-xs proj-member-av" style={{background:PROJECT_COLORS[(i+j)%8]+'33',color:PROJECT_COLORS[(i+j)%8]}}>
                        {String.fromCharCode(65+j)}
                      </div>
                    ))}
                    {(p.member_count||0) > 3 && <div className="proj-member-more">+{p.member_count-3}</div>}
                  </div>
                </div>
                <span>
                  <span className={`badge badge-${p.status==='Active'?'ontrack':p.status==='Completed'?'achieved':p.status==='On Hold'?'atrisk':'offtrack'}`}>
                    {p.status}
                  </span>
                </span>
                <div className="proj-row-progress">
                  <div className="progress-bar" style={{width:60,height:4}}>
                    <div className="progress-fill" style={{width:`${pct}%`,height:'4px',background:color}}></div>
                  </div>
                  <span style={{fontSize:'11px',color:'var(--text-muted)'}}>{pct}%</span>
                </div>
                <span style={{fontSize:'12px',color:'var(--text-muted)'}}>{new Date(p.updated_at||p.created_at).toLocaleDateString()}</span>
                {canCreate && (
                  <div className="proj-row-actions" onClick={e => e.stopPropagation()}>
                    <button className="btn btn-ghost btn-sm" onClick={() => { setEditProject(p); setShowModal(true); }}>✎</button>
                    <button className="btn btn-ghost btn-sm" style={{color:'var(--danger)'}} onClick={() => { if(window.confirm('Delete project?')) deleteMutation.mutate(p.id); }}>✕</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <ProjectModal project={editProject} users={usersData?.users||[]}
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); qc.invalidateQueries(['projects']); }} />
      )}
    </div>
  );
}

function ProjectModal({ project, users, onClose, onSaved }) {
  const [form, setForm] = useState({ name: project?.name||'', description: project?.description||'', status: project?.status||'Active', memberIds: [] });
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Name required'); return; }
    setLoading(true);
    try {
      if (project) { await api.put(`/projects/${project.id}`, form); toast.success('Updated'); }
      else { await api.post('/projects', form); toast.success('Created'); }
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message||'Failed'); }
    finally { setLoading(false); }
  };
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header"><h2 className="modal-title">{project?'Edit Project':'+ Create Project'}</h2><button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button></div>
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label className="form-label">Name *</label><input className="form-input" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required autoFocus /></div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-input" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} rows={2} /></div>
          {project && <div className="form-group"><label className="form-label">Status</label><select className="form-input" value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>{['Active','Completed','On Hold','Cancelled'].map(s=><option key={s}>{s}</option>)}</select></div>}
          {!project && users.length>0 && (
            <div className="form-group">
              <label className="form-label">Add Members</label>
              <div className="members-check-list">
                {users.map(u=><label key={u.id} className="member-check"><input type="checkbox" checked={form.memberIds.includes(u.id)} onChange={e=>setForm({...form,memberIds:e.target.checked?[...form.memberIds,u.id]:form.memberIds.filter(id=>id!==u.id)})} /><span>{u.name} ({u.role})</span></label>)}
              </div>
            </div>
          )}
          <div style={{display:'flex',gap:'8px',justifyContent:'flex-end',marginTop:'12px'}}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading?<><span className="spinner"></span>Saving...</>:(project?'Update':'Create')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
