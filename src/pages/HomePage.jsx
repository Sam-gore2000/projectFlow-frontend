import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.jsx';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import './HomePage.css';

const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [taskTab, setTaskTab] = useState('upcoming');

  const { data: dashData } = useQuery({
    queryKey: ['dashboardStats'],
    queryFn: () => api.get('/dashboard/stats').then(r => r.data),
    refetchInterval: 30000,
  });

  const { data: projectsData } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  });

  // Fetch all tasks from all projects assigned to me
  const projects = projectsData?.projects || [];
  const { data: allTasksRaw } = useQuery({
    queryKey: ['homeMyTasks', projects.map(p=>p.id).join(',')],
    queryFn: async () => {
      if (!projects.length) return [];
      const res = await Promise.all(
        projects.map(p =>
          api.get(`/projects/${p.id}/tasks`).then(r =>
            r.data.tasks.map(t => ({ ...t, project_name: p.name, project_id: p.id }))
          )
        )
      );
      return res.flat().filter(t => t.assigned_to === user.id || t.created_by === user.id);
    },
    enabled: projects.length > 0,
  });

  const allMyTasks = allTasksRaw || [];
  const today = new Date(); today.setHours(0,0,0,0);

  const upcomingTasks  = allMyTasks.filter(t => t.status !== 'Done' && (!t.due_date || new Date(t.due_date) >= today));
  const overdueTasks   = allMyTasks.filter(t => t.status !== 'Done' && t.due_date && new Date(t.due_date) < today);
  const completedTasks = allMyTasks.filter(t => t.status === 'Done');

  const getTabTasks = () => {
    if (taskTab === 'upcoming') return upcomingTasks;
    if (taskTab === 'overdue')  return overdueTasks;
    return completedTasks;
  };

  const stats = dashData?.stats;
  const projectsProgress = stats?.projects_progress || [];
  const recentActivity   = stats?.recent_activity   || [];

  const workloadData = (stats?.user_workload || []).slice(0,6).map(u => ({
    name: u.name.split(' ')[0],
    'To Do': parseInt(u.todo)||0,
    'In Progress': parseInt(u.in_progress)||0,
    Done: parseInt(u.done)||0,
  }));

  const tabTasks = getTabTasks();

  const fmtDate = (d) => {
    if (!d) return '';
    const dt = new Date(d);
    const isToday = dt.toDateString() === today.toDateString();
    if (isToday) return 'Today';
    return dt.toLocaleDateString('en',{month:'short',day:'numeric'});
  };

  return (
    <div className="home-page page-enter">
      <div className="home-header">
        <div>
          <div className="home-date">{new Date().toLocaleDateString('en',{weekday:'long',month:'long',day:'numeric'})}</div>
          <h1 className="home-greeting">{greet()}, {user?.name?.split(' ')[0]}</h1>
        </div>
      </div>

      <div className="home-grid">
        {/* ── My Tasks Widget ── */}
        <div className="home-card card">
          <div className="home-card-header">
            <div className="home-card-title-row">
              <div className="avatar avatar-sm home-card-avatar">{user?.name?.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
              <span className="home-card-title">My tasks</span>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/my-tasks')}>View all →</button>
          </div>
          <div className="home-task-tabs">
            {[
              { key:'upcoming',  label:`Upcoming`,              count: upcomingTasks.length },
              { key:'overdue',   label:`Overdue`,               count: overdueTasks.length },
              { key:'completed', label:`Completed`,             count: completedTasks.length },
            ].map(t => (
              <button key={t.key} className={`home-task-tab ${taskTab===t.key?'active':''}`} onClick={() => setTaskTab(t.key)}>
                {t.label}
                {t.count > 0 && <span className={`home-task-tab-count ${t.key==='overdue'?'danger':''}`}>{t.count}</span>}
              </button>
            ))}
          </div>
          <div className="home-task-list">
            {tabTasks.length === 0 ? (
              <div className="home-task-empty">
                <span style={{fontSize:'20px'}}>{taskTab==='completed'?'🎉':'✓'}</span>
                <span>{taskTab==='completed'?'No completed tasks yet':'No '+taskTab+' tasks — all caught up!'}</span>
              </div>
            ) : (
              tabTasks.slice(0,6).map(t => (
                <div key={t.id} className="home-task-row" onClick={() => navigate(`/projects/${t.project_id}`)}>
                  <div className={`home-task-check ${t.status==='Done'?'done':''}`}>{t.status==='Done'?'✓':'○'}</div>
                  <div className="home-task-info">
                    <div className={`home-task-name ${t.status==='Done'?'done-text':''}`}>{t.title}</div>
                    <div className="home-task-meta">
                      <span className="home-task-proj">◫ {t.project_name}</span>
                      {t.due_date && (
                        <span className={`home-task-date ${overdueTasks.includes(t)?'overdue':''}`}>
                          📅 {fmtDate(t.due_date)}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={`badge badge-${t.priority?.toLowerCase()}`}>{t.priority}</span>
                </div>
              ))
            )}
          </div>
          <button className="home-add-task" onClick={() => navigate('/my-tasks')}>
            + Create task
          </button>
        </div>

        {/* ── Projects Widget ── */}
        <div className="home-card card">
          <div className="home-card-header">
            <span className="home-card-title">Projects</span>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/projects')}>View all →</button>
          </div>
          <div className="home-projects-list">
            <button className="home-proj-create" onClick={() => navigate('/projects')}>
              <span className="home-proj-create-icon">+</span>
              <span>Create project</span>
            </button>
            {projectsProgress.slice(0,4).map(p => {
              const pct = p.total_tasks > 0 ? Math.round((p.completed_tasks / p.total_tasks) * 100) : 0;
              return (
                <div key={p.id} className="home-proj-item" onClick={() => navigate(`/projects/${p.id}`)}>
                  <div className="home-proj-icon">{p.name[0]}</div>
                  <div className="home-proj-info">
                    <div className="home-proj-name">{p.name}</div>
                    <div className="home-proj-sub">{p.total_tasks||0} tasks · {pct}% done</div>
                  </div>
                  <div className="progress-bar home-proj-bar">
                    <div className="progress-fill" style={{width:`${pct}%`,height:'4px',background:'var(--accent)'}}></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Stats Row ── */}
        <div className="home-stats-row">
          {[
            { label:'Total Projects',  value: stats?.total_projects||0,  icon:'◫', color:'var(--accent)' },
            { label:'My Open Tasks',   value: upcomingTasks.length,       icon:'✓', color:'var(--info)' },
            { label:'Overdue',         value: overdueTasks.length,        icon:'⚠', color:'var(--danger)' },
            { label:'Completed',       value: completedTasks.length,      icon:'🎉',color:'var(--success)' },
          ].map(s => (
            <div key={s.label} className="home-stat-card card" onClick={() => { if(s.label!=='Total Projects') { setTaskTab(s.label==='Completed'?'completed':s.label==='Overdue'?'overdue':'upcoming'); } else navigate('/projects'); }}>
              <div className="home-stat-icon" style={{color:s.color}}>{s.icon}</div>
              <div className="home-stat-value" style={{color:s.color}}>{s.value}</div>
              <div className="home-stat-label">{s.label}</div>
            </div>
          ))}
        </div>

        {/* ── Team Workload ── */}
        {workloadData.length > 0 && (
          <div className="home-card card">
            <div className="home-card-header"><span className="home-card-title">Team Workload</span></div>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={workloadData} barSize={8}>
                <XAxis dataKey="name" tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} tickLine={false} />
                <YAxis tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:'8px',color:'var(--text-primary)',fontSize:'12px'}} />
                <Bar dataKey="To Do"       fill="var(--text-muted)"  radius={[3,3,0,0]} />
                <Bar dataKey="In Progress" fill="var(--info)"        radius={[3,3,0,0]} />
                <Bar dataKey="Done"        fill="var(--success)"     radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* ── Recent Activity ── */}
        <div className="home-card card">
          <div className="home-card-header"><span className="home-card-title">Recent Activity</span></div>
          {recentActivity.length === 0 ? (
            <div className="empty-state" style={{padding:'20px 0'}}><div className="empty-state-title">No recent activity</div></div>
          ) : recentActivity.map(a => (
            <div key={a.id} className="home-activity-item">
              <div className="avatar avatar-xs home-activity-avatar">{a.user_name?.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
              <div className="home-activity-content">
                <span className="home-activity-user">{a.user_name}</span>
                <span className="home-activity-action"> {a.action?.replace(/_/g,' ')} </span>
                {a.project_name && <span className="home-activity-project">{a.project_name}</span>}
              </div>
              <div className="home-activity-time">{formatTime(a.created_at)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function formatTime(ts) {
  const diff = Date.now() - new Date(ts).getTime();
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff/3600000)}h ago`;
  return new Date(ts).toLocaleDateString();
}
