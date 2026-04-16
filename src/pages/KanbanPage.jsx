import React, { useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DndContext, DragOverlay, closestCorners,
  PointerSensor, useSensor, useSensors, useDroppable, useDraggable
} from '@dnd-kit/core';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import './KanbanPage.css';

const COLUMNS = [
  { id: 'To Do', label: 'To Do', color: '#6c63ff' },
  { id: 'In Progress', label: 'In Progress', color: '#f59e0b' },
  { id: 'Done', label: 'Done', color: '#22c55e' },
];

export default function KanbanPage() {
  const { id: projectId } = useParams();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [activeTask, setActiveTask] = useState(null);
  const [filterUser, setFilterUser] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [search, setSearch] = useState('');

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const { data: projectData } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => api.get(`/projects/${projectId}`).then(r => r.data),
  });

  const { data: tasksData, isLoading } = useQuery({
    queryKey: ['tasks', projectId],
    queryFn: () => api.get(`/projects/${projectId}/tasks`).then(r => r.data),
    refetchInterval: 15000,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/projects/${projectId}/tasks/${id}/status`, { status, position: 0 }),
    onSuccess: () => qc.invalidateQueries(['tasks', projectId]),
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (id) => api.delete(`/projects/${projectId}/tasks/${id}`),
    onSuccess: () => { qc.invalidateQueries(['tasks', projectId]); toast.success('Task deleted'); },
  });

  const tasks = tasksData?.tasks || [];
  const members = projectData?.project?.members || [];

  const filteredTasks = tasks.filter(t => {
    if (filterUser && t.assigned_to !== parseInt(filterUser)) return false;
    if (filterPriority && t.priority !== filterPriority) return false;
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const getColumnTasks = (status) => filteredTasks.filter(t => t.status === status);

  const handleDragStart = ({ active }) => {
    setActiveTask(tasks.find(t => t.id === active.id));
  };

  const handleDragEnd = ({ active, over }) => {
    setActiveTask(null);
    if (!over) return;
    const task = tasks.find(t => t.id === active.id);
    if (!task) return;
    const newStatus = over.id;
    if (COLUMNS.find(c => c.id === newStatus) && task.status !== newStatus) {
      updateStatusMutation.mutate({ id: task.id, status: newStatus });
    }
  };

  if (isLoading) return <div className="page-loading"><div className="spinner"></div> Loading board...</div>;

  return (
    <div className="kanban-page">
      <div className="page-header">
        <div className="breadcrumb">
          <Link to="/projects" className="breadcrumb-link">Projects</Link>
          <span className="breadcrumb-sep">›</span>
          <Link to={`/projects/${projectId}`} className="breadcrumb-link">{projectData?.project?.name}</Link>
          <span className="breadcrumb-sep">›</span>
          <span>Board</span>
        </div>
        <div className="kanban-header-actions">
          <button className="btn btn-primary" onClick={() => { setEditTask(null); setShowTaskModal(true); }}>
            + New Task
          </button>
        </div>
      </div>

      <div className="kanban-toolbar">
        <input className="form-input" style={{maxWidth:'200px'}} placeholder="🔍 Search tasks..."
          value={search} onChange={e => setSearch(e.target.value)} />
        <select className="form-input" style={{maxWidth:'160px'}} value={filterUser} onChange={e => setFilterUser(e.target.value)}>
          <option value="">All Members</option>
          {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select className="form-input" style={{maxWidth:'140px'}} value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
          <option value="">All Priorities</option>
          {['Low','Medium','High'].map(p => <option key={p}>{p}</option>)}
        </select>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="kanban-board">
          {COLUMNS.map(col => (
            <KanbanColumn
              key={col.id}
              column={col}
              tasks={getColumnTasks(col.id)}
              onEdit={(t) => { setEditTask(t); setShowTaskModal(true); }}
              onDelete={(id) => { if (window.confirm('Delete task?')) deleteTaskMutation.mutate(id); }}
              projectId={projectId}
            />
          ))}
        </div>
        <DragOverlay>
          {activeTask && <TaskCardOverlay task={activeTask} />}
        </DragOverlay>
      </DndContext>

      {showTaskModal && (
        <TaskModal
          task={editTask}
          projectId={projectId}
          members={members}
          onClose={() => setShowTaskModal(false)}
          onSaved={() => { setShowTaskModal(false); qc.invalidateQueries(['tasks', projectId]); }}
        />
      )}
    </div>
  );
}

function KanbanColumn({ column, tasks, onEdit, onDelete, projectId }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <div className={`kanban-column ${isOver ? 'column-over' : ''}`} ref={setNodeRef}>
      <div className="column-header">
        <div className="column-title-row">
          <div className="column-dot" style={{background: column.color}}></div>
          <span className="column-title">{column.label}</span>
          <span className="column-count">{tasks.length}</span>
        </div>
      </div>
      <div className="column-tasks">
        {tasks.map(task => (
          <DraggableTaskCard key={task.id} task={task} onEdit={onEdit} onDelete={onDelete} projectId={projectId} />
        ))}
        {tasks.length === 0 && (
          <div className="column-empty">Drop tasks here</div>
        )}
      </div>
    </div>
  );
}

function DraggableTaskCard({ task, onEdit, onDelete, projectId }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const style = transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : {};

  return (
    <div ref={setNodeRef} style={style} className={isDragging ? 'task-dragging' : ''}>
      <TaskCard task={task} onEdit={onEdit} onDelete={onDelete} dragHandleProps={{ ...attributes, ...listeners }} />
    </div>
  );
}

function TaskCardOverlay({ task }) {
  return <div className="task-card task-card-overlay"><TaskCardContent task={task} /></div>;
}

function TaskCard({ task, onEdit, onDelete, dragHandleProps }) {
  return (
    <div className="task-card">
      <div className="task-card-drag-handle" {...dragHandleProps}>⠿</div>
      <TaskCardContent task={task} onEdit={onEdit} onDelete={onDelete} />
    </div>
  );
}

function TaskCardContent({ task, onEdit, onDelete }) {
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'Done';

  return (
    <div className="task-card-body">
      <div className="task-card-header">
        <span className={`badge badge-${task.priority.toLowerCase()}`}>{task.priority}</span>
        {onEdit && (
          <div className="task-card-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => onEdit(task)}>✎</button>
            <button className="btn btn-ghost btn-sm" style={{color:'var(--danger)'}} onClick={() => onDelete(task.id)}>✕</button>
          </div>
        )}
      </div>
      <p className="task-card-title">{task.title}</p>
      {task.description && <p className="task-card-desc">{task.description}</p>}
      <div className="task-card-footer">
        {task.assigned_user_name && (
          <div className="task-assignee">
            <div className="avatar avatar-sm">{task.assigned_user_name.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
            <span>{task.assigned_user_name.split(' ')[0]}</span>
          </div>
        )}
        {task.due_date && (
          <span className={`task-due ${isOverdue ? 'overdue' : ''}`}>
            {isOverdue ? '⚠' : '◷'} {new Date(task.due_date).toLocaleDateString('en', {month:'short',day:'numeric'})}
          </span>
        )}
        {task.comment_count > 0 && <span className="task-comments">◎ {task.comment_count}</span>}
      </div>
    </div>
  );
}

function TaskModal({ task, projectId, members, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    assignedTo: task?.assigned_to || '',
    status: task?.status || 'To Do',
    priority: task?.priority || 'Medium',
    dueDate: task?.due_date ? task.due_date.split('T')[0] : '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Title required'); return; }
    setLoading(true);
    try {
      const payload = { ...form, assignedTo: form.assignedTo || null, dueDate: form.dueDate || null };
      if (task) {
        await api.put(`/projects/${projectId}/tasks/${task.id}`, payload);
        toast.success('Task updated');
      } else {
        await api.post(`/projects/${projectId}/tasks`, payload);
        toast.success('Task created');
      }
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save task');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{maxWidth:'560px'}}>
        <div className="modal-header">
          <h2 className="modal-title">{task ? 'Edit Task' : 'New Task'}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input className="form-input" value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="What needs to be done?" required />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-input" value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Add details..." />
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px'}}>
            <div className="form-group">
              <label className="form-label">Assign To</label>
              <select className="form-input" value={form.assignedTo} onChange={e => setForm({...form, assignedTo: e.target.value})}>
                <option value="">Unassigned</option>
                {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-input" value={form.status} onChange={e => setForm({...form, status: e.target.value})}>
                {['To Do','In Progress','Done'].map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Priority</label>
              <select className="form-input" value={form.priority} onChange={e => setForm({...form, priority: e.target.value})}>
                {['Low','Medium','High'].map(p => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Due Date</label>
              <input type="date" className="form-input" value={form.dueDate} onChange={e => setForm({...form, dueDate: e.target.value})} />
            </div>
          </div>
          <div style={{display:'flex',gap:'10px',justifyContent:'flex-end',marginTop:'8px'}}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <><span className="spinner"></span> Saving...</> : (task ? 'Update' : 'Create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
