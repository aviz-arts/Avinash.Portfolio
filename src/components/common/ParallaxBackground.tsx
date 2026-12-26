import React, { useEffect, useRef, useState } from 'react';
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

function mapGyroToNormalized(
  beta: number,
  gamma: number,
  screenAngle: number,
  baseline: { beta: number; gamma: number }
): { nx: number; ny: number } {
  const relBeta = beta - baseline.beta;
  const relGamma = gamma - baseline.gamma;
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

  const maxTiltDeg = 18;
  return {
    nx: clamp(rawX / maxTiltDeg, -1, 1),
    ny: clamp(rawY / maxTiltDeg, -1, 1),
  };
}

function getIosRequestPermission():
  | (() => Promise<'granted' | 'denied'>)
  | null {
  if (typeof window === 'undefined' || typeof window.DeviceOrientationEvent === 'undefined') {
    return null;
  }
  const doe = window.DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  return typeof doe?.requestPermission === 'function' ? doe.requestPermission.bind(doe) : null;
}

interface ParallaxBackgroundProps {
  settings?: Partial<ParallaxSettings>;
}

const ParallaxBackgroundInner: React.FC<ParallaxBackgroundProps> = ({ settings }) => {
  const resolved = resolveParallaxSettings(settings);
  const settingsRef = useRef<ParallaxSettings>(resolved);
  settingsRef.current = resolved;

  const gridLayerRef = useRef<HTMLDivElement>(null);
  const keyGlowLayerRef = useRef<HTMLDivElement>(null);
  const rimGlowLayerRef = useRef<HTMLDivElement>(null);
  const shaftLayerRef = useRef<HTMLDivElement>(null);
  const spotlightLayerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [needsGyroPrompt, setNeedsGyroPrompt] = useState(false);
  const requestGyroRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer =
      window.matchMedia('(hover: none) and (pointer: coarse)').matches ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && window.innerWidth < 1280);
    const hasOrientationApi = typeof window.DeviceOrientationEvent !== 'undefined';
    const iosRequestPermission = getIosRequestPermission();

    let width = window.innerWidth;
    let height = window.innerHeight;
    let isCompactViewport = width < 1024 || isCoarsePointer;
    let lastInputMode: 'pointer' | 'gyro' = isCoarsePointer ? 'gyro' : 'pointer';

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: true }) || null;

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      isCompactViewport = width < 1024 || isCoarsePointer;
      // Cap canvas DPR to 1 on all devices — soft ambient dust motes look identical with >2x less fill-rate
      const dpr = 1;
      if (canvas) {
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
    };

    resizeCanvas();

    const getEffectiveMoteCount = (cfg: ParallaxSettings) => {
      if (width < 768) return Math.min(26, Math.round(cfg.motesCount * 0.45));
      if (width < 1024 || isCoarsePointer) return Math.min(38, Math.round(cfg.motesCount * 0.65));
      return cfg.motesCount;
    };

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

    const gyroBaseline: { beta: number; gamma: number; initialized: boolean; samples: number } = {
      beta: 45,
      gamma: 0,
      initialized: false,
      samples: 0,
    };
    let screenAngle =
      (window.screen?.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation) ||
      0;

    const onOrientationChange = () => {
      screenAngle =
        (window.screen?.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation) ||
        0;
      gyroBaseline.initialized = false;
      gyroBaseline.samples = 0;
    };

    let primaryGyroReceived = false;
    const handleOrientationReading = (beta: number, gamma: number) => {
      if (prefersReducedMotion) return;
      lastInputMode = 'gyro';

      if (!gyroBaseline.initialized) {
        gyroBaseline.samples += 1;
        // Skip the very first potentially noisy reading, then lock onto the natural holding angle
        if (gyroBaseline.samples < 2) {
          gyroBaseline.beta = beta;
          gyroBaseline.gamma = gamma;
          return;
        }
        gyroBaseline.beta = (gyroBaseline.beta + beta) * 0.5;
        gyroBaseline.gamma = (gyroBaseline.gamma + gamma) * 0.5;
        gyroBaseline.initialized = true;
      } else {
        // Only apply ultra-gentle drift when near neutral (< 6 deg) so tilting stays visibly displaced
        const dBeta = beta - gyroBaseline.beta;
        const dGamma = gamma - gyroBaseline.gamma;
        if (Math.abs(dBeta) < 6 && Math.abs(dGamma) < 6) {
          gyroBaseline.beta += dBeta * 0.0015;
          gyroBaseline.gamma += dGamma * 0.0015;
        }
      }

      const mapped = mapGyroToNormalized(beta, gamma, screenAngle, gyroBaseline);
      target.nx = mapped.nx;
      target.ny = mapped.ny;
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
      primaryGyroReceived = true;
      handleOrientationReading(e.beta, e.gamma);
    };

    const onDeviceOrientationAbsolute = (e: Event) => {
      if (primaryGyroReceived) return;
      const oe = e as DeviceOrientationEvent;
      if (typeof oe.beta !== 'number' || typeof oe.gamma !== 'number') return;
      handleOrientationReading(oe.beta, oe.gamma);
    };

    let gyroAttached = false;
    const attachGyroListener = () => {
      if (gyroAttached || !hasOrientationApi || prefersReducedMotion) return;
      gyroAttached = true;
      setNeedsGyroPrompt(false);
      window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
      window.addEventListener('deviceorientationabsolute', onDeviceOrientationAbsolute, {
        passive: true,
      });
    };

    let permissionResolved = false;
    let requestInFlight = false;
    const removeIosPermissionListeners = () => {
      window.removeEventListener('click', requestIosGyroOnTap);
    };

    const requestIosGyroOnTap = () => {
      if (permissionResolved || requestInFlight || prefersReducedMotion || !iosRequestPermission) {
        return;
      }
      requestInFlight = true;
      iosRequestPermission()
        .then((res) => {
          requestInFlight = false;
          if (res === 'granted') {
            permissionResolved = true;
            removeIosPermissionListeners();
            attachGyroListener();
          } else if (res === 'denied') {
            permissionResolved = true;
            removeIosPermissionListeners();
            setNeedsGyroPrompt(false);
          }
        })
        .catch(() => {
          // Safari rejects if invoked outside a strict activation gesture — allow retry on explicit button tap
          requestInFlight = false;
        });
    };

    requestGyroRef.current = () => {
      requestIosGyroOnTap();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (prefersReducedMotion || e.pointerType !== 'mouse') return;
      lastInputMode = 'pointer';
      target.px = e.clientX;
      target.py = e.clientY;
      target.nx = (e.clientX / Math.max(width, 1)) * 2 - 1;
      target.ny = (e.clientY / Math.max(height, 1)) * 2 - 1;
    };

    const onPointerLeave = () => {
      if (lastInputMode !== 'pointer') return;
      target.nx = 0;
      target.ny = 0;
    };

    const onScroll = () => {
      target.scrollY = window.scrollY || 0;
    };

    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);

    if (hasOrientationApi && !prefersReducedMotion) {
      window.addEventListener('orientationchange', onOrientationChange, { passive: true });
      if (iosRequestPermission) {
        setNeedsGyroPrompt(true);
        window.addEventListener('click', requestIosGyroOnTap, { passive: true });
      } else {
        attachGyroListener();
      }
    }

    let rafId = 0;
    let time = 0;
    let lastFrameTs = 0;
    let isPageHidden = document.hidden;

    let lastTransformsKey = '';
    const applyTransforms = (cfg: ParallaxSettings) => {
      const gyroBoost = lastInputMode === 'gyro' ? 1.45 : 1;
      const pStr = cfg.enabled ? cfg.pointerStrength * gyroBoost : 0;
      const sStr = cfg.enabled ? cfg.scrollStrength : 0;
      const scrollNorm = Math.min(current.scrollY, 2400) * sStr;

      const gx = (current.nx * -22 * pStr).toFixed(1);
      const gy = (current.ny * -18 * pStr - ((scrollNorm * 0.08) % 64)).toFixed(1);
      const kx = (current.nx * -42 * pStr).toFixed(1);
      const ky = (current.ny * -32 * pStr - scrollNorm * 0.14).toFixed(1);
      const rx = (current.nx * 48 * pStr).toFixed(1);
      const ry = (current.ny * 36 * pStr - scrollNorm * 0.09).toFixed(1);
      const sx = (current.nx * -28 * pStr).toFixed(1);
      const sy = (current.ny * -16 * pStr - scrollNorm * 0.11).toFixed(1);
      const rot = (-18 + current.nx * 3.2 * pStr).toFixed(1);
      const px = (current.px - 280).toFixed(0);
      const py = (current.py - 280).toFixed(0);
      const nextKey = `${gx},${gy},${kx},${ky},${rx},${ry},${sx},${sy},${rot},${px},${py},${cfg.gridOpacity},${cfg.glowIntensity},${cfg.enabled},${cfg.spotlightEnabled},${lastInputMode}`;
      if (nextKey === lastTransformsKey) return;
      lastTransformsKey = nextKey;

      if (gridLayerRef.current) {
        gridLayerRef.current.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
        gridLayerRef.current.style.opacity = cfg.gridOpacity.toFixed(3);
      }

      if (keyGlowLayerRef.current) {
        keyGlowLayerRef.current.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
        keyGlowLayerRef.current.style.opacity = clamp(cfg.glowIntensity, 0, 2).toFixed(3);
      }

      if (rimGlowLayerRef.current) {
        rimGlowLayerRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
        rimGlowLayerRef.current.style.opacity = clamp(cfg.glowIntensity, 0, 2).toFixed(3);
      }

      if (shaftLayerRef.current) {
        shaftLayerRef.current.style.transform = `translate3d(${sx}px, ${sy}px, 0) rotate(${rot}deg)`;
        shaftLayerRef.current.style.opacity = clamp(0.42 * cfg.glowIntensity, 0, 1).toFixed(3);
      }

      if (spotlightLayerRef.current && lastInputMode === 'pointer') {
        spotlightLayerRef.current.style.transform = `translate3d(${px}px, ${py}px, 0)`;
        spotlightLayerRef.current.style.opacity =
          cfg.enabled && cfg.spotlightEnabled ? clamp(cfg.glowIntensity, 0, 1.5).toFixed(3) : '0';
      } else if (spotlightLayerRef.current) {
        spotlightLayerRef.current.style.opacity = '0';
      }
    };

    const drawMotes = (cfg: ParallaxSettings, dtScale: number) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      if (!cfg.motesEnabled || cfg.motesCount <= 0) return;

      const desiredCount = getEffectiveMoteCount(cfg);
      if (desiredCount !== activeMoteCount) {
        activeMoteCount = desiredCount;
        motes = createDustMotes(activeMoteCount, width, height);
      }

      const gyroBoost = lastInputMode === 'gyro' ? 1.45 : 1;
      const pStr = cfg.enabled ? cfg.pointerStrength * gyroBoost : 0;
      const sStr = cfg.enabled ? cfg.scrollStrength : 0;

      for (const m of motes) {
        if (!prefersReducedMotion && cfg.enabled) {
          m.x += m.driftX * dtScale;
          m.y += m.driftY * dtScale;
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

        if (!isCompactViewport && m.depth > 0.78) {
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

    const tick = (ts: number) => {
      if (isPageHidden) {
        rafId = 0;
        return;
      }

      const dtMs = lastFrameTs ? Math.min(ts - lastFrameTs, 50) : 16.67;
      lastFrameTs = ts;
      const dtScale = dtMs / 16.67;
      time += dtScale;

      const cfg = settingsRef.current;

      if (!prefersReducedMotion && cfg.enabled) {
        const lerp = clamp(cfg.smoothing * dtScale, 0.02, 0.35);
        current.nx += (target.nx - current.nx) * lerp;
        current.ny += (target.ny - current.ny) * lerp;
        if (lastInputMode === 'pointer') {
          const pLerp = clamp(lerp * 1.25, 0.03, 0.38);
          current.px += (target.px - current.px) * pLerp;
          current.py += (target.py - current.py) * pLerp;
        }
        current.scrollY += (target.scrollY - current.scrollY) * clamp(lerp * 1.5, 0.05, 0.4);
      } else {
        current.nx *= 0.9;
        current.ny *= 0.9;
      }

      applyTransforms(cfg);
      drawMotes(cfg, dtScale);

      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      isPageHidden = document.hidden;
      if (!isPageHidden && !prefersReducedMotion && !rafId) {
        lastFrameTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    applyTransforms(settingsRef.current);
    drawMotes(settingsRef.current, 1);

    if (!prefersReducedMotion && !isPageHidden) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('orientationchange', onOrientationChange);
      removeIosPermissionListeners();
      if (gyroAttached) {
        window.removeEventListener('deviceorientation', onDeviceOrientation);
        window.removeEventListener('deviceorientationabsolute', onDeviceOrientationAbsolute);
      }
      requestGyroRef.current = null;
    };
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#050505] print:hidden"
      >
        {/* Plane 1: Static Radial Mask Wrapper + GPU-Translated Architectural Grid */}
        <div
          className="absolute inset-0 pointer-events-none overflow-hidden"
          style={{
            maskImage:
              'radial-gradient(ellipse 84% 74% at 50% 42%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.4) 60%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 84% 74% at 50% 42%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.4) 60%, transparent 100%)',
          }}
        >
          <div
            ref={gridLayerRef}
            className="absolute -inset-24"
            style={{
              willChange: 'transform',
              opacity: resolved.gridOpacity,
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.085) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.085) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
            }}
          />
        </div>

        {/* Plane 2: Diagonal Volumetric Light Shaft (pure soft gradient, zero blur pass) */}
        <div
          ref={shaftLayerRef}
          className="absolute -top-40 left-1/2 -ml-[260px] md:-ml-[420px] w-[520px] md:w-[840px] h-[140vh]"
          style={{
            willChange: 'transform',
            opacity: 0.42 * resolved.glowIntensity,
            background:
              'radial-gradient(ellipse 46% 62% at 50% 34%, rgba(239,68,68,0.20) 0%, rgba(239,68,68,0.08) 40%, rgba(255,255,255,0.02) 64%, transparent 82%)',
          }}
        />

        {/* Plane 3: Primary Crimson Key-Light Bloom (pure radial gradient, zero blur pass) */}
        <div
          ref={keyGlowLayerRef}
          className="absolute -top-24 -left-12 md:-top-32 md:left-[8%] w-[440px] h-[380px] md:w-[780px] md:h-[600px] rounded-full"
          style={{
            willChange: 'transform',
            opacity: resolved.glowIntensity,
            background:
              'radial-gradient(circle, rgba(220,38,38,0.22) 0%, rgba(220,38,38,0.09) 34%, rgba(153,27,27,0.03) 56%, transparent 74%)',
          }}
        />

        {/* Plane 4: Opposing Cool Rim-Light Bloom (pure radial gradient, zero blur pass) */}
        <div
          ref={rimGlowLayerRef}
          className="absolute bottom-[-8%] -right-12 md:bottom-[-12%] md:right-[2%] w-[460px] h-[400px] md:w-[820px] md:h-[660px] rounded-full"
          style={{
            willChange: 'transform',
            opacity: resolved.glowIntensity,
            background:
              'radial-gradient(circle, rgba(161,161,170,0.16) 0%, rgba(239,68,68,0.07) 36%, rgba(63,63,70,0.025) 56%, transparent 74%)',
          }}
        />

        {/* Plane 5: Interactive Pointer Spotlight Wash (desktop mouse only) */}
        <div
          ref={spotlightLayerRef}
          className="hidden lg:block absolute top-0 left-0 w-[560px] h-[560px] rounded-full"
          style={{
            willChange: 'transform',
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

      {/* Explicit one-tap activation pill shown strictly on iOS 13+ Safari until motion permission is resolved */}
      {needsGyroPrompt && resolved.enabled && (
        <div className="fixed bottom-4 left-4 z-40 flex items-center gap-1.5 print:hidden">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              requestGyroRef.current?.();
            }}
            className="px-3 py-1.5 rounded-full bg-zinc-950/95 border border-red-500/45 text-[11px] font-mono text-zinc-200 hover:text-white shadow-lg cursor-pointer"
          >
            Enable Tilt Parallax
          </button>
          <button
            type="button"
            onClick={() => setNeedsGyroPrompt(false)}
            aria-label="Dismiss tilt prompt"
            className="w-6 h-6 rounded-full bg-zinc-950/95 border border-zinc-800 text-[11px] font-mono text-zinc-500 hover:text-zinc-200 flex items-center justify-center cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
};

export const ParallaxBackground = React.memo(ParallaxBackgroundInner);
