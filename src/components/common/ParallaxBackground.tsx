import React, { useEffect, useRef } from 'react';
import {
  DEFAULT_PARALLAX_SETTINGS,
  ParallaxSettings,
} from '../../utils/portfolioStorage';

function clamp(num: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, num));
}

export function resolveParallaxSettings(
  input?: Partial<ParallaxSettings> | null
): ParallaxSettings {
  return {
    enabled: input?.enabled !== undefined ? Boolean(input.enabled) : DEFAULT_PARALLAX_SETTINGS.enabled,
    pointerStrength:
      typeof input?.pointerStrength === 'number' && Number.isFinite(input.pointerStrength)
        ? clamp(input.pointerStrength, 0, 2)
        : DEFAULT_PARALLAX_SETTINGS.pointerStrength,
    scrollStrength:
      typeof input?.scrollStrength === 'number' && Number.isFinite(input.scrollStrength)
        ? clamp(input.scrollStrength, 0, 2)
        : DEFAULT_PARALLAX_SETTINGS.scrollStrength,
    gridOpacity:
      typeof input?.gridOpacity === 'number' && Number.isFinite(input.gridOpacity)
        ? clamp(input.gridOpacity, 0, 0.6)
        : DEFAULT_PARALLAX_SETTINGS.gridOpacity,
    glowIntensity:
      typeof input?.glowIntensity === 'number' && Number.isFinite(input.glowIntensity)
        ? clamp(input.glowIntensity, 0, 2)
        : DEFAULT_PARALLAX_SETTINGS.glowIntensity,
    spotlightEnabled:
      input?.spotlightEnabled !== undefined
        ? Boolean(input.spotlightEnabled)
        : DEFAULT_PARALLAX_SETTINGS.spotlightEnabled,
    motesEnabled:
      input?.motesEnabled !== undefined
        ? Boolean(input.motesEnabled)
        : DEFAULT_PARALLAX_SETTINGS.motesEnabled,
    motesCount:
      typeof input?.motesCount === 'number' && Number.isFinite(input.motesCount)
        ? Math.round(clamp(input.motesCount, 0, 100))
        : DEFAULT_PARALLAX_SETTINGS.motesCount,
    smoothing:
      typeof input?.smoothing === 'number' && Number.isFinite(input.smoothing)
        ? clamp(input.smoothing, 0.02, 0.2)
        : DEFAULT_PARALLAX_SETTINGS.smoothing,
  };
}

function shortestAngleDelta(angle: number, reference: number): number {
  let delta = ((angle - reference + 540) % 360) - 180;
  if (delta < -180) delta += 360;
  return delta;
}

export function mapGyroToNormalized(
  beta: number,
  gamma: number,
  screenAngle: number,
  baseline: { beta: number; gamma: number }
): { nx: number; ny: number } {
  const relBeta = shortestAngleDelta(beta, baseline.beta);
  const relGamma = shortestAngleDelta(gamma, baseline.gamma);
  const normalizedAngle = ((screenAngle % 360) + 360) % 360;

  let rawX = relGamma;
  let rawY = relBeta;
  if (normalizedAngle === 90) {
    rawX = relBeta;
    rawY = -relGamma;
  } else if (normalizedAngle === 270) {
    rawX = -relBeta;
    rawY = relGamma;
  } else if (normalizedAngle === 180) {
    rawX = -relGamma;
    rawY = -relBeta;
  }

  const maxTiltDeg = 7;
  return {
    nx: clamp(rawX / maxTiltDeg, -1, 1),
    ny: clamp(rawY / maxTiltDeg, -1, 1),
  };
}

export function mapAccelToNormalized(
  ax: number,
  ay: number,
  screenAngle: number,
  baseline: { x: number; y: number }
): { nx: number; ny: number } {
  const dx = ax - baseline.x;
  const dy = ay - baseline.y;
  const normalizedAngle = ((screenAngle % 360) + 360) % 360;

  let rawX = -dx;
  let rawY = dy;
  if (normalizedAngle === 90) {
    rawX = dy;
    rawY = dx;
  } else if (normalizedAngle === 270) {
    rawX = -dy;
    rawY = -dx;
  } else if (normalizedAngle === 180) {
    rawX = dx;
    rawY = -dy;
  }

  const maxAccel = 1.2;
  return {
    nx: clamp(rawX / maxAccel, -1, 1),
    ny: clamp(rawY / maxAccel, -1, 1),
  };
}

interface ParallaxBackgroundProps {
  settings?: Partial<ParallaxSettings>;
}

const ParallaxBackgroundInner: React.FC<ParallaxBackgroundProps> = ({ settings }) => {
  const resolved = resolveParallaxSettings(settings);
  const settingsRef = useRef<ParallaxSettings>(resolved);
  settingsRef.current = resolved;

  const glowOneRef = useRef<HTMLDivElement>(null);
  const glowTwoRef = useRef<HTMLDivElement>(null);
  const glowCursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let hasPointer = false;

    const target = {
      nx: 0,
      ny: 0,
      px: width * 0.5,
      py: height * 0.45,
    };

    const current = {
      nx: 0,
      ny: 0,
      px: width * 0.5,
      py: height * 0.45,
    };

    const onResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
    };

    const onPointerMove = (e: PointerEvent) => {
      hasPointer = true;
      target.px = e.clientX;
      target.py = e.clientY;
      target.nx = (e.clientX / Math.max(width, 1)) * 2 - 1;
      target.ny = (e.clientY / Math.max(height, 1)) * 2 - 1;
    };

    const onPointerLeave = () => {
      target.nx = 0;
      target.ny = 0;
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);

    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;
    let isHidden = document.hidden;

    const tick = (ts: number) => {
      if (isHidden) {
        rafId = 0;
        return;
      }

      const dtMs = lastTs ? Math.min(ts - lastTs, 50) : 16.67;
      lastTs = ts;
      const dtScale = dtMs / 16.67;
      elapsed += dtMs * 0.001;

      const cfg = settingsRef.current;
      const active = cfg.enabled;
      const strength = active ? clamp(cfg.pointerStrength, 0.35, 2) : 0;
      const glowStrength = clamp(cfg.glowIntensity, 0, 1.5);
      const lerp = active ? clamp(Math.max(cfg.smoothing, 0.055) * dtScale, 0.04, 0.25) : 0.06;

      if (!active) {
        target.nx = 0;
        target.ny = 0;
      }

      current.nx += (target.nx - current.nx) * lerp;
      current.ny += (target.ny - current.ny) * lerp;
      current.px += (target.px - current.px) * lerp;
      current.py += (target.py - current.py) * lerp;

      // Subtle continuous idle breathing so the background stays gently alive even when mouse is still
      const driftX1 = active ? Math.sin(elapsed * 0.48) * width * 0.05 : 0;
      const driftY1 = active ? Math.cos(elapsed * 0.38) * height * 0.04 : 0;
      const driftX2 = active ? Math.cos(elapsed * 0.42) * width * 0.05 : 0;
      const driftY2 = active ? Math.sin(elapsed * 0.34) * height * 0.04 : 0;

      const travelX = width * 0.16 * strength;
      const travelY = height * 0.14 * strength;

      if (glowOneRef.current) {
        const x = driftX1 + current.nx * travelX;
        const y = driftY1 + current.ny * travelY;
        const scale = 1 + Math.sin(elapsed * 0.5) * 0.05;
        glowOneRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        glowOneRef.current.style.opacity = clamp(0.76 * glowStrength, 0, 0.95).toFixed(3);
      }

      if (glowTwoRef.current) {
        const x = driftX2 - current.nx * travelX * 0.9;
        const y = driftY2 - current.ny * travelY * 0.85;
        const scale = 1 + Math.cos(elapsed * 0.45) * 0.06;
        glowTwoRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        glowTwoRef.current.style.opacity = clamp(0.68 * glowStrength, 0, 0.9).toFixed(3);
      }

      if (glowCursorRef.current) {
        const cx = hasPointer ? current.px : width * 0.5 + Math.sin(elapsed * 0.4) * width * 0.06;
        const cy = hasPointer ? current.py : height * 0.44 + Math.cos(elapsed * 0.35) * height * 0.04;
        const pulse = 0.94 + Math.sin(elapsed * 0.7) * 0.08;
        glowCursorRef.current.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${pulse.toFixed(3)})`;
        glowCursorRef.current.style.opacity = active
          ? clamp((hasPointer ? 0.68 : 0.48) * glowStrength, 0, 0.88).toFixed(3)
          : '0';
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      isHidden = document.hidden;
      if (!isHidden && !rafId) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const glowStrength = clamp(resolved.glowIntensity, 0, 1.5);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#050505] print:hidden"
    >
      {/* Upper soft crimson ambient light — drifts gently & follows mouse */}
      <div
        ref={glowOneRef}
        className="absolute -top-[12vh] left-[4vw] w-[82vw] h-[68vh] rounded-full will-change-transform"
        style={{
          opacity: clamp(0.76 * glowStrength, 0, 0.95),
          background:
            'radial-gradient(ellipse closest-side, rgba(220,38,38,0.32) 0%, rgba(153,27,27,0.15) 46%, transparent 100%)',
        }}
      />

      {/* Lower soft ruby ambient light — drifts gently & counter-shifts with mouse for depth */}
      <div
        ref={glowTwoRef}
        className="absolute -bottom-[14vh] right-[2vw] w-[78vw] h-[64vh] rounded-full will-change-transform"
        style={{
          opacity: clamp(0.68 * glowStrength, 0, 0.9),
          background:
            'radial-gradient(ellipse closest-side, rgba(185,28,28,0.26) 0%, rgba(127,29,29,0.11) 48%, transparent 100%)',
        }}
      />

      {/* Smooth cursor-following soft red atmospheric wash */}
      <div
        ref={glowCursorRef}
        className="absolute top-0 left-0 w-[62vw] h-[62vw] max-w-[760px] max-h-[760px] min-w-[340px] min-h-[340px] rounded-full will-change-transform"
        style={{
          opacity: resolved.enabled ? clamp(0.55 * glowStrength, 0, 0.85) : 0,
          background:
            'radial-gradient(circle closest-side, rgba(220,38,38,0.24) 0%, rgba(153,27,27,0.10) 44%, transparent 100%)',
        }}
      />

      {/* Clean soft vignette framing */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, transparent 48%, rgba(0,0,0,0.44) 100%)',
        }}
      />
    </div>
  );
};

export const ParallaxBackground = React.memo(ParallaxBackgroundInner);
