import React from 'react';
import { NavLink } from 'react-router-dom';
import { Globe2 } from 'lucide-react';

export default function Navbar() {
  return <nav className="site-nav" aria-label="Main navigation">
    <NavLink className="brand" to="/"><Globe2 size={24}/> Oil Market Simulator</NavLink>
    <div className="nav-links">
      <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>Market</NavLink>
      <NavLink to="/seabed-mining" className={({ isActive }) => isActive ? 'active' : ''}>Deep-sea mining</NavLink>
      <NavLink to="/demand" className={({ isActive }) => isActive ? 'active' : ''}>Future demand</NavLink>
      <NavLink to="/shipping" className={({ isActive }) => isActive ? 'active' : ''}>Shipping</NavLink>
      <NavLink to="/explain" className={({ isActive }) => isActive ? 'active' : ''}>How it works</NavLink>
    </div>
  </nav>;
}
