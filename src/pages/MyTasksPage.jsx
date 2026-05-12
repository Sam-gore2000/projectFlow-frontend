import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.jsx';
import toast from 'react-hot-toast';
import './MyTasksPage.css';

const SECTIONS = ['Recently assigned','Do today','Do next week','Do later'];

export default function MyTasksPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [selectedTask, setSelectedTask] = useState(null);
  const [collapsedSections, setCollapsedSections] = useState({});
  const [addingSection, setAddingSection] = useState(null);
  const [newTitle, setNewTitle] = useState('');
  const [newProject, setNewProject] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createSection, setCreateSection] = useState('');
  const inputRef = useRef(null);

  const { data: projectsData } = useQuery({ queryKey: ['projects'], queryFn: () => api.get('/projects').then(r => r.data) });
  const projects = projectsData?.projects || [];

  const { data: allTasksData, isLoading } = useQuery({
    queryKey: ['allMyTasks', projects.map(p=>p.id).join(',')],
    queryFn: async () => {
      if (!projects.length) return [];
      const res = await Promise.all(projects.map(p =>
        api.get(`/projects/${p.id}/tasks`).then(r =>
          r.data.tasks.map(t => ({ ...t, project_name: p.name, project_id: p.id }))
        )
      ));
      return res.flat().filter(t => t.assigned_to === user.id || t.created_by === user.id);
    },
    enabled: projects.length > 0,
  });

  const createTask = useMutation({
    mutationFn: ({ projectId, data }) => api.post(`/projects/${projectId}/tasks`, data),
    onSuccess: () => { qc.invalidateQueries(['allMyTasks']); toast.success('Task created!'); },
    onError: () => toast.error('Failed to create task'),
  });

  const updateTask = useMutation({
    mutationFn: ({ id, projectId, data }) => api.put(`/projects/${projectId}/tasks/${id}`, data),
    onSuccess: () => { qc.invalidateQueries(['allMyTasks']); },
  });

  const allTasks = allTasksData || [];
  const today = new Date(); today.setHours(0,0,0,0);
  const nextWeekEnd = new Date(today); nextWeekEnd.setDate(today.getDate()+7);

  const getSectionTasks = (section) => {
    switch (section) {
      case 'Recently assigned': return allTasks.filter(t => t.status !== 'Done');
      case 'Do today':          return allTasks.filter(t => { const d = t.due_date && new Date(t.due_date); d && d.setHours(0,0,0,0); return d && d <= today && t.status !== 'Done'; });
      case 'Do next week':      return allTasks.filter(t => { const d = t.due_date && new Date(t.due_date); d && d.setHours(0,0,0,0); return d && d > today && d <= nextWeekEnd && t.status !== 'Done'; });
      case 'Do later':          return allTasks.filter(t => { const d = t.due_date && new Date(t.due_date); if (d) d.setHours(0,0,0,0); return (!d || d > nextWeekEnd) && t.status !== 'Done'; });
      default: return [];
    }
  };

  const toggleDone = (task) => {
    updateTask.mutate({ id: task.id, projectId: task.project_id, data: { status: task.status === 'Done' ? 'To Do' : 'Done' } });
  };

  const toggleSection = (s) => setCollapsedSections(c => ({ ...c, [s]: !c[s] }));

  const startAdd = (section) => {
    setAddingSection(section);
    setNewTitle('');
    setNewProject(projects[0]?.id || '');
    setTimeout(() => inputRef.current?.focus(), 80);
  };

  const submitQuickAdd = async (e) => {
    e?.preventDefault();
    if (!newTitle.trim() || !newProject) { toast.error('Enter a title and select a project'); return; }
    const dueDateMap = {
      'Do today':     today.toISOString().split('T')[0],
      'Do next week': new Date(today.getTime()+3*86400000).toISOString().split('T')[0],
      'Do later':     new Date(today.getTime()+14*86400000).toISOString().split('T')[0],
    };
    createTask.mutate({
      projectId: newProject,
      data: { title: newTitle.trim(), assignedTo: user.id, dueDate: dueDateMap[addingSection] || null }
    });
    setAddingSection(null); setNewTitle('');
  };

  const fmtDate = (d) => {
    if (!d) return { text: '', overdue: false };
    const date = new Date(d); date.setHours(0,0,0,0);
    return { text: date.toLocaleDateString('en',{month:'short',day:'numeric'}), overdue: date < today };
  };

  return (
    <div className="my-tasks-page page-enter">
      <div className="myt-header">
        <div className="myt-title-row">
          <div className="avatar avatar-md myt-avatar">{user?.name?.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
          <div>
            <h1 className="page-title">My tasks</h1>
            <p className="page-subtitle">{allTasks.filter(t=>t.status!=='Done').length} open tasks</p>
          </div>
        </div>
      </div>

      <div className="myt-tabs">
        {['List','Board','Calendar'].map(t => (
          <button key={t} className={`myt-tab ${t==='List'?'active':''}`}
            onClick={() => { if(t==='Board') navigate('/projects'); if(t==='Calendar') navigate('/calendar'); }}>
            {t}
          </button>
        ))}
      </div>

      <div className="myt-toolbar" style={{border:'1px solid #3a3d3f'}}>
        <button className="btn btn-primary btn-sm" onClick={() => { setCreateSection('Recently assigned'); setShowCreateModal(true); }}>
          + Add task
        </button>
        <div style={{flex:1}}></div>
        <span style={{fontSize:'12px',color:'var(--text-muted)'}}>
          {isLoading ? 'Loading...' : `${allTasks.length} total tasks`}
        </span>
      </div>

      <div className="myt-table">
        <div className="myt-table-head">
          <span>Name</span><span>Due date</span><span>Project</span><span>Priority</span><span>Status</span>
        </div>

        {SECTIONS.map(section => {
          const tasks = getSectionTasks(section);
          const isCollapsed = collapsedSections[section];
          const isAdding = addingSection === section;

          return (
            <div key={section} className="myt-section">
              <div className="myt-section-header" onClick={() => toggleSection(section)}>
                <span className="myt-section-arrow">{isCollapsed ? '▶' : '▼'}</span>
                <span className="myt-section-name">{section}</span>
                <span className="myt-section-count">{tasks.length}</span>
              </div>

              {!isCollapsed && (
                <>
                  {tasks.map(task => {
                    const { text, overdue } = fmtDate(task.due_date);
                    return (
                      <div key={task.id} className={`myt-row ${selectedTask?.id===task.id?'selected':''}`}
                        onClick={() => setSelectedTask(selectedTask?.id===task.id ? null : task)}>
                        <div className="myt-row-name">
                          <button className={`myt-check ${task.status==='Done'?'done':''}`}
                            onClick={e => { e.stopPropagation(); toggleDone(task); }}>
                            {task.status==='Done' ? '✓' : '○'}
                          </button>
                          <span className={`myt-task-title ${task.status==='Done'?'myt-done':''}`}>{task.title}</span>
                        </div>
                        <span className={`myt-date ${overdue?'overdue':''}`}>{text||'—'}</span>
                        <span className="myt-project" onClick={e => { e.stopPropagation(); navigate(`/projects/${task.project_id}`); }}>
                          <span className="myt-proj-dot"></span>{task.project_name}
                        </span>
                        <span className={`badge badge-${task.priority?.toLowerCase()}`}>{task.priority}</span>
                        <span className={`badge badge-${task.status?.toLowerCase().replace(/ /g,'')}`}>{task.status}</span>
                      </div>
                    );
                  })}

                  {/* Quick add row */}
                  {isAdding ? (
                    <form className="myt-quick-add" onSubmit={submitQuickAdd}>
                      <div className="myt-check" style={{opacity:0.4}}>○</div>
                      <input ref={inputRef} className="myt-quick-input" value={newTitle} onChange={e=>setNewTitle(e.target.value)} placeholder="Task name..." autoFocus />
                      <select className="myt-quick-select" value={newProject} onChange={e=>setNewProject(e.target.value)}>
                        <option value="">Select project...</option>
                        {projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                      <button type="submit" className="btn btn-primary btn-sm">Add</button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={()=>setAddingSection(null)}>✕</button>
                    </form>
                  ) : (
                    <div className="myt-add-row" onClick={() => startAdd(section)}>
                      <span className="myt-add-plus">+</span> Add task to "{section}"
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Task Detail Panel */}
      {selectedTask && (
        <div className="myt-detail-panel">
          <div className="myt-detail-header">
            <h3 className="myt-detail-title">{selectedTask.title}</h3>
            <button className="btn btn-ghost btn-icon" onClick={() => setSelectedTask(null)}>✕</button>
          </div>
          <div className="myt-detail-body">
            {[
              ['Assigned to', selectedTask.assigned_user_name || 'Unassigned'],
              ['Due date', selectedTask.due_date ? new Date(selectedTask.due_date).toLocaleDateString() : '—'],
              ['Priority', <span className={`badge badge-${selectedTask.priority?.toLowerCase()}`}>{selectedTask.priority}</span>],
              ['Status', <span className={`badge badge-${selectedTask.status?.toLowerCase().replace(/ /g,'')}`}>{selectedTask.status}</span>],
            ].map(([l,v]) => (
              <div key={l} className="myt-detail-field">
                <div className="myt-detail-label">{l}</div>
                <div>{v}</div>
              </div>
            ))}
            <div className="myt-detail-field">
              <div className="myt-detail-label">Project</div>
              <div className="myt-detail-proj" onClick={() => navigate(`/projects/${selectedTask.project_id}`)}>
                ◫ {selectedTask.project_name}
              </div>
            </div>
            {selectedTask.description && (
              <div className="myt-detail-field">
                <div className="myt-detail-label">Description</div>
                <p className="myt-detail-desc">{selectedTask.description}</p>
              </div>
            )}
          </div>
          <div className="myt-detail-actions">
            <button className="btn btn-primary" style={{width:'100%',justifyContent:'center'}}
              onClick={() => navigate(`/projects/${selectedTask.project_id}`)}>
              Open project →
            </button>
          </div>
        </div>
      )}

      {/* Full Create Task Modal */}
      {showCreateModal && (
        <CreateTaskModal
          projects={projects}
          section={createSection}
          user={user}
          onClose={() => setShowCreateModal(false)}
          onSaved={() => { setShowCreateModal(false); qc.invalidateQueries(['allMyTasks']); }}
        />
      )}
    </div>
  );
}

function CreateTaskModal({ projects, section, user, onClose, onSaved }) {
  const [form, setForm] = useState({ title:'', description:'', projectId: projects[0]?.id||'', priority:'Medium', dueDate:'' });
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Title required'); return; }
    if (!form.projectId) { toast.error('Select a project'); return; }
    setLoading(true);
    try {
      await api.post(`/projects/${form.projectId}/tasks`, { title: form.title, description: form.description||null, priority: form.priority, dueDate: form.dueDate||null, assignedTo: user.id });
      toast.success('Task created!');
      onSaved();
    } catch { toast.error('Failed'); }
    finally { setLoading(false); }
  };
  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-header"><h2 className="modal-title">+ New Task</h2><button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button></div>
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label className="form-label">Task name *</label><input className="form-input" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} required autoFocus /></div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-input" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} rows={2} /></div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px'}}>
            <div className="form-group"><label className="form-label">Project *</label><select className="form-input" value={form.projectId} onChange={e=>setForm({...form,projectId:e.target.value})} required>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Priority</label><select className="form-input" value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})}>{['Low','Medium','High'].map(p=><option key={p}>{p}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Due date</label><input type="date" className="form-input" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})} /></div>
          </div>
          <div style={{display:'flex',gap:'8px',justifyContent:'flex-end',marginTop:'10px'}}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading?<><span className="spinner"></span>Creating...</>:'Create Task'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
