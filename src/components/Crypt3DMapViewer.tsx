import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Sliders,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { necroticAudio } from '../audio/necroticAudio';
import {
  CryptSceneController,
  type BlenderOverrideStatus,
  type CryptCameraPresetId,
  type GlbExportScope,
} from '../scene/crypt/CryptSceneController';
import type { AvantasiaSettings, Quality3Level } from '../types/menu';

interface Crypt3DMapViewerProps {
  settings: AvantasiaSettings;
  onSettingsChange: (next: AvantasiaSettings) => void;
  onBack: () => void;
}

type DockTab = 'CAMERAS' | 'QUALITY' | 'BLENDER';

const CAMERA_PRESETS: { id: CryptCameraPresetId; label: string }[] = [
  { id: 'general', label: 'Vista General' },
  { id: 'campamento', label: 'Campamento' },
  { id: 'saqueadores', label: 'Saqueadores y Cofre' },
  { id: 'altar', label: 'Altar y Ataúd' },
  { id: 'rey_caido', label: 'El Rey Caído' },
];

const QUALITY_LEVELS: Quality3Level[] = ['Bajo', 'Medio', 'Alto'];

export function Crypt3DMapViewer({
  settings,
  onSettingsChange,
  onBack,
}: Crypt3DMapViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<CryptSceneController | null>(null);

  const [dockOpen, setDockOpen] = useState(true);
  const [dockTab, setDockTab] = useState<DockTab>('CAMERAS');
  const [activePreset, setActivePreset] =
    useState<CryptCameraPresetId>('general');
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState<GlbExportScope | null>(null);
  const [blenderStatus, setBlenderStatus] = useState<BlenderOverrideStatus>({
    customModelsLoaded: [],
  });

  // Mount Three.js Crypt Scene once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new CryptSceneController(
      el,
      settings.video,
      (status) => setBlenderStatus(status)
    );
    controllerRef.current = controller;

    return () => {
      controllerRef.current = null;
      controller.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push live Video Settings updates straight into WebGL scene
  useEffect(() => {
    controllerRef.current?.applyVideoSettings(settings.video);
  }, [settings.video]);

  // Keyboard shortcuts: H toggles dock, Escape goes back
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'h') {
        e.preventDefault();
        necroticAudio.playClick();
        setDockOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        necroticAudio.playClick();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  const updateVideoField = <K extends keyof AvantasiaSettings['video']>(
    field: K,
    value: AvantasiaSettings['video'][K]
  ) => {
    necroticAudio.playClick();
    onSettingsChange({
      ...settings,
      video: {
        ...settings.video,
        [field]: value,
      },
    });
  };

  const handleSelectCamera = (id: CryptCameraPresetId) => {
    necroticAudio.playClick();
    setActivePreset(id);
    controllerRef.current?.focusPreset(id);
  };

  const handleExport = async (scope: GlbExportScope, label: string) => {
    if (!controllerRef.current || exporting) return;
    necroticAudio.playClick();
    setExporting(scope);
    setExportMessage(`Exportando ${label} a formato .glb para Blender...`);
    try {
      await controllerRef.current.exportToGlb(scope);
      necroticAudio.playSaveConfirm();
      setExportMessage(`Descarga iniciada: ${label} (.glb listo para Blender).`);
    } catch {
      setExportMessage('Error al exportar el modelo .glb.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#040706] select-none">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Top-Left Minimal Header Overlay (No backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 z-20 flex items-center justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 bg-[#070b09]/92 border border-emerald-500/40 shadow-[0_8px_24px_rgba(0,0,0,0.85)]">
          <button
            type="button"
            onClick={() => {
              necroticAudio.playClick();
              onBack();
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-display font-bold tracking-wider bg-[#101914] border border-[#3a4f44] hover:border-emerald-400 text-[#5eff9d] hover:text-white cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Volver
          </button>
          <div className="h-5 w-[1px] bg-emerald-500/25" />
          <div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-amber-300/90 font-semibold">
              Capítulo I · Entorno 3D
            </div>
            <h1 className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white leading-tight">
              Cripta Antigua del Rey Caído
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            necroticAudio.playClick();
            setDockOpen((prev) => !prev);
          }}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 text-xs font-display font-bold tracking-wider bg-[#070b09]/92 border border-emerald-500/40 hover:border-emerald-400 text-emerald-100 hover:text-white shadow-[0_8px_20px_rgba(0,0,0,0.85)] cursor-pointer transition-colors"
        >
          {dockOpen ? (
            <>
              Ocultar panel (H)
              <ChevronDown className="w-3.5 h-3.5 text-[#5eff9d]" />
            </>
          ) : (
            <>
              Mostrar panel (H)
              <ChevronUp className="w-3.5 h-3.5 text-[#5eff9d]" />
            </>
          )}
        </button>
      </div>

      {/* Collapsible Bottom Dock */}
      {dockOpen && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3 sm:px-6">
          <div className="pointer-events-auto w-full max-w-4xl bg-[#070b09]/95 border border-emerald-500/45 shadow-[0_18px_48px_rgba(0,0,0,0.94)]">
            {/* Dock Navigation Tabs */}
            <div className="flex items-center justify-between border-b border-emerald-500/20 px-3 py-2 gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    necroticAudio.playClick();
                    setDockTab('CAMERAS');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-bold tracking-wider border cursor-pointer transition-colors ${
                    dockTab === 'CAMERAS'
                      ? 'bg-emerald-950/90 border-emerald-400 text-[#5eff9d]'
                      : 'bg-[#0b120e] border-[#2c3b33] text-emerald-100/75 hover:text-white'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  Cámaras
                </button>
                <button
                  type="button"
                  onClick={() => {
                    necroticAudio.playClick();
                    setDockTab('QUALITY');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-bold tracking-wider border cursor-pointer transition-colors ${
                    dockTab === 'QUALITY'
                      ? 'bg-emerald-950/90 border-emerald-400 text-[#5eff9d]'
                      : 'bg-[#0b120e] border-[#2c3b33] text-emerald-100/75 hover:text-white'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  Gráficos ({settings.video.modelDetail})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    necroticAudio.playClick();
                    setDockTab('BLENDER');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-bold tracking-wider border cursor-pointer transition-colors ${
                    dockTab === 'BLENDER'
                      ? 'bg-emerald-950/90 border-emerald-400 text-[#5eff9d]'
                      : 'bg-[#0b120e] border-[#2c3b33] text-emerald-100/75 hover:text-white'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  Blender (.glb)
                </button>
              </div>

              <span className="text-[11px] text-emerald-100/55 hidden sm:inline">
                Arrastrar: rotar · Rueda: zoom · WASD/Flechas: mover cámara
              </span>
            </div>

            {/* Tab Content */}
            <div className="p-3 sm:p-4">
              {dockTab === 'CAMERAS' && (
                <div className="flex flex-wrap items-center gap-2">
                  {CAMERA_PRESETS.map((preset) => {
                    const active = activePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectCamera(preset.id)}
                        className={`px-3.5 py-2 text-xs font-display font-bold tracking-wide border cursor-pointer transition-colors ${
                          active
                            ? 'bg-gradient-to-b from-[#1a3326] to-[#0b1812] border-emerald-400 text-[#5eff9d]'
                            : 'bg-[#0c130f] border-[#2d3d35] text-emerald-100/80 hover:border-emerald-400/60 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {dockTab === 'QUALITY' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <QualitySelector
                    label="Detalle de modelo"
                    value={settings.video.modelDetail}
                    onChange={(v) => updateVideoField('modelDetail', v)}
                  />
                  <QualitySelector
                    label="Calidad de animación"
                    value={settings.video.animationQuality}
                    onChange={(v) => updateVideoField('animationQuality', v)}
                  />
                  <QualitySelector
                    label="Calidad de textura"
                    value={settings.video.textureQuality}
                    onChange={(v) => updateVideoField('textureQuality', v)}
                  />
                  <QualitySelector
                    label="Partículas"
                    value={settings.video.particleDensity}
                    onChange={(v) => updateVideoField('particleDensity', v)}
                  />
                  <QualitySelector
                    label="Luces"
                    value={settings.video.lightingQuality}
                    onChange={(v) => updateVideoField('lightingQuality', v)}
                  />
                  <QualitySelector
                    label="Detalles de conjuros"
                    value={settings.video.spellDetail}
                    onChange={(v) => updateVideoField('spellDetail', v)}
                  />

                  {/* Toggles: Sombras + Oclusión */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-emerald-100/70 font-medium">
                      Sombras y Oclusión
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateVideoField(
                            'unitShadows',
                            !settings.video.unitShadows
                          )
                        }
                        className={`flex-1 py-1.5 px-2 border text-[11px] font-semibold cursor-pointer ${
                          settings.video.unitShadows
                            ? 'bg-emerald-950 border-emerald-400 text-[#5eff9d]'
                            : 'bg-[#0b100d] border-[#2e3b34] text-emerald-100/50'
                        }`}
                      >
                        Sombras
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateVideoField(
                            'occlusion',
                            !settings.video.occlusion
                          )
                        }
                        className={`flex-1 py-1.5 px-2 border text-[11px] font-semibold cursor-pointer ${
                          settings.video.occlusion
                            ? 'bg-emerald-950 border-emerald-400 text-[#5eff9d]'
                            : 'bg-[#0b100d] border-[#2e3b34] text-emerald-100/50'
                        }`}
                      >
                        Oclusión
                      </button>
                    </div>
                  </div>

                  {/* Brightness slider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-emerald-100/70 font-medium">
                      <span>Brillo</span>
                      <span className="font-mono text-[#5eff9d]">
                        {settings.video.brightness}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={70}
                      max={130}
                      step={5}
                      value={settings.video.brightness}
                      onChange={(e) =>
                        updateVideoField('brightness', Number(e.target.value))
                      }
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {dockTab === 'BLENDER' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={exporting !== null}
                      onClick={() => handleExport('all', 'Cripta Completa')}
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold border bg-emerald-950/85 border-emerald-400/80 text-[#5eff9d] hover:text-white cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar Cripta Completa (.glb)
                    </button>
                    <button
                      type="button"
                      disabled={exporting !== null}
                      onClick={() =>
                        handleExport('king_sarcophagus', 'Ataúd y Rey Caído')
                      }
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold border bg-[#0d1511] border-[#384d42] text-emerald-100 hover:border-emerald-400 hover:text-white cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Ataúd y Rey Caído (.glb)
                    </button>
                    <button
                      type="button"
                      disabled={exporting !== null}
                      onClick={() =>
                        handleExport(
                          'characters_camp',
                          'Campamento y Personajes'
                        )
                      }
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold border bg-[#0d1511] border-[#384d42] text-emerald-100 hover:border-emerald-400 hover:text-white cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Campamento y Personajes (.glb)
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-emerald-100/70 border-t border-emerald-500/15 pt-2">
                    <span>
                      Para usar modelos editados en Blender, colócalos en{' '}
                      <code className="text-[#5eff9d]">
                        public/assets/models/
                      </code>{' '}
                      (por ejemplo{' '}
                      <code className="text-amber-300/90">rey_caido.glb</code>,{' '}
                      <code className="text-amber-300/90">
                        ataud_rey_caido.glb
                      </code>{' '}
                      o{' '}
                      <code className="text-amber-300/90">cripta_mapa.glb</code>
                      ).
                    </span>
                    {blenderStatus.customModelsLoaded.length > 0 && (
                      <span className="text-[#5eff9d] font-semibold shrink-0">
                        Modelos cargados:{' '}
                        {blenderStatus.customModelsLoaded.join(', ')}
                      </span>
                    )}
                  </div>

                  {exportMessage && (
                    <div className="text-xs text-amber-300 font-medium">
                      {exportMessage}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function QualitySelector({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Quality3Level;
  onChange: (next: Quality3Level) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] text-emerald-100/70 font-medium">{label}</div>
      <div className="grid grid-cols-3 border border-[#2c3b33] bg-[#0a100d]">
        {QUALITY_LEVELS.map((lvl) => {
          const active = value === lvl;
          return (
            <button
              key={lvl}
              type="button"
              onClick={() => onChange(lvl)}
              className={`py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                active
                  ? 'bg-emerald-900/80 text-[#5eff9d]'
                  : 'text-emerald-100/60 hover:text-white'
              }`}
            >
              {lvl}
            </button>
          );
        })}
      </div>
    </div>
  );
}
