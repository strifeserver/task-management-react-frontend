import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Navbar } from './components/Navbar';
import { useAuth } from './context/AuthContext';

// Lazy load pages for Code Splitting
const Login = React.lazy(() => import('./pages/Login').then(m => ({ default: m.Login })));
const Dashboard = React.lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })));
const TaskList = React.lazy(() => import('./pages/Tasks/TaskList').then(m => ({ default: m.TaskList })));
const TaskDetail = React.lazy(() => import('./pages/Tasks/TaskDetail').then(m => ({ default: m.TaskDetail })));
const Teams = React.lazy(() => import('./pages/Teams/Teams').then(m => ({ default: m.Teams })));
const Users = React.lazy(() => import('./pages/Users/Users').then(m => ({ default: m.Users })));
const Analytics = React.lazy(() => import('./pages/Analytics').then(m => ({ default: m.Analytics })));
const Settings = React.lazy(() => import('./pages/Settings/Settings').then(m => ({ default: m.Settings })));
const ApiLogViewer = React.lazy(() => import('./pages/ApiLogViewer').then(m => ({ default: m.ApiLogViewer })));
const CronManager = React.lazy(() => import('./pages/CronManager').then(m => ({ default: m.CronManager })));
const DebugMonitoring = React.lazy(() => import('./pages/DebugMonitoring').then(m => ({ default: m.DebugMonitoring })));
const EmailTemplates = React.lazy(() => import('./pages/EmailTemplates/EmailTemplates').then(m => ({ default: m.EmailTemplates })));
const EmailOutbox = React.lazy(() => import('./pages/EmailOutbox/EmailOutbox').then(m => ({ default: m.EmailOutbox })));
const AccessLevels = React.lazy(() => import('./pages/AccessLevels/AccessLevels').then(m => ({ default: m.AccessLevels })));
const MyAccount = React.lazy(() => import('./pages/MyAccount').then(m => ({ default: m.MyAccount })));
const Documentation = React.lazy(() => import('./pages/Documentation').then(m => ({ default: m.Documentation })));

// Loading Fallback Component
const PageLoader = () => (
  <div className="flex justify-center items-center h-screen bg-surface">
    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
  </div>
);

// Redirect to the correct home page based on role
const RoleBasedRedirect = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/dashboard" replace />;
  if (user.role === 'manager') return <Navigate to="/analytics" replace />;
  return <Navigate to="/tasks" replace />;
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<PageLoader />}>
          <Routes>
          {/* Public Auth Portals */}
          <Route path="/login" element={<Login />} />

          {/* Secure Workspace Shell */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Navbar />
              </ProtectedRoute>
            }
          >
            <Route index element={<RoleBasedRedirect />} />
            <Route
              path="dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route path="tasks" element={<TaskList />} />
            <Route path="tasks/:id" element={<TaskDetail />} />
            <Route path="my-account" element={<MyAccount />} />
            
            {/* Managers & Admins */}
            <Route
              path="teams"
              element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <Teams />
                </ProtectedRoute>
              }
            />
            
            {/* Admins Only */}
            <Route
              path="users"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Users />
                </ProtectedRoute>
              }
            />
            <Route
              path="analytics"
              element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <Analytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="api-logs"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ApiLogViewer />
                </ProtectedRoute>
              }
            />
            <Route
              path="cron-manager"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <CronManager />
                </ProtectedRoute>
              }
            />
            <Route
              path="documentation"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Documentation />
                </ProtectedRoute>
              }
            />
            <Route
              path="debug-monitoring"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <DebugMonitoring />
                </ProtectedRoute>
              }
            />

            <Route
              path="email-templates"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <EmailTemplates />
                </ProtectedRoute>
              }
            />

            <Route
              path="email-outbox"
              element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <EmailOutbox />
                </ProtectedRoute>
              }
            />

            <Route
              path="access-levels"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AccessLevels />
                </ProtectedRoute>
              }
            />

            <Route
              path="settings"
              element={
                <ProtectedRoute permissionModule="Settings">
                  <Settings />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Catch All */}
          <Route path="*" element={<RoleBasedRedirect />} />
        </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
