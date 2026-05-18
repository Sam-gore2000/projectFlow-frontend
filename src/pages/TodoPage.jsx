import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.jsx';
import toast from 'react-hot-toast';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid, Legend
} from 'recharts';
import './TodoPage.css';

const PRIORITIES = ['High','Medium','Low'];
const CATEGORIES = ['Work','Personal','Urgent','Learning','Health','Finance','Other'];
const PRIORITY_COLOR = { High:'var(--danger)', Medium:'var(--warning)', Low:'var(--success)' };
const CATEGORY_COLOR = {
  Work:'#4f8ef7', Personal:'#a78bfa', Urgent:'#ff5e7a',
  Learning:'#10d9a8', Health:'#84cc16', Finance:'#f59e0b', Other:'#8b949e'
};
const CAT_ICONS = { Work:'💼', Personal:'🧑', Urgent:'🚨', Learning:'📚', Health:'💪', Finance:'💰', Other:'📌' };

const isOverdue = (t) => t.due_date && !t.is_done && new Date(t.due_date) < new Date();
const formatDate = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  const today = new Date(); today.setHours(0,0,0,0); dt.setHours(0,0,0,0);
  const diff = Math.round((dt - today) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff < 0) return `${Math.abs(diff)}d overdue`;
  return dt.toLocaleDateString('en',{month:'short',day:'numeric'});
};

export default function TodoPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [view, setView] = useState('list'); // list | dashboard
  const [showModal, setShowModal] = useState(false);
  const [editTodo, setEditTodo] = useState(null);
  const [filterCat, setFilterCat] = useState('All');
  const [filterPri, setFilterPri] = useState('All');
  const [filterStatus, setFilterStatus] = useState('pending');
  const [search, setSearch] = useState('');
  const notifiedRef = useRef(new Set());

  const { data, isLoading } = useQuery({
    queryKey: ['todos'],
    queryFn: () => api.get('/todos').then(r => r.data),
    refetchInterval: 60000,
  });
  const { data: statsData } = useQuery({
    queryKey: ['todoStats'],
    queryFn: () => api.get('/todos/stats').then(r => r.data),
    enabled: view === 'dashboard',
  });

  const toggleMutation = useMutation({
    mutationFn: (id) => api.patch(`/todos/${id}/toggle`),
    onSuccess: () => { qc.invalidateQueries(['todos']); qc.invalidateQueries(['todoStats']); }
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/todos/${id}`),
    onSuccess: () => { qc.invalidateQueries(['todos']); qc.invalidateQueries(['todoStats']); toast.success('Deleted'); }
  });

  const todos = data?.todos || [];

  // Browser notifications for due tasks
  useEffect(() => {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') Notification.requestPermission();

    todos.forEach(t => {
      if (t.is_done || notifiedRef.current.has(t.id)) return;
      if (!t.due_date) return;
      const due = new Date(t.due_date); due.setHours(23,59,0,0);
      const now = new Date();
      const diffH = (due - now) / 3600000;
      if (diffH <= 24 && diffH > 0) {
        notifiedRef.current.add(t.id);
        if (Notification.permission === 'granted') {
          new Notification(`⏰ Task due tomorrow: ${t.title}`, {
            body: `Priority: ${t.priority} · Category: ${t.category}`,
            icon: '/favicon.ico',
          });
        }
      }
      if (diffH <= 0 && diffH > -1) {
        notifiedRef.current.add(t.id + '_overdue');
        if (Notification.permission === 'granted') {
          new Notification(`🚨 Overdue: ${t.title}`, {
            body: `This task was due today. Please complete it!`,
            icon: '/favicon.ico',
          });
        }
      }
    });
  }, [todos]);

  // Filtered
  const filtered = todos.filter(t => {
    if (filterStatus === 'pending'   && t.is_done) return false;
    if (filterStatus === 'completed' && !t.is_done) return false;
    if (filterStatus === 'overdue'   && (!isOverdue(t))) return false;
    if (filterCat !== 'All' && t.category !== filterCat) return false;
    if (filterPri !== 'All' && t.priority !== filterPri) return false;
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const pendingCount   = todos.filter(t => !t.is_done).length;
  const completedCount = todos.filter(t => t.is_done).length;
  const overdueCount   = todos.filter(t => isOverdue(t)).length;
  const stats = statsData?.stats;

  return (
    <div className="todo-page page-enter">
      {/* ── Header ── */}
      <div className="todo-header">
        <div>
          <h1 className="page-title">📝 My ToDos</h1>
          <p className="page-subtitle">{pendingCount} pending · {completedCount} done · {overdueCount > 0 ? <span style={{color:'var(--danger)'}}>{overdueCount} overdue</span> : '0 overdue'}</p>
        </div>
        <div className="todo-header-actions">
          <div className="todo-view-toggle">
            <button className={`tvt-btn ${view==='list'?'active':''}`} onClick={()=>setView('list')}>☰ List</button>
            <button className={`tvt-btn ${view==='dashboard'?'active':''}`} onClick={()=>setView('dashboard')}>📊 Dashboard</button>
          </div>
          <button className="btn btn-primary" onClick={()=>{setEditTodo(null);setShowModal(true);}}>
            + Add Task
          </button>
        </div>
      </div>

      {/* ── Stats mini row ── */}
      <div className="todo-stats-row">
        {[
          { label:'Total',      value: todos.length,    icon:'📋', color:'var(--accent)',   click:()=>setFilterStatus('all') },
          { label:'Pending',    value: pendingCount,    icon:'⏳', color:'var(--info)',     click:()=>setFilterStatus('pending') },
          { label:'Completed',  value: completedCount,  icon:'✅', color:'var(--success)',  click:()=>setFilterStatus('completed') },
          { label:'Overdue',    value: overdueCount,    icon:'🚨', color:'var(--danger)',   click:()=>setFilterStatus('overdue') },
        ].map(s => (
          <div key={s.label} className={`todo-stat-card card card-hover ${filterStatus===s.label.toLowerCase()?'active-stat':''}`} onClick={s.click} style={{'--stat-color':s.color}}>
            <div className="tsc-icon">{s.icon}</div>
            <div className="tsc-value" style={{color:s.color}}>{s.value}</div>
            <div className="tsc-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── LIST VIEW ── */}
      {view === 'list' && (
        <>
          {/* Filters */}
          <div className="todo-filters">
            <div className="tf-search">
              <span>🔍</span>
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search tasks..." />
            </div>
            <div className="tf-pills">
              {['All',...CATEGORIES].map(c=>(
                <button key={c} className={`tf-pill ${filterCat===c?'active':''}`} onClick={()=>setFilterCat(c)}>
                  {c !== 'All' && CAT_ICONS[c]+' '}{c}
                </button>
              ))}
            </div>
            <div className="tf-pills">
              {['All',...PRIORITIES].map(p=>(
                <button key={p} className={`tf-pill ${filterPri===p?'active':''}`} style={p!=='All'?{borderColor:PRIORITY_COLOR[p],color:filterPri===p?'#fff':PRIORITY_COLOR[p],background:filterPri===p?PRIORITY_COLOR[p]:'transparent'}:{}} onClick={()=>setFilterPri(p)}>
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Task List */}
          {isLoading ? (
            <div className="page-loading"><div className="spinner"></div></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state card" style={{padding:'48px'}}>
              <div className="empty-state-icon">📝</div>
              <div className="empty-state-title">No tasks found</div>
              <div className="empty-state-desc">
                {todos.length === 0 ? 'Add your first task to get started!' : 'Try adjusting your filters'}
              </div>
              {todos.length === 0 && (
                <button className="btn btn-primary" style={{marginTop:'12px'}} onClick={()=>setShowModal(true)}>+ Add Task</button>
              )}
            </div>
          ) : (
            <div className="todo-list-grid">
              {filtered.map(t => (
                <TodoCard key={t.id} todo={t}
                  onToggle={()=>toggleMutation.mutate(t.id)}
                  onEdit={()=>{setEditTodo(t);setShowModal(true);}}
                  onDelete={()=>{if(window.confirm('Delete this task?'))deleteMutation.mutate(t.id);}}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* ── DASHBOARD VIEW ── */}
      {view === 'dashboard' && stats && (
        <DashboardView stats={stats} todos={todos} />
      )}

      {/* Modal */}
      {showModal && (
        <TodoModal
          todo={editTodo}
          onClose={()=>setShowModal(false)}
          onSaved={()=>{setShowModal(false);qc.invalidateQueries(['todos']);qc.invalidateQueries(['todoStats']);}}
        />
      )}
    </div>
  );
}

/* ── Todo Card ── */
function TodoCard({ todo, onToggle, onEdit, onDelete }) {
  const overdue = isOverdue(todo);
  const dateStr = formatDate(todo.due_date);
  return (
    <div className={`todo-card card ${todo.is_done?'todo-done':''} ${overdue?'todo-overdue':''}`}
      style={{'--pri-color': PRIORITY_COLOR[todo.priority]}}>
      <div className="tc-top">
        <button className={`tc-check ${todo.is_done?'checked':''}`} onClick={onToggle}>
          {todo.is_done ? '✓' : ''}
        </button>
        <div className="tc-content">
          <div className={`tc-title ${todo.is_done?'done':''}`}>{todo.title}</div>
          {todo.description && <div className="tc-desc">{todo.description}</div>}
          <div className="tc-meta">
            <span className="tc-cat" style={{background:CATEGORY_COLOR[todo.category]+'22',color:CATEGORY_COLOR[todo.category]}}>
              {CAT_ICONS[todo.category]} {todo.category}
            </span>
            <span className="tc-pri" style={{color:PRIORITY_COLOR[todo.priority]}}>
              {todo.priority}
            </span>
            {dateStr && (
              <span className={`tc-date ${overdue?'overdue':dateStr==='Today'?'today':''}`}>
                📅 {dateStr}
              </span>
            )}
          </div>
        </div>
        <div className="tc-actions">
          <button className="tc-btn" onClick={onEdit} title="Edit">✎</button>
          <button className="tc-btn danger" onClick={onDelete} title="Delete">✕</button>
        </div>
      </div>
      <div className="tc-priority-bar" style={{background: PRIORITY_COLOR[todo.priority]}}></div>
    </div>
  );
}

/* ── Dashboard View ── */
function DashboardView({ stats, todos }) {
  const trendData = stats.trend?.map(t=>({day:String(t.day||'').slice(5),done:parseInt(t.count)||0})) || [];
  const catData   = stats.byCategory?.map(c=>({name:c.category,Total:parseInt(c.total)||0,Done:parseInt(c.done)||0})) || [];
  const priData   = stats.byPriority?.map(p=>({name:p.priority,value:parseInt(p.total)||0,done:parseInt(p.done)||0})) || [];
  const today = new Date(); today.setHours(0,0,0,0);
  const upcomingTodos = todos.filter(t=>!t.is_done&&t.due_date).sort((a,b)=>new Date(a.due_date)-new Date(b.due_date)).slice(0,5);

  return (
    <div className="todo-dashboard">
      {/* Charts Row */}
      <div className="td-charts">
        {/* Completion trend */}
        <div className="card td-chart-card">
          <h3 className="td-chart-title">📈 Tasks Completed (Last 7 Days)</h3>
          {trendData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="day" tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} />
                <YAxis tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:'8px',color:'var(--text-primary)'}} />
                <Line type="monotone" dataKey="done" stroke="var(--success)" strokeWidth={2.5} dot={{fill:'var(--success)',r:4}} name="Completed" />
              </LineChart>
            </ResponsiveContainer>
          ) : <div className="empty-state" style={{height:200}}><div className="empty-state-title">Complete tasks to see your trend</div></div>}
        </div>

        {/* By category */}
        <div className="card td-chart-card">
          <h3 className="td-chart-title">📂 Tasks by Category</h3>
          {catData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={catData} barSize={10}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} />
                <YAxis tick={{fill:'var(--text-muted)',fontSize:11}} axisLine={false} />
                <Tooltip contentStyle={{background:'var(--bg-card)',border:'1px solid var(--border)',color:'var(--text-primary)'}} />
                <Bar dataKey="Total" fill="var(--accent)"   radius={[4,4,0,0]} />
                <Bar dataKey="Done"  fill="var(--success)"  radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state" style={{height:200}}><div className="empty-state-title">No category data yet</div></div>}
        </div>

        {/* Priority donut */}
        <div className="card td-chart-card">
          <h3 className="td-chart-title">🎯 By Priority</h3>
          {priData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={priData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" label={({name,value})=>`${name}: ${value}`} labelLine={false}>
                    {priData.map((p,i)=><Cell key={i} fill={PRIORITY_COLOR[p.name]||'#8b949e'} />)}
                  </Pie>
                  <Tooltip contentStyle={{background:'var(--bg-card)',border:'1px solid var(--border)',color:'var(--text-primary)'}} />
                </PieChart>
              </ResponsiveContainer>
              <div className="td-pri-legend">
                {priData.map(p=>(
                  <div key={p.name} className="td-pri-item">
                    <div className="td-pri-dot" style={{background:PRIORITY_COLOR[p.name]}}></div>
                    <span>{p.name}</span>
                    <span className="td-pri-cnt">{p.done}/{p.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : <div className="empty-state" style={{height:200}}><div className="empty-state-title">No priority data yet</div></div>}
        </div>
      </div>

      {/* Upcoming + Productivity */}
      <div className="td-bottom">
        <div className="card">
          <h3 className="td-chart-title" style={{marginBottom:'14px'}}>⏰ Upcoming Tasks</h3>
          {upcomingTodos.length === 0 ? (
            <div style={{color:'var(--text-muted)',fontSize:'13px',padding:'12px 0'}}>No upcoming tasks with due dates</div>
          ) : upcomingTodos.map(t => {
            const overdue = isOverdue(t);
            return (
              <div key={t.id} className="td-upcoming-row">
                <div className="td-upcoming-pri-dot" style={{background:PRIORITY_COLOR[t.priority]}}></div>
                <div className="td-upcoming-info">
                  <div className="td-upcoming-title">{t.title}</div>
                  <div className="td-upcoming-meta">
                    <span style={{color:CATEGORY_COLOR[t.category]}}>{CAT_ICONS[t.category]} {t.category}</span>
                  </div>
                </div>
                <div className={`td-upcoming-date ${overdue?'overdue':''}`}>{formatDate(t.due_date)}</div>
              </div>
            );
          })}
        </div>

        <div className="card td-productivity-card">
          <h3 className="td-chart-title" style={{marginBottom:'16px'}}>🏆 Productivity Score</h3>
          <div className="td-prod-ring">
            {(() => {
              const pct = todos.length > 0 ? Math.round((todos.filter(t=>t.is_done).length / todos.length) * 100) : 0;
              const score = pct >= 80 ? 'Excellent 🌟' : pct >= 60 ? 'Good 👍' : pct >= 40 ? 'Fair 📈' : 'Getting started 🚀';
              return (
                <>
                  <div className="td-prod-circle" style={{'--pct':`${pct}%`}}>
                    <div className="td-prod-inner">
                      <div className="td-prod-pct gradient-text">{pct}%</div>
                      <div className="td-prod-lbl">Done</div>
                    </div>
                  </div>
                  <div className="td-prod-score">{score}</div>
                  <div className="td-prod-stats">
                    {[['Total',todos.length,'var(--text-secondary)'],['Done',todos.filter(t=>t.is_done).length,'var(--success)'],['Overdue',todos.filter(t=>isOverdue(t)).length,'var(--danger)']].map(([l,v,c])=>(
                      <div key={l} className="td-prod-stat"><div style={{color:c,fontWeight:800,fontSize:'20px'}}>{v}</div><div style={{fontSize:'11px',color:'var(--text-muted)'}}>{l}</div></div>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Todo Modal ── */
function TodoModal({ todo, onClose, onSaved }) {
  const [form, setForm] = useState({
    title:       todo?.title       || '',
    description: todo?.description || '',
    due_date:    todo?.due_date?.split('T')[0] || '',
    priority:    todo?.priority    || 'Medium',
    category:    todo?.category    || 'Work',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Title required'); return; }
    setLoading(true);
    try {
      if (todo) {
        await api.put(`/todos/${todo.id}`, form);
        toast.success('Task updated!');
      } else {
        await api.post('/todos', form);
        toast.success('Task added!');
        // Request notification permission
        if ('Notification' in window && Notification.permission === 'default') {
          Notification.requestPermission();
        }
      }
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal todo-modal">
        <div className="modal-header">
          <h2 className="modal-title">{todo ? '✎ Edit Task' : '+ New Task'}</h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input className="form-input" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="What needs to be done?" required autoFocus />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-input" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Add more details..." rows={2} />
          </div>
          <div className="todo-modal-grid">
            <div className="form-group">
              <label className="form-label">📅 Due Date</label>
              <input type="date" className="form-input" value={form.due_date} onChange={e=>setForm({...form,due_date:e.target.value})} />
            </div>
            <div className="form-group">
              <label className="form-label">🎯 Priority</label>
              <select className="form-input" value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})}>
                {PRIORITIES.map(p=><option key={p}>{p}</option>)}
              </select>
            </div>
            <div className="form-group" style={{gridColumn:'1/-1'}}>
              <label className="form-label">🏷 Category</label>
              <div className="cat-picker">
                {CATEGORIES.map(c=>(
                  <button key={c} type="button"
                    className={`cat-btn ${form.category===c?'active':''}`}
                    style={form.category===c?{background:CATEGORY_COLOR[c],color:'#fff',borderColor:CATEGORY_COLOR[c]}:{borderColor:CATEGORY_COLOR[c],color:CATEGORY_COLOR[c]}}
                    onClick={()=>setForm({...form,category:c})}>
                    {CAT_ICONS[c]} {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {form.due_date && (
            <div className="todo-reminder-note">
              🔔 You'll receive a browser notification when this task is due soon
            </div>
          )}
          <div style={{display:'flex',gap:'8px',justifyContent:'flex-end',marginTop:'14px'}}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <><span className="spinner"></span>Saving...</> : (todo ? 'Update Task' : 'Add Task')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
