import React from 'react';
import { X, RotateCcw, Sparkles, SlidersHorizontal } from 'lucide-react';
import {
  DEFAULT_PARALLAX_SETTINGS,
  ParallaxSettings,
} from '../../utils/portfolioStorage';
import { resolveParallaxSettings } from '../common/ParallaxBackground';

interface ParallaxEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings?: ParallaxSettings;
  onChange: (next: ParallaxSettings) => void;
}

const PARALLAX_PRESETS: Array<{ label: string; values: ParallaxSettings }> = [
  {
    label: 'Subtle',
    values: {
      enabled: true,
      pointerStrength: 0.45,
      scrollStrength: 0.45,
      gridOpacity: 0.14,
      glowIntensity: 0.65,
      spotlightEnabled: true,
      motesEnabled: true,
      motesCount: 24,
      smoothing: 0.05,
    },
  },
  {
    label: 'Cinematic',
    values: { ...DEFAULT_PARALLAX_SETTINGS },
  },
  {
    label: 'Deep 3D',
    values: {
      enabled: true,
      pointerStrength: 1.75,
      scrollStrength: 1.65,
      gridOpacity: 0.34,
      glowIntensity: 1.45,
      spotlightEnabled: true,
      motesEnabled: true,
      motesCount: 82,
      smoothing: 0.08,
    },
  },
  {
    label: 'Static Minimal',
    values: {
      enabled: false,
      pointerStrength: 0,
      scrollStrength: 0,
      gridOpacity: 0.12,
      glowIntensity: 0.55,
      spotlightEnabled: false,
      motesEnabled: false,
      motesCount: 0,
      smoothing: 0.06,
    },
  },
];

export const ParallaxEditorModal: React.FC<ParallaxEditorModalProps> = ({
  isOpen,
  onClose,
  settings,
  onChange,
}) => {
  if (!isOpen) return null;

  const current = resolveParallaxSettings(settings);

  const patch = (updates: Partial<ParallaxSettings>) => {
    onChange({ ...current, ...updates });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-end p-4 sm:p-6 animate-in fade-in duration-150 print:hidden"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-zinc-950/95 border border-zinc-800 rounded-2xl shadow-2xl shadow-black/80 text-zinc-200"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-zinc-950/95 backdrop-blur-md px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-950/50 border border-red-800/60 flex items-center justify-center text-red-400">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-display font-bold text-white">
                Parallax Background Effects
              </h2>
              <p className="text-[10px] font-mono text-zinc-500">
                Live preview updates instantly behind this panel
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
            aria-label="Close parallax settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs font-mono">
          {/* Master Toggle */}
          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800 cursor-pointer">
            <div>
              <div className="text-zinc-100 font-semibold font-sans text-xs">
                Interactive Motion Enabled
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5">
                Responds to cursor on desktop, gyroscope tilt on mobile/tablet, and page scrolling
              </div>
            </div>
            <input
              type="checkbox"
              checked={current.enabled}
              onChange={(e) => patch({ enabled: e.target.checked })}
              className="w-4 h-4 accent-red-500 cursor-pointer"
            />
          </label>

          {/* Presets */}
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-widest text-zinc-500 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-red-400" />
              <span>Quick Presets</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PARALLAX_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChange({ ...preset.values })}
                  className="px-2.5 py-2 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 hover:border-red-500/60 text-zinc-200 hover:text-white text-[11px] transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-4 pt-1 border-t border-zinc-800/80">
            <SliderRow
              label="Pointer / Gyro Depth Strength"
              value={current.pointerStrength}
              display={`${Math.round(current.pointerStrength * 100)}%`}
              min={0}
              max={2}
              step={0.05}
              onChange={(v) => patch({ pointerStrength: v })}
            />
            <SliderRow
              label="Scroll Parallax Depth"
              value={current.scrollStrength}
              display={`${Math.round(current.scrollStrength * 100)}%`}
              min={0}
              max={2}
              step={0.05}
              onChange={(v) => patch({ scrollStrength: v })}
            />
            <SliderRow
              label="Architectural Grid Opacity"
              value={current.gridOpacity}
              display={`${Math.round(current.gridOpacity * 100)}%`}
              min={0}
              max={0.6}
              step={0.02}
              onChange={(v) => patch({ gridOpacity: v })}
            />
            <SliderRow
              label="Volumetric Glow Intensity"
              value={current.glowIntensity}
              display={`${Math.round(current.glowIntensity * 100)}%`}
              min={0}
              max={2}
              step={0.05}
              onChange={(v) => patch({ glowIntensity: v })}
            />
            <SliderRow
              label="Motion Smoothing (Damping)"
              value={current.smoothing}
              display={current.smoothing.toFixed(2)}
              min={0.02}
              max={0.2}
              step={0.01}
              onChange={(v) => patch({ smoothing: v })}
            />
          </div>

          {/* Layer Toggles */}
          <div className="space-y-2.5 pt-3 border-t border-zinc-800/80">
            <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 cursor-pointer">
              <span className="text-zinc-200">Pointer Spotlight Glow</span>
              <input
                type="checkbox"
                checked={current.spotlightEnabled}
                onChange={(e) => patch({ spotlightEnabled: e.target.checked })}
                className="w-4 h-4 accent-red-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 cursor-pointer">
              <span className="text-zinc-200">Floating Dust Motes</span>
              <input
                type="checkbox"
                checked={current.motesEnabled}
                onChange={(e) => patch({ motesEnabled: e.target.checked })}
                className="w-4 h-4 accent-red-500 cursor-pointer"
              />
            </label>

            {current.motesEnabled && (
              <div className="px-1 pt-1">
                <SliderRow
                  label="Dust Mote Count"
                  value={current.motesCount}
                  display={`${current.motesCount}`}
                  min={0}
                  max={100}
                  step={2}
                  onChange={(v) => patch({ motesCount: v })}
                />
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_PARALLAX_SETTINGS })}
              className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-sans font-medium shadow-sm shadow-red-600/30 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-zinc-300">{label}</span>
      <span className="text-red-400 tabular-nums font-semibold">{display}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-red-500"
    />
  </div>
);
