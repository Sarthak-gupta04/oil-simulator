import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './Navbar';
const Dashboard = lazy(() => import('./Dashboard'));
const Presentation = lazy(() => import('./Presentation'));
const Deepwater = lazy(() => import('./Deepwater'));
const DemandTransition = lazy(() => import('./DemandTransition'));
const ShippingDisruptions = lazy(() => import('./ShippingDisruptions'));

function App() {
  return (
    <div className="app-shell">
      <Navbar />
        <Suspense fallback={<main className="route-fallback">Loading page…</main>}><Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/deepwater" element={<Navigate to="/seabed-mining" replace />} />
          <Route path="/seabed-mining" element={<Deepwater />} />
          <Route path="/demand" element={<DemandTransition />} />
          <Route path="/shipping" element={<ShippingDisruptions />} />
          <Route path="/explain" element={<Presentation />} />
        </Routes></Suspense>
    </div>
  );
}

export default App;
