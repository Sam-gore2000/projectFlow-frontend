import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import './CalendarPage.css';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

export default function CalendarPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [today]   = useState(new Date());
  const [current, setCurrent] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState(null);

  // Fetch all tasks assigned to current user
  const { data: projectsData } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  });

  // Fetch tasks for each project
  const projects = projectsData?.projects || [];

  const { data: allTasksData } = useQuery({
    queryKey: ['allMyTasks'],
    queryFn: async () => {
      const results = await Promise.all(
        projects.map(p => api.get(`/projects/${p.id}/tasks`).then(r => ({ projectId: p.id, projectName: p.name, tasks: r.data.tasks || [] })))
      );
      return results;
    },
    enabled: projects.length > 0,
  });

  // Build event map: date string -> events[]
  const eventMap = useMemo(() => {
    const map = {};
    const add = (dateStr, event) => {
      if (!dateStr) return;
      const key = dateStr.split('T')[0];
      if (!map[key]) map[key] = [];
      map[key].push(event);
    };

    // Project created_at as "Assign Date"
    projects.forEach(p => {
      add(p.created_at, {
        type: 'project-start',
        label: `🚀 ${p.name} started`,
        color: '#1f6feb',
        projectId: p.id,
      });
    });

    // Tasks due_date
    if (allTasksData) {
      allTasksData.forEach(({ projectId, projectName, tasks }) => {
        tasks.forEach(t => {
          if (t.due_date) {
            add(t.due_date, {
              type: t.status === 'Done' ? 'task-done' : new Date(t.due_date) < today ? 'task-overdue' : 'task-due',
              label: `${t.status === 'Done' ? '✅' : new Date(t.due_date) < today ? '⚠️' : '📌'} ${t.title}`,
              color: t.status === 'Done' ? '#3fb950' : new Date(t.due_date) < today ? '#f85149' : '#bc8cff',
              taskId: t.id,
              projectId,
              projectName,
            });
          }
          if (t.created_at && t.assigned_to === user.id) {
            add(t.created_at, {
              type: 'task-assigned',
              label: `📋 Assigned: ${t.title}`,
              color: '#d29922',
              taskId: t.id,
              projectId,
              projectName,
            });
          }
        });
      });
    }
    return map;
  }, [projects, allTasksData, today, user.id]);

  // Build calendar grid
  const { year, month } = current;
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev  = new Date(year, month, 0).getDate();

  const cells = [];
  // Prev month filler
  for (let i = firstDay - 1; i >= 0; i--) {
    cells.push({ day: daysInPrev - i, current: false });
  }
  // Current month
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, current: true });
  }
  // Next month filler
  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    cells.push({ day: d, current: false });
  }

  const prevMonth = () => setCurrent(c => c.month === 0 ? { year: c.year - 1, month: 11 } : { ...c, month: c.month - 1 });
  const nextMonth = () => setCurrent(c => c.month === 11 ? { year: c.year + 1, month: 0 } : { ...c, month: c.month + 1 });

  const formatKey = (y, m, d) => `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;

  const isToday = (d) => d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  const selectedKey = selected ? formatKey(year, month, selected) : null;
  const selectedEvents = selectedKey ? (eventMap[selectedKey] || []) : [];

  // Upcoming events list (next 30 days)
  const upcoming = useMemo(() => {
    const events = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const key = d.toISOString().split('T')[0];
      if (eventMap[key]) {
        eventMap[key].forEach(e => events.push({ ...e, date: key, dateObj: d }));
      }
    }
    return events.slice(0, 12);
  }, [eventMap, today]);

  return (
    <div className="calendar-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">📅 Calendar</h1>
          <p className="page-subtitle">Your project deadlines and task schedule</p>
        </div>
      </div>

      <div className="cal-layout">
        {/* Left: Calendar */}
        <div className="cal-main">
          <div className="cal-nav">
            <button className="cal-nav-btn" onClick={prevMonth}>‹</button>
            <h2 className="cal-month-title">{MONTHS[month]} {year}</h2>
            <button className="cal-nav-btn" onClick={nextMonth}>›</button>
          </div>

          <div className="cal-grid">
            {/* Day headers */}
            {DAYS.map(d => (
              <div key={d} className="cal-day-header">{d}</div>
            ))}

            {/* Date cells */}
            {cells.map((cell, i) => {
              const key = cell.current ? formatKey(year, month, cell.day) : null;
              const events = key ? (eventMap[key] || []) : [];
              const isSelected = selected === cell.day && cell.current;
              return (
                <div
                  key={i}
                  className={`cal-cell ${!cell.current ? 'other-month' : ''} ${isToday(cell.day) && cell.current ? 'today' : ''} ${isSelected ? 'selected' : ''} ${events.length > 0 ? 'has-events' : ''}`}
                  onClick={() => cell.current && setSelected(cell.day === selected ? null : cell.day)}
                >
                  <span className="cal-date">{cell.day}</span>
                  <div className="cal-dots">
                    {events.slice(0, 3).map((e, j) => (
                      <div key={j} className="cal-dot" style={{background: e.color}} title={e.label}></div>
                    ))}
                    {events.length > 3 && <div className="cal-dot-more">+{events.length - 3}</div>}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="cal-legend">
            {[
              ['#1f6feb', 'Project Start'],
              ['#d29922', 'Task Assigned'],
              ['#bc8cff', 'Due Date'],
              ['#3fb950', 'Completed'],
              ['#f85149', 'Overdue'],
            ].map(([c, l]) => (
              <div key={l} className="cal-legend-item">
                <div className="cal-legend-dot" style={{background:c}}></div>
                <span>{l}</span>
              </div>
            ))}
          </div>

          {/* Selected day events */}
          {selected && (
            <div className="cal-selected-events">
              <h3 className="cal-selected-title">
                {MONTHS[month]} {selected}, {year}
                {selectedEvents.length === 0 && <span style={{color:'var(--text-muted)',fontWeight:400}}> — No events</span>}
              </h3>
              {selectedEvents.map((e, i) => (
                <div key={i} className="cal-event-row" style={{borderLeft: `3px solid ${e.color}`}}
                  onClick={() => e.projectId && navigate(`/projects/${e.projectId}/board`)}>
                  <div className="cal-event-label">{e.label}</div>
                  {e.projectName && <div className="cal-event-project">📁 {e.projectName}</div>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Upcoming */}
        <div className="cal-sidebar">
          <div className="cal-upcoming-card card">
            <h3 className="section-title" style={{marginBottom:'14px'}}>⏰ Upcoming (30 days)</h3>
            {upcoming.length === 0 ? (
              <div className="empty-state" style={{padding:'20px 0'}}>
                <div className="empty-state-title">No upcoming events</div>
                <div className="empty-state-desc">Assign tasks with due dates to see them here</div>
              </div>
            ) : upcoming.map((e, i) => (
              <div key={i} className="upcoming-item" style={{borderLeft:`3px solid ${e.color}`}}
                onClick={() => e.projectId && navigate(`/projects/${e.projectId}/board`)}>
                <div className="upcoming-date">{new Date(e.date+'T00:00:00').toLocaleDateString('en',{month:'short',day:'numeric'})}</div>
                <div className="upcoming-content">
                  <div className="upcoming-label">{e.label}</div>
                  {e.projectName && <div className="upcoming-proj">📁 {e.projectName}</div>}
                </div>
              </div>
            ))}
          </div>

          {/* Today summary */}
          <div className="card cal-today-card">
            <h3 className="section-title" style={{marginBottom:'12px'}}>📌 Today's Summary</h3>
            {(() => {
              const todayKey = today.toISOString().split('T')[0];
              const todayEvents = eventMap[todayKey] || [];
              return todayEvents.length === 0
                ? <p style={{fontSize:'13px',color:'var(--text-muted)'}}>No events today 🎉</p>
                : todayEvents.map((e, i) => (
                  <div key={i} className="upcoming-item" style={{borderLeft:`3px solid ${e.color}`,marginBottom:'6px'}}>
                    <div className="upcoming-label" style={{padding:'4px 8px'}}>{e.label}</div>
                  </div>
                ));
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
