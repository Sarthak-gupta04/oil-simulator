import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return <main className="not-found"><p className="eyebrow">PAGE NOT FOUND</p><h1>This well is dry</h1><p>There is no page at this address.</p><Link className="story-primary" to="/">Back to the market</Link></main>;
}
