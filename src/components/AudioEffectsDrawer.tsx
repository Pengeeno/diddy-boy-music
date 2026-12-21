import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { AUDIO_PRESETS, audioEngine, EQ_LABELS, isTapeVarispeedActive } from '../lib/audioEngine';
import type { AudioPresetId } from '../types/music';

const PRESET_ORDER: Exclude<AudioPresetId, 'custom'>[] = [
  'original',
  'sped-up',
  'nightcore',
  'slowed',
  'slowed-reverb',
  'bass-boosted',
];

export function AudioEffectsDrawer() {
  const { effects, effectsOpen, setEffectsOpen, setEffectsPreset, updateEffects, resetEffects } =
    useMusic();

  if (!effectsOpen) return null;

  const setEqBand = (idx: number, gain: number) => {
    const nextEq = [...effects.eq] as [number, number, number, number, number];
    nextEq[idx] = gain;
    updateEffects({ eq: nextEq, preset: 'custom' });
  };

  const tapeLinked = isTapeVarispeedActive(effects);
  const naturalSemitones = 12 * Math.log2(Math.max(0.01, effects.speed));
  const formattedNatural =
    Math.abs(naturalSemitones) < 0.05
      ? '0.0 st'
      : `${naturalSemitones > 0 ? '+' : ''}${naturalSemitones.toFixed(1)} st`;
  const directFallback = audioEngine.isDirectFallbackActive();

  return (
    <div
      className="fixed bottom-[calc(84px+env(safe-area-inset-bottom))] lg:bottom-[84px] right-4 z-50 w-[360px] max-w-[calc(100vw-2rem)] bg-[#111115] border border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden animate-fade-up"
      role="dialog"
      aria-label="Audio Effects"
    >
      <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal className="w-4 h-4 text-[var(--accent)]" />
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F4F3EF]">Audio Effects</h2>
            <p className="text-[11px] text-[#71717A]">Real-time playback · Non-destructive</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => updateEffects({ enabled: !effects.enabled, preset: effects.preset })}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
              effects.enabled
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-white/[0.06] text-[#A1A1AA]'
            }`}
          >
            {effects.enabled ? 'Active' : 'Bypass'}
          </button>
          <button
            type="button"
            onClick={resetEffects}
            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]"
            title="Reset effects"
            aria-label="Reset effects"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setEffectsOpen(false)}
            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]"
            aria-label="Close audio effects"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5 max-h-[68vh] overflow-y-auto">
        {/* Presets */}
        <div>
          <p className="text-xs font-medium text-[#A1A1AA] mb-2.5">Presets</p>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESET_ORDER.map((id) => {
              const p = AUDIO_PRESETS[id];
              const active = effects.preset === id && effects.enabled;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEffectsPreset(id)}
                  className={`px-3 py-2 rounded-lg text-left transition-colors border ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[#F4F3EF]'
                      : 'border-white/[0.06] bg-white/[0.02] text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.05]'
                  }`}
                >
                  <span className="block text-xs font-medium whitespace-nowrap">{p.label}</span>
                  <span className="block text-[10px] text-[#71717A] truncate mt-0.5">
                    {p.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sliders */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#F4F3EF] font-medium">Playback Speed</span>
              <span className="font-mono-tabular text-[#A1A1AA]">{effects.speed.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={1.75}
              step={0.01}
              value={effects.speed}
              onChange={(e) => updateEffects({ speed: Number(e.target.value), preset: 'custom' })}
              className="vesper-slider w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[#F4F3EF] font-medium">
                  {tapeLinked ? 'Pitch (Tape)' : 'Pitch (Independent)'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateEffects({
                      linkPitchToSpeed: !tapeLinked,
                      pitch: !tapeLinked ? 0 : effects.pitch,
                      preset: 'custom',
                    })
                  }
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors border ${
                    tapeLinked
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-white/[0.1] bg-white/[0.03] text-[#A1A1AA] hover:text-[#F4F3EF]'
                  }`}
                  title="Link pitch to playback speed for clean analog tape-style shifting"
                >
                  {tapeLinked ? 'Tape On' : 'Tape Off'}
                </button>
              </div>
              <span className="font-mono-tabular text-[#A1A1AA] shrink-0">
                {tapeLinked
                  ? formattedNatural
                  : `${effects.pitch > 0 ? '+' : ''}${effects.pitch} st`}
              </span>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={1}
              value={tapeLinked ? Math.max(-12, Math.min(12, Math.round(naturalSemitones))) : effects.pitch}
              onChange={(e) =>
                updateEffects({
                  pitch: Number(e.target.value),
                  linkPitchToSpeed: false,
                  preset: 'custom',
                })
              }
              className="vesper-slider w-full"
            />
            {tapeLinked ? (
              <p className="text-[10px] text-[#71717A] leading-relaxed">
                Pitch follows playback speed naturally — clean, artifact-free tape sound.
              </p>
            ) : directFallback && Math.abs(effects.pitch) > 0 ? (
              <p className="text-[10px] text-amber-400/90 leading-relaxed">
                Direct stream active: enable Tape mode for pitch shift without bucket CORS.
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#F4F3EF] font-medium">Reverb Intensity</span>
              <span className="font-mono-tabular text-[#A1A1AA]">
                {Math.round(effects.reverb * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={effects.reverb}
              onChange={(e) => updateEffects({ reverb: Number(e.target.value), preset: 'custom' })}
              className="vesper-slider w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#F4F3EF] font-medium">Bass Boost</span>
              <span className="font-mono-tabular text-[#A1A1AA]">
                +{effects.bassBoost.toFixed(0)} dB
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={16}
              step={1}
              value={effects.bassBoost}
              onChange={(e) =>
                updateEffects({ bassBoost: Number(e.target.value), preset: 'custom' })
              }
              className="vesper-slider w-full"
            />
          </div>
        </div>

        {/* 5-Band Equaliser */}
        <div className="pt-2 border-t border-white/[0.06]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[#F4F3EF]">5-Band Equaliser</span>
            <span className="text-[11px] font-mono-tabular text-[#71717A]">-12 to +12 dB</span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {EQ_LABELS.map((label, idx) => (
              <div key={label} className="flex flex-col items-center gap-1.5">
                <span className="font-mono-tabular text-[10px] text-[#A1A1AA]">
                  {effects.eq[idx] > 0 ? `+${effects.eq[idx]}` : effects.eq[idx]}
                </span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={1}
                  value={effects.eq[idx]}
                  onChange={(e) => setEqBand(idx, Number(e.target.value))}
                  aria-label={`${label} equaliser band`}
                  className="vesper-eq-vertical"
                />
                <span className="font-mono-tabular text-[10px] text-[#71717A]">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
