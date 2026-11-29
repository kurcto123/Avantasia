import { ChevronDown, ChevronUp } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import {
  getHudTextureCandidates,
  getMedalIconCandidates,
  useImageAsset,
} from '../assets/assetManifest';
import { necroticAudio } from '../audio/necroticAudio';
import { AssetGraphic } from './AssetGraphic';
import { NecroticEdgeSparks } from './NecroticEdgeSparks';
import { useNecroticTooltip } from './NecroticTooltip';

export interface GrimAchievement {
  id: string;
  title: string;
  mission: string;
  lore: string;
  unlocked: boolean;
  sigil: 'crown' | 'chains' | 'citadel' | 'blade';
}

interface GrimAchievementsScrollProps {
  achievements: GrimAchievement[];
}

export function GrimAchievementsScroll({
  achievements,
}: GrimAchievementsScrollProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(
    achievements[0]?.id ?? 'awakening'
  );
  const tooltipCtx = useNecroticTooltip();
  const parchmentBgUrl = useImageAsset(
    getHudTextureCandidates('pergamino_logros')
  );

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const selected =
    achievements.find((a) => a.id === selectedId) ?? achievements[0];

  return (
    <motion.aside
      initial={{ opacity: 0, y: 18 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] },
      }}
      exit={{ opacity: 0, y: 12, transition: { duration: 0.2 } }}
      aria-label="Logros Sombríos"
      className="relative w-full max-w-[390px] pointer-events-auto"
    >
      <NecroticEdgeSparks active={!collapsed} variant="panel" />

      {/* Top ancient wrought-iron scroll rod */}
      <div
        aria-hidden="true"
        className="relative z-10 -mx-1.5 h-3.5 rounded-sm bg-gradient-to-b from-[#4a3e2c] via-[#1c1712] to-[#0f0c09] border border-[#7c6648]/60 shadow-[0_6px_14px_rgba(0,0,0,0.9)] flex items-center justify-between px-1"
      >
        <span className="w-2.5 h-4 -ml-1 rounded-xs bg-gradient-to-b from-[#6b563b] to-[#241c13] border border-[#8f7754]/70" />
        <span className="h-[1px] flex-1 mx-2 bg-emerald-400/25" />
        <span className="w-2.5 h-4 -mr-1 rounded-xs bg-gradient-to-b from-[#6b563b] to-[#241c13] border border-[#8f7754]/70" />
      </div>

      {/* Aged charred parchment body */}
      <div
        className="relative px-5 py-4 border-x border-[#6a573d]/55 shadow-[0_22px_52px_rgba(0,0,0,0.9)] bg-cover bg-center"
        style={{
          background: parchmentBgUrl
            ? `linear-gradient(180deg, rgba(16, 13, 10, 0.72), rgba(12, 10, 8, 0.85)), url("${parchmentBgUrl}") center/cover`
            : 'radial-gradient(circle at 22% 18%, rgba(74, 222, 128, 0.08) 0%, transparent 48%), radial-gradient(circle at 82% 85%, rgba(161, 124, 72, 0.14) 0%, transparent 52%), linear-gradient(180deg, rgba(34, 28, 21, 0.96) 0%, rgba(22, 18, 14, 0.97) 52%, rgba(15, 13, 11, 0.98) 100%)',
        }}
      >
        {/* Inner weathered parchment border */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 border border-[#7f694b]/25"
        />

        {/* Scroll Header */}
        <div className="relative z-10 flex items-center justify-between gap-3 pb-2.5 border-b border-[#7a6447]/35">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold tracking-wider text-[#e9d5b5] drop-shadow-[0_0_10px_rgba(74,222,128,0.28)]">
              Logros Sombríos
            </h2>
            <p className="text-[11px] text-[#cbb694]/70 tabular-nums">
              Medallas arcanas · {unlockedCount} de {achievements.length} selladas
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              necroticAudio.playClick();
              setCollapsed((prev) => !prev);
            }}
            aria-expanded={!collapsed}
            aria-label={
              collapsed
                ? 'Desplegar pergamino de logros'
                : 'Enrollar pergamino de logros'
            }
            className="p-1.5 border border-[#745f43]/50 bg-[#17130f]/90 text-[#d8c19e] hover:text-[#6effa8] hover:border-emerald-400/60 transition-colors cursor-pointer"
          >
            {collapsed ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>

        {!collapsed && (
          <div className="relative z-10 mt-3 space-y-3">
            {/* Arcane Medals Grid */}
            <div className="grid grid-cols-4 gap-2">
              {achievements.map((item) => {
                const isSelected = item.id === selected?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      necroticAudio.playClick();
                      setSelectedId(item.id);
                    }}
                    onMouseEnter={(e) => {
                      necroticAudio.playHover();
                      tooltipCtx?.showTooltip({
                        title: item.title,
                        description: `${
                          item.unlocked ? 'Obtenida' : 'Sellada'
                        } · ${item.mission}`,
                        placement: 'top',
                        rect: e.currentTarget.getBoundingClientRect(),
                      });
                    }}
                    onMouseLeave={() => tooltipCtx?.hideTooltip()}
                    aria-label={`${item.title} (${
                      item.unlocked ? 'Obtenida' : 'Sellada'
                    })`}
                    className={[
                      'relative flex flex-col items-center justify-center p-2 border transition-all duration-150 cursor-pointer',
                      isSelected
                        ? 'bg-[#19231b]/90 border-emerald-400/75 shadow-[0_0_14px_rgba(52,211,153,0.22)]'
                        : item.unlocked
                        ? 'bg-[#1a1612]/80 border-[#7a6447]/45 hover:border-emerald-400/55'
                        : 'bg-[#12100d]/85 border-[#40362a]/50 opacity-60 hover:opacity-85',
                    ].join(' ')}
                  >
                    <div className="w-[34px] h-[34px] flex items-center justify-center">
                      <AssetGraphic
                        candidates={getMedalIconCandidates(item.id)}
                        alt={item.title}
                        className={`w-full h-full object-contain ${
                          item.unlocked ? '' : 'grayscale opacity-65'
                        }`}
                        fallback={
                          <ArcaneMedalSvg
                            sigil={item.sigil}
                            unlocked={item.unlocked}
                          />
                        }
                      />
                    </div>
                    <span
                      className={`mt-1 text-[10px] font-medium truncate max-w-full ${
                        item.unlocked
                          ? 'text-[#6effa8]'
                          : 'text-[#a39279]/75'
                      }`}
                    >
                      {item.unlocked ? 'Obtenida' : 'Sellada'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Medal Parchment Inscription */}
            {selected && (
              <div className="pt-2.5 border-t border-[#7a6447]/30 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-display text-xs sm:text-sm font-bold tracking-wide ${
                      selected.unlocked ? 'text-[#7bffb0]' : 'text-[#c4b092]'
                    }`}
                  >
                    {selected.title}
                  </span>
                  <span
                    className={`text-[11px] font-medium shrink-0 ${
                      selected.unlocked ? 'text-emerald-300' : 'text-[#9e8b70]'
                    }`}
                  >
                    {selected.unlocked ? 'Obtenida' : 'Sellada'}
                  </span>
                </div>
                <div className="text-[11px] font-medium text-[#d8c19e]/85">
                  {selected.mission}
                </div>
                <p className="text-[11px] leading-relaxed text-[#b9a587]/80">
                  {selected.lore}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom ancient wrought-iron scroll rod */}
      <div
        aria-hidden="true"
        className="relative z-10 -mx-1.5 h-3.5 rounded-sm bg-gradient-to-b from-[#4a3e2c] via-[#1c1712] to-[#0f0c09] border border-[#7c6648]/60 shadow-[0_8px_16px_rgba(0,0,0,0.95)] flex items-center justify-between px-1"
      >
        <span className="w-2.5 h-4 -ml-1 rounded-xs bg-gradient-to-b from-[#6b563b] to-[#241c13] border border-[#8f7754]/70" />
        <span className="h-[1px] flex-1 mx-2 bg-emerald-400/20" />
        <span className="w-2.5 h-4 -mr-1 rounded-xs bg-gradient-to-b from-[#6b563b] to-[#241c13] border border-[#8f7754]/70" />
      </div>
    </motion.aside>
  );
}

function ArcaneMedalSvg({
  sigil,
  unlocked,
}: {
  sigil: GrimAchievement['sigil'];
  unlocked: boolean;
}) {
  const rim = unlocked ? '#b8945a' : '#534737';
  const rune = unlocked ? '#5eff9d' : '#6c6254';
  const fill = unlocked ? '#13241a' : '#181410';

  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 36 36"
      className={
        unlocked
          ? 'drop-shadow-[0_0_8px_rgba(74,222,128,0.45)]'
          : 'opacity-70'
      }
    >
      {/* Octagonal arcane medallion frame */}
      <polygon
        points="18,2 29,7 34,18 29,29 18,34 7,29 2,18 7,7"
        fill={fill}
        stroke={rim}
        strokeWidth="1.6"
      />
      <circle
        cx="18"
        cy="18"
        r="11"
        fill="none"
        stroke={rune}
        strokeWidth="0.9"
        strokeDasharray="3 2"
        strokeOpacity={unlocked ? 0.85 : 0.4}
      />

      {sigil === 'crown' && (
        <path
          d="M10 23 L11.5 13 L15.5 17 L18 11 L20.5 17 L24.5 13 L26 23 Z"
          fill="none"
          stroke={rune}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}

      {sigil === 'chains' && (
        <g stroke={rune} strokeWidth="1.5" fill="none">
          <rect x="10" y="14" width="9" height="6" rx="3" transform="rotate(-25 14 17)" />
          <rect x="17" y="16" width="9" height="6" rx="3" transform="rotate(-25 21 19)" />
        </g>
      )}

      {sigil === 'citadel' && (
        <path
          d="M11 24 L14 14 L18 9 L22 14 L25 24 Z M15 24 L18 18 L21 24"
          fill="none"
          stroke={rune}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}

      {sigil === 'blade' && (
        <path
          d="M24 10 L14 20 M12 18 L18 24 M11 25 L14 22"
          fill="none"
          stroke={rune}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
