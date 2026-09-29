import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Dashboard from './Dashboard';
import Presentation from './Presentation';
import Navbar from './Navbar';

function App() {
  return (
    <div className="app-shell">
      <Navbar />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/explain" element={<Presentation />} />
        </Routes>
    </div>
  );
}

export default App;
