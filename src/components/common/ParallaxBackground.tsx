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
      depthRoll < 0.42
        ? 0.25 + Math.random() * 0.2
        : depthRoll < 0.78
        ? 0.52 + Math.random() * 0.22
        : 0.8 + Math.random() * 0.3;
    const hueRoll = Math.random();
    const hue: DustMote['hue'] =
      hueRoll < 0.38 ? 'crimson' : hueRoll < 0.8 ? 'neutral' : 'warm';
    motes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 1.8 + depth * 3.1,
      depth,
      driftX: (Math.random() - 0.5) * 0.16 * depth,
      driftY: -(0.08 + Math.random() * 0.16) * depth,
      alpha: 0.42 + depth * 0.45,
      hue,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return motes;
}

function createBokehSprite(innerRgba: string, midRgba: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const sprite = document.createElement('canvas');
  sprite.width = 48;
  sprite.height = 48;
  const sctx = sprite.getContext('2d');
  if (!sctx) return null;
  const grad = sctx.createRadialGradient(24, 24, 1, 24, 24, 24);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.32, midRgba);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 48, 48);
  return sprite;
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

export function mapGyroToNormalized(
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

  const maxTiltDeg = 10;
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

  // ~1.8 m/s^2 corresponds to roughly a 10-degree wrist tilt on the gravity vector
  const maxAccel = 1.8;
  return {
    nx: clamp(rawX / maxAccel, -1, 1),
    ny: clamp(rawY / maxAccel, -1, 1),
  };
}

function getIosOrientationPermission(): (() => Promise<'granted' | 'denied'>) | null {
  if (typeof window === 'undefined' || typeof window.DeviceOrientationEvent === 'undefined') {
    return null;
  }
  const doe = window.DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  return typeof doe?.requestPermission === 'function' ? doe.requestPermission.bind(doe) : null;
}

function getIosMotionPermission(): (() => Promise<'granted' | 'denied'>) | null {
  if (typeof window === 'undefined' || typeof window.DeviceMotionEvent === 'undefined') {
    return null;
  }
  const dme = window.DeviceMotionEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  return typeof dme?.requestPermission === 'function' ? dme.requestPermission.bind(dme) : null;
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  const modern = window.screen?.orientation?.angle;
  if (typeof modern === 'number' && Number.isFinite(modern)) return modern;
  const legacy = (window as unknown as { orientation?: number }).orientation;
  return typeof legacy === 'number' && Number.isFinite(legacy) ? legacy : 0;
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

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
    const isMobileOrTabletUa =
      /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle|PlayBook|BB10/i.test(ua);
    const isIpadDesktopMode = maxTouch > 1 && /Macintosh/i.test(ua);
    const isCoarsePointer = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    const isHybridTablet =
      maxTouch > 0 && window.innerWidth <= 1366 && !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const isNonDesktop = isMobileOrTabletUa || isIpadDesktopMode || isCoarsePointer || isHybridTablet;

    const hasOrientationApi = typeof window.DeviceOrientationEvent !== 'undefined';
    const hasMotionApi = typeof window.DeviceMotionEvent !== 'undefined';
    const iosOrientationPermission = getIosOrientationPermission();
    const iosMotionPermission = getIosMotionPermission();
    const hasTouchCapability = isNonDesktop || maxTouch > 0;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let isCompactViewport = width < 1024 || isNonDesktop;
    let lastInputMode: 'pointer' | 'gyro' = isNonDesktop ? 'gyro' : 'pointer';

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: true }) || null;
    const bokehSprites = {
      crimson: createBokehSprite('rgba(248,113,113,1)', 'rgba(220,38,38,0.52)'),
      neutral: createBokehSprite('rgba(255,255,255,0.96)', 'rgba(180,180,190,0.4)'),
      warm: createBokehSprite('rgba(255,237,213,0.98)', 'rgba(239,68,68,0.38)'),
    };

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      isCompactViewport = width < 1024 || isNonDesktop;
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
      if (width < 768) return Math.min(44, Math.max(28, Math.round(cfg.motesCount * 0.92)));
      if (width < 1024 || isNonDesktop) return Math.min(54, Math.round(cfg.motesCount));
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

    const gyroBaseline = { beta: 45, gamma: 0, initialized: false, samples: 0 };
    const accelBaseline = { x: 0, y: 0, initialized: false, samples: 0 };

    let screenAngle = getScreenOrientationAngle();

    const onOrientationChange = () => {
      screenAngle = getScreenOrientationAngle();
      gyroBaseline.initialized = false;
      gyroBaseline.samples = 0;
      accelBaseline.initialized = false;
      accelBaseline.samples = 0;
    };

    let gyroHasRealMovement = false;
    let primaryGyroMoved = false;

    const handleOrientationReading = (beta: number, gamma: number, isPrimary: boolean) => {
      if (!hasTouchCapability) return;
      // Ignore dummy (0, 0) readings emitted before hardware sensors wake up
      if (beta === 0 && gamma === 0 && !gyroBaseline.initialized) return;

      if (!gyroBaseline.initialized) {
        gyroBaseline.samples += 1;
        if (gyroBaseline.samples < 2) {
          gyroBaseline.beta = beta;
          gyroBaseline.gamma = gamma;
          return;
        }
        gyroBaseline.beta = (gyroBaseline.beta + beta) * 0.5;
        gyroBaseline.gamma = (gyroBaseline.gamma + gamma) * 0.5;
        gyroBaseline.initialized = true;
        return;
      }

      const deltaBeta = Math.abs(beta - gyroBaseline.beta);
      const deltaGamma = Math.abs(gamma - gyroBaseline.gamma);
      // Only lock out accelerometer fallback once orientation genuinely reports changing tilt angles
      if (deltaBeta > 0.25 || deltaGamma > 0.25) {
        gyroHasRealMovement = true;
        if (isPrimary) primaryGyroMoved = true;
      } else if (!gyroHasRealMovement) {
        return;
      }

      lastInputMode = 'gyro';
      const mapped = mapGyroToNormalized(beta, gamma, screenAngle, gyroBaseline);
      target.nx = mapped.nx;
      target.ny = mapped.ny;
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
      if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
      handleOrientationReading(e.beta, e.gamma, true);
    };

    const onDeviceOrientationAbsolute = (e: Event) => {
      if (primaryGyroMoved) return;
      const oe = e as DeviceOrientationEvent;
      if (typeof oe.beta !== 'number' || typeof oe.gamma !== 'number') return;
      if (!Number.isFinite(oe.beta) || !Number.isFinite(oe.gamma)) return;
      handleOrientationReading(oe.beta, oe.gamma, false);
    };

    // Universal accelerometer fallback — active until orientation proves real movement
    const onDeviceMotion = (e: DeviceMotionEvent) => {
      if (!hasTouchCapability || gyroHasRealMovement) return;
      const acc = e.accelerationIncludingGravity;
      if (!acc || typeof acc.x !== 'number' || typeof acc.y !== 'number') return;
      if (!Number.isFinite(acc.x) || !Number.isFinite(acc.y)) return;

      if (!accelBaseline.initialized) {
        accelBaseline.samples += 1;
        if (accelBaseline.samples < 2) {
          accelBaseline.x = acc.x;
          accelBaseline.y = acc.y;
          return;
        }
        accelBaseline.x = (accelBaseline.x + acc.x) * 0.5;
        accelBaseline.y = (accelBaseline.y + acc.y) * 0.5;
        accelBaseline.initialized = true;
        return;
      }

      const mapped = mapAccelToNormalized(acc.x, acc.y, screenAngle, accelBaseline);
      if (Math.abs(mapped.nx) > 0.03 || Math.abs(mapped.ny) > 0.03) {
        lastInputMode = 'gyro';
      }
      target.nx = mapped.nx;
      target.ny = mapped.ny;
    };

    let gyroAttached = false;
    const attachSensorListeners = (forceRebind = false) => {
      if (!hasTouchCapability) return;
      if (gyroAttached && !forceRebind) return;
      if (gyroAttached) {
        window.removeEventListener('deviceorientation', onDeviceOrientation);
        window.removeEventListener('deviceorientationabsolute', onDeviceOrientationAbsolute);
        window.removeEventListener('devicemotion', onDeviceMotion);
      }
      gyroAttached = true;
      if (hasOrientationApi) {
        window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
        window.addEventListener('deviceorientationabsolute', onDeviceOrientationAbsolute, {
          passive: true,
        });
      }
      if (hasMotionApi) {
        window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
      }
    };

    let permissionResolved = false;
    let requestInFlight = false;
    const removeIosPermissionListeners = () => {
      window.removeEventListener('click', requestIosPermissionOnGesture, true);
      window.removeEventListener('pointerup', requestIosPermissionOnGesture, true);
    };

    // WebKit requires a single sequential requestPermission() call inside a direct user gesture
    const requestIosPermissionOnGesture = () => {
      if (!hasTouchCapability || permissionResolved || requestInFlight) return;

      const primaryReq = iosOrientationPermission || iosMotionPermission;
      if (!primaryReq) {
        permissionResolved = true;
        removeIosPermissionListeners();
        attachSensorListeners();
        return;
      }

      requestInFlight = true;
      let reqPromise: Promise<'granted' | 'denied'>;
      try {
        reqPromise = primaryReq();
      } catch {
        requestInFlight = false;
        return;
      }

      Promise.resolve(reqPromise)
        .then((res) => {
          if (res === 'granted') {
            permissionResolved = true;
            requestInFlight = false;
            removeIosPermissionListeners();
            attachSensorListeners(true);
            return;
          }
          // Try motion permission sequentially only if orientation wasn't granted and motion exists
          if (iosOrientationPermission && iosMotionPermission) {
            return iosMotionPermission().then((motionRes) => {
              requestInFlight = false;
              permissionResolved = true;
              removeIosPermissionListeners();
              if (motionRes === 'granted') {
                attachSensorListeners(true);
              }
            });
          }
          requestInFlight = false;
          permissionResolved = true;
          removeIosPermissionListeners();
        })
        .catch(() => {
          // Gesture rejected by browser activation check — keep listener active for the next direct tap
          requestInFlight = false;
        });
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isNonDesktop || prefersReducedMotion || e.pointerType !== 'mouse') return;
      lastInputMode = 'pointer';
      target.px = e.clientX;
      target.py = e.clientY;
      target.nx = (e.clientX / Math.max(width, 1)) * 2 - 1;
      target.ny = (e.clientY / Math.max(height, 1)) * 2 - 1;
    };

    const onPointerLeave = () => {
      if (isNonDesktop || lastInputMode !== 'pointer') return;
      target.nx = 0;
      target.ny = 0;
    };

    const onScroll = () => {
      target.scrollY = window.scrollY || 0;
    };

    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    if (hasTouchCapability) {
      window.addEventListener('orientationchange', onOrientationChange, { passive: true });
      // Always attach sensor listeners right away (works instantly on Android/Firefox/WebViews)
      attachSensorListeners();
      if (iosOrientationPermission || iosMotionPermission) {
        // Silently trigger native OS motion permission on the user's first tap (no extra button)
        window.addEventListener('click', requestIosPermissionOnGesture, {
          capture: true,
          passive: true,
        });
        window.addEventListener('pointerup', requestIosPermissionOnGesture, {
          capture: true,
          passive: true,
        });
      }
    }
    if (!isNonDesktop) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      document.addEventListener('mouseleave', onPointerLeave);
    }

    let rafId = 0;
    let time = 0;
    let lastFrameTs = 0;
    let isPageHidden = document.hidden;

    let lastTransformsKey = '';
    const applyTransforms = (cfg: ParallaxSettings) => {
      const gyroBoost =
        lastInputMode === 'gyro' ? (prefersReducedMotion ? 1.0 : 2.8) : 1.15;
      const pStr = cfg.enabled ? cfg.pointerStrength * gyroBoost : 0;
      const sStr = cfg.enabled ? cfg.scrollStrength : 0;
      const scrollNorm = Math.min(current.scrollY, 2400) * sStr;

      const gx = (current.nx * -34 * pStr).toFixed(1);
      const gy = (current.ny * -28 * pStr - ((scrollNorm * 0.08) % 64)).toFixed(1);
      const kx = (current.nx * -72 * pStr).toFixed(1);
      const ky = (current.ny * -58 * pStr - scrollNorm * 0.14).toFixed(1);
      const rx = (current.nx * 78 * pStr).toFixed(1);
      const ry = (current.ny * 62 * pStr - scrollNorm * 0.09).toFixed(1);
      const sx = (current.nx * -62 * pStr).toFixed(1);
      const sy = (current.ny * -38 * pStr - scrollNorm * 0.11).toFixed(1);
      const rot = (-18 + current.nx * 7.2 * pStr).toFixed(1);
      const px = (current.px - 280).toFixed(0);
      const py = (current.py - 280).toFixed(0);
      const nextKey = `${gx},${gy},${kx},${ky},${rx},${ry},${sx},${sy},${rot},${px},${py},${cfg.gridOpacity},${cfg.glowIntensity},${cfg.enabled},${cfg.spotlightEnabled},${lastInputMode}`;
      if (nextKey === lastTransformsKey) return;
      lastTransformsKey = nextKey;

      if (gridLayerRef.current) {
        gridLayerRef.current.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
        gridLayerRef.current.style.opacity = clamp(cfg.gridOpacity * 0.85, 0, 0.5).toFixed(3);
      }

      if (keyGlowLayerRef.current) {
        keyGlowLayerRef.current.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
        keyGlowLayerRef.current.style.opacity = clamp(cfg.glowIntensity * 1.2, 0, 1).toFixed(3);
      }

      if (rimGlowLayerRef.current) {
        rimGlowLayerRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
        rimGlowLayerRef.current.style.opacity = clamp(cfg.glowIntensity * 1.2, 0, 1).toFixed(3);
      }

      if (shaftLayerRef.current) {
        shaftLayerRef.current.style.transform = `translate3d(${sx}px, ${sy}px, 0) rotate(${rot}deg)`;
        shaftLayerRef.current.style.opacity = clamp(0.85 * cfg.glowIntensity, 0, 1).toFixed(3);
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

      const gyroBoost =
        lastInputMode === 'gyro' ? (prefersReducedMotion ? 1.0 : 2.8) : 1.15;
      const pStr = cfg.enabled ? cfg.pointerStrength * gyroBoost : 0;
      const sStr = cfg.enabled ? cfg.scrollStrength : 0;
      const glowScale = clamp(0.65 + cfg.glowIntensity * 0.6, 0.4, 1.5);

      for (const m of motes) {
        if (!prefersReducedMotion && cfg.enabled) {
          m.x += m.driftX * dtScale;
          m.y += m.driftY * dtScale;
        }

        m.x = wrapCoord(m.x, width, 40);
        m.y = wrapCoord(m.y, height, 40);

        const px = wrapCoord(m.x + current.nx * -78 * m.depth * pStr, width, 48);
        const py = wrapCoord(
          m.y + current.ny * -62 * m.depth * pStr - current.scrollY * 0.24 * m.depth * sStr,
          height,
          48
        );

        const twinkle =
          prefersReducedMotion || !cfg.enabled
            ? 1
            : 0.78 + Math.sin(time * 0.02 + m.phase) * 0.22;
        const alpha = Math.min(1, m.alpha * twinkle * glowScale);
        const sprite = bokehSprites[m.hue];

        if (sprite && m.depth > (isCompactViewport ? 0.32 : 0.36)) {
          const drawSize = m.size * (m.depth > 0.75 ? 9.0 : 6.2);
          ctx.globalAlpha = Math.min(1, alpha * (m.depth > 0.75 ? 0.95 : 0.78));
          ctx.drawImage(sprite, px - drawSize * 0.5, py - drawSize * 0.5, drawSize, drawSize);
          ctx.globalAlpha = 1;
        } else {
          if (m.hue === 'crimson') {
            ctx.fillStyle = `rgba(248, 113, 113, ${alpha.toFixed(3)})`;
          } else if (m.hue === 'warm') {
            ctx.fillStyle = `rgba(255, 224, 210, ${(alpha * 0.9).toFixed(3)})`;
          } else {
            ctx.fillStyle = `rgba(244, 244, 245, ${(alpha * 0.88).toFixed(3)})`;
          }
          ctx.beginPath();
          ctx.arc(px, py, m.size, 0, Math.PI * 2);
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

      if (cfg.enabled) {
        const baseLerp = lastInputMode === 'gyro' ? cfg.smoothing * 2.8 : cfg.smoothing;
        const lerp = clamp(baseLerp * dtScale, lastInputMode === 'gyro' ? 0.14 : 0.02, 0.42);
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
      if (!isPageHidden && (!prefersReducedMotion || isNonDesktop) && !rafId) {
        lastFrameTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    applyTransforms(settingsRef.current);
    drawMotes(settingsRef.current, 1);

    if ((!prefersReducedMotion || isNonDesktop) && !isPageHidden) {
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
        window.removeEventListener('devicemotion', onDeviceMotion);
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#050505] print:hidden"
    >
      {/* Plane 1: Static Radial Mask Wrapper + GPU-Translated Architectural Grid */}
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        style={{
          maskImage:
            'radial-gradient(ellipse 80% 70% at 50% 42%, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.34) 56%, transparent 94%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 42%, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.34) 56%, transparent 94%)',
        }}
      >
        <div
          ref={gridLayerRef}
          className="absolute -inset-28"
          style={{
            willChange: 'transform',
            opacity: resolved.gridOpacity,
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
          }}
        />
      </div>

      {/* Plane 2: Diagonal Volumetric Light Shaft (closest-side ellipse, zero box clipping) */}
      <div
        ref={shaftLayerRef}
        className="absolute -top-40 left-1/2 -ml-[280px] md:-ml-[440px] w-[560px] md:w-[880px] h-[145vh]"
        style={{
          willChange: 'transform',
          opacity: clamp(0.85 * resolved.glowIntensity, 0, 1),
          background:
            'radial-gradient(ellipse closest-side at 50% 42%, rgba(239,68,68,0.38) 0%, rgba(239,68,68,0.16) 46%, rgba(255,255,255,0.05) 72%, transparent 100%)',
        }}
      />

      {/* Plane 3: Primary Crimson Key-Light Bloom (closest-side circle, zero box clipping) */}
      <div
        ref={keyGlowLayerRef}
        className="absolute -top-24 -left-16 md:-top-32 md:left-[6%] w-[520px] h-[520px] md:w-[800px] md:h-[800px] rounded-full"
        style={{
          willChange: 'transform',
          opacity: clamp(resolved.glowIntensity * 1.2, 0, 1),
          background:
            'radial-gradient(circle closest-side, rgba(239,68,68,0.44) 0%, rgba(220,38,38,0.20) 44%, rgba(153,27,27,0.06) 72%, transparent 100%)',
        }}
      />

      {/* Plane 4: Opposing Cool Rim-Light Bloom (closest-side circle, zero box clipping) */}
      <div
        ref={rimGlowLayerRef}
        className="absolute bottom-[-8%] -right-16 md:bottom-[-12%] md:right-[0%] w-[520px] h-[520px] md:w-[820px] md:h-[820px] rounded-full"
        style={{
          willChange: 'transform',
          opacity: clamp(resolved.glowIntensity * 1.2, 0, 1),
          background:
            'radial-gradient(circle closest-side, rgba(228,228,231,0.30) 0%, rgba(239,68,68,0.15) 46%, rgba(63,63,70,0.04) 74%, transparent 100%)',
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
            'radial-gradient(circle, rgba(239,68,68,0.12) 0%, rgba(255,255,255,0.035) 38%, transparent 68%)',
        }}
      />

      {/* Plane 6: Multi-Depth Drifting Volumetric Dust Motes Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-100" />

      {/* Subtle Vignette Framing */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, transparent 42%, rgba(0,0,0,0.34) 100%)',
        }}
      />
    </div>
  );
};

export const ParallaxBackground = React.memo(ParallaxBackgroundInner);
