import React, { Component, forwardRef, lazy, Suspense, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { prefersReducedMotion } from './motion';

const Globe = lazy(() => import('react-globe.gl'));
const SMALL_SCREEN = 760;

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

// If the graphics driver fails, only the globe is lost and not the whole page.
class GlobeBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * The shared 3D Earth. The page keeps scrolling when the pointer is over the
 * globe: zoom uses the buttons, and one-finger vertical swipes stay with the page.
 */
const EarthGlobe = forwardRef(function EarthGlobe({ heightFor, startView, spin = false, label, onReady, ...globeProps }, ref) {
  const box = useRef(null);
  const globe = useRef(null);
  const [width, setWidth] = useState(0);
  const [ready, setReady] = useState(false);
  const [webgl] = useState(supportsWebGL);

  useEffect(() => {
    const observer = new ResizeObserver(entries => setWidth(Math.round(entries[0].contentRect.width)));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const flyTo = useCallback((view, duration = 1200) => {
    globe.current?.pointOfView(view, prefersReducedMotion() ? 0 : duration);
  }, []);
  useImperativeHandle(ref, () => ({ flyTo }), [flyTo]);

  const zoom = factor => {
    const { altitude } = globe.current?.pointOfView() ?? { altitude: 2 };
    flyTo({ altitude: Math.min(4, Math.max(0.25, altitude * factor)) }, 350);
  };

  const handleReady = () => {
    // Ready can fire just before React attaches the ref, or after the visitor left.
    if (!globe.current) {
      if (box.current) requestAnimationFrame(handleReady);
      return;
    }
    const controls = globe.current.controls();
    controls.enableZoom = false;
    const renderer = globe.current.renderer();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.touchAction = 'pan-y';
    if (startView) globe.current.pointOfView(startView, 0);
    setReady(true);
    onReady?.();
  };

  useEffect(() => {
    if (!ready || !globe.current) return undefined;
    const controls = globe.current.controls();
    controls.autoRotate = spin && !prefersReducedMotion();
    controls.autoRotateSpeed = 0.35;
    const stop = () => { controls.autoRotate = false; };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [spin, ready]);

  const height = heightFor(width || 800);
  const texture = width && width < SMALL_SCREEN ? '/textures/earth-small.jpg' : '/textures/earth.jpg';
  const fallback = <div className="globe-fallback" style={{ height }}>The 3D globe needs WebGL, which this browser has turned off. Everything else on the page still works.</div>;

  return <div className="earth-globe" ref={box} style={{ minHeight: height }} role="group" aria-label={label}>
    {!webgl ? fallback : width > 0 && <GlobeBoundary fallback={fallback}>
      <Suspense fallback={<div className="globe-fallback" style={{ height }}>Loading Earth…</div>}>
        <Globe ref={globe} width={width} height={height} onGlobeReady={handleReady}
          globeImageUrl={texture} bumpImageUrl="/textures/earth-bump.jpg" backgroundColor="rgba(0,0,0,0)"
          pointsTransitionDuration={0} {...globeProps} />
      </Suspense>
    </GlobeBoundary>}
    {ready && <div className="globe-zoom">
      <button type="button" aria-label="Zoom in" onClick={() => zoom(0.7)}><Plus size={17} /></button>
      <button type="button" aria-label="Zoom out" onClick={() => zoom(1.4)}><Minus size={17} /></button>
    </div>}
  </div>;
});

export default EarthGlobe;
