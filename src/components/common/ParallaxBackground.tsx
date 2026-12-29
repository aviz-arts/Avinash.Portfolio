import React, { useEffect, useRef, useState } from 'react';
import { Compass, X } from 'lucide-react';
import {
  DEFAULT_PARALLAX_SETTINGS,
  ParallaxSettings,
} from '../../utils/portfolioStorage';

interface DustMote {
  x: number;
  y: number;
  size: number;
  depth: number; // 0.35 (far) to 1.28 (near)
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
      depthRoll < 0.35
        ? 0.35 + Math.random() * 0.25
        : depthRoll < 0.72
        ? 0.65 + Math.random() * 0.28
        : 0.96 + Math.random() * 0.32;
    const hueRoll = Math.random();
    const hue: DustMote['hue'] =
      hueRoll < 0.42 ? 'crimson' : hueRoll < 0.84 ? 'neutral' : 'warm';
    motes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 1.0 + depth * 1.15,
      depth,
      driftX: (Math.random() - 0.5) * 0.3 * depth,
      driftY: -(0.32 + Math.random() * 0.42) * depth,
      alpha: 0.28 + depth * 0.28,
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

  // ~1.2 m/s^2 corresponds to roughly a 7-degree wrist tilt on the gravity vector
  const maxAccel = 1.2;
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

interface GenericSensorLike {
  x?: number | null;
  y?: number | null;
  quaternion?: number[] | null;
  addEventListener: (event: string, cb: () => void) => void;
  start: () => void;
  stop: () => void;
}
type GenericSensorCtor = new (opts?: { frequency?: number }) => GenericSensorLike;

interface ParallaxBackgroundProps {
  settings?: Partial<ParallaxSettings>;
}

const ParallaxBackgroundInner: React.FC<ParallaxBackgroundProps> = ({ settings }) => {
  const resolved = resolveParallaxSettings(settings);
  const settingsRef = useRef<ParallaxSettings>(resolved);
  settingsRef.current = resolved;

  const keyGlowLayerRef = useRef<HTMLDivElement>(null);
  const rimGlowLayerRef = useRef<HTMLDivElement>(null);
  const shaftLayerRef = useRef<HTMLDivElement>(null);
  const secondaryShaftLayerRef = useRef<HTMLDivElement>(null);
  const horizonBandRef = useRef<HTMLDivElement>(null);
  const gridLayerRef = useRef<HTMLDivElement>(null);
  const tiltHaloRef = useRef<HTMLDivElement>(null);
  const spotlightLayerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const manualEnableRef = useRef<(() => void) | null>(null);
  const [showIosMotionPrompt, setShowIosMotionPrompt] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
    const isMobileOrTabletUa =
      /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle|PlayBook|BB10|CrOS/i.test(ua);
    const isIpadDesktopMode = maxTouch > 1 && /Macintosh/i.test(ua);
    const isCoarsePointer = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    const isHybridTablet =
      maxTouch > 0 &&
      window.innerWidth <= 1366 &&
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const isNonDesktop = isMobileOrTabletUa || isIpadDesktopMode || isCoarsePointer || isHybridTablet;

    const hasOrientationApi = typeof window.DeviceOrientationEvent !== 'undefined';
    const hasMotionApi = typeof window.DeviceMotionEvent !== 'undefined';
    const iosOrientationPermission = getIosOrientationPermission();
    const iosMotionPermission = getIosMotionPermission();
    const hasTouchCapability = isNonDesktop || maxTouch > 0;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let lastInputMode: 'pointer' | 'gyro' | 'touch' = hasTouchCapability ? 'gyro' : 'pointer';
    let sensorDetected = false;
    let lastDeviceOrientTs = 0;
    let lastDeviceOrientAbsTs = 0;
    let lastGenericOrientTs = 0;
    let lastGenericAccelTs = 0;
    let lastMotionTs = 0;

    const needsIosPrompt = Boolean(hasTouchCapability && (iosOrientationPermission || iosMotionPermission));
    if (needsIosPrompt) {
      setShowIosMotionPrompt(true);
    }

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: true }) || null;

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
      if (width < 768) return Math.min(20, Math.round(cfg.motesCount * 0.65));
      if (width < 1024 || isNonDesktop) return Math.min(28, Math.round(cfg.motesCount * 0.8));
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

    // Independent baselines per sensor source so APIs never fight over different coordinate frames
    const deviceOrientBaseline = { beta: 45, gamma: 0, initialized: false };
    const deviceOrientAbsBaseline = { beta: 45, gamma: 0, initialized: false };
    const genericOrientBaseline = { beta: 45, gamma: 0, initialized: false };
    const accelBaseline = { x: 0, y: 0, initialized: false };
    const genericAccelBaseline = { x: 0, y: 0, initialized: false };
    let screenAngle = getScreenOrientationAngle();

    const resetBaselines = () => {
      screenAngle = getScreenOrientationAngle();
      deviceOrientBaseline.initialized = false;
      deviceOrientAbsBaseline.initialized = false;
      genericOrientBaseline.initialized = false;
      accelBaseline.initialized = false;
      genericAccelBaseline.initialized = false;
    };

    const onOrientationChange = () => {
      resetBaselines();
    };

    const applyGyroTarget = (
      beta: number,
      gamma: number,
      baseline: { beta: number; gamma: number; initialized: boolean }
    ) => {
      if (!hasTouchCapability) return;
      if (beta === 0 && gamma === 0 && !baseline.initialized) {
        return;
      }

      if (!sensorDetected) {
        sensorDetected = true;
        setShowIosMotionPrompt(false);
      }
      lastInputMode = 'gyro';

      if (!baseline.initialized) {
        baseline.beta = beta;
        baseline.gamma = gamma;
        baseline.initialized = true;
        return;
      }

      const mapped = mapGyroToNormalized(beta, gamma, screenAngle, baseline);
      target.nx = mapped.nx;
      target.ny = mapped.ny;
    };

    const applyAccelTarget = (
      ax: number,
      ay: number,
      baseline: { x: number; y: number; initialized: boolean }
    ) => {
      if (!hasTouchCapability) return;
      if (!sensorDetected) {
        sensorDetected = true;
        setShowIosMotionPrompt(false);
      }
      lastInputMode = 'gyro';

      if (!baseline.initialized) {
        baseline.x = ax;
        baseline.y = ay;
        baseline.initialized = true;
        return;
      }

      const mapped = mapAccelToNormalized(ax, ay, screenAngle, baseline);
      target.nx = mapped.nx;
      target.ny = mapped.ny;
    };

    const hasActiveOrientSource = (now: number) =>
      now - lastDeviceOrientTs < 1200 ||
      now - lastDeviceOrientAbsTs < 1200 ||
      now - lastGenericOrientTs < 1200;

    // Priority 1: standard deviceorientation
    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
      if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
      if (e.beta === 0 && e.gamma === 0 && !deviceOrientBaseline.initialized) {
        return;
      }
      lastDeviceOrientTs = Date.now();
      applyGyroTarget(e.beta, e.gamma, deviceOrientBaseline);
    };

    // Priority 2: deviceorientationabsolute
    const onDeviceOrientationAbsolute = (e: Event) => {
      const now = Date.now();
      if (now - lastDeviceOrientTs < 1200) return;
      const oe = e as DeviceOrientationEvent;
      if (typeof oe.beta !== 'number' || typeof oe.gamma !== 'number') return;
      if (!Number.isFinite(oe.beta) || !Number.isFinite(oe.gamma)) return;
      if (oe.beta === 0 && oe.gamma === 0 && !deviceOrientAbsBaseline.initialized) {
        return;
      }
      lastDeviceOrientAbsTs = now;
      applyGyroTarget(oe.beta, oe.gamma, deviceOrientAbsBaseline);
    };

    // Priority 4: devicemotion (accelerometer fallback for devices without gyroscope)
    const onDeviceMotion = (e: DeviceMotionEvent) => {
      const now = Date.now();
      if (hasActiveOrientSource(now) || now - lastGenericAccelTs < 1200) return;
      const acc = e.accelerationIncludingGravity;
      if (!acc || typeof acc.x !== 'number' || typeof acc.y !== 'number') return;
      if (!Number.isFinite(acc.x) || !Number.isFinite(acc.y)) return;
      lastMotionTs = now;
      applyAccelTarget(acc.x, acc.y, accelBaseline);
    };

    // Automatic Generic Sensor API support for Android Chrome, Samsung Internet, Edge, Brave
    let activeGenericSensors: GenericSensorLike[] = [];

    const stopGenericSensors = () => {
      for (const sensor of activeGenericSensors) {
        try {
          sensor.stop();
        } catch {
          // Ignore stop errors
        }
      }
      activeGenericSensors = [];
    };

    const startGenericSensors = () => {
      if (!hasTouchCapability) return;
      stopGenericSensors();
      const win = window as unknown as {
        GravitySensor?: GenericSensorCtor;
        Accelerometer?: GenericSensorCtor;
        RelativeOrientationSensor?: GenericSensorCtor;
      };

      const tryStartAccel = (Ctor?: GenericSensorCtor) => {
        if (!Ctor) return false;
        try {
          const sensor = new Ctor({ frequency: 60 });
          sensor.addEventListener('reading', () => {
            const now = Date.now();
            if (typeof sensor.x !== 'number' || typeof sensor.y !== 'number') return;
            if (!Number.isFinite(sensor.x) || !Number.isFinite(sensor.y)) return;
            if (hasActiveOrientSource(now)) return;
            lastGenericAccelTs = now;
            applyAccelTarget(sensor.x, sensor.y, genericAccelBaseline);
          });
          sensor.addEventListener('error', () => {
            // Silently ignore when sensor hardware is absent or blocked
          });
          sensor.start();
          activeGenericSensors.push(sensor);
          return true;
        } catch {
          return false;
        }
      };

      // Priority 3: RelativeOrientationSensor (when deviceorientation* is absent)
      if (win.RelativeOrientationSensor) {
        try {
          const orient = new win.RelativeOrientationSensor({ frequency: 60 });
          orient.addEventListener('reading', () => {
            const now = Date.now();
            if (now - lastDeviceOrientTs < 1200 || now - lastDeviceOrientAbsTs < 1200) return;
            const q = orient.quaternion;
            if (!q || q.length < 4) return;
            const [qx, qy, qz, qw] = q;
            const sinp = 2 * (qw * qx + qy * qz);
            const cosp = 1 - 2 * (qx * qx + qy * qy);
            const beta = (Math.atan2(sinp, cosp) * 180) / Math.PI;
            const sinr = clamp(2 * (qw * qy - qz * qx), -1, 1);
            const gamma = (Math.asin(sinr) * 180) / Math.PI;
            if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;
            lastGenericOrientTs = now;
            applyGyroTarget(beta, gamma, genericOrientBaseline);
          });
          orient.addEventListener('error', () => {
            // Silently ignore when sensor hardware is absent or blocked
          });
          orient.start();
          activeGenericSensors.push(orient);
        } catch {
          // Silently ignore when sensor hardware is absent or blocked
        }
      }

      if (!tryStartAccel(win.GravitySensor)) {
        tryStartAccel(win.Accelerometer);
      }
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
      startGenericSensors();
    };

    // Silent gesture permission hook for iOS/iPadOS Safari 13+
    // Only remove listeners once permission is explicitly granted or denied on a real click/tap (never on scroll swipes).
    let permissionResolved = false;
    let requestInFlight = false;
    let touchStartPos: { x: number; y: number } | null = null;

    const removeIosPermissionListeners = () => {
      window.removeEventListener('click', onIosClickPermission, true);
      window.removeEventListener('touchstart', onIosTouchStart, true);
      window.removeEventListener('touchend', onIosTouchEndPermission, true);
    };

    const tryRequestIosPermission = (isExplicitClick: boolean) => {
      if (!hasTouchCapability || permissionResolved || requestInFlight) return;
      const primaryReq = iosOrientationPermission || iosMotionPermission;
      if (!primaryReq) {
        permissionResolved = true;
        removeIosPermissionListeners();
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
            setShowIosMotionPrompt(false);
            removeIosPermissionListeners();
            resetBaselines();
            attachSensorListeners(true);
            return;
          }
          if (iosOrientationPermission && iosMotionPermission) {
            return iosMotionPermission().then((motionRes) => {
              requestInFlight = false;
              if (motionRes === 'granted') {
                permissionResolved = true;
                setShowIosMotionPrompt(false);
                removeIosPermissionListeners();
                resetBaselines();
                attachSensorListeners(true);
              } else if (isExplicitClick) {
                permissionResolved = true;
                setShowIosMotionPrompt(false);
                removeIosPermissionListeners();
              }
            });
          }
          requestInFlight = false;
          if (isExplicitClick) {
            permissionResolved = true;
            setShowIosMotionPrompt(false);
            removeIosPermissionListeners();
          }
        })
        .catch(() => {
          requestInFlight = false;
        });
    };

    manualEnableRef.current = () => {
      tryRequestIosPermission(true);
    };

    const onIosClickPermission = () => {
      tryRequestIosPermission(true);
    };

    const onIosTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        touchStartPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else {
        touchStartPos = null;
      }
    };

    const onIosTouchEndPermission = (e: TouchEvent) => {
      if (!touchStartPos || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchStartPos.x;
      const dy = e.changedTouches[0].clientY - touchStartPos.y;
      touchStartPos = null;
      // Only request permission on a genuine tap, never during a scroll/swipe gesture
      if (Math.hypot(dx, dy) < 12) {
        tryRequestIosPermission(false);
      }
    };

    // Seamless touch parallax fallback when hardware sensors are unavailable or blocked by iframe policy
    const onTouchMoveParallax = (e: TouchEvent) => {
      if (!hasTouchCapability || prefersReducedMotion || e.touches.length === 0) return;
      const now = Date.now();
      const anySensorFresh =
        hasActiveOrientSource(now) ||
        now - lastGenericAccelTs < 1500 ||
        now - lastMotionTs < 1500;
      if (anySensorFresh) return;
      const touch = e.touches[0];
      lastInputMode = 'touch';
      target.px = touch.clientX;
      target.py = touch.clientY;
      target.nx = (touch.clientX / Math.max(width, 1)) * 2 - 1;
      target.ny = (touch.clientY / Math.max(height, 1)) * 2 - 1;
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
      window.screen?.orientation?.addEventListener?.('change', onOrientationChange);
      window.addEventListener('touchmove', onTouchMoveParallax, { passive: true });
      attachSensorListeners();
      if (iosOrientationPermission || iosMotionPermission) {
        window.addEventListener('click', onIosClickPermission, {
          capture: true,
          passive: true,
        });
        window.addEventListener('touchstart', onIosTouchStart, {
          capture: true,
          passive: true,
        });
        window.addEventListener('touchend', onIosTouchEndPermission, {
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

    const applyTransforms = (cfg: ParallaxSettings) => {
      const motionScale = prefersReducedMotion ? 0.45 : 1;
      const isCompact = width < 1024;
      const parallaxActive =
        lastInputMode === 'pointer' || lastInputMode === 'touch' || sensorDetected;
      const pStr = cfg.enabled && parallaxActive ? cfg.pointerStrength * motionScale : 0;
      const sStr = cfg.enabled ? cfg.scrollStrength * motionScale : 0;
      const scrollNorm = Math.min(current.scrollY, 2400) * sStr;

      const nx = parallaxActive ? clamp(current.nx, -1.15, 1.15) : 0;
      const ny = parallaxActive ? clamp(current.ny, -1.15, 1.15) : 0;

      // Viewport-proportional travel so tilt & touch motion read clearly on phones, tablets, and desktops
      const travelX = width * (isCompact ? 0.46 : 0.26) * pStr;
      const travelY = height * (isCompact ? 0.26 : 0.16) * pStr;

      const sx = (nx * -travelX * 0.72).toFixed(1);
      const sy = (ny * -travelY * 0.68 - scrollNorm * 0.1).toFixed(1);
      const rot = (-12 + nx * 4 * Math.min(pStr, 1.5)).toFixed(2);

      const s2x = (nx * travelX * 0.68).toFixed(1);
      const s2y = (ny * travelY * 0.62 - scrollNorm * 0.14).toFixed(1);
      const rot2 = (8 + nx * -4 * Math.min(pStr, 1.5)).toFixed(2);

      const kx = (nx * -travelX * 0.85).toFixed(1);
      const ky = (ny * -travelY * 0.92 - scrollNorm * 0.14).toFixed(1);

      const rx = (nx * travelX * 0.9).toFixed(1);
      const ry = (ny * travelY * 0.85 - scrollNorm * 0.1).toFixed(1);

      const hx = (nx * travelX * 0.5).toFixed(1);
      const hy = (ny * travelY * 0.75 - scrollNorm * 0.08).toFixed(1);

      const px = (current.px - 320).toFixed(0);
      const py = (current.py - 320).toFixed(0);

      if (shaftLayerRef.current) {
        shaftLayerRef.current.style.transform = `translate3d(${sx}px, ${sy}px, 0) rotate(${rot}deg)`;
        shaftLayerRef.current.style.opacity = clamp(0.75 * cfg.glowIntensity, 0, 1).toFixed(3);
      }

      if (secondaryShaftLayerRef.current) {
        secondaryShaftLayerRef.current.style.transform = `translate3d(${s2x}px, ${s2y}px, 0) rotate(${rot2}deg)`;
        secondaryShaftLayerRef.current.style.opacity = clamp(0.68 * cfg.glowIntensity, 0, 1).toFixed(3);
      }

      if (keyGlowLayerRef.current) {
        keyGlowLayerRef.current.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
        keyGlowLayerRef.current.style.opacity = clamp(cfg.glowIntensity * 0.9, 0, 1).toFixed(3);
      }

      if (rimGlowLayerRef.current) {
        rimGlowLayerRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
        rimGlowLayerRef.current.style.opacity = clamp(cfg.glowIntensity * 0.78, 0, 1).toFixed(3);
      }

      if (horizonBandRef.current) {
        horizonBandRef.current.style.transform = `translate3d(${hx}px, ${hy}px, 0)`;
        horizonBandRef.current.style.opacity = clamp(cfg.glowIntensity * 0.65, 0, 1).toFixed(3);
      }

      if (gridLayerRef.current) {
        const gx = (nx * -width * (isCompact ? 0.06 : 0.03) * pStr).toFixed(1);
        const gy = (ny * -height * (isCompact ? 0.05 : 0.025) * pStr - scrollNorm * 0.08).toFixed(1);
        const rotX = (ny * -6.5 * Math.min(pStr, 1.4)).toFixed(2);
        const rotY = (nx * 6.5 * Math.min(pStr, 1.4)).toFixed(2);
        gridLayerRef.current.style.transform = `perspective(900px) translate3d(${gx}px, ${gy}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(1.14)`;
        gridLayerRef.current.style.opacity = clamp(cfg.gridOpacity * 1.15, 0, 0.7).toFixed(3);
      }

      if (tiltHaloRef.current) {
        const thX = (nx * width * (isCompact ? 0.34 : 0.22) * pStr).toFixed(1);
        const thY = (ny * height * (isCompact ? 0.28 : 0.18) * pStr).toFixed(1);
        tiltHaloRef.current.style.transform = `translate3d(${thX}px, ${thY}px, 0)`;
        tiltHaloRef.current.style.opacity =
          cfg.enabled && cfg.spotlightEnabled
            ? clamp(cfg.glowIntensity * (isCompact ? 0.68 : 0.42), 0, 0.85).toFixed(3)
            : '0';
      }

      if (spotlightLayerRef.current && lastInputMode === 'pointer') {
        spotlightLayerRef.current.style.transform = `translate3d(${px}px, ${py}px, 0)`;
        spotlightLayerRef.current.style.opacity =
          cfg.enabled && cfg.spotlightEnabled
            ? clamp(cfg.glowIntensity * 0.5, 0, 0.8).toFixed(3)
            : '0';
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

      const motionScale = prefersReducedMotion ? 0.45 : 1;
      const isCompact = width < 1024;
      const parallaxActive =
        lastInputMode === 'pointer' || lastInputMode === 'touch' || sensorDetected;
      const pStr = cfg.enabled && parallaxActive ? cfg.pointerStrength * motionScale : 0;
      const sStr = cfg.enabled ? cfg.scrollStrength * motionScale : 0;
      const glowScale = clamp(0.7 + cfg.glowIntensity * 0.4, 0.4, 1.25);

      const shiftX = width * (isCompact ? 0.38 : 0.2) * pStr;
      const shiftY = height * (isCompact ? 0.24 : 0.14) * pStr;

      for (const m of motes) {
        if (cfg.enabled) {
          m.x += m.driftX * dtScale;
          m.y += m.driftY * dtScale;
        }

        m.x = wrapCoord(m.x, width, 40);
        m.y = wrapCoord(m.y, height, 40);

        const px = wrapCoord(m.x + current.nx * -shiftX * m.depth, width, 48);
        const py = wrapCoord(
          m.y + current.ny * -shiftY * m.depth - current.scrollY * 0.28 * m.depth * sStr,
          height,
          48
        );

        const twinkle =
          !cfg.enabled ? 1 : 0.7 + Math.sin(time * 0.025 + m.phase) * 0.3;
        const alpha = Math.min(0.72, m.alpha * twinkle * glowScale);

        if (m.hue === 'crimson') {
          ctx.fillStyle = `rgba(248, 113, 113, ${(alpha * 0.9).toFixed(3)})`;
        } else if (m.hue === 'warm') {
          ctx.fillStyle = `rgba(226, 196, 190, ${(alpha * 0.78).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(228, 228, 231, ${(alpha * 0.76).toFixed(3)})`;
        }
        ctx.beginPath();
        ctx.arc(px, py, m.size, 0, Math.PI * 2);
        ctx.fill();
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
        const baseLerp = lastInputMode === 'gyro' ? Math.max(cfg.smoothing * 3.0, 0.16) : cfg.smoothing;
        const lerp = clamp(baseLerp * dtScale, lastInputMode === 'gyro' ? 0.14 : 0.03, 0.45);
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
      if (!isPageHidden && !rafId) {
        lastFrameTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    applyTransforms(settingsRef.current);
    drawMotes(settingsRef.current, 1);

    if (!isPageHidden) {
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
      window.screen?.orientation?.removeEventListener?.('change', onOrientationChange);
      window.removeEventListener('touchmove', onTouchMoveParallax);
      removeIosPermissionListeners();
      stopGenericSensors();
      manualEnableRef.current = null;
      if (gyroAttached) {
        window.removeEventListener('deviceorientation', onDeviceOrientation);
        window.removeEventListener('deviceorientationabsolute', onDeviceOrientationAbsolute);
        window.removeEventListener('devicemotion', onDeviceMotion);
      }
    };
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#050505] print:hidden"
      >
      {/* Plane 1: Soft Upper-Right Crimson Ambient Pool (no sharp beams or crossing X) */}
      <div
        ref={shaftLayerRef}
        className="absolute -top-[22vh] -right-[14vw] w-[72vw] md:w-[58vw] h-[72vh] rounded-full"
        style={{
          willChange: 'transform',
          opacity: clamp(0.75 * resolved.glowIntensity, 0, 1),
          background:
            'radial-gradient(ellipse closest-side, rgba(185,28,28,0.22) 0%, rgba(127,29,29,0.10) 48%, transparent 100%)',
        }}
      />

      {/* Plane 2: Subtle Lower-Left Deep Ruby/Charcoal Atmospheric Pool */}
      <div
        ref={secondaryShaftLayerRef}
        className="absolute -bottom-[24vh] -left-[16vw] w-[76vw] md:w-[60vw] h-[70vh] rounded-full"
        style={{
          willChange: 'transform',
          opacity: clamp(0.68 * resolved.glowIntensity, 0, 1),
          background:
            'radial-gradient(ellipse closest-side, rgba(127,29,29,0.18) 0%, rgba(63,63,70,0.12) 52%, transparent 100%)',
        }}
      />

      {/* Plane 3: Soft Wide Horizon Ambient Glow */}
      <div
        ref={horizonBandRef}
        className="absolute top-[18vh] -left-[18vw] w-[136vw] h-[64vh] rounded-full"
        style={{
          willChange: 'transform',
          opacity: clamp(0.65 * resolved.glowIntensity, 0, 1),
          background:
            'radial-gradient(ellipse closest-side, rgba(127,29,29,0.12) 0%, rgba(69,10,10,0.05) 54%, transparent 100%)',
        }}
      />

      {/* Plane 4: Broad Diffused Crimson Atmospheric Wash */}
      <div
        ref={keyGlowLayerRef}
        className="absolute -top-[18vh] -left-[22vw] w-[78vw] h-[78vw] md:w-[52vw] md:h-[52vw] rounded-full"
        style={{
          willChange: 'transform',
          opacity: clamp(resolved.glowIntensity * 0.9, 0, 1),
          background:
            'radial-gradient(circle closest-side, rgba(185,28,28,0.34) 0%, rgba(127,29,29,0.18) 48%, transparent 100%)',
        }}
      />

      {/* Plane 5: Opposing Subtle Charcoal/Crimson Depth Wash (no white hotspot) */}
      <div
        ref={rimGlowLayerRef}
        className="absolute bottom-[-16vh] -right-[24vw] w-[82vw] h-[82vw] md:w-[56vw] md:h-[56vw] rounded-full"
        style={{
          willChange: 'transform',
          opacity: clamp(resolved.glowIntensity * 0.78, 0, 1),
          background:
            'radial-gradient(circle closest-side, rgba(153,27,27,0.22) 0%, rgba(63,63,70,0.16) 50%, transparent 100%)',
        }}
      />

      {/* Plane 6: Subtle 3D Tilt Dot-Grid Depth Layer (makes gyro/tilt unmistakably tactile) */}
      <div
        ref={gridLayerRef}
        className="absolute -inset-[10%] will-change-transform"
        style={{
          opacity: clamp(resolved.gridOpacity * 1.15, 0, 0.7),
          backgroundImage:
            'radial-gradient(rgba(244,244,245,0.28) 1.1px, transparent 1.1px)',
          backgroundSize: '36px 36px',
          maskImage:
            'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0.92) 12%, rgba(0,0,0,0.35) 58%, transparent 86%)',
          WebkitMaskImage:
            'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0.92) 12%, rgba(0,0,0,0.35) 58%, transparent 86%)',
        }}
      />

      {/* Plane 7: Responsive Center Tilt Key Halo (clearly tracks phone/tablet tilt & desktop cursor) */}
      <div
        ref={tiltHaloRef}
        className="absolute left-1/2 top-[38%] -ml-[38vw] -mt-[38vw] w-[76vw] h-[76vw] md:w-[44vw] md:h-[44vw] md:-ml-[22vw] md:-mt-[22vw] rounded-full will-change-transform"
        style={{
          opacity:
            resolved.enabled && resolved.spotlightEnabled
              ? clamp(resolved.glowIntensity * 0.55, 0, 0.85)
              : 0,
          background:
            'radial-gradient(circle closest-side, rgba(220,38,38,0.26) 0%, rgba(153,27,27,0.12) 44%, transparent 100%)',
        }}
      />

      {/* Plane 8: Very Soft Pointer Wash (desktop mouse only, no bright core) */}
      <div
        ref={spotlightLayerRef}
        className="hidden lg:block absolute top-0 left-0 w-[640px] h-[640px] rounded-full"
        style={{
          willChange: 'transform',
          opacity:
            resolved.enabled && resolved.spotlightEnabled
              ? clamp(resolved.glowIntensity * 0.5, 0, 0.8)
              : 0,
          background:
            'radial-gradient(circle, rgba(220,38,38,0.08) 0%, rgba(127,29,29,0.03) 48%, transparent 74%)',
        }}
      />

      {/* Plane 9: Crisp Retina Micro-Particle Dust Canvas (no glowing spotlight orbs) */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-100" />

        {/* Subtle Vignette Framing */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 45%, transparent 46%, rgba(0,0,0,0.40) 100%)',
          }}
        />
      </div>

      {/* iOS/iPadOS Motion Permission Pill — only rendered when Safari explicitly requires a button tap */}
      {showIosMotionPrompt && resolved.enabled && (
        <div className="fixed bottom-4 left-4 z-40 flex items-center gap-1.5 rounded-full bg-zinc-950/90 border border-zinc-700/80 shadow-xl px-3 py-1.5 backdrop-blur-md print:hidden">
          <button
            type="button"
            onClick={() => manualEnableRef.current?.()}
            className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-100 hover:text-red-300 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-red-400" />
            <span>Enable Tilt</span>
          </button>
          <button
            type="button"
            aria-label="Dismiss tilt prompt"
            onClick={() => setShowIosMotionPrompt(false)}
            className="p-0.5 text-zinc-500 hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </>
  );
};

export const ParallaxBackground = React.memo(ParallaxBackgroundInner);
