import React, { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import NotFound from './NotFound';
import SiteFooter from './SiteFooter';
import './lab.css';

const Dashboard = lazy(() => import('./Dashboard'));
const Forecast = lazy(() => import('./Forecast'));
const ShippingDisruptions = lazy(() => import('./ShippingDisruptions'));
const DemandTransition = lazy(() => import('./DemandTransition'));
const MapExplorer = lazy(() => import('./MapExplorer'));
const Presentation = lazy(() => import('./Presentation'));
const Deepwater = lazy(() => import('./Deepwater'));

const TITLES = {
  '/': 'What really moves the price of oil?',
  '/forecast': 'Forecast',
  '/shipping': 'Close a shipping route',
  '/demand': 'Future demand',
  '/explore': 'Map',
  '/explain': 'How it works',
  '/seabed-mining': 'Deep sea',
};

function PageChange() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    document.title = `${TITLES[pathname] ?? 'Page not found'} · Oil Market Simulator`;
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return <div className="app-shell">
    <PageChange />
    <Navbar />
    <Suspense fallback={<main className="route-fallback">Loading page…</main>}><Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/forecast" element={<Forecast />} />
      <Route path="/shipping" element={<ShippingDisruptions />} />
      <Route path="/demand" element={<DemandTransition />} />
      <Route path="/explore" element={<MapExplorer />} />
      <Route path="/explain" element={<Presentation />} />
      <Route path="/seabed-mining" element={<Deepwater />} />
      <Route path="/deepwater" element={<Navigate to="/seabed-mining" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes></Suspense>
    <SiteFooter />
  </div>;
}
