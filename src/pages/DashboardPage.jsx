import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import './DashboardPage.css';

const STATUS_COLORS = { 'To Do': '#6c63ff', 'In Progress': '#f59e0b', 'Done': '#22c55e' };

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboardStats'],
    queryFn: () => api.get('/dashboard/stats').then(r => r.data),
    refetchInterval: 30000,
  });

  const stats = data?.stats;

  const pieData = stats?.tasks_by_status?.map(s => ({
    name: s.status, value: parseInt(s.count), color: STATUS_COLORS[s.status]
  })) || [];

  const workloadData = stats?.user_workload?.slice(0, 6).map(u => ({
    name: u.name.split(' ')[0],
    'To Do': parseInt(u.todo) || 0,
    'In Progress': parseInt(u.in_progress) || 0,
    Done: parseInt(u.done) || 0,
  })) || [];

  if (isLoading) return (
    <div className="page-loading">
      <div className="spinner"></div> Loading dashboard...
    </div>
  );

  return (
    <div className="dashboard">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Good {getTimeGreeting()}, {user?.name?.split(' ')[0]} 👋</p>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard icon="◈" label="Total Projects" value={stats?.total_projects || 0} color="accent" />
        <StatCard icon="◻" label="My Open Tasks" value={stats?.my_tasks || 0} color="info" />
        <StatCard icon="⏰" label="Overdue Tasks" value={stats?.overdue_tasks || 0} color="danger" />
        <StatCard icon="✓" label="Completed" value={pieData.find(p => p.name === 'Done')?.value || 0} color="success" />
      </div>

      <div className="dashboard-grid">
        <div className="card">
          <h3 className="section-title">Tasks by Status</h3>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({name, value}) => `${name}: ${value}`}>
                  {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)' }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <div className="empty-state"><div className="empty-state-title">No task data yet</div></div>}
        </div>

        <div className="card">
          <h3 className="section-title">Team Workload</h3>
          {workloadData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={workloadData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)' }} />
                <Bar dataKey="To Do" fill="#6c63ff" radius={[3,3,0,0]} />
                <Bar dataKey="In Progress" fill="#f59e0b" radius={[3,3,0,0]} />
                <Bar dataKey="Done" fill="#22c55e" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state"><div className="empty-state-title">No workload data</div></div>}
        </div>

        <div className="card">
          <h3 className="section-title">Projects Progress</h3>
          <div className="projects-progress-list">
            {stats?.projects_progress?.length > 0 ? stats.projects_progress.map(p => {
              const pct = p.total_tasks > 0 ? Math.round((p.completed_tasks / p.total_tasks) * 100) : 0;
              return (
                <div key={p.id} className="progress-item" onClick={() => navigate(`/projects/${p.id}`)}>
                  <div className="progress-item-header">
                    <span className="progress-item-name">{p.name}</span>
                    <span className="progress-item-pct">{pct}%</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${pct}%` }}></div>
                  </div>
                  <div className="progress-item-meta">{p.completed_tasks || 0}/{p.total_tasks || 0} tasks done</div>
                </div>
              );
            }) : <div className="empty-state"><div className="empty-state-title">No projects yet</div></div>}
          </div>
        </div>

        <div className="card">
          <h3 className="section-title">Recent Activity</h3>
          <div className="activity-list">
            {stats?.recent_activity?.length > 0 ? stats.recent_activity.map(a => (
              <div key={a.id} className="activity-item">
                <div className="activity-dot"></div>
                <div className="activity-content">
                  <span className="activity-user">{a.user_name}</span>
                  <span className="activity-action"> {formatAction(a.action)} </span>
                  {a.project_name && <span className="activity-project">in {a.project_name}</span>}
                  <div className="activity-time">{formatTime(a.created_at)}</div>
                </div>
              </div>
            )) : <div className="empty-state"><div className="empty-state-title">No recent activity</div></div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  return (
    <div className={`stat-card stat-card-${color}`}>
      <div className="stat-icon">{icon}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

function getTimeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

function formatAction(action) {
  return action.replace(/_/g, ' ');
}

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return d.toLocaleDateString();
}
