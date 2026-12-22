import React from 'react';
import { Link } from 'react-router-dom';

export const REPOSITORY = 'https://github.com/Sarthak-gupta04/oil-simulator';

export default function SiteFooter() {
  return <footer className="site-footer">
    <p><strong>Built by Sarthak Gupta</strong><span>React, Three.js, Python, scikit-learn, Keras</span></p>
    <nav aria-label="About this project"><Link to="/explain">How it works</Link><a href={REPOSITORY} target="_blank" rel="noreferrer">Source code</a><a href="https://github.com/Sarthak-gupta04" target="_blank" rel="noreferrer">GitHub profile</a></nav>
  </footer>;
}
