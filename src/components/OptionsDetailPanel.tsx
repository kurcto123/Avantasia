import { Check, ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { necroticAudio } from '../audio/necroticAudio';
import {
  getDetectedNativeResolution,
  type AvantasiaSettings,
  type DisplayMode,
  type GameSpeed,
  type OptionsTab,
  type Quality3Level,
} from '../types/menu';
import { NecroticEdgeSparks } from './NecroticEdgeSparks';

interface OptionsDetailPanelProps {
  activeTab: OptionsTab;
  draft: AvantasiaSettings;
  hasUnsavedChanges: boolean;
  justSaved: boolean;
  onChange: (next: AvantasiaSettings) => void;
}

const TAB_TITLES: Record<OptionsTab, { title: string; subtitle: string }> = {
  GAMEPLAY: {
    title: 'Jugabilidad',
    subtitle: 'Control táctico de cámara, escuadrones y alertas en batalla',
  },
  VIDEO: {
    title: 'Opciones de vídeo',
    subtitle: 'Resolución, iluminación, modelos y escala visual',
  },
  SOUND: {
    title: 'Opciones de sonido',
    subtitle: 'Volumen, canales de audio necrótico y subtítulos',
  },
};

const QUALITY_OPTIONS: { value: Quality3Level; label: string }[] = [
  { value: 'Bajo', label: 'Bajo' },
  { value: 'Medio', label: 'Medio' },
  { value: 'Alto', label: 'Alto' },
];

const BOOL_OPTIONS: { value: 'true' | 'false'; label: string }[] = [
  { value: 'true', label: 'Activado' },
  { value: 'false', label: 'Desactivado' },
];

export function OptionsDetailPanel({
  activeTab,
  draft,
  hasUnsavedChanges,
  justSaved,
  onChange,
}: OptionsDetailPanelProps) {
  const header = TAB_TITLES[activeTab];
  const nativeRes = useMemo(() => getDetectedNativeResolution(), []);

  const resolutionOptions = useMemo(
    () => [
      { value: 'native', label: nativeRes.label },
      { value: '1280x720x32', label: '1280x720x32' },
      { value: '1366x768x32', label: '1366x768x32' },
      { value: '1600x900x32', label: '1600x900x32' },
      { value: '1920x1080x32', label: '1920x1080x32' },
      { value: '2560x1440x32', label: '2560x1440x32' },
      { value: '3840x2160x32', label: '3840x2160x32' },
      { value: 'custom', label: `Personalizada (${draft.video.customWidth}x${draft.video.customHeight}x32)` },
    ],
    [draft.video.customHeight, draft.video.customWidth, nativeRes.label]
  );

  return (
    <motion.section
      key={activeTab}
      initial={{ opacity: 0, x: -24 }}
      animate={{
        opacity: 1,
        x: 0,
        transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
      }}
      exit={{
        opacity: 0,
        x: -20,
        transition: { duration: 0.16 },
      }}
      aria-label={`Configuración de ${header.title}`}
      className="relative w-full max-w-[540px]"
    >
      <NecroticEdgeSparks active variant="panel" />
      <div
        className="w-full bg-gradient-to-b from-[#111915]/95 via-[#0a100d]/95 to-[#060908]/95 border border-emerald-500/30 shadow-[0_24px_60px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(110,231,183,0.14)] backdrop-blur-md p-6"
        style={{
          clipPath:
            'polygon(12px 0%, calc(100% - 12px) 0%, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0% calc(100% - 12px), 0% 12px)',
        }}
      >
      {/* Header */}
      <div className="pb-4 border-b border-emerald-500/15 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-wide text-[#5eff9d] drop-shadow-[0_0_10px_rgba(74,222,128,0.35)]">
            {header.title}
          </h2>
          <p className="mt-1 text-xs text-emerald-100/65 leading-relaxed">
            {header.subtitle}
          </p>
        </div>

        <div className="text-right shrink-0">
          {hasUnsavedChanges ? (
            <span className="text-xs font-medium text-amber-300">
              Cambios sin guardar
            </span>
          ) : justSaved ? (
            <span className="text-xs font-medium text-emerald-300">
              Guardado
            </span>
          ) : (
            <span className="text-xs text-emerald-100/40">Sincronizado</span>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="mt-5 space-y-4 max-h-[56vh] overflow-y-auto pr-1.5 necrotic-scroll">
        {activeTab === 'GAMEPLAY' && (
          <>
            <SliderRow
              label="Velocidad de cámara"
              value={draft.gameplay.cameraScrollSpeed}
              min={10}
              max={100}
              unit="%"
              onChange={(val) =>
                onChange({
                  ...draft,
                  gameplay: { ...draft.gameplay, cameraScrollSpeed: val },
                })
              }
            />

            <SegmentedRow<GameSpeed>
              label="Velocidad de juego"
              options={['Lenta', 'Normal', 'Rápida']}
              value={draft.gameplay.defaultGameSpeed}
              onChange={(val) =>
                onChange({
                  ...draft,
                  gameplay: { ...draft.gameplay, defaultGameSpeed: val },
                })
              }
            />

            <ToggleRow
              label="Desplazamiento con borde del ratón"
              checked={draft.gameplay.edgeScrolling}
              onChange={(checked) =>
                onChange({
                  ...draft,
                  gameplay: { ...draft.gameplay, edgeScrolling: checked },
                })
              }
            />

            <ToggleRow
              label="Mostrar barras de vida siempre"
              checked={draft.gameplay.alwaysShowHealthBars}
              onChange={(checked) =>
                onChange({
                  ...draft,
                  gameplay: { ...draft.gameplay, alwaysShowHealthBars: checked },
                })
              }
            />

            <ToggleRow
              label="Formación automática de escuadrones"
              checked={draft.gameplay.autoSquadFormation}
              onChange={(checked) =>
                onChange({
                  ...draft,
                  gameplay: { ...draft.gameplay, autoSquadFormation: checked },
                })
              }
            />

            <ToggleRow
              label="Alertas tácticas de batalla"
              checked={draft.gameplay.battleAlerts}
              onChange={(checked) =>
                onChange({
                  ...draft,
                  gameplay: { ...draft.gameplay, battleAlerts: checked },
                })
              }
            />
          </>
        )}

        {activeTab === 'VIDEO' && (
          <div className="space-y-4">
            {/* Gamma / Brightness slider matching Warcraft 3 Negro — Brillo */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-emerald-50/90 font-medium">
                  Brillo / Gamma
                </span>
                <span className="font-mono text-xs tabular-nums text-[#5eff9d]">
                  {(draft.video.brightness / 100).toFixed(2)} ({draft.video.brightness}%)
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-emerald-100/70 shrink-0">
                  Negro
                </span>
                <input
                  type="range"
                  min={70}
                  max={130}
                  value={draft.video.brightness}
                  onChange={(e) =>
                    onChange({
                      ...draft,
                      video: {
                        ...draft.video,
                        brightness: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full necrotic-slider"
                />
                <span className="text-xs text-emerald-100/70 shrink-0">
                  Brillo
                </span>
              </div>
            </div>

            {/* Resolución (Pantalla actual / Predefinidas / Personalizada) */}
            <div className="space-y-2.5">
              <NecroticSelectRow
                label="Resolución:"
                value={draft.video.resolution}
                options={resolutionOptions}
                onChange={(val) =>
                  onChange({
                    ...draft,
                    video: { ...draft.video, resolution: val },
                  })
                }
              />

              {draft.video.resolution === 'custom' && (
                <div className="pl-2 sm:pl-4 pt-1 pb-1 flex flex-wrap items-center justify-between gap-3 border-b border-emerald-500/15">
                  <span className="text-xs text-emerald-100/65">
                    Escala personalizada (px)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={640}
                      max={7680}
                      aria-label="Ancho personalizado"
                      value={draft.video.customWidth}
                      onChange={(e) =>
                        onChange({
                          ...draft,
                          video: {
                            ...draft.video,
                            customWidth: Math.max(
                              640,
                              Math.min(7680, Number(e.target.value) || 640)
                            ),
                          },
                        })
                      }
                      className="w-20 px-2.5 py-1 text-xs font-mono tabular-nums bg-[#090e0c] border border-emerald-500/40 text-[#5eff9d] focus:outline-none focus:border-emerald-400"
                    />
                    <span className="text-xs text-emerald-100/50">×</span>
                    <input
                      type="number"
                      min={480}
                      max={4320}
                      aria-label="Alto personalizado"
                      value={draft.video.customHeight}
                      onChange={(e) =>
                        onChange({
                          ...draft,
                          video: {
                            ...draft.video,
                            customHeight: Math.max(
                              480,
                              Math.min(4320, Number(e.target.value) || 480)
                            ),
                          },
                        })
                      }
                      className="w-20 px-2.5 py-1 text-xs font-mono tabular-nums bg-[#090e0c] border border-emerald-500/40 text-[#5eff9d] focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modo de pantalla */}
            <SegmentedRow<DisplayMode>
              label="Modo de pantalla"
              options={['Pantalla completa', 'Sin bordes', 'Ventana']}
              value={draft.video.displayMode}
              onChange={(val) =>
                onChange({
                  ...draft,
                  video: { ...draft.video, displayMode: val },
                })
              }
            />

            {/* Warcraft 3 screenshot quality selectors */}
            <div className="pt-2 border-t border-emerald-500/15 space-y-2.5">
              <NecroticSelectRow
                label="Detalle modelo:"
                value={draft.video.modelDetail}
                options={QUALITY_OPTIONS}
                onChange={(val) =>
                  onChange({
                    ...draft,
                    video: {
                      ...draft.video,
                      modelDetail: val as Quality3Level,
                    },
                  })
                }
              />

              <NecroticSelectRow
                label="Calidad animación:"
                value={draft.video.animationQuality}
                options={QUALITY_OPTIONS}
                onChange={(val) =>
                  onChange({
                    ...draft,
                    video: {
                      ...draft.video,
                      animationQuality: val as Quality3Level,
                    },
                  })
                }
              />

              <NecroticSelectRow
                label="Calidad textura:"
                value={draft.video.textureQuality}
                options={QUALITY_OPTIONS}
                onChange={(val) =>
                  onChange({
                    ...draft,
                    video: {
                      ...draft.video,
                      textureQuality: val as Quality3Level,
                    },
                  })
                }
              />

              <NecroticSelectRow
                label="Partículas:"
                value={draft.video.particleDensity}
                options={QUALITY_OPTIONS}
                onChange={(val) =>
                  onChange({
                    ...draft,
                    video: {
                      ...draft.video,
                      particleDensity: val as Quality3Level,
                    },
                  })
                }
              />

              <NecroticSelectRow
                label="Luces:"
                value={draft.video.lightingQuality}
                options={QUALITY_OPTIONS}
                onChange={(val) =>
                  onChange({
                    ...draft,
                    video: {
                      ...draft.video,
                      lightingQuality: val as Quality3Level,
                    },
                  })
                }
              />

              <NecroticSelectRow
                label="Sombras unidad:"
                value={draft.video.unitShadows ? 'true' : 'false'}
                options={BOOL_OPTIONS}
                onChange={(val) =>
                  onChange({
                    ...draft,
                    video: {
                      ...draft.video,
                      unitShadows: val === 'true',
                    },
                  })
                }
              />

              <NecroticSelectRow
                label="Oclusión:"
                value={draft.video.occlusion ? 'true' : 'false'}
                options={BOOL_OPTIONS}
                onChange={(val) =>
                  onChange({
                    ...draft,
                    video: {
                      ...draft.video,
                      occlusion: val === 'true',
                    },
                  })
                }
              />

              <NecroticSelectRow
                label="Detalle de conjuro:"
                value={draft.video.spellDetail}
                options={QUALITY_OPTIONS}
                onChange={(val) =>
                  onChange({
                    ...draft,
                    video: {
                      ...draft.video,
                      spellDetail: val as Quality3Level,
                    },
                  })
                }
              />
            </div>

            {/* Escala de interfaz & V-Sync */}
            <div className="pt-2 border-t border-emerald-500/15 space-y-4">
              <SliderRow
                label="Escala de interfaz"
                value={draft.video.uiScale}
                min={85}
                max={115}
                unit="%"
                onChange={(val) =>
                  onChange({
                    ...draft,
                    video: { ...draft.video, uiScale: val },
                  })
                }
              />

              <ToggleRow
                label="Sincronización vertical (V-Sync)"
                checked={draft.video.vsync}
                onChange={(checked) =>
                  onChange({
                    ...draft,
                    video: { ...draft.video, vsync: checked },
                  })
                }
              />
            </div>
          </div>
        )}

        {activeTab === 'SOUND' && (
          <div className="space-y-5">
            <WarcraftSliderControl
              label="Volumen de los efectos de sonido:"
              checked={draft.sound.sfxEnabled}
              value={draft.sound.sfxVolume}
              onToggle={(checked) =>
                onChange({
                  ...draft,
                  sound: { ...draft.sound, sfxEnabled: checked },
                })
              }
              onChange={(val) =>
                onChange({
                  ...draft,
                  sound: { ...draft.sound, sfxVolume: val },
                })
              }
            />

            <WarcraftSliderControl
              label="Volumen de sonidos ambientales:"
              checked={draft.sound.ambientEnabled}
              value={draft.sound.ambientVolume}
              onToggle={(checked) =>
                onChange({
                  ...draft,
                  sound: { ...draft.sound, ambientEnabled: checked },
                })
              }
              onChange={(val) =>
                onChange({
                  ...draft,
                  sound: { ...draft.sound, ambientVolume: val },
                })
              }
            />

            <WarcraftSliderControl
              label="Volumen de la música:"
              checked={draft.sound.musicEnabled}
              value={draft.sound.musicVolume}
              subtitleHint="Sin pistas por el momento"
              onToggle={(checked) =>
                onChange({
                  ...draft,
                  sound: { ...draft.sound, musicEnabled: checked },
                })
              }
              onChange={(val) =>
                onChange({
                  ...draft,
                  sound: { ...draft.sound, musicVolume: val },
                })
              }
            />

            <div className="pt-4 border-t border-emerald-500/15 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
              <WarcraftCheckbox
                label="Sonidos ambientales"
                description="Ruidos de fondo y magia necrótica"
                checked={draft.sound.ambientEnabled}
                onChange={(checked) =>
                  onChange({
                    ...draft,
                    sound: { ...draft.sound, ambientEnabled: checked },
                  })
                }
              />

              <WarcraftCheckbox
                label="Sonidos de unidad"
                description="Voces de las unidades"
                checked={draft.sound.unitSoundsEnabled}
                onChange={(checked) =>
                  onChange({
                    ...draft,
                    sound: { ...draft.sound, unitSoundsEnabled: checked },
                  })
                }
              />

              <WarcraftCheckbox
                label="Sonido de movimiento"
                description="Al desplazar unidades"
                checked={draft.sound.movementSoundsEnabled}
                onChange={(checked) =>
                  onChange({
                    ...draft,
                    sound: { ...draft.sound, movementSoundsEnabled: checked },
                  })
                }
              />

              <WarcraftCheckbox
                label="Efectos de entorno"
                description="Cadenas e impactos del mundo"
                checked={draft.sound.environmentEffectsEnabled}
                onChange={(checked) =>
                  onChange({
                    ...draft,
                    sound: {
                      ...draft.sound,
                      environmentEffectsEnabled: checked,
                    },
                  })
                }
              />

              <WarcraftCheckbox
                label="Subtítulos"
                description="Diálogos y voces futuras"
                checked={draft.sound.subtitlesEnabled}
                onChange={(checked) =>
                  onChange({
                    ...draft,
                    sound: { ...draft.sound, subtitlesEnabled: checked },
                  })
                }
              />

              <WarcraftCheckbox
                label="Audio en segundo plano"
                description="Seguir sonando fuera de foco"
                checked={draft.sound.backgroundAudio}
                onChange={(checked) =>
                  onChange({
                    ...draft,
                    sound: { ...draft.sound, backgroundAudio: checked },
                  })
                }
              />
            </div>
          </div>
        )}
      </div>
      </div>
    </motion.section>
  );
}

function NecroticSelectRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleClickOutside);
    return () => window.removeEventListener('pointerdown', handleClickOutside);
  }, [open]);

  const currentLabel =
    options.find((opt) => opt.value === value)?.label ?? value;

  return (
    <div
      ref={containerRef}
      className="relative flex items-center justify-between gap-4"
    >
      <span className="text-sm text-emerald-50/90 font-medium shrink-0">
        {label}
      </span>

      <div className="relative w-60 sm:w-64">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => {
            necroticAudio.playClick();
            setOpen((prev) => !prev);
          }}
          className="w-full px-3.5 py-1.5 flex items-center justify-between gap-2 text-left text-xs font-medium bg-gradient-to-b from-[#161e1a] via-[#0b100e] to-[#070a09] border border-[#3a4b42] hover:border-emerald-400/75 text-[#5eff9d] shadow-[inset_0_1px_0_rgba(167,243,208,0.1)] cursor-pointer transition-colors"
        >
          <span className="truncate">{currentLabel}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 shrink-0 text-emerald-400 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && (
          <ul
            role="listbox"
            className="absolute right-0 left-0 mt-1 z-40 max-h-48 overflow-y-auto necrotic-scroll bg-[#0a100d] border border-emerald-400/55 shadow-[0_14px_30px_rgba(0,0,0,0.95)]"
          >
            {options.map((opt) => {
              const selected = opt.value === value;
              return (
                <li key={opt.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      necroticAudio.playClick();
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-emerald-950/90 text-white font-semibold'
                        : 'text-emerald-100/80 hover:bg-emerald-900/40 hover:text-[#5eff9d]'
                    }`}
                  >
                    {opt.label}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function WarcraftCheckbox({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => {
        necroticAudio.unlockAndStart();
        necroticAudio.playClick();
        onChange(!checked);
      }}
      className="flex items-start gap-3 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400"
    >
      <span
        aria-hidden="true"
        className={[
          'mt-0.5 w-5 h-5 shrink-0 flex items-center justify-center border transition-all duration-150',
          checked
            ? 'bg-gradient-to-b from-[#17281f] to-[#0a130e] border-emerald-400/80 shadow-[0_0_10px_rgba(74,222,128,0.28),inset_0_1px_0_rgba(167,243,208,0.2)]'
            : 'bg-[#090e0c] border-[#34443b] group-hover:border-emerald-500/50',
        ].join(' ')}
      >
        {checked && (
          <Check className="w-3.5 h-3.5 text-[#5eff9d] stroke-[3] drop-shadow-[0_0_6px_rgba(74,222,128,0.8)]" />
        )}
      </span>
      <span className="leading-tight">
        <span
          className={`block text-sm font-medium transition-colors ${
            checked
              ? 'text-[#5eff9d] group-hover:text-white'
              : 'text-emerald-100/55 group-hover:text-emerald-100/85'
          }`}
        >
          {label}
        </span>
        {description && (
          <span className="block mt-0.5 text-[11px] text-emerald-100/45">
            {description}
          </span>
        )}
      </span>
    </button>
  );
}

function WarcraftSliderControl({
  label,
  checked,
  value,
  subtitleHint,
  onToggle,
  onChange,
}: {
  label: string;
  checked: boolean;
  value: number;
  subtitleHint?: string;
  onToggle: (checked: boolean) => void;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <WarcraftCheckbox
          label={label}
          description={subtitleHint}
          checked={checked}
          onChange={onToggle}
        />
        <span
          className={`font-mono text-xs tabular-nums shrink-0 ${
            checked ? 'text-[#5eff9d]' : 'text-emerald-100/35'
          }`}
        >
          {value}%
        </span>
      </div>

      <div
        className={`pl-8 flex items-center gap-3 transition-opacity duration-150 ${
          checked ? 'opacity-100' : 'opacity-40 pointer-events-none'
        }`}
      >
        <span className="text-xs text-emerald-100/70 shrink-0">Bajo</span>
        <input
          type="range"
          min={0}
          max={100}
          disabled={!checked}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full necrotic-slider"
        />
        <span className="text-xs text-emerald-100/70 shrink-0">Alto</span>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-emerald-50/90 font-medium">{label}</span>
        <span className="font-mono text-xs tabular-nums text-[#5eff9d]">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full necrotic-slider"
      />
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <span className="text-sm text-emerald-50/90 font-medium">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => {
          necroticAudio.playClick();
          onChange(!checked);
        }}
        className={[
          'px-3 py-1.5 min-w-[82px] text-xs font-semibold border transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0',
          checked
            ? 'bg-emerald-950/90 border-emerald-400/70 text-[#5eff9d] shadow-[0_0_12px_rgba(52,211,153,0.22)]'
            : 'bg-[#0b100e] border-[#2d3b34] text-emerald-100/50 hover:text-emerald-100/80',
        ].join(' ')}
      >
        {checked ? 'Activado' : 'Desactivado'}
      </button>
    </div>
  );
}

function SegmentedRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="text-sm text-emerald-50/90 font-medium">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const isSelected = opt === value;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => {
                necroticAudio.playClick();
                onChange(opt);
              }}
              className={[
                'px-3 py-1.5 text-xs font-medium border transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0',
                isSelected
                  ? 'bg-emerald-950/90 border-emerald-400/80 text-[#5eff9d] shadow-[0_0_10px_rgba(52,211,153,0.2)]'
                  : 'bg-[#0b100e] border-[#2b3831] text-emerald-100/60 hover:text-emerald-100 hover:border-emerald-500/40',
              ].join(' ')}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}
