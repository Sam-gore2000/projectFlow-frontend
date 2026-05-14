import React, { useState, useRef, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../utils/api.jsx';
import './Layout.css';
const calendar = "/Icons/Icons__Calendar.svg";
const home = "/Icons/Icons__Home.svg";
const inbox = "/Icons/Icons__Inbox.svg";
const goal = "/Icons/Icons__Goals.svg";
const performance = "/Icons/Icons__Performances.svg";
const task = "/Icons/Icons__Task List.svg";
const todo = "/Icons/Icons__Todo List.svg";
const project = "/Icons/Icons__Browse Project.svg";
const user = "/Icons/Icons__Manage Users.svg";
const light = "/Icons/Icons__Light Mode.svg";
const dark = "/Icons/Icons__Dark Mode.svg";
const customize = "/Icons/Icons__Customize.svg";











const API_BASE = 'http://localhost:5000';

export default function Layout() {
  const { user, logout, isAdmin, isManager } = useAuth();
  const { theme, toggleTheme, isDark } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showTodo, setShowTodo] = useState(false);
  const [todoInput, setTodoInput] = useState('');
  const [showProjectsExpanded, setShowProjectsExpanded] = useState(true);
  const todoInputRef = useRef(null);

  // Close sidebar on mobile navigation
  useEffect(() => {
    if (window.innerWidth <= 768) setSidebarOpen(false);
  }, [location.pathname]);

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/dashboard/notifications').then(r => r.data),
    refetchInterval: 30000,
  });

  const { data: projectsData } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  });

  const { data: todoData } = useQuery({
    queryKey: ['todos'],
    queryFn: () => api.get('/todos').then(r => r.data),
  });

  const createTodo = useMutation({
    mutationFn: (title) => api.post('/todos', { title }),
    onSuccess: () => { qc.invalidateQueries(['todos']); setTodoInput(''); },
  });
  const toggleTodo = useMutation({
    mutationFn: (id) => api.patch(`/todos/${id}/toggle`),
    onSuccess: () => qc.invalidateQueries(['todos']),
  });
  const deleteTodo = useMutation({
    mutationFn: (id) => api.delete(`/todos/${id}`),
    onSuccess: () => qc.invalidateQueries(['todos']),
  });

  const handleAddTodo = (e) => {
    e.preventDefault();
    if (!todoInput.trim()) return;
    createTodo.mutate(todoInput.trim());
  };

  useEffect(() => {
    if (showTodo) setTimeout(() => todoInputRef.current?.focus(), 100);
  }, [showTodo]);

  const todos = todoData?.todos || [];
  const pendingTodos = todos.filter(t => !t.is_done).length;
  const unreadCount = notifData?.notifications?.filter(n => !n.is_read).length || 0;
  const projects = projectsData?.projects || [];
  const initials = user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  const PROJECT_COLORS = ['#f06a99','#62d26f','#5ba4cf','#f8b84e','#9b8afb','#f96f6f','#00c896','#ff8c42'];

  return (
    <div className={`layout ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
      {/* Mobile overlay */}
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      {/* ── SIDEBAR ── */}
      <aside className="sidebar">
        {/* Logo / Brand */}
        <div className="sidebar-brand">
          <div className="brand-logo" onClick={() => navigate('/home')}>
            <div className="brand-icon">PF</div>
            {sidebarOpen && <span className="brand-name">ProjectFlow</span>}
          </div>
          {sidebarOpen && (
            <button className="btn btn-ghost btn-icon sidebar-collapse-btn" onClick={() => setSidebarOpen(false)}>
              ←
            </button>
          )}
        </div>

        {/* Create button */}
        {sidebarOpen && (
          <div className="sidebar-create">
            <button className="btn-create" onClick={() => navigate('/projects')}>
              <span style={{fontSize:'16px',fontWeight:800}}>+</span> Create
            </button>
          </div>
        )}

        {/* Main nav */}
        <nav className="sidebar-nav">
          <SidebarLink to="/home" icon={home} label="Home" sidebarOpen={sidebarOpen} />
          <SidebarLink to="/inbox" icon={inbox} label="Inbox" badge={unreadCount} sidebarOpen={sidebarOpen} />
        </nav>

        <div className="sidebar-section-label">{sidebarOpen ? 'MY WORK' : ''}</div>
        <nav className="sidebar-nav">
         <SidebarLink to="/my-tasks" icon={task} label="My tasks" sidebarOpen={sidebarOpen} />
<SidebarLink to="/calendar" icon={calendar} label="Calendar" sidebarOpen={sidebarOpen} />
<SidebarLink to="/goals" icon={goal} label="Goals" sidebarOpen={sidebarOpen} />
<SidebarLink to="/performance" icon={performance} label="Performance" sidebarOpen={sidebarOpen} />

          {/* ToDo - click to open page, or toggle mini panel */}
          <NavLink to="/todos" className={({isActive}) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <span className="sidebar-item-icon">
             <img src={todo} alt="ToDos" /></span>
            {sidebarOpen && (
              <span className="sidebar-item-label">
               ToDos
                {pendingTodos > 0 && <span className="sidebar-badge">{pendingTodos}</span>}
              </span>
            )}
          </NavLink>

          {/* ToDo Panel */}
          {showTodo && sidebarOpen && (
            <div className="todo-panel">
              <form onSubmit={handleAddTodo} className="todo-form">
                <input ref={todoInputRef} className="todo-input" value={todoInput} onChange={e => setTodoInput(e.target.value)} placeholder="Add a task..." />
                <button type="submit" className="todo-submit-btn" disabled={!todoInput.trim()}>+</button>
              </form>
              <div className="todo-list">
                {todos.length === 0 && <div className="todo-empty">No tasks yet</div>}
                {todos.map(t => (
                  <div key={t.id} className={`todo-row ${t.is_done ? 'done' : ''}`}>
                    <button className="todo-check" onClick={() => toggleTodo.mutate(t.id)}>
                      {t.is_done ? '✓' : '○'}
                    </button>
                    <span className="todo-text">{t.title}</span>
                    <button className="todo-del" onClick={() => deleteTodo.mutate(t.id)}>✕</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </nav>

        {/* Projects section */}
        {/* {(isAdmin || isManager) && sidebarOpen && (
          <div className="sidebar-section-label">
            PROJECTS
            <button className="sidebar-section-btn" onClick={() => navigate('/projects')}>+</button>
          </div>
        )} */}
        {!sidebarOpen && <div className="sidebar-section-label"></div>}

        <nav className="sidebar-nav">
          <SidebarLink to="/projects" icon={project} label="Browse projects" sidebarOpen={sidebarOpen} />
          {projects.slice(0, 6).map((p, i) => (
            <button key={p.id}
              className={`sidebar-item project-item ${location.pathname.includes(`/projects/${p.id}`) ? 'active' : ''}`}
              onClick={() => navigate(`/projects/${p.id}`)}>
              <span className="project-dot" style={{background: PROJECT_COLORS[i % PROJECT_COLORS.length]}}></span>
              {sidebarOpen && <span className="sidebar-item-label">{p.name}</span>}
            </button>
          ))}
        </nav>

        {/* Admin section - Manage Users (admin only) */}
        {isAdmin && (
          <>
            {sidebarOpen && <div className="sidebar-section-label">ADMIN</div>}
            <nav className="sidebar-nav">
              <SidebarLink to="/users"  label="Manage Users" sidebarOpen={sidebarOpen} />
            </nav>
          </>
        )}

        {/* Footer */}
        <div className="sidebar-footer">
          {/* Theme toggle */}
         {/*  <NavLink to="/theme" className={({isActive}) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <span className="sidebar-item-icon">🎨</span>
            {sidebarOpen && <span className="sidebar-item-label">Customize</span>}
          </NavLink>
          */} 

          {/* Profile */}
          <button className="sidebar-item profile-btn" onClick={() => navigate('/profile')}>
            {user?.avatar
              ? <img src={`${API_BASE}${user.avatar}`} alt="avatar" className="sidebar-avatar-img" />
              : <div className="avatar avatar-sm sidebar-avatar">{initials}</div>
            }
            {sidebarOpen && (
              <div className="profile-info">
                <div className="profile-name">{user?.name}</div>
                <div className="profile-role">{user?.role}</div>
              </div>
            )}
          </button>

          <button className="sidebar-item logout-btn" onClick={() => { logout(); navigate('/login'); }}>
            <span className="sidebar-item-icon">⊖</span>
            {sidebarOpen && <span className="sidebar-item-label">Log out</span>}
          </button>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <div className="main-wrapper">
        {/* Topbar */}
        <header className="topbar">
          <div className="topbar-left">
            {!sidebarOpen && (
              <button className="btn btn-ghost btn-icon" onClick={() => setSidebarOpen(true)}>☰</button>
            )}
            <div className="topbar-search">
              <span className="search-icon">🔍</span>
              <input className="search-input" placeholder="Search..." />
              <span className="search-kbd">/</span>
            </div>
          </div>
          <div className="topbar-right">
            {/* Dark/Light mode toggle */}
            <button
              className="topbar-icon-btn theme-mode-btn"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
            >
              <span className="topbar-icon-inner"><img src={isDark ? light : dark} alt="Mode" /></span>
              <span className="topbar-icon-label">{isDark ? 'Light' : 'Dark'}</span>
            </button>

            {/* Customize theme */}
            <button
              className="topbar-icon-btn customize-btn"
              onClick={() => navigate('/theme')}
              title="Customize theme colors"
            >
              <span className="topbar-icon-inner"><img src={customize} alt="" /></span>
              <span className="topbar-icon-label">Theme</span>
            </button>

            <div className="topbar-divider"></div>

            {/* Notifications */}
            <button className="topbar-icon-btn notif-icon-btn" title="Notifications" onClick={() => navigate('/inbox')}>
              <span className="topbar-icon-inner">🔔</span>
              {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
            </button>

            {/* Avatar */}
            <button className="topbar-avatar-btn" onClick={() => navigate('/profile')}>
              {user?.avatar
                ? <img src={`${API_BASE}${user.avatar}`} alt="avatar" className="sidebar-avatar-img" />
                : <div className="avatar avatar-sm">{initials}</div>
              }
            </button>
          </div>
        </header>

        {/* Main content */}
        <main className="main-content page-enter">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function SidebarLink({ to, icon, label, badge, sidebarOpen }) {
  return (
    <NavLink to={to} className={({isActive}) => `sidebar-item ${isActive ? 'active' : ''}`}>
      
      <span className="sidebar-item-icon">
        {icon && <img src={icon} alt={label} />}
      </span>

      {sidebarOpen && (
        <span className="sidebar-item-label">
          {label}
          {badge > 0 && <span className="sidebar-badge">{badge}</span>}
        </span>
      )}
    </NavLink>
  );
}
