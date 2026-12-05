import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/UserLogin';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import MemberDashboard from './pages/MemberDashboard';
import FinanceDashboard from './pages/FinanceDashboard';
import LeaderDashboard from './pages/LeaderDashboard';

// Safely decode JWT payload (handles base64url) with localStorage fallback
const getEffectiveClearance = (token) => {
  const storageRole = localStorage.getItem('userClearance') || localStorage.getItem('clearance');
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    return payload.clearance || payload.role || storageRole || 'Member';
  } catch (err) {
    return storageRole || null;
  }
};

// Route Guard: Strictly restricts access to the Admin Dashboard
const AdminRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  if (!token) return <Navigate to="/login" replace />;

  const clearance = getEffectiveClearance(token);
  if (!clearance) return <Navigate to="/login" replace />;

  if (clearance !== 'Admin') {
    if (clearance === 'Finance') {
      return <Navigate to="/finance-dashboard" replace />;
    }
    if (clearance === 'Leader') {
      return <Navigate to="/leader-dashboard" replace />;
    }
    return <Navigate to="/member-dashboard" replace />;
  }

  return children;
};

// Route Guard: Allows access to Admin and Finance roles
const FinanceRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  if (!token) return <Navigate to="/login" replace />;

  const clearance = getEffectiveClearance(token);
  if (!clearance) return <Navigate to="/login" replace />;

  if (clearance !== 'Admin' && clearance !== 'Finance') {
    if (clearance === 'Leader') {
      return <Navigate to="/leader-dashboard" replace />;
    }
    return <Navigate to="/member-dashboard" replace />;
  }

  return children;
};

// Route Guard: Allows access to Admin and Leader roles
const LeaderRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  if (!token) return <Navigate to="/login" replace />;

  const clearance = getEffectiveClearance(token);
  if (!clearance) return <Navigate to="/login" replace />;

  if (clearance !== 'Admin' && clearance !== 'Leader') {
    if (clearance === 'Finance') {
      return <Navigate to="/finance-dashboard" replace />;
    }
    return <Navigate to="/member-dashboard" replace />;
  }

  return children;
};

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Protected Admin Dashboard */}
        <Route
          path="/dashboard"
          element={
            <AdminRoute>
              <Dashboard />
            </AdminRoute>
          }
        />

        {/* Protected Finance Dashboard (Accessible by Admin and Finance roles) */}
        <Route
          path="/finance-dashboard"
          element={
            <FinanceRoute>
              <FinanceDashboard />
            </FinanceRoute>
          }
        />

        {/* Protected Leader Dashboard (Accessible by Admin and Leader roles) */}
        <Route
          path="/leader-dashboard"
          element={
            <LeaderRoute>
              <LeaderDashboard />
            </LeaderRoute>
          }
        />

        <Route path="/member-dashboard" element={<MemberDashboard />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}