import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DndContext, DragOverlay, closestCorners, PointerSensor, useSensor, useSensors, useDroppable, useDraggable } from '@dnd-kit/core';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import api from '../utils/api.jsx';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import './ProjectDetailPage.css';

const TABS = ['Overview','List','Board','Dashboard','Calendar','Messages'];
const COLUMNS = [
  { id:'To Do', label:'To do', color:'#8b8b8b' },
  { id:'In Progress', label:'In Progress', color:'#4d9de0' },
  { id:'In Review', label:'In Review', color:'#9b8afb' },
  { id:'Done', label:'Done', color:'#62d26f' },
];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

export default function ProjectDetailPage() {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, isManager, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('Overview');
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [viewTask, setViewTask] = useState(null);
  const [addMemberModal, setAddMemberModal] = useState(false);
  const [filterUser, setFilterUser] = useState('');
  const [search, setSearch] = useState('');
  const [calDate, setCalDate] = useState({ year: new Date().getFullYear(), month: new Date().getMonth() });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const { data: projectData, isLoading: projLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => api.get(`/projects/${projectId}`).then(r => r.data),
  });
  const { data: tasksData, isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks', projectId],
    queryFn: () => api.get(`/projects/${projectId}/tasks`).then(r => r.data),
    refetchInterval: 15000,
  });
  const { data: chatData } = useQuery({
    queryKey: ['chatMessages', projectId],
    queryFn: () => api.get(`/projects/${projectId}/chat?limit=50`).then(r => r.data),
    enabled: activeTab === 'Messages',
    refetchInterval: activeTab === 'Messages' ? 4000 : false,
  });
  const { data: allUsersData } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get('/auth/users').then(r => r.data),
    enabled: addMemberModal,
  });

  const project = projectData?.project;
  const members = project?.members || [];
  const tasks = tasksData?.tasks || [];
  const messages = chatData?.messages || [];

  const updateStatus = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/projects/${projectId}/tasks/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries(['tasks', projectId]),
  });
  const deleteTask = useMutation({
    mutationFn: (id) => api.delete(`/projects/${projectId}/tasks/${id}`),
    onSuccess: () => { qc.invalidateQueries(['tasks', projectId]); toast.success('Task deleted'); },
  });
  const addMember = useMutation({
    mutationFn: (uid) => api.post(`/projects/${projectId}/members`, { userId: uid }),
    onSuccess: () => { qc.invalidateQueries(['project', projectId]); toast.success('Member added'); setAddMemberModal(false); },
  });
  const removeMember = useMutation({
    mutationFn: (uid) => api.delete(`/projects/${projectId}/members/${uid}`),
    onSuccess: () => { qc.invalidateQueries(['project', projectId]); toast.success('Member removed'); },
  });

  const handleDragStart = ({ active }) => {};
  const handleDragEnd = ({ active, over }) => {
    if (!over) return;
    const task = tasks.find(t => t.id === active.id);
    const newStatus = over.id;
    if (task && COLUMNS.find(c => c.id === newStatus) && task.status !== newStatus) {
      updateStatus.mutate({ id: task.id, status: newStatus });
    }
  };

  const filtered = tasks.filter(t => {
    if (filterUser && t.assigned_to !== parseInt(filterUser)) return false;
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const getColTasks = (status) => filtered.filter(t => t.status === status);
  const pct = project ? (project.total_tasks > 0 ? Math.round((project.completed_tasks / project.total_tasks) * 100) : 0) : 0;
  const nonMembers = allUsersData?.users?.filter(u => !members.find(m => m.id === u.id)) || [];

  // Calendar data
  const { year, month } = calDate;
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calCells = [];
  for (let i = 0; i < firstDay; i++) calCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) calCells.push(d);

  const tasksByDate = {};
  tasks.forEach(t => {
    if (t.due_date) {
      const k = t.due_date.split('T')[0];
      if (!tasksByDate[k]) tasksByDate[k] = [];
      tasksByDate[k].push(t);
    }
  });

  if (projLoading) return <div className="page-loading"><div className="spinner"></div> Loading project...</div>;
  if (!project) return <div className="page-loading">Project not found</div>;

  return (
    <div className="project-detail-page page-enter">
      {/* ── Project Header ── */}
      <div className="pd-header">
        <div className="pd-title-row">
          <div className="pd-project-icon">◫</div>
          <h1 className="pd-project-name">{project.name}</h1>
          <div className="pd-header-actions">
            {members.slice(0,4).map((m, i) => (
              <div key={m.id} className="avatar avatar-sm pd-member-av" title={m.name}>
                {m.name.split(' ').map(n=>n[0]).join('').slice(0,2)}
              </div>
            ))}
            {members.length > 4 && <div className="pd-member-more">+{members.length-4}</div>}
            {<button className="btn btn-secondary btn-sm" onClick={() => setAddMemberModal(true)}>+ Share</button>}
          </div>
        </div>

        {/* Tabs */}
        <div className="pd-tabs">
          {TABS.map(tab => (
            <button key={tab} className={`pd-tab ${activeTab===tab?'active':''}`} onClick={() => setActiveTab(tab)}>
              {tab === 'Overview' && '📋 '}
              {tab === 'List' && '☰ '}
              {tab === 'Board' && '◫ '}
              {tab === 'Dashboard' && '📊 '}
              {tab === 'Calendar' && '📅 '}
              {tab === 'Messages' && '💬 '}
              {tab}
            </button>
          ))}
          <div className="pd-tabs-actions">
            {(activeTab === 'Board' || activeTab === 'List') && (
              <button className="btn btn-primary btn-sm" onClick={() => { setEditTask(null); setShowTaskModal(true); }}>
                + Add task
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── OVERVIEW TAB ── */}
      {activeTab === 'Overview' && (
        <div className="pd-overview">
          <div className="pd-overview-grid">
            <div>
              <div className="card pd-overview-card">
                <h3 className="pd-section-title">Project description</h3>
                <p className="pd-description">{project.description || 'No description provided.'}</p>
              </div>
              <div className="card pd-overview-card">
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:'12px'}}>
                  <h3 className="pd-section-title">Team members ({members.length})</h3>
                  {<button className="btn btn-secondary btn-sm" onClick={() => setAddMemberModal(true)}>+ Add</button>}
                </div>
                {members.map(m => (
                  <div key={m.id} className="pd-member-row">
                    <div className="avatar avatar-sm">{m.name.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
                    <div className="pd-member-info"><div className="pd-member-name">{m.name}</div><div className="pd-member-role">{m.role}</div></div>
                    <span className={`badge ${m.project_role==='Owner'?'badge-achieved':'badge-todo'}`}>{m.project_role}</span>
                    {isAdmin && m.project_role !== 'Owner' && <button className="btn btn-ghost btn-sm" style={{color:'var(--danger)'}} onClick={() => removeMember.mutate(m.id)}>✕</button>}
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="card pd-overview-card">
                <h3 className="pd-section-title">Project progress</h3>
                <div className="pd-prog-pct">{pct}%</div>
                <div className="progress-bar" style={{height:'8px',marginBottom:'14px'}}>
                  <div className="progress-fill" style={{width:`${pct}%`,height:'8px',background:'var(--accent)'}}></div>
                </div>
                {[
                  { label:'To Do', value: project.todo_tasks||0, color:'var(--text-muted)' },
                  { label:'In Progress', value: project.in_progress_tasks||0, color:'var(--info)' },
                  { label:'Done', value: project.completed_tasks||0, color:'var(--success)' },
                ].map(s => (
                  <div key={s.label} className="pd-prog-row">
                    <div className="pd-prog-dot" style={{background:s.color}}></div>
                    <span className="pd-prog-label">{s.label}</span>
                    <span className="pd-prog-val" style={{color:s.color}}>{s.value}</span>
                  </div>
                ))}
              </div>
              <div className="card pd-overview-card">
                <h3 className="pd-section-title">Project info</h3>
                {[['Created by', project.creator_name], ['Status', project.status], ['Total tasks', project.total_tasks||0]].map(([l,v]) => (
                  <div key={l} className="pd-info-row"><span className="pd-info-label">{l}</span><span>{v}</span></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── LIST TAB ── */}
      {activeTab === 'List' && (
        <div className="pd-list">
          <div className="pd-list-toolbar">
            <div className="toolbar-search-wrap"><span>🔍</span><input placeholder="Search tasks..." value={search} onChange={e => setSearch(e.target.value)} /></div>
            <select className="pd-filter-select" value={filterUser} onChange={e => setFilterUser(e.target.value)}>
              <option value="">All members</option>
              {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div className="pd-list-table card">
            <div className="pd-list-head">
              <span>Task name</span><span>Assignee</span><span>Due date</span><span>Priority</span><span>Status</span><span></span>
            </div>
            {filtered.length === 0 && <div className="empty-state" style={{padding:'30px'}}><div className="empty-state-title">No tasks yet</div><button className="btn btn-primary" onClick={() => { setEditTask(null); setShowTaskModal(true); }}>+ Add task</button></div>}
            {filtered.map(t => {
              const isOverdue = t.due_date && new Date(t.due_date) < new Date() && t.status !== 'Done';
              return (
                <div key={t.id} className="pd-list-row" onClick={() => setViewTask(t)}>
                  <div className="pd-list-name">
                    <div className={`pd-list-check ${t.status==='Done'?'done':''}`}>{t.status==='Done'?'✓':'○'}</div>
                    {t.title}
                  </div>
                  <div className="pd-list-assignee">
                    {t.assigned_user_name ? <><div className="avatar avatar-xs">{t.assigned_user_name.split(' ').map(n=>n[0]).join('').slice(0,2)}</div><span>{t.assigned_user_name.split(' ')[0]}</span></> : <span style={{color:'var(--text-muted)'}}>—</span>}
                  </div>
                  <span className={`pd-list-date ${isOverdue?'overdue':''}`}>{t.due_date ? new Date(t.due_date).toLocaleDateString('en',{month:'short',day:'numeric'}) : '—'}</span>
                  <span className={`badge badge-${t.priority?.toLowerCase()}`}>{t.priority}</span>
                  <span className={`badge badge-${t.status?.toLowerCase().replace(/ /g,'')}`}>{t.status}</span>
                  <div className="pd-list-actions" onClick={e => e.stopPropagation()}>
                    <button className="btn btn-ghost btn-sm" onClick={() => { setEditTask(t); setShowTaskModal(true); }}>✎</button>
                    <button className="btn btn-ghost btn-sm" style={{color:'var(--danger)'}} onClick={() => { if(window.confirm('Delete?')) deleteTask.mutate(t.id); }}>✕</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── BOARD TAB ── */}
      {activeTab === 'Board' && (
        <div className="pd-board">
          <div className="pd-board-toolbar">
            <div className="toolbar-search-wrap"><span>🔍</span><input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} /></div>
            <div className="avatar-stack-filter">
              {members.map(m => (
                <button key={m.id} className={`avatar avatar-sm av-filter ${filterUser===String(m.id)?'active':''}`} title={m.name}
                  onClick={() => setFilterUser(filterUser===String(m.id)?'':String(m.id))}>
                  {m.name.split(' ').map(n=>n[0]).join('').slice(0,2)}
                </button>
              ))}
            </div>
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
            <div className="pd-kanban">
              {COLUMNS.map(col => {
                const colTasks = getColTasks(col.id);
                return (
                  <KanbanCol key={col.id} column={col} tasks={colTasks}
                    onEdit={t => { setEditTask(t); setShowTaskModal(true); }}
                    onDelete={id => { if(window.confirm('Delete?')) deleteTask.mutate(id); }}
                    onView={t => setViewTask(t)} />
                );
              })}
            </div>
          </DndContext>
        </div>
      )}

      {/* ── DASHBOARD TAB ── */}
      {activeTab === 'Dashboard' && (
        <div className="pd-dashboard">
          <div className="pd-dash-stats">
            {[
              { label:'Total completed tasks', value: project.completed_tasks||0, color:'var(--success)' },
              { label:'Total incomplete tasks', value: (project.total_tasks||0)-(project.completed_tasks||0), color:'var(--info)' },
              { label:'Total overdue', value: tasks.filter(t=>t.due_date&&new Date(t.due_date)<new Date()&&t.status!=='Done').length, color:'var(--danger)' },
              { label:'Total tasks', value: project.total_tasks||0, color:'var(--text-secondary)' },
            ].map(s => (
              <div key={s.label} className="card pd-dash-stat">
                <div className="pd-dash-stat-label">{s.label}</div>
                <div className="pd-dash-stat-value" style={{color:s.color}}>{s.value}</div>
              </div>
            ))}
          </div>
          <div className="pd-dash-charts">
            <div className="card">
              <h3 className="pd-section-title">Tasks by status</h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={COLUMNS.map(c=>({name:c.label,value:getColTasks(c.id).length,color:c.color})).filter(d=>d.value>0)}
                    cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value">
                    {COLUMNS.map((c,i) => <Cell key={i} fill={c.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{background:'var(--bg-card)',border:'1px solid var(--border)',color:'var(--text-primary)'}} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="card">
              <h3 className="pd-section-title">Tasks by assignee</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={members.slice(0,6).map(m => ({
                  name: m.name.split(' ')[0],
                  Tasks: tasks.filter(t=>t.assigned_to===m.id).length,
                  Done: tasks.filter(t=>t.assigned_to===m.id&&t.status==='Done').length,
                }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} />
                  <YAxis tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} />
                  <Tooltip contentStyle={{background:'var(--bg-card)',border:'1px solid var(--border)',color:'var(--text-primary)'}} />
                  <Bar dataKey="Tasks" fill="var(--purple)" radius={[3,3,0,0]} />
                  <Bar dataKey="Done" fill="var(--success)" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* ── CALENDAR TAB ── */}
      {activeTab === 'Calendar' && (
        <div className="pd-calendar">
          <div className="pd-cal-nav">
            <button className="btn btn-ghost btn-sm" onClick={() => setCalDate(d => d.month===0?{year:d.year-1,month:11}:{...d,month:d.month-1})}>‹ Prev</button>
            <button className="btn btn-ghost btn-sm" onClick={() => setCalDate({year:new Date().getFullYear(),month:new Date().getMonth()})}>Today</button>
            <h2 className="pd-cal-title">{MONTHS[month]} {year}</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => setCalDate(d => d.month===11?{year:d.year+1,month:0}:{...d,month:d.month+1})}>Next ›</button>
          </div>
          <div className="pd-cal-grid card">
            {DAYS.map(d => <div key={d} className="pd-cal-day-header">{d}</div>)}
            {calCells.map((day, i) => {
              if (!day) return <div key={i} className="pd-cal-cell empty"></div>;
              const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
              const dayTasks = tasksByDate[dateStr] || [];
              const isToday = day===new Date().getDate()&&month===new Date().getMonth()&&year===new Date().getFullYear();
              return (
                <div key={i} className={`pd-cal-cell ${isToday?'today':''} ${dayTasks.length?'has-tasks':''}`}>
                  <span className="pd-cal-date">{day}</span>
                  {dayTasks.slice(0,2).map(t => (
                    <div key={t.id} className="pd-cal-task" style={{background:t.status==='Done'?'var(--success-bg)':t.priority==='High'?'var(--danger-bg)':'var(--accent-dim)',color:t.status==='Done'?'var(--success)':t.priority==='High'?'var(--danger)':'var(--accent)'}}>
                      {t.title}
                    </div>
                  ))}
                  {dayTasks.length > 2 && <div className="pd-cal-more">+{dayTasks.length-2} more</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── MESSAGES TAB ── */}
      {activeTab === 'Messages' && (
        <MessagesTab projectId={projectId} messages={messages} user={user} qc={qc} />
      )}

      {/* Task Modal */}
      {showTaskModal && (
        <TaskModal task={editTask} projectId={projectId} members={members}
          onClose={() => setShowTaskModal(false)}
          onSaved={() => { setShowTaskModal(false); qc.invalidateQueries(['tasks', projectId]); }} />
      )}

      {/* Task View Drawer */}
      {viewTask && (
        <TaskDrawer task={viewTask} projectId={projectId}
          onClose={() => setViewTask(null)}
          onEdit={() => { setEditTask(viewTask); setViewTask(null); setShowTaskModal(true); }}
          user={user} qc={qc} />
      )}

      {/* Add Member */}
      {addMemberModal && (
        <div className="modal-overlay" onClick={e => e.target===e.currentTarget && setAddMemberModal(false)}>
          <div className="modal">
            <div className="modal-header"><h2 className="modal-title">Add Member</h2><button className="btn btn-ghost btn-icon" onClick={() => setAddMemberModal(false)}>✕</button></div>
            {nonMembers.length===0 ? <div className="empty-state"><div className="empty-state-title">All users already added</div></div>
            : nonMembers.map(u => (
              <div key={u.id} style={{display:'flex',alignItems:'center',gap:'10px',padding:'8px 0',borderBottom:'1px solid var(--border)'}}>
                <div className="avatar avatar-sm">{u.name.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
                <div style={{flex:1}}><div style={{fontSize:'13px',fontWeight:500}}>{u.name}</div><div style={{fontSize:'11px',color:'var(--text-muted)'}}>{u.role}</div></div>
                <button className="btn btn-primary btn-sm" onClick={() => addMember.mutate(u.id)}>Add</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Kanban Column ── */
function KanbanCol({ column, tasks, onEdit, onDelete, onView }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  return (
    <div className={`pd-kanban-col ${isOver?'over':''}`}>
      <div className="pd-col-header">
        <div className="pd-col-dot" style={{background:column.color}}></div>
        <span className="pd-col-title">{column.label}</span>
        <span className="pd-col-count">{tasks.length}</span>
      </div>
      <div className="pd-col-tasks" ref={setNodeRef}>
        {tasks.map(t => <DraggableTask key={t.id} task={t} onEdit={onEdit} onDelete={onDelete} onView={onView} />)}
        {tasks.length===0 && <div className="pd-col-empty">+ Add task</div>}
      </div>
    </div>
  );
}

function DraggableTask({ task, onEdit, onDelete, onView }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const style = transform ? { transform: `translate(${transform.x}px,${transform.y}px)` } : {};
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'Done';
  return (
    <div ref={setNodeRef} style={style} className={`pd-task-card card-hover ${isDragging?'dragging':''}`} onClick={() => onView(task)}>
      <div className="pd-task-drag" {...attributes} {...listeners} onClick={e=>e.stopPropagation()}>⠿</div>
      <div className="pd-task-body">
        <div className="pd-task-header">
          <div className="pd-task-check">{task.status==='Done'?'✓':'○'}</div>
          <p className="pd-task-title">{task.title}</p>
        </div>
        <div className="pd-task-meta">
          <span className={`badge badge-${task.priority?.toLowerCase()}`}>{task.priority}</span>
          {task.assigned_user_name && <div className="avatar avatar-xs">{task.assigned_user_name.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>}
          {isOverdue && <span style={{color:'var(--danger)',fontSize:'11px'}}>⚠ Overdue</span>}
          {task.due_date && <span style={{fontSize:'11px',color:'var(--text-muted)'}}>{new Date(task.due_date).toLocaleDateString('en',{month:'short',day:'numeric'})}</span>}
        </div>
        <div className="pd-task-card-actions" onClick={e=>e.stopPropagation()}>
          <button className="btn btn-ghost btn-sm" onClick={()=>onEdit(task)}>✎</button>
          <button className="btn btn-ghost btn-sm" style={{color:'var(--danger)'}} onClick={()=>onDelete(task.id)}>✕</button>
        </div>
      </div>
    </div>
  );
}

/* ── Task Drawer ── */
function TaskDrawer({ task, projectId, onClose, onEdit, user, qc }) {
  const [comment, setComment] = useState('');
  const { data } = useQuery({ queryKey: ['task', task.id], queryFn: () => api.get(`/projects/${projectId}/tasks/${task.id}`).then(r => r.data) });
  const fullTask = data?.task || task;

  const addComment = async () => {
    if (!comment.trim()) return;
    await api.post(`/projects/${projectId}/tasks/${task.id}/comments`, { comment });
    setComment('');
    qc.invalidateQueries(['task', task.id]);
  };

  return (
    <div className="task-drawer-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="task-drawer">
        <div className="task-drawer-header">
          <div style={{flex:1,fontSize:'12px',color:'var(--text-muted)'}}>PF-{task.id}</div>
          <button className="btn btn-secondary btn-sm" onClick={onEdit}>✎ Edit</button>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button>
        </div>
        <div className="task-drawer-body">
          <div className="task-drawer-main">
            <h2 className="task-drawer-title">{fullTask.title}</h2>
            {fullTask.description && <p className="task-drawer-desc">{fullTask.description}</p>}
            <div className="task-drawer-comments">
              <div className="section-title" style={{marginBottom:'12px'}}>Activity</div>
              {fullTask.comments?.map(c => (
                <div key={c.id} className="comment-row">
                  <div className="avatar avatar-xs">{c.user_name?.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
                  <div className="comment-content">
                    <span className="comment-author">{c.user_name}</span>
                    <span className="comment-time"> · {new Date(c.created_at).toLocaleString()}</span>
                    <div className="comment-text">{c.comment}</div>
                  </div>
                </div>
              ))}
              {!fullTask.comments?.length && <div style={{color:'var(--text-muted)',fontSize:'13px'}}>No comments yet</div>}
              <div className="comment-input-row">
                <div className="avatar avatar-xs">{user?.name?.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
                <input className="form-input" placeholder="Add a comment..." value={comment} onChange={e=>setComment(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addComment()} />
                <button className="btn btn-primary btn-sm" onClick={addComment}>Save</button>
              </div>
            </div>
          </div>
          <div className="task-drawer-sidebar">
            {[['Status',<span className={`badge badge-${fullTask.status?.toLowerCase().replace(/ /g,'')}`}>{fullTask.status}</span>],
              ['Priority',<span className={`badge badge-${fullTask.priority?.toLowerCase()}`}>{fullTask.priority}</span>],
              ['Assignee',fullTask.assigned_user_name||'Unassigned'],
              ['Due date',fullTask.due_date?new Date(fullTask.due_date).toLocaleDateString():'—'],
              ['Created by',fullTask.creator_name||'—'],
            ].map(([k,v])=>(
              <div key={k} className="drawer-field">
                <div className="drawer-field-label">{k}</div>
                <div className="drawer-field-val">{v}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Messages Tab ── */
function MessagesTab({ projectId, messages, user, qc }) {
  const [text, setText] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [selFile, setSelFile] = React.useState(null);
  const [msgTab, setMsgTab] = React.useState('chat'); // 'chat' | 'docs'
  const [docUploading, setDocUploading] = React.useState(false);
  const lastRef = React.useRef(null);
  const fileRef = React.useRef(null);
  const docRef  = React.useRef(null);
  const API_BASE = 'http://localhost:5000';

  const { data: docsData, refetch: refetchDocs } = useQuery({
    queryKey: ['projDocs', projectId],
    queryFn: () => api.get(`/documents?project_id=${projectId}`).then(r => r.data).catch(() => ({ documents: [] })),
    enabled: msgTab === 'docs',
  });

  React.useEffect(() => { lastRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const fileIcon = (t) => {
    if (!t) return '📄';
    if (t.startsWith('image/')) return '🖼';
    if (t === 'application/pdf') return '📕';
    if (t.includes('word')) return '📘';
    if (t.includes('excel') || t.includes('spreadsheet')) return '📗';
    return '📄';
  };
  const fmtBytes = (b) => !b ? '' : b < 1024 ? b+'B' : b < 1048576 ? (b/1024).toFixed(1)+'KB' : (b/1048576).toFixed(1)+'MB';

  const sendMsg = async (e) => {
    e.preventDefault();
    if (!text.trim() && !selFile) return;
    setSending(true);
    try {
      const fd = new FormData();
      if (text.trim()) fd.append('message', text.trim());
      if (selFile) fd.append('file', selFile);
      await api.post(`/projects/${projectId}/chat`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setText(''); setSelFile(null);
      qc.invalidateQueries(['chatMessages', projectId]);
    } catch { toast.error('Failed to send'); }
    finally { setSending(false); }
  };

  const uploadDoc = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    setDocUploading(true);
    try {
      const fd = new FormData(); fd.append('file', file); fd.append('project_id', projectId);
      await api.post('/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success(`${file.name} uploaded`); refetchDocs();
    } catch { toast.error('Upload failed'); }
    finally { setDocUploading(false); e.target.value = ''; }
  };

  const delDoc = async (id) => {
    try { await api.delete(`/documents/${id}`); toast.success('Deleted'); refetchDocs(); }
    catch { toast.error('Failed to delete'); }
  };

  const docs = docsData?.documents || [];

  return (
    <div className="pd-messages">
      {/* Sub-tabs: Messages | Documents */}
      <div className="pd-msg-subtabs">
        <button className={`pd-msg-subtab ${msgTab==='chat'?'active':''}`} onClick={()=>setMsgTab('chat')}>
          💬 Messages
        </button>
        <button className={`pd-msg-subtab ${msgTab==='docs'?'active':''}`} onClick={()=>setMsgTab('docs')}>
          📂 Documents {docs.length > 0 && <span className="pd-msg-subtab-count">{docs.length}</span>}
        </button>
      </div>

      {/* CHAT */}
      {msgTab === 'chat' && (
        <>
          <div className="pd-messages-list">
            {messages.length===0 && (
              <div className="empty-state" style={{height:'200px'}}>
                <div className="empty-state-icon">💬</div>
                <div className="empty-state-title">Start the conversation</div>
                <div className="empty-state-desc">Say hello to your team!</div>
              </div>
            )}
            {messages.map(m => {
              const isMine = m.user_id===user.id;
              const isImg  = m.file_type?.startsWith('image/');
              return (
                <div key={m.id} className={`pd-msg ${isMine?'mine':'theirs'}`}>
                  {!isMine && <div className="avatar avatar-sm pd-msg-av">{m.sender_name?.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>}
                  <div className="pd-msg-content">
                    {!isMine && <div className="pd-msg-author">{m.sender_name}</div>}
                    <div className={`pd-msg-bubble ${isMine?'mine-bubble':'theirs-bubble'}`}>
                      {m.file_url && (
                        <div className="pd-msg-file">
                          {isImg
                            ? <img src={`${API_BASE}${m.file_url}`} alt={m.file_name} className="pd-msg-img" />
                            : <div className="pd-msg-attach">
                                <span style={{fontSize:'22px'}}>{fileIcon(m.file_type)}</span>
                                <div>
                                  <div style={{fontSize:'12px',fontWeight:500}}>{m.file_name}</div>
                                  <a href={`${API_BASE}${m.file_url}`} download={m.file_name} style={{fontSize:'11px',color:'var(--accent)'}}>↓ Download</a>
                                </div>
                              </div>
                          }
                        </div>
                      )}
                      {m.message && <p className="pd-msg-text">{m.message}</p>}
                      <span className="pd-msg-time">{new Date(m.created_at).toLocaleTimeString('en',{hour:'2-digit',minute:'2-digit'})}</span>
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={lastRef} />
          </div>

          {/* File preview bar */}
          {selFile && (
            <div className="pd-file-bar">
              <span>{fileIcon(selFile.type)}</span>
              <span className="pd-file-bar-name">{selFile.name}</span>
              <span style={{fontSize:'11px',color:'var(--text-muted)'}}>({fmtBytes(selFile.size)})</span>
              <button className="btn btn-ghost btn-icon" onClick={()=>setSelFile(null)}>✕</button>
            </div>
          )}

          {/* Input form with attach button */}
          <form onSubmit={sendMsg} className="pd-msg-form">
            <input
              ref={fileRef} type="file" hidden
              onChange={e=>{if(e.target.files[0])setSelFile(e.target.files[0]);e.target.value='';}}
              accept="image/*,.pdf,.xlsx,.xls,.doc,.docx,.txt,.zip"
            />
            <button type="button" className="pd-attach-btn" title="Attach file" onClick={()=>fileRef.current?.click()}>
              📎
            </button>
            <input
              className="pd-msg-input" value={text}
              onChange={e=>setText(e.target.value)}
              placeholder="Send message to members..."
              onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMsg(e);}}}
            />
            <button type="submit" className="btn btn-primary pd-send-btn" disabled={sending||(!text.trim()&&!selFile)}>
              {sending ? <span className="spinner"></span> : 'Send'}
            </button>
          </form>
        </>
      )}

      {/* DOCUMENTS */}
      {msgTab === 'docs' && (
        <div className="pd-docs-panel">
          <div className="pd-docs-top">
            <div>
              <p style={{fontSize:'13px',color:'var(--text-secondary)'}}>Files shared in this project. Only project members can see these.</p>
            </div>
            <div>
              <input ref={docRef} type="file" hidden onChange={uploadDoc} accept=".pdf,.xlsx,.xls,.doc,.docx,.csv,.txt,.png,.jpg,.jpeg" />
              <button className="btn btn-primary btn-sm" onClick={()=>docRef.current?.click()} disabled={docUploading}>
                {docUploading ? <><span className="spinner"></span> Uploading…</> : '+ Upload Document'}
              </button>
            </div>
          </div>
          {docs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📂</div>
              <div className="empty-state-title">No documents yet</div>
              <div className="empty-state-desc">Upload files to share with your project team</div>
            </div>
          ) : (
            <div className="pd-docs-grid">
              {docs.map(d => (
                <div key={d.id} className="pd-doc-card card">
                  <div style={{fontSize:'32px',marginBottom:'6px'}}>{fileIcon(d.file_type)}</div>
                  <div className="pd-doc-name" title={d.original_name}>{d.original_name}</div>
                  <div style={{fontSize:'11px',color:'var(--text-muted)',margin:'3px 0'}}>{fmtBytes(d.file_size)} · {new Date(d.created_at).toLocaleDateString()}</div>
                  <div style={{fontSize:'11px',color:'var(--text-secondary)',marginBottom:'8px'}}>by {d.uploader_name}</div>
                  <div style={{display:'flex',gap:'4px',flexWrap:'wrap'}}>
                    <a href={`${API_BASE}${d.file_url}`} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">👁 View</a>
                    <a href={`${API_BASE}${d.file_url}`} download={d.original_name} className="btn btn-ghost btn-sm">↓</a>
                    {(d.uploaded_by===user.id||user.role==='Admin') && (
                      <button className="btn btn-danger btn-sm" onClick={()=>{if(window.confirm('Delete?'))delDoc(d.id)}}>✕</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Task Modal ── */
function TaskModal({ task, projectId, members, onClose, onSaved }) {
  const [form, setForm] = useState({ title: task?.title||'', description: task?.description||'', assignedTo: task?.assigned_to||'', status: task?.status||'To Do', priority: task?.priority||'Medium', dueDate: task?.due_date?task.due_date.split('T')[0]:'' });
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Title required'); return; }
    setLoading(true);
    try {
      const payload = { title: form.title, description: form.description||null, assignedTo: form.assignedTo||null, status: form.status, priority: form.priority, dueDate: form.dueDate||null };
      if (task) await api.put(`/projects/${projectId}/tasks/${task.id}`, payload);
      else await api.post(`/projects/${projectId}/tasks`, payload);
      toast.success(task?'Task updated':'Task created');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message||'Failed'); }
    finally { setLoading(false); }
  };
  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-header"><h2 className="modal-title">{task?'Edit Task':'+ Create Task'}</h2><button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button></div>
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label className="form-label">Task name *</label><input className="form-input" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} required autoFocus /></div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-input" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} rows={2} /></div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px'}}>
            <div className="form-group"><label className="form-label">Assignee</label><select className="form-input" value={form.assignedTo} onChange={e=>setForm({...form,assignedTo:e.target.value})}><option value="">Unassigned</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Status</label><select className="form-input" value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>{['To Do','In Progress','In Review','Done'].map(s=><option key={s}>{s}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Priority</label><select className="form-input" value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})}>{['Low','Medium','High'].map(p=><option key={p}>{p}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Due date</label><input type="date" className="form-input" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})} /></div>
          </div>
          <div style={{display:'flex',gap:'8px',justifyContent:'flex-end',marginTop:'8px'}}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading?<><span className="spinner"></span>Saving...</>:(task?'Update':'Create')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
