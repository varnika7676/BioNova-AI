import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Register from './pages/Register';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import DrugDiscovery from './pages/DrugDiscovery';
import MutationAnalysis from './pages/MutationAnalysis';
import TherapyPrediction from './pages/TherapyPrediction';
import ADMETAnalysis from './pages/ADMETAnalysis';
import CRISPRSafety from './pages/CRISPRSafety';
import CellGeneTherapy from './pages/CellGeneTherapy';
import AIAssistant from './pages/AIAssistant';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />

      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/drug-discovery" element={<ProtectedRoute><DrugDiscovery /></ProtectedRoute>} />
      <Route path="/mutation-analysis" element={<ProtectedRoute><MutationAnalysis /></ProtectedRoute>} />
      <Route path="/therapy-prediction" element={<ProtectedRoute><TherapyPrediction /></ProtectedRoute>} />
      <Route path="/admet" element={<ProtectedRoute><ADMETAnalysis /></ProtectedRoute>} />
      <Route path="/crispr-safety" element={<ProtectedRoute><CRISPRSafety /></ProtectedRoute>} />
      <Route path="/cell-gene-therapy" element={<ProtectedRoute><CellGeneTherapy /></ProtectedRoute>} />
      <Route path="/assistant" element={<ProtectedRoute><AIAssistant /></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
