import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/layout/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import HomePage from './pages/HomePage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ProjectsPage from './pages/ProjectsPage.jsx';
import ProjectDetailPage from './pages/ProjectDetailPage.jsx';
import KanbanPage from './pages/KanbanPage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import GoalsPage from './pages/GoalsPage.jsx';
import MyTasksPage from './pages/MyTasksPage.jsx';
import PerformancePage from './pages/PerformancePage.jsx';
import InboxPage from './pages/InboxPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import UsersPage from './pages/UsersPage.jsx';
import TodoPage from './pages/TodoPage.jsx';
import ThemePage from './pages/ThemePage.jsx';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};
const PublicRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Navigate to="/home" replace /> : children;
};
const AdminRoute = ({ children }) => {
  const { isAuthenticated, isAdmin, isManager } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin && !isManager) return <Navigate to="/home" replace />;
  return children;
};

export default function App() {
  return (
    <Routes>
      <Route path="/login"    element={<PublicRoute><LoginPage /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/home" replace />} />
        <Route path="home"               element={<HomePage />} />
        <Route path="inbox"              element={<InboxPage />} />
        <Route path="dashboard"          element={<DashboardPage />} />
        <Route path="my-tasks"           element={<MyTasksPage />} />
        <Route path="todos"              element={<TodoPage />} />
        <Route path="projects"           element={<ProjectsPage />} />
        <Route path="projects/:id"       element={<ProjectDetailPage />} />
        <Route path="projects/:id/board" element={<ProjectDetailPage />} />
        <Route path="projects/:id/chat"  element={<ChatPage />} />
        <Route path="calendar"           element={<CalendarPage />} />
        <Route path="goals"              element={<GoalsPage />} />
        <Route path="performance"        element={<PerformancePage />} />
        <Route path="profile"            element={<ProfilePage />} />
        <Route path="theme"              element={<ThemePage />} />
        <Route path="users"              element={<AdminRoute><UsersPage /></AdminRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
  );
}
