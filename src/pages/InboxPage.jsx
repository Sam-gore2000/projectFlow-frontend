import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.jsx';
import toast from 'react-hot-toast';
import './InboxPage.css';

export default function InboxPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab]           = useState('activity');
  const [selectedNotif, setSelectedNotif] = useState(null);

  const { data: notifData, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/dashboard/notifications').then(r => r.data),
    refetchInterval: 15000,
  });

  const { data: projectsData } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  });

  // Get all tasks assigned to me from all projects
  const projects = projectsData?.projects || [];
  const { data: allTasksRaw } = useQuery({
    queryKey: ['inboxTasks', projects.map(p=>p.id).join(',')],
    queryFn: async () => {
      if (!projects.length) return [];
      const res = await Promise.all(
        projects.map(p => api.get(`/projects/${p.id}/tasks`).then(r =>
          r.data.tasks.map(t => ({ ...t, project_name: p.name, project_id: p.id }))
        ))
      );
      return res.flat().filter(t => t.assigned_to === user.id);
    },
    enabled: projects.length > 0,
  });

  const markRead = useMutation({
    mutationFn: (id) => api.put(`/dashboard/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries(['notifications']),
  });

  const markAllRead = useMutation({
    mutationFn: () => api.put('/dashboard/notifications/read-all'),
    onSuccess: () => { qc.invalidateQueries(['notifications']); toast.success('All marked as read'); },
  });

  const notifications = notifData?.notifications || [];
  const unread = notifications.filter(n => !n.is_read);
  const myTasks = allTasksRaw || [];
  const today = new Date(); today.setHours(0,0,0,0);

  // Group notifications by date
  const grouped = groupByDate(notifications);

  // Selected task details
  const selectedTask = selectedNotif?.task_id
    ? myTasks.find(t => t.id === selectedNotif.task_id)
    : null;

  const handleNotifClick = (notif) => {
    setSelectedNotif(notif);
    if (!notif.is_read) markRead.mutate(notif.id);
  };

  const notifIcon = (type) => {
    if (type === 'task_assigned') return '📌';
    if (type === 'project_update') return '📁';
    if (type === 'task_completed') return '✅';
    return '🔔';
  };

  return (
    <div className="inbox-page page-enter">
      <div className="inbox-layout">
        {/* ── Left Panel ── */}
        <div className="inbox-left">
          <div className="inbox-header">
            <h1 className="page-title">Inbox</h1>
            {unread.length > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={() => markAllRead.mutate()}>
                ✓ Mark all read
              </button>
            )}
          </div>

          <div className="inbox-tabs">
            <button className={`inbox-tab ${tab==='activity'?'active':''}`} onClick={() => setTab('activity')}>
              Activity {unread.length > 0 && <span className="inbox-badge">{unread.length}</span>}
            </button>
            <button className={`inbox-tab ${tab==='tasks'?'active':''}`} onClick={() => setTab('tasks')}>
              My Tasks {myTasks.filter(t=>t.status!=='Done').length > 0 && <span className="inbox-badge">{myTasks.filter(t=>t.status!=='Done').length}</span>}
            </button>
            <button className={`inbox-tab ${tab==='archive'?'active':''}`} onClick={() => setTab('archive')}>
              Archive
            </button>
          </div>

          {/* Activity Tab */}
          {tab === 'activity' && (
            <div className="inbox-list">
              {isLoading ? (
                <div className="page-loading"><div className="spinner"></div></div>
              ) : notifications.length === 0 ? (
                <div className="inbox-empty">
                  <div className="inbox-empty-icon">🎉</div>
                  <div className="inbox-empty-title">You're all caught up!</div>
                  <div className="inbox-empty-desc">No new notifications</div>
                </div>
              ) : grouped.map(({ date, items }) => (
                <div key={date}>
                  <div className="inbox-date-label">{date}</div>
                  {items.map(n => (
                    <div key={n.id}
                      className={`inbox-notif-row ${!n.is_read?'unread':''} ${selectedNotif?.id===n.id?'selected':''}`}
                      onClick={() => handleNotifClick(n)}>
                      <div className="inbox-notif-icon">{notifIcon(n.type)}</div>
                      <div className="inbox-notif-body">
                        <div className="inbox-notif-title">{n.title}</div>
                        <div className="inbox-notif-text">{n.body}</div>
                        <div className="inbox-notif-time">{formatTime(n.created_at)}</div>
                      </div>
                      {!n.is_read && <div className="inbox-unread-dot"></div>}
                    </div>
                  ))}
                </div>
              ))}
              {notifications.length > 0 && (
                <div className="inbox-archive-btn" onClick={() => setTab('archive')}>
                  Archive all notifications
                </div>
              )}
            </div>
          )}

          {/* My Tasks Tab */}
          {tab === 'tasks' && (
            <div className="inbox-list">
              {myTasks.length === 0 ? (
                <div className="inbox-empty">
                  <div className="inbox-empty-icon">✓</div>
                  <div className="inbox-empty-title">No tasks assigned to you</div>
                </div>
              ) : (
                <>
                  {/* Today's tasks */}
                  {myTasks.filter(t => t.due_date && new Date(t.due_date).toDateString()===today.toDateString() && t.status!=='Done').length > 0 && (
                    <div>
                      <div className="inbox-date-label">Your tasks for today</div>
                      {myTasks.filter(t => t.due_date && new Date(t.due_date).toDateString()===today.toDateString() && t.status!=='Done').map(t => (
                        <InboxTaskRow key={t.id} task={t} selected={selectedNotif?.task_id===t.id} onClick={() => setSelectedNotif({ task_id: t.id, type:'task', is_read:true })} today={today} />
                      ))}
                    </div>
                  )}
                  {/* All assigned tasks */}
                  <div>
                    <div className="inbox-date-label">All assigned tasks</div>
                    {myTasks.filter(t => t.status!=='Done').map(t => (
                      <InboxTaskRow key={t.id} task={t} selected={selectedNotif?.task_id===t.id} onClick={() => setSelectedNotif({ task_id: t.id, type:'task', is_read:true })} today={today} />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Archive Tab */}
          {tab === 'archive' && (
            <div className="inbox-list">
              {notifications.filter(n=>n.is_read).length === 0 ? (
                <div className="inbox-empty"><div className="inbox-empty-title">No archived notifications</div></div>
              ) : notifications.filter(n=>n.is_read).map(n => (
                <div key={n.id} className="inbox-notif-row archived">
                  <div className="inbox-notif-icon" style={{opacity:0.4}}>{notifIcon(n.type)}</div>
                  <div className="inbox-notif-body">
                    <div className="inbox-notif-title" style={{opacity:0.6}}>{n.title}</div>
                    <div className="inbox-notif-time">{formatTime(n.created_at)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Right Detail Panel ── */}
        {selectedNotif && (
          <div className="inbox-detail">
            {selectedNotif.type === 'task' && selectedTask ? (
              <TaskDetailPanel task={selectedTask} navigate={navigate} onClose={() => setSelectedNotif(null)} />
            ) : (
              <NotifDetailPanel notif={selectedNotif} navigate={navigate} onClose={() => setSelectedNotif(null)} />
            )}
          </div>
        )}

        {!selectedNotif && (
          <div className="inbox-detail inbox-detail-empty">
            <div className="inbox-detail-placeholder">
              <div style={{fontSize:'48px',opacity:0.15}}>📬</div>
              <div style={{fontSize:'15px',fontWeight:600,color:'var(--text-secondary)',marginTop:'12px'}}>Select a notification</div>
              <div style={{fontSize:'13px',color:'var(--text-muted)',marginTop:'6px'}}>Click any item on the left to view details</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function InboxTaskRow({ task, selected, onClick, today }) {
  const due = task.due_date && new Date(task.due_date);
  if (due) due.setHours(0,0,0,0);
  const overdue = due && due < today;
  return (
    <div className={`inbox-notif-row ${selected?'selected':''}`} onClick={onClick}>
      <div className={`inbox-task-check ${task.status==='Done'?'done':''}`}>{task.status==='Done'?'✓':'○'}</div>
      <div className="inbox-notif-body">
        <div className="inbox-notif-title">{task.title}</div>
        <div className="inbox-notif-text">
          <span className="inbox-proj-tag">◫ {task.project_name}</span>
          {due && <span className={`inbox-due-tag ${overdue?'overdue':''}`}>📅 {due.toLocaleDateString('en',{month:'short',day:'numeric'})}</span>}
        </div>
        <span className={`badge badge-${task.status?.toLowerCase().replace(/ /g,'')}`} style={{fontSize:'10px',marginTop:'3px'}}>{task.status}</span>
      </div>
      <span className={`badge badge-${task.priority?.toLowerCase()}`}>{task.priority}</span>
    </div>
  );
}

function TaskDetailPanel({ task, navigate, onClose }) {
  return (
    <div className="inbox-detail-inner">
      <div className="inbox-detail-header">
        <div className="inbox-detail-mark">
          <div className={`inbox-d-check ${task.status==='Done'?'done':''}`}>{task.status==='Done'?'✓':'○'}</div>
          <span>Mark complete</span>
        </div>
        <div style={{display:'flex',gap:'6px',alignItems:'center'}}>
          <button className="btn btn-primary btn-sm" onClick={() => navigate(`/projects/${task.project_id}`)}>Open project →</button>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button>
        </div>
      </div>
      <div className="inbox-detail-body">
        <h2 className="inbox-detail-title">{task.title}</h2>
        {task.description && <p className="inbox-detail-desc">{task.description}</p>}
        <div className="inbox-detail-fields">
          {[
            ['Assignee',   task.assigned_user_name || 'Unassigned'],
            ['Due date',   task.due_date ? new Date(task.due_date).toLocaleDateString('en',{weekday:'short',month:'short',day:'numeric'}) : '—'],
            ['Priority',   <span className={`badge badge-${task.priority?.toLowerCase()}`}>{task.priority}</span>],
            ['Status',     <span className={`badge badge-${task.status?.toLowerCase().replace(/ /g,'')}`}>{task.status}</span>],
            ['Project',    <span className="inbox-d-proj" onClick={() => navigate(`/projects/${task.project_id}`)}>◫ {task.project_name}</span>],
          ].map(([l,v]) => (
            <div key={l} className="inbox-d-field">
              <div className="inbox-d-label">{l}</div>
              <div className="inbox-d-val">{v}</div>
            </div>
          ))}
        </div>
        <div className="inbox-d-section">
          <div className="section-title" style={{marginBottom:'10px'}}>Description</div>
          <p style={{fontSize:'13px',color:'var(--text-secondary)',lineHeight:1.7}}>{task.description || 'No description provided'}</p>
        </div>
      </div>
    </div>
  );
}

function NotifDetailPanel({ notif, navigate, onClose }) {
  return (
    <div className="inbox-detail-inner">
      <div className="inbox-detail-header">
        <div style={{fontSize:'24px'}}>{notif.type==='task_assigned'?'📌':notif.type==='project_update'?'📁':'🔔'}</div>
        <button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button>
      </div>
      <div className="inbox-detail-body">
        <h2 className="inbox-detail-title">{notif.title}</h2>
        <p className="inbox-detail-desc" style={{marginTop:'10px'}}>{notif.body}</p>
        <div style={{marginTop:'16px',fontSize:'12px',color:'var(--text-muted)'}}>{new Date(notif.created_at).toLocaleString()}</div>
        {notif.link && (
          <button className="btn btn-primary" style={{marginTop:'16px'}} onClick={() => { navigate(notif.link); onClose(); }}>
            View →
          </button>
        )}
      </div>
    </div>
  );
}

function groupByDate(items) {
  const map = {};
  const t = new Date(); t.setHours(0,0,0,0);
  const y = new Date(t); y.setDate(t.getDate()-1);
  items.forEach(n => {
    const d = new Date(n.created_at); d.setHours(0,0,0,0);
    const lbl = d.getTime()===t.getTime()?'Today':d.getTime()===y.getTime()?'Yesterday':d.toLocaleDateString('en',{weekday:'long',month:'long',day:'numeric'});
    if (!map[lbl]) map[lbl]=[];
    map[lbl].push(n);
  });
  return Object.entries(map).map(([date,items])=>({date,items}));
}

function formatTime(ts) {
  const diff = Date.now() - new Date(ts).getTime();
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff/3600000)}h ago`;
  return new Date(ts).toLocaleDateString();
}
