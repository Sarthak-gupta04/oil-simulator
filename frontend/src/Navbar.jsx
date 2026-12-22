import React from 'react';
import { NavLink } from 'react-router-dom';
import { Globe2 } from 'lucide-react';

const PAGES = [['/', 'Market'], ['/forecast', 'Forecast'], ['/shipping', 'Shipping'], ['/demand', 'Demand'], ['/explore', 'Map'], ['/explain', 'How it works'], ['/seabed-mining', 'Deep sea']];

export default function Navbar() {
  return <nav className="site-nav" aria-label="Main navigation">
    <NavLink className="brand" to="/"><Globe2 size={24} /> Oil Market Simulator</NavLink>
    <div className="nav-links">{PAGES.map(([path, name]) => <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => isActive ? 'active' : ''}>{name}</NavLink>)}</div>
  </nav>;
}
