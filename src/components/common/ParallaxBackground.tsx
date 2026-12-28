import React, { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PARALLAX_SETTINGS,
  ParallaxSettings,
} from '../../utils/portfolioStorage';

interface DustMote {
  x: number;
  y: number;
  size: number;
  depth: number; // 0.3 (far) to 1.2 (near)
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
      driftX: (Math.random() - 0.5) * 0.22 * depth,
      driftY: -(0.12 + Math.random() * 0.22) * depth,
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

interface ParallaxBackgroundProps {
  settings?: Partial<ParallaxSettings>;
}

const ParallaxBackgroundInner: React.FC<ParallaxBackgroundProps> = ({ settings }) => {
  const resolved = resolveParallaxSettings(settings);
  const settingsRef = useRef<ParallaxSettings>(resolved);
  settingsRef.current = resolved;

  const [motionPromptState, setMotionPromptState] = useState<'hidden' | 'prompt' | 'blocked'>('hidden');
  const requestPermissionFnRef = useRef<(() => void) | null>(null);
  const dismissPromptFnRef = useRef<(() => void) | null>(null);

  const keyGlowLayerRef = useRef<HTMLDivElement>(null);
  const rimGlowLayerRef = useRef<HTMLDivElement>(null);
  const shaftLayerRef = useRef<HTMLDivElement>(null);
  const secondaryShaftLayerRef = useRef<HTMLDivElement>(null);
  const horizonBandRef = useRef<HTMLDivElement>(null);
  const spotlightLayerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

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
    let lastInputMode: 'pointer' | 'gyro' = hasTouchCapability ? 'gyro' : 'pointer';
    let lastSensorTs = 0;
    let lastOrientationTs = 0;
    let lastGenericSensorTs = 0;
    let promptDismissed = false;
    let blockedCheckTimer = 0;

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
      if (width < 768) return Math.min(54, Math.max(34, Math.round(cfg.motesCount)));
      if (width < 1024 || isNonDesktop) return Math.min(64, Math.round(cfg.motesCount * 1.1));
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

    let primaryGyroMoved = false;

    const markSensorAlive = () => {
      lastSensorTs = Date.now();
      setMotionPromptState('hidden');
      if (blockedCheckTimer) {
        window.clearTimeout(blockedCheckTimer);
        blockedCheckTimer = 0;
      }
    };

    const resetBaselines = () => {
      gyroBaseline.initialized = false;
      gyroBaseline.samples = 0;
      accelBaseline.initialized = false;
      accelBaseline.samples = 0;
    };

    const handleOrientationReading = (beta: number, gamma: number, isPrimary: boolean) => {
      if (!hasTouchCapability) return;
      if (beta === 0 && gamma === 0 && !gyroBaseline.initialized) return;

      markSensorAlive();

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
      if (deltaBeta > 0.12 || deltaGamma > 0.12) {
        lastOrientationTs = Date.now();
        if (isPrimary) primaryGyroMoved = true;
      } else if (Date.now() - lastOrientationTs > 1500) {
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
      if (primaryGyroMoved && Date.now() - lastOrientationTs < 1000) return;
      const oe = e as DeviceOrientationEvent;
      if (typeof oe.beta !== 'number' || typeof oe.gamma !== 'number') return;
      if (!Number.isFinite(oe.beta) || !Number.isFinite(oe.gamma)) return;
      handleOrientationReading(oe.beta, oe.gamma, false);
    };

    const handleAccelReading = (ax: number, ay: number) => {
      if (!hasTouchCapability) return;
      if (Date.now() - lastOrientationTs < 1000) return;

      markSensorAlive();

      if (!accelBaseline.initialized) {
        accelBaseline.samples += 1;
        if (accelBaseline.samples < 2) {
          accelBaseline.x = ax;
          accelBaseline.y = ay;
          return;
        }
        accelBaseline.x = (accelBaseline.x + ax) * 0.5;
        accelBaseline.y = (accelBaseline.y + ay) * 0.5;
        accelBaseline.initialized = true;
        return;
      }

      const mapped = mapAccelToNormalized(ax, ay, screenAngle, accelBaseline);
      if (Math.abs(mapped.nx) > 0.02 || Math.abs(mapped.ny) > 0.02) {
        lastInputMode = 'gyro';
      }
      target.nx = mapped.nx;
      target.ny = mapped.ny;
    };

    const onDeviceMotion = (e: DeviceMotionEvent) => {
      if (!hasTouchCapability) return;
      if (Date.now() - lastGenericSensorTs < 500) return;
      const acc = e.accelerationIncludingGravity;
      if (!acc || typeof acc.x !== 'number' || typeof acc.y !== 'number') return;
      if (!Number.isFinite(acc.x) || !Number.isFinite(acc.y)) return;
      handleAccelReading(acc.x, acc.y);
    };

    // Generic Sensor API fallback for Android Chrome, Samsung Internet, Edge, Brave, etc.
    interface GenericSensorLike {
      x?: number | null;
      y?: number | null;
      quaternion?: number[] | null;
      addEventListener: (event: string, cb: () => void) => void;
      removeEventListener: (event: string, cb: () => void) => void;
      start: () => void;
      stop: () => void;
    }
    type GenericSensorCtor = new (opts?: { frequency?: number }) => GenericSensorLike;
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
      if (!hasTouchCapability || typeof window === 'undefined') return;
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
            if (typeof sensor.x === 'number' && typeof sensor.y === 'number') {
              lastGenericSensorTs = Date.now();
              handleAccelReading(sensor.x, sensor.y);
            }
          });
          sensor.addEventListener('error', () => {
            // Silently let legacy deviceorientation/devicemotion handle it
          });
          sensor.start();
          activeGenericSensors.push(sensor);
          return true;
        } catch {
          return false;
        }
      };

      if (!tryStartAccel(win.GravitySensor)) {
        tryStartAccel(win.Accelerometer);
      }

      if (win.RelativeOrientationSensor) {
        try {
          const orient = new win.RelativeOrientationSensor({ frequency: 60 });
          orient.addEventListener('reading', () => {
            const q = orient.quaternion;
            if (!q || q.length < 4) return;
            const [qx, qy, qz, qw] = q;
            const sinp = 2 * (qw * qx + qy * qz);
            const cosp = 1 - 2 * (qx * qx + qy * qy);
            const beta = (Math.atan2(sinp, cosp) * 180) / Math.PI;
            const sinr = clamp(2 * (qw * qy - qz * qx), -1, 1);
            const gamma = (Math.asin(sinr) * 180) / Math.PI;
            lastGenericSensorTs = Date.now();
            handleOrientationReading(beta, gamma, true);
          });
          orient.addEventListener('error', () => {
            // Ignore when unsupported or blocked
          });
          orient.start();
          activeGenericSensors.push(orient);
        } catch {
          // Ignore when unsupported or blocked
        }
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

    let permissionResolved = false;
    let requestInFlight = false;

    const removePermissionListeners = () => {
      window.removeEventListener('click', requestMotionPermissionOnGesture, true);
      window.removeEventListener('touchend', requestMotionPermissionOnGesture, true);
    };

    const scheduleBlockedFeedback = () => {
      if (blockedCheckTimer) window.clearTimeout(blockedCheckTimer);
      blockedCheckTimer = window.setTimeout(() => {
        if (lastSensorTs === 0 && !promptDismissed) {
          setMotionPromptState('blocked');
        }
      }, 1000);
    };

    const requestMotionPermission = (fromExplicitButton = false) => {
      if (!hasTouchCapability) return;
      if (fromExplicitButton) {
        promptDismissed = false;
        resetBaselines();
      }
      if (permissionResolved && !fromExplicitButton) return;
      if (requestInFlight) return;

      const primaryReq = iosOrientationPermission || iosMotionPermission;
      if (!primaryReq) {
        // Android / non-iOS browsers: re-bind legacy & Generic Sensor API listeners
        permissionResolved = true;
        removePermissionListeners();
        attachSensorListeners(true);
        if (fromExplicitButton) {
          scheduleBlockedFeedback();
        }
        return;
      }

      requestInFlight = true;
      let reqPromise: Promise<'granted' | 'denied'>;
      try {
        reqPromise = primaryReq();
      } catch {
        requestInFlight = false;
        if (fromExplicitButton) scheduleBlockedFeedback();
        return;
      }

      Promise.resolve(reqPromise)
        .then((res) => {
          if (res === 'granted') {
            permissionResolved = true;
            requestInFlight = false;
            setMotionPromptState('hidden');
            removePermissionListeners();
            attachSensorListeners(true);
            return;
          }
          if (iosOrientationPermission && iosMotionPermission) {
            return iosMotionPermission().then((motionRes) => {
              requestInFlight = false;
              permissionResolved = true;
              removePermissionListeners();
              if (motionRes === 'granted') {
                setMotionPromptState('hidden');
                attachSensorListeners(true);
              } else if (fromExplicitButton) {
                setMotionPromptState('blocked');
              }
            });
          }
          requestInFlight = false;
          permissionResolved = true;
          removePermissionListeners();
          if (fromExplicitButton) {
            setMotionPromptState('blocked');
          }
        })
        .catch(() => {
          requestInFlight = false;
          if (fromExplicitButton) scheduleBlockedFeedback();
        });
    };

    requestPermissionFnRef.current = () => requestMotionPermission(true);
    dismissPromptFnRef.current = () => {
      promptDismissed = true;
      if (blockedCheckTimer) {
        window.clearTimeout(blockedCheckTimer);
        blockedCheckTimer = 0;
      }
      setMotionPromptState('hidden');
    };

    const requestMotionPermissionOnGesture = () => {
      requestMotionPermission(false);
    };

    // Touch-drag fallback when hardware sensors are unavailable or blocked (e.g. iframe policy)
    const onTouchMove = (e: TouchEvent) => {
      if (!hasTouchCapability || e.touches.length === 0) return;
      if (Date.now() - lastSensorTs < 1200) return;
      const t = e.touches[0];
      lastInputMode = 'gyro';
      target.nx = clamp((t.clientX / Math.max(width, 1)) * 2 - 1, -1, 1);
      target.ny = clamp((t.clientY / Math.max(height, 1)) * 2 - 1, -1, 1);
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

    let promptTimer = 0;
    if (hasTouchCapability) {
      window.addEventListener('orientationchange', onOrientationChange, { passive: true });
      window.addEventListener('touchmove', onTouchMove, { passive: true });
      attachSensorListeners();
      if (iosOrientationPermission || iosMotionPermission) {
        window.addEventListener('click', requestMotionPermissionOnGesture, {
          capture: true,
          passive: true,
        });
        window.addEventListener('touchend', requestMotionPermissionOnGesture, {
          capture: true,
          passive: true,
        });
      }
      // Show Enable Tilt Motion prompt on BOTH Android and iOS/iPadOS if no live sensor readings arrived yet
      promptTimer = window.setTimeout(() => {
        if (!promptDismissed && lastSensorTs === 0) {
          setMotionPromptState('prompt');
        }
      }, 900);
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
      const pStr = cfg.enabled ? cfg.pointerStrength * motionScale : 0;
      const sStr = cfg.enabled ? cfg.scrollStrength * motionScale : 0;
      const scrollNorm = Math.min(current.scrollY, 2400) * sStr;

      // Subtle living drift ensures the scene always breathes gently on idle phones/tablets
      const idleActive = cfg.enabled && Date.now() - lastSensorTs > 1500 && lastInputMode === 'gyro';
      const driftX = idleActive ? Math.sin(time * 0.011) * 0.24 : 0;
      const driftY = idleActive ? Math.cos(time * 0.008) * 0.16 : 0;

      const nx = clamp(current.nx + driftX, -1.15, 1.15);
      const ny = clamp(current.ny + driftY, -1.15, 1.15);

      // Viewport-proportional travel so sweeps are dramatic on both 390px phones and 1680px desktops
      const travelX = width * (isCompact ? 0.44 : 0.26) * pStr;
      const travelY = height * (isCompact ? 0.22 : 0.16) * pStr;

      const sx = (nx * -travelX).toFixed(1);
      const sy = (ny * -travelY - scrollNorm * 0.12).toFixed(1);
      const rot = (-24 + nx * 16 * Math.min(pStr, 1.6)).toFixed(2);

      const s2x = (nx * travelX * 0.95).toFixed(1);
      const s2y = (ny * travelY * 0.78 - scrollNorm * 0.16).toFixed(1);
      const rot2 = (28 + nx * -18 * Math.min(pStr, 1.6)).toFixed(2);

      const kx = (nx * -travelX * 0.85).toFixed(1);
      const ky = (ny * -travelY * 0.92 - scrollNorm * 0.14).toFixed(1);

      const rx = (nx * travelX * 0.9).toFixed(1);
      const ry = (ny * travelY * 0.85 - scrollNorm * 0.1).toFixed(1);

      const hx = (nx * travelX * 0.55).toFixed(1);
      const hy = (ny * travelY * 1.1 - scrollNorm * 0.08).toFixed(1);

      const px = (current.px - 320).toFixed(0);
      const py = (current.py - 320).toFixed(0);

      if (shaftLayerRef.current) {
        shaftLayerRef.current.style.transform = `translate3d(${sx}px, ${sy}px, 0) rotate(${rot}deg)`;
        shaftLayerRef.current.style.opacity = clamp(0.92 * cfg.glowIntensity, 0, 1).toFixed(3);
      }

      if (secondaryShaftLayerRef.current) {
        secondaryShaftLayerRef.current.style.transform = `translate3d(${s2x}px, ${s2y}px, 0) rotate(${rot2}deg)`;
        secondaryShaftLayerRef.current.style.opacity = clamp(0.8 * cfg.glowIntensity, 0, 1).toFixed(3);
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
        horizonBandRef.current.style.opacity = clamp(cfg.glowIntensity * 0.85, 0, 1).toFixed(3);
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
      const pStr = cfg.enabled ? cfg.pointerStrength * motionScale : 0;
      const sStr = cfg.enabled ? cfg.scrollStrength * motionScale : 0;
      const glowScale = clamp(0.7 + cfg.glowIntensity * 0.4, 0.4, 1.25);

      const shiftX = width * (isCompact ? 0.36 : 0.2) * pStr;
      const shiftY = height * (isCompact ? 0.22 : 0.14) * pStr;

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

        const twinkle = !cfg.enabled ? 1 : 0.7 + Math.sin(time * 0.025 + m.phase) * 0.3;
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
      if (promptTimer) window.clearTimeout(promptTimer);
      if (blockedCheckTimer) window.clearTimeout(blockedCheckTimer);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('orientationchange', onOrientationChange);
      removePermissionListeners();
      stopGenericSensors();
      requestPermissionFnRef.current = null;
      dismissPromptFnRef.current = null;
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
        {/* Plane 1: Primary Viewport-Scaled Diagonal Crimson Beam (sharp negative space, zero squares, zero spotlight dots) */}
        <div
          ref={shaftLayerRef}
          className="absolute -top-[35vh] left-1/2 -ml-[26vw] md:-ml-[20vw] w-[52vw] md:w-[40vw] h-[170vh]"
          style={{
            willChange: 'transform',
            opacity: clamp(0.92 * resolved.glowIntensity, 0, 1),
            background:
              'linear-gradient(90deg, transparent 0%, rgba(153,27,27,0.18) 26%, rgba(220,38,38,0.34) 50%, rgba(153,27,27,0.14) 74%, transparent 100%)',
          }}
        />

        {/* Plane 2: Secondary Counter-Shifting Deep Ruby/Slate Beam */}
        <div
          ref={secondaryShaftLayerRef}
          className="absolute -top-[40vh] left-1/2 -ml-[20vw] md:-ml-[16vw] w-[40vw] md:w-[32vw] h-[180vh]"
          style={{
            willChange: 'transform',
            opacity: clamp(0.8 * resolved.glowIntensity, 0, 1),
            background:
              'linear-gradient(90deg, transparent 0%, rgba(82,82,91,0.18) 24%, rgba(185,28,28,0.28) 52%, rgba(63,63,70,0.14) 78%, transparent 100%)',
          }}
        />

        {/* Plane 3: Horizontal/Diagonal Horizon Sweep Band */}
        <div
          ref={horizonBandRef}
          className="absolute top-[28vh] -left-[30vw] w-[160vw] h-[44vh]"
          style={{
            willChange: 'transform',
            opacity: clamp(0.85 * resolved.glowIntensity, 0, 1),
            background:
              'linear-gradient(180deg, transparent 0%, rgba(127,29,29,0.20) 48%, rgba(69,10,10,0.10) 76%, transparent 100%)',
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

        {/* Plane 6: Very Soft Pointer Wash (desktop mouse only, no bright core) */}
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

        {/* Plane 7: Crisp Retina Micro-Particle Dust Canvas (no glowing spotlight orbs) */}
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

      {/* Explicit Motion Permission / Activation Trigger (Android, iOS & iPadOS touch devices when sensors are silent) */}
      {motionPromptState !== 'hidden' && resolved.enabled && (
        <div className="fixed bottom-4 left-4 z-40 print:hidden flex items-center gap-1.5">
          {motionPromptState === 'prompt' ? (
            <button
              type="button"
              onClick={() => requestPermissionFnRef.current?.()}
              className="pointer-events-auto px-3.5 py-2 rounded-lg bg-red-600 bg-none hover:bg-red-500 text-white text-xs font-mono font-semibold border border-red-400/80 shadow-lg shadow-black/60 cursor-pointer"
            >
              Enable Tilt Motion
            </button>
          ) : (
            <button
              type="button"
              onClick={() => requestPermissionFnRef.current?.()}
              className="pointer-events-auto px-3.5 py-2 rounded-lg bg-zinc-900/95 hover:bg-zinc-800 text-zinc-200 text-xs font-mono border border-red-500/60 shadow-lg shadow-black/60 cursor-pointer"
              title="Tap to retry motion sensor activation"
            >
              Sensors blocked — swipe to tilt (Tap to retry)
            </button>
          )}
          <button
            type="button"
            onClick={() => dismissPromptFnRef.current?.()}
            aria-label="Dismiss tilt motion prompt"
            className="pointer-events-auto px-2 py-2 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 text-xs font-mono border border-zinc-700 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
};

export const ParallaxBackground = React.memo(ParallaxBackgroundInner);
