import React, { useEffect, useRef } from 'react';
import {
  DEFAULT_PARALLAX_SETTINGS,
  ParallaxSettings,
} from '../../utils/portfolioStorage';

interface DustMote {
  x: number;
  y: number;
  size: number;
  depth: number; // 0.25 (far) to 1.0 (near)
  driftX: number;
  driftY: number;
  alpha: number;
  hue: 'crimson' | 'neutral' | 'warm';
  phase: number;
}

function createDustMotes(count: number, width: number, height: number): DustMote[] {
  const motes: DustMote[] = [];
  for (let i = 0; i < count; i++) {
    const depthRoll = Math.random();
    const depth =
      depthRoll < 0.45
        ? 0.25 + Math.random() * 0.2
        : depthRoll < 0.8
        ? 0.5 + Math.random() * 0.22
        : 0.78 + Math.random() * 0.28;
    const hueRoll = Math.random();
    const hue: DustMote['hue'] =
      hueRoll < 0.32 ? 'crimson' : hueRoll < 0.82 ? 'neutral' : 'warm';
    motes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 0.9 + depth * 1.9,
      depth,
      driftX: (Math.random() - 0.5) * 0.14 * depth,
      driftY: -(0.06 + Math.random() * 0.14) * depth,
      alpha: 0.12 + depth * 0.24,
      hue,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return motes;
}

function wrapCoord(value: number, span: number, pad: number = 40): number {
  const total = span + pad * 2;
  let shifted = (value + pad) % total;
  if (shifted < 0) shifted += total;
  return shifted - pad;
}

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

interface ParallaxBackgroundProps {
  settings?: Partial<ParallaxSettings>;
}

export const ParallaxBackground: React.FC<ParallaxBackgroundProps> = ({ settings }) => {
  const resolved = resolveParallaxSettings(settings);
  const settingsRef = useRef<ParallaxSettings>(resolved);
  settingsRef.current = resolved;

  const gridLayerRef = useRef<HTMLDivElement>(null);
  const keyGlowLayerRef = useRef<HTMLDivElement>(null);
  const rimGlowLayerRef = useRef<HTMLDivElement>(null);
  const shaftLayerRef = useRef<HTMLDivElement>(null);
  const spotlightLayerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') || null;

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
    };

    resizeCanvas();

    const getEffectiveMoteCount = (cfg: ParallaxSettings) =>
      width < 768 ? Math.round(cfg.motesCount * 0.58) : cfg.motesCount;

    let activeMoteCount = getEffectiveMoteCount(settingsRef.current);
    let motes = createDustMotes(activeMoteCount, width, height);

    const target = {
      nx: 0,
      ny: 0,
      px: width * 0.5,
      py: height * 0.35,
      scrollY: window.scrollY || 0,
    };

    const current = {
      nx: 0,
      ny: 0,
      px: width * 0.5,
      py: height * 0.35,
      scrollY: window.scrollY || 0,
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isTouchDevice || prefersReducedMotion) return;
      target.px = e.clientX;
      target.py = e.clientY;
      target.nx = (e.clientX / Math.max(width, 1)) * 2 - 1;
      target.ny = (e.clientY / Math.max(height, 1)) * 2 - 1;
    };

    const onPointerLeave = () => {
      target.nx = 0;
      target.ny = 0;
    };

    const onScroll = () => {
      target.scrollY = window.scrollY || 0;
    };

    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);

    let rafId = 0;
    let time = 0;

    const applyTransforms = (cfg: ParallaxSettings) => {
      const pStr = cfg.enabled ? cfg.pointerStrength : 0;
      const sStr = cfg.enabled ? cfg.scrollStrength : 0;
      const scrollNorm = Math.min(current.scrollY, 2400) * sStr;

      if (gridLayerRef.current) {
        const gx = current.nx * -16 * pStr;
        const gy = current.ny * -14 * pStr - ((scrollNorm * 0.08) % 64);
        gridLayerRef.current.style.transform = `translate3d(${gx.toFixed(2)}px, ${gy.toFixed(2)}px, 0)`;
        gridLayerRef.current.style.opacity = cfg.gridOpacity.toFixed(3);
      }

      if (keyGlowLayerRef.current) {
        const kx = current.nx * -34 * pStr;
        const ky = current.ny * -24 * pStr - scrollNorm * 0.14;
        keyGlowLayerRef.current.style.transform = `translate3d(${kx.toFixed(2)}px, ${ky.toFixed(2)}px, 0) scale(${(
          1 + Math.abs(current.nx) * 0.04 * pStr
        ).toFixed(3)})`;
        keyGlowLayerRef.current.style.opacity = clamp(cfg.glowIntensity, 0, 2).toFixed(3);
      }

      if (rimGlowLayerRef.current) {
        const rx = current.nx * 40 * pStr;
        const ry = current.ny * 28 * pStr - scrollNorm * 0.09;
        rimGlowLayerRef.current.style.transform = `translate3d(${rx.toFixed(2)}px, ${ry.toFixed(2)}px, 0)`;
        rimGlowLayerRef.current.style.opacity = clamp(cfg.glowIntensity, 0, 2).toFixed(3);
      }

      if (shaftLayerRef.current) {
        const sx = current.nx * -22 * pStr;
        const sy = current.ny * -12 * pStr - scrollNorm * 0.11;
        const rot = -18 + current.nx * 2.2 * pStr;
        shaftLayerRef.current.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;
        shaftLayerRef.current.style.opacity = clamp(0.35 * cfg.glowIntensity, 0, 1).toFixed(3);
      }

      if (spotlightLayerRef.current) {
        spotlightLayerRef.current.style.transform = `translate3d(${(
          current.px - 280
        ).toFixed(1)}px, ${(current.py - 280).toFixed(1)}px, 0)`;
        spotlightLayerRef.current.style.opacity =
          cfg.enabled && cfg.spotlightEnabled ? clamp(cfg.glowIntensity, 0, 1.5).toFixed(3) : '0';
      }
    };

    const drawMotes = (cfg: ParallaxSettings) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      if (!cfg.motesEnabled || cfg.motesCount <= 0) return;

      const desiredCount = getEffectiveMoteCount(cfg);
      if (desiredCount !== activeMoteCount) {
        activeMoteCount = desiredCount;
        motes = createDustMotes(activeMoteCount, width, height);
      }

      const pStr = cfg.enabled ? cfg.pointerStrength : 0;
      const sStr = cfg.enabled ? cfg.scrollStrength : 0;

      for (const m of motes) {
        if (!prefersReducedMotion && cfg.enabled) {
          m.x += m.driftX;
          m.y += m.driftY;
        }

        m.x = wrapCoord(m.x, width, 40);
        m.y = wrapCoord(m.y, height, 40);

        const px = wrapCoord(m.x + current.nx * -52 * m.depth * pStr, width, 48);
        const py = wrapCoord(
          m.y + current.ny * -38 * m.depth * pStr - current.scrollY * 0.24 * m.depth * sStr,
          height,
          48
        );

        const twinkle =
          prefersReducedMotion || !cfg.enabled
            ? 1
            : 0.72 + Math.sin(time * 0.018 + m.phase) * 0.28;
        const alpha = m.alpha * twinkle * clamp(0.4 + cfg.glowIntensity * 0.6, 0.25, 1.4);

        if (m.hue === 'crimson') {
          ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(1, alpha).toFixed(3)})`;
        } else if (m.hue === 'warm') {
          ctx.fillStyle = `rgba(255, 224, 210, ${Math.min(1, alpha * 0.85).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(212, 212, 216, ${Math.min(1, alpha * 0.75).toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(px, py, m.size, 0, Math.PI * 2);
        ctx.fill();

        if (m.depth > 0.78) {
          ctx.fillStyle =
            m.hue === 'crimson'
              ? `rgba(239, 68, 68, ${Math.min(1, alpha * 0.18).toFixed(3)})`
              : `rgba(244, 244, 245, ${Math.min(1, alpha * 0.11).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, m.size * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = () => {
      time += 1;
      const cfg = settingsRef.current;

      if (!prefersReducedMotion && cfg.enabled) {
        const lerp = clamp(cfg.smoothing, 0.02, 0.2);
        current.nx += (target.nx - current.nx) * lerp;
        current.ny += (target.ny - current.ny) * lerp;
        current.px += (target.px - current.px) * clamp(lerp * 1.25, 0.03, 0.28);
        current.py += (target.py - current.py) * clamp(lerp * 1.25, 0.03, 0.28);
        current.scrollY += (target.scrollY - current.scrollY) * clamp(lerp * 1.5, 0.05, 0.3);
      } else {
        current.nx *= 0.9;
        current.ny *= 0.9;
      }

      applyTransforms(cfg);
      drawMotes(cfg);

      rafId = window.requestAnimationFrame(tick);
    };

    applyTransforms(settingsRef.current);
    drawMotes(settingsRef.current);

    if (!prefersReducedMotion) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mouseleave', onPointerLeave);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#050505] print:hidden"
    >
      {/* Plane 1: Architectural Viewport Grid */}
      <div
        ref={gridLayerRef}
        className="absolute -inset-20"
        style={{
          willChange: 'transform, opacity',
          opacity: resolved.gridOpacity,
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage:
            'radial-gradient(ellipse 80% 70% at 50% 40%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 58%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 40%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 58%, transparent 100%)',
        }}
      />

      {/* Plane 2: Diagonal Volumetric Light Shaft */}
      <div
        ref={shaftLayerRef}
        className="absolute -top-40 left-1/2 -ml-[380px] w-[760px] h-[140vh]"
        style={{
          willChange: 'transform, opacity',
          opacity: 0.35 * resolved.glowIntensity,
          background:
            'linear-gradient(180deg, rgba(239,68,68,0.16) 0%, rgba(239,68,68,0.06) 36%, rgba(255,255,255,0.02) 65%, transparent 100%)',
          filter: 'blur(68px)',
        }}
      />

      {/* Plane 3: Primary Crimson Key-Light Bloom */}
      <div
        ref={keyGlowLayerRef}
        className="absolute -top-24 left-[18%] w-[640px] h-[460px] rounded-full"
        style={{
          willChange: 'transform, opacity',
          opacity: resolved.glowIntensity,
          background:
            'radial-gradient(circle, rgba(220,38,38,0.18) 0%, rgba(220,38,38,0.07) 42%, transparent 72%)',
          filter: 'blur(90px)',
        }}
      />

      {/* Plane 4: Opposing Cool Rim-Light Bloom */}
      <div
        ref={rimGlowLayerRef}
        className="absolute bottom-[-8%] right-[8%] w-[680px] h-[520px] rounded-full"
        style={{
          willChange: 'transform, opacity',
          opacity: resolved.glowIntensity,
          background:
            'radial-gradient(circle, rgba(161,161,170,0.14) 0%, rgba(239,68,68,0.06) 48%, transparent 74%)',
          filter: 'blur(110px)',
        }}
      />

      {/* Plane 5: Interactive Pointer Spotlight Wash */}
      <div
        ref={spotlightLayerRef}
        className="hidden md:block absolute top-0 left-0 w-[560px] h-[560px] rounded-full transition-opacity duration-300"
        style={{
          willChange: 'transform, opacity',
          opacity: resolved.enabled && resolved.spotlightEnabled ? resolved.glowIntensity : 0,
          background:
            'radial-gradient(circle, rgba(239,68,68,0.095) 0%, rgba(255,255,255,0.025) 38%, transparent 68%)',
        }}
      />

      {/* Plane 6: Multi-Depth Drifting Volumetric Dust Motes Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-95" />

      {/* Subtle Vignette Framing */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, transparent 35%, rgba(0,0,0,0.52) 100%)',
        }}
      />
    </div>
  );
};
