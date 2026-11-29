import { Crown, Shield, Skull, Sparkles, Swords, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import {
  getItemIconCandidates,
  getUnitPortraitCandidates,
} from '../assets/assetManifest';
import { necroticAudio } from '../audio/necroticAudio';
import {
  computeHeroStats,
  HERO_EQUIPMENT_SLOTS,
  type EquipmentItem,
  type EquipmentSlotId,
  type EquipmentSlotMeta,
  type UnitDefinition,
} from '../types/gameData';
import { AssetGraphic } from './AssetGraphic';

interface HeroCharacterModalProps {
  heroName: string;
  heroDef: UnitDefinition;
  heroLevel?: number;
  permanentBonus?: { strength?: number; agility?: number; intellect?: number };
  currentHp: number;
  equipped: Partial<Record<EquipmentSlotId, EquipmentItem>>;
  backpack: EquipmentItem[];
  onEquipItem: (item: EquipmentItem, targetSlot?: EquipmentSlotId) => void;
  onUnequipSlot: (slotId: EquipmentSlotId) => void;
  onClose: () => void;
}

const RARITY_COLOR: Record<EquipmentItem['rarity'], string> = {
  Común: 'border-emerald-200/40 text-emerald-100',
  Raro: 'border-sky-400/75 text-sky-300',
  Épico: 'border-purple-400/85 text-purple-300',
};

export function HeroCharacterModal({
  heroName,
  heroDef,
  heroLevel = 1,
  permanentBonus,
  currentHp,
  equipped,
  backpack,
  onEquipItem,
  onUnequipSlot,
  onClose,
}: HeroCharacterModalProps) {
  const [selectedSlotId, setSelectedSlotId] = useState<EquipmentSlotId | null>(
    null
  );

  const stats = useMemo(
    () => computeHeroStats(heroDef, equipped, heroLevel, permanentBonus),
    [heroDef, equipped, heroLevel, permanentBonus]
  );

  const leftSlots = HERO_EQUIPMENT_SLOTS.filter((s) => s.side === 'left');
  const rightSlots = HERO_EQUIPMENT_SLOTS.filter((s) => s.side === 'right');
  const bottomSlots = HERO_EQUIPMENT_SLOTS.filter((s) => s.side === 'bottom');

  const selectedSlotMeta =
    HERO_EQUIPMENT_SLOTS.find((s) => s.id === selectedSlotId) ?? null;

  const filteredBackpack = useMemo(() => {
    const equippableOnly = backpack.filter((item) => item.category !== 'consumable');
    if (!selectedSlotMeta) return equippableOnly;
    const matching = equippableOnly.filter(
      (item) => item.slotGroup === selectedSlotMeta.group
    );
    const others = equippableOnly.filter(
      (item) => item.slotGroup !== selectedSlotMeta.group
    );
    return [...matching, ...others];
  }, [backpack, selectedSlotMeta]);

  const isUndead = heroDef.raceKey === 'UNDEAD';
  const displayTitle = heroDef.heroTitle ?? heroName;
  const primaryAttrLabel = heroDef.heroBaseStats?.primaryStat ?? 'Fuerza';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Inventario de ${heroName}`}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 select-none"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.18 }}
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto necrotic-scroll bg-gradient-to-b from-[#141d18] via-[#0b110e] to-[#060908] border-2 border-[#3f5549] shadow-[0_28px_80px_rgba(0,0,0,0.96),inset_0_1px_0_rgba(167,243,208,0.16)] p-4 sm:p-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3.5 border-b border-emerald-500/20">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 overflow-hidden flex items-center justify-center border-2 ${
                isUndead
                  ? 'bg-emerald-950/80 border-emerald-400/75 text-[#5eff9d]'
                  : 'bg-sky-950/80 border-sky-400/75 text-sky-300'
              }`}
            >
              <AssetGraphic
                candidates={getUnitPortraitCandidates(heroDef)}
                alt={heroName}
                className="w-full h-full object-cover"
                fallback={
                  isUndead ? (
                    <Skull className="w-6 h-6" />
                  ) : (
                    <Crown className="w-6 h-6" />
                  )
                }
              />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white tracking-wide">
                {heroName}{' '}
                <span className="text-sm font-normal text-amber-300/90">
                  · Nivel {stats.level} {displayTitle}
                </span>
              </h2>
              <p className="text-xs text-emerald-100/70">
                Raza: <span className="text-[#5eff9d]">{heroDef.raceTag}</span>{' '}
                · Tipo:{' '}
                <span className="text-amber-300">{heroDef.unitTypeTag}</span> ·
                Atributo primario:{' '}
                <span className="text-amber-200 font-semibold">{primaryAttrLabel}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              necroticAudio.playClick();
              onClose();
            }}
            className="px-2.5 py-1.5 flex items-center gap-1.5 text-xs border border-[#3a4b42] text-emerald-100/75 hover:text-white hover:border-emerald-400/75 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Cerrar (C)</span>
          </button>
        </div>

        {/* Main WoW Paperdoll + Stats + Backpack Grid */}
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-[1.35fr_0.95fr] gap-5">
          {/* Left: WoW-style Character Equipment Frame */}
          <div className="bg-[#070b09]/90 border border-[#2f3f36] p-4 space-y-4">
            <div className="grid grid-cols-[1fr_1.35fr_1fr] gap-3 items-stretch">
              {/* Left 5 slots: Cabeza, Cuello, Capa, Pecho, Brazaletes */}
              <div className="flex flex-col gap-2">
                {leftSlots.map((slot) => (
                  <EquipmentSlotButton
                    key={slot.id}
                    slot={slot}
                    item={equipped[slot.id]}
                    selected={selectedSlotId === slot.id}
                    onClick={() => {
                      necroticAudio.playClick();
                      setSelectedSlotId(slot.id);
                    }}
                    onDoubleClick={() => {
                      if (equipped[slot.id]) {
                        necroticAudio.playClick();
                        onUnequipSlot(slot.id);
                      }
                    }}
                  />
                ))}
              </div>

              {/* Center Hero Paperdoll & Live Scaled Stats */}
              <div className="bg-gradient-to-b from-[#0d1612] via-[#080d0b] to-[#050807] border border-emerald-500/25 p-3 flex flex-col justify-between space-y-3">
                {/* Hero Emblem */}
                <div className="flex flex-col items-center justify-center py-2 border-b border-emerald-500/15">
                  <div
                    className={`w-16 h-16 rounded-full overflow-hidden flex items-center justify-center border-2 ${
                      isUndead
                        ? 'bg-emerald-950/60 border-emerald-400/75 shadow-[0_0_24px_rgba(52,211,153,0.28)]'
                        : 'bg-sky-950/60 border-sky-400/75 shadow-[0_0_24px_rgba(56,189,248,0.28)]'
                    }`}
                  >
                    <AssetGraphic
                      candidates={getUnitPortraitCandidates(heroDef)}
                      alt={heroName}
                      className="w-full h-full object-cover"
                      fallback={
                        isUndead ? (
                          <Skull className="w-8 h-8 text-[#5eff9d]" />
                        ) : (
                          <Crown className="w-8 h-8 text-sky-300" />
                        )
                      }
                    />
                  </div>
                  <div className="mt-2 font-mono text-xs tabular-nums text-emerald-300">
                    {Math.round(currentHp)} / {stats.maxHp} PV
                  </div>
                </div>

                {/* Live Derived Stats scaled by Fuerza */}
                <dl className="space-y-1.5 text-xs">
                  <StatRow
                    label="Fuerza (Principal)"
                    value={String(stats.strength)}
                    highlight
                  />
                  <StatRow label="Agilidad" value={String(stats.agility)} />
                  <StatRow label="Intelecto" value={String(stats.intellect)} />
                  <div className="pt-1.5 mt-1.5 border-t border-emerald-500/15 space-y-1.5">
                    <StatRow
                      label="Daño de ataque"
                      value={`${stats.damageMin} - ${stats.damageMax}`}
                    />
                    <StatRow label="Armadura" value={String(stats.armor)} />
                    <StatRow
                      label="Regeneración"
                      value={`${stats.hpRegenPerSec}/s`}
                    />
                    {heroDef.bonusRule && (
                      <div className="pt-1 text-[11px] text-amber-300/90 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span>{heroDef.bonusRule.targetLabel}</span>
                      </div>
                    )}
                  </div>
                </dl>
              </div>

              {/* Right 5 slots: Guantes, Cinturón, Piernas, Pies, Anillo 1 */}
              <div className="flex flex-col gap-2">
                {rightSlots.map((slot) => (
                  <EquipmentSlotButton
                    key={slot.id}
                    slot={slot}
                    item={equipped[slot.id]}
                    selected={selectedSlotId === slot.id}
                    onClick={() => {
                      necroticAudio.playClick();
                      setSelectedSlotId(slot.id);
                    }}
                    onDoubleClick={() => {
                      if (equipped[slot.id]) {
                        necroticAudio.playClick();
                        onUnequipSlot(slot.id);
                      }
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Bottom 3 accessory slots: Anillo 2, Abalorio 1, Abalorio 2 */}
            <div className="pt-2 border-t border-emerald-500/15 grid grid-cols-3 gap-2">
              {bottomSlots.map((slot) => (
                <EquipmentSlotButton
                  key={slot.id}
                  slot={slot}
                  item={equipped[slot.id]}
                  selected={selectedSlotId === slot.id}
                  onClick={() => {
                    necroticAudio.playClick();
                    setSelectedSlotId(slot.id);
                  }}
                  onDoubleClick={() => {
                    if (equipped[slot.id]) {
                      necroticAudio.playClick();
                      onUnequipSlot(slot.id);
                    }
                  }}
                />
              ))}
            </div>

            <p className="text-[11px] text-emerald-100/50">
              Cada punto de <strong className="text-amber-200">Fuerza</strong>{' '}
              añade +25 de Salud máxima, +1.5 de Daño base y +0.08/s de
              regeneración. Haz doble clic en una ranura equipada para
              desequipar.
            </p>
          </div>

          {/* Right: Hero Arsenal / Backpack */}
          <div className="bg-[#070b09]/90 border border-[#2f3f36] p-4 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-emerald-500/15">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#5eff9d]">
                    Mochila y Reliquias del Héroe
                  </h3>
                  <p className="text-[11px] text-emerald-100/55">
                    {selectedSlotMeta
                      ? `Filtrado para: ${selectedSlotMeta.label}`
                      : 'Haz clic en cualquier objeto para equiparlo'}
                  </p>
                </div>
                {selectedSlotMeta && (
                  <button
                    type="button"
                    onClick={() => setSelectedSlotId(null)}
                    className="text-[11px] text-amber-300 hover:text-white cursor-pointer"
                  >
                    Ver todo
                  </button>
                )}
              </div>

              <div className="mt-3 max-h-[370px] overflow-y-auto necrotic-scroll space-y-2 pr-1">
                {filteredBackpack.length === 0 ? (
                  <div className="py-10 text-center text-xs text-emerald-100/45">
                    Todos los objetos de la mochila han sido equipados.
                  </div>
                ) : (
                  filteredBackpack.map((item) => {
                    const matchesFilter =
                      !selectedSlotMeta ||
                      item.slotGroup === selectedSlotMeta.group;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          necroticAudio.playSaveConfirm();
                          onEquipItem(
                            item,
                            selectedSlotMeta &&
                              selectedSlotMeta.group === item.slotGroup
                              ? selectedSlotMeta.id
                              : undefined
                          );
                        }}
                        className={`w-full p-2.5 text-left border transition-colors cursor-pointer bg-[#0a100d] hover:bg-emerald-950/45 ${
                          matchesFilter
                            ? RARITY_COLOR[item.rarity]
                            : 'border-[#25302a] opacity-55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">
                            {item.name}
                          </span>
                          <span className="text-[10px] uppercase tracking-wider text-emerald-100/60 shrink-0">
                            {slotGroupLabel(item.slotGroup)}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[11px] tabular-nums text-emerald-200/80">
                          {item.strengthBonus > 0 && (
                            <span className="text-amber-300">
                              +{item.strengthBonus} Fuerza
                            </span>
                          )}
                          {item.agilityBonus > 0 && (
                            <span>+{item.agilityBonus} Agi</span>
                          )}
                          {item.damageBonus > 0 && (
                            <span>+{item.damageBonus} Daño</span>
                          )}
                          {item.armorBonus > 0 && (
                            <span>+{item.armorBonus} Arm</span>
                          )}
                          {item.hpBonus > 0 && (
                            <span>+{item.hpBonus} Salud</span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {selectedSlotId && equipped[selectedSlotId] && (
              <button
                type="button"
                onClick={() => {
                  necroticAudio.playClick();
                  onUnequipSlot(selectedSlotId);
                }}
                className="w-full py-2 text-xs font-display font-bold border border-amber-400/60 bg-amber-950/35 text-amber-200 hover:text-white cursor-pointer"
              >
                Desequipar {selectedSlotMeta?.label}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function EquipmentSlotButton({
  slot,
  item,
  selected,
  onClick,
  onDoubleClick,
}: {
  slot: EquipmentSlotMeta;
  item?: EquipmentItem;
  selected: boolean;
  onClick: () => void;
  onDoubleClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={[
        'w-full px-2.5 py-2 flex items-center gap-2 text-left border transition-colors cursor-pointer',
        selected
          ? 'bg-emerald-950/85 border-emerald-400 text-white shadow-[0_0_12px_rgba(52,211,153,0.22)]'
          : item
          ? `bg-[#0c1410] ${RARITY_COLOR[item.rarity]}`
          : 'bg-[#090e0c] border-[#2d3b33] text-emerald-100/55 hover:border-emerald-500/45',
      ].join(' ')}
    >
      <span className="w-6 h-6 shrink-0 overflow-hidden flex items-center justify-center bg-[#060908] border border-emerald-500/25">
        {item ? (
          <AssetGraphic
            candidates={getItemIconCandidates(item.id)}
            alt={item.name}
            className="w-full h-full object-contain"
            fallback={<Swords className="w-3.5 h-3.5 text-[#5eff9d]" />}
          />
        ) : (
          <Shield className="w-3 h-3 text-emerald-100/30" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] uppercase tracking-wider text-emerald-100/50">
          {slot.label}
        </span>
        <span className="block text-xs font-medium truncate">
          {item ? item.name : 'Vacío'}
        </span>
      </span>
    </button>
  );
}

function StatRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt
        className={
          highlight ? 'text-amber-200 font-semibold' : 'text-emerald-100/75'
        }
      >
        {label}:
      </dt>
      <dd
        className={`font-mono tabular-nums font-bold ${
          highlight ? 'text-[#5eff9d]' : 'text-emerald-50'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function slotGroupLabel(group: EquipmentItem['slotGroup']): string {
  switch (group) {
    case 'head':
      return 'Cabeza';
    case 'neck':
      return 'Cuello';
    case 'back':
      return 'Capa';
    case 'chest':
      return 'Pecho';
    case 'wrists':
      return 'Brazaletes';
    case 'hands':
      return 'Guantes';
    case 'waist':
      return 'Cinturón';
    case 'legs':
      return 'Piernas';
    case 'feet':
      return 'Pies';
    case 'ring':
      return 'Anillo';
    case 'trinket':
      return 'Abalorio';
  }
}
