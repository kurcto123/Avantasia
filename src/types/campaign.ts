export type CampaignDifficulty = 'Fácil' | 'Normal' | 'Difícil';

export type ChapterKind = 'CINEMATICA' | 'CAPITULO' | 'INTERLUDIO';

export interface CampaignChapter {
  id: string;
  orderLabel: string;
  title: string;
  kind: ChapterKind;
  description: string;
}

export interface CampaignAct {
  id: string;
  actNumber: string; // "ACTO I" ... "ACTO VIII"
  subtitle: string;
  accentColor: string;
  glowColor: string;
  sigil:
    | 'skull'
    | 'crown'
    | 'chains'
    | 'citadel'
    | 'crescent'
    | 'blade'
    | 'eye'
    | 'obelisk';
  chapters: CampaignChapter[];
}

export interface ActProgress {
  /** Highest chapter index unlocked (0-based) */
  unlockedUpTo: number;
  /** Highest difficulty completed per chapterId */
  completedByChapter: Record<string, CampaignDifficulty>;
}

export type ProfileCampaignProgress = Record<string, ActProgress>;

const DIFFICULTY_RANK: Record<CampaignDifficulty, number> = {
  Fácil: 1,
  Normal: 2,
  Difícil: 3,
};

export function pickHigherDifficulty(
  existing: CampaignDifficulty | undefined,
  next: CampaignDifficulty
): CampaignDifficulty {
  if (!existing) return next;
  return DIFFICULTY_RANK[next] >= DIFFICULTY_RANK[existing] ? next : existing;
}

export const CAMPAIGN_ACTS: CampaignAct[] = [
  {
    id: 'act-1',
    actNumber: 'ACTO I',
    subtitle: 'El Despertar de Avantasia',
    accentColor: '#34d399',
    glowColor: 'rgba(52, 211, 153, 0.45)',
    sigil: 'skull',
    chapters: [
      {
        id: 'act1-ch0',
        orderLabel: 'Cinemática',
        title: 'El Rey Caído',
        kind: 'CINEMATICA',
        description:
          'El recuerdo maldito de un gran rey traicionado, protegido por el último hechizo de su amada y despertado siglos después entre brumas necróticas.',
      },
      {
        id: 'act1-ch1',
        orderLabel: 'Capítulo I',
        title: 'La Caída del Bastión Pálido',
        kind: 'CAPITULO',
        description:
          'Alza tus primeros zigurats en la frontera helada y asalta la guarnición del Bastión Pálido antes de que lleguen los refuerzos del alba.',
      },
      {
        id: 'act1-ch2',
        orderLabel: 'Capítulo II',
        title: 'Ecos del Hierro Oscuro',
        kind: 'CAPITULO',
        description:
          'Atraviesa el desfiladero maldito y libera las forjas rúnicas subterráneas para equipar a tus caballeros de la plaga.',
      },
      {
        id: 'act1-ch3',
        orderLabel: 'Interludio',
        title: 'Pacto bajo la Bruma',
        kind: 'INTERLUDIO',
        description:
          'Los heraldos de la ciudadela se reúnen en el santuario silencioso para sellar la alianza con los señores de las tumbas.',
      },
      {
        id: 'act1-ch4',
        orderLabel: 'Capítulo III',
        title: 'Marcha sobre Valdris',
        kind: 'CAPITULO',
        description:
          'Despliega máquinas de asedio necróticas a través de las llanuras cenicientas y quiebra las murallas de Valdris.',
      },
      {
        id: 'act1-ch5',
        orderLabel: 'Capítulo IV',
        title: 'El Santuario Profanado',
        kind: 'CAPITULO',
        description:
          'Reclama el obelisco central de energía arcana mientras resistes contraataques simultáneos desde tres frentes.',
      },
    ],
  },
  {
    id: 'act-2',
    actNumber: 'ACTO II',
    subtitle: 'Sendero de los Condenados',
    accentColor: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.45)',
    sigil: 'crown',
    chapters: [
      {
        id: 'act2-ch0',
        orderLabel: 'Cinemática',
        title: 'Cenizas en el Horizonte',
        kind: 'CINEMATICA',
        description:
          'Las legiones marchan hacia el norte helado siguiendo el rastro de una antigua corona fracturada.',
      },
      {
        id: 'act2-ch1',
        orderLabel: 'Capítulo I',
        title: 'Vigilia de Escarcha',
        kind: 'CAPITULO',
        description:
          'Establece una cabeza de playa en los fiordos congelados y captura los depósitos de esencia antes del anochecer.',
      },
      {
        id: 'act2-ch2',
        orderLabel: 'Capítulo II',
        title: 'Los Guardianes del Risco',
        kind: 'CAPITULO',
        description:
          'Domina los pasos montañosos custodiados por gólems de piedra rúnica y abre el camino hacia la capital del norte.',
      },
      {
        id: 'act2-ch3',
        orderLabel: 'Capítulo III',
        title: 'Corona de Hielo Negro',
        kind: 'CAPITULO',
        description:
          'Asedia la fortaleza glacial y derrota al regente caído para reclamar la primera reliquia soberana.',
      },
    ],
  },
  {
    id: 'act-3',
    actNumber: 'ACTO III',
    subtitle: 'Las Cadenas de Umbra',
    accentColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.4)',
    sigil: 'chains',
    chapters: [
      {
        id: 'act3-ch1',
        orderLabel: 'Capítulo I',
        title: 'Bosque Marchito',
        kind: 'CAPITULO',
        description:
          'Infiltra tus exploradores espectrales entre la espesura corrupta de Umbra para localizar los altares sellados.',
      },
      {
        id: 'act3-ch2',
        orderLabel: 'Capítulo II',
        title: 'El Concilio de las Sombras',
        kind: 'CAPITULO',
        description:
          'Rompe los tres sellos rúnicos que atan a los antiguos nigromantes y unifica sus huestes bajo un solo estandarte.',
      },
      {
        id: 'act3-ch3',
        orderLabel: 'Capítulo III',
        title: 'Tormenta de Esencia',
        kind: 'CAPITULO',
        description:
          'Sobrevive a la marea arcana mientras canalizas la energía de los monolitos hacia la ciudadela aérea.',
      },
    ],
  },
  {
    id: 'act-4',
    actNumber: 'ACTO IV',
    subtitle: 'Ciudadela de Morkar',
    accentColor: '#a78bfa',
    glowColor: 'rgba(167, 139, 250, 0.42)',
    sigil: 'citadel',
    chapters: [
      {
        id: 'act4-ch1',
        orderLabel: 'Capítulo I',
        title: 'Los Puentes Flotantes',
        kind: 'CAPITULO',
        description:
          'Asegura los puentes suspendidos sobre el abismo y despliega gárgolas para interceptar las escuadras aéreas enemigas.',
      },
      {
        id: 'act4-ch2',
        orderLabel: 'Capítulo II',
        title: 'Núcleo de la Aguja',
        kind: 'CAPITULO',
        description:
          'Penetra en las cámaras internas de Morkar y desactiva los generadores de escudos que protegen el trono.',
      },
      {
        id: 'act4-ch3',
        orderLabel: 'Capítulo III',
        title: 'Ascensión Oscura',
        kind: 'CAPITULO',
        description:
          'Defiende el altar supremo durante treinta minutos mientras la ciudadela entera se eleva sobre el continente.',
      },
    ],
  },
  {
    id: 'act-5',
    actNumber: 'ACTO V',
    subtitle: 'Marea del Eclipse',
    accentColor: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.4)',
    sigil: 'crescent',
    chapters: [
      {
        id: 'act5-ch1',
        orderLabel: 'Capítulo I',
        title: 'Costa de los Naufragios',
        kind: 'CAPITULO',
        description:
          'Reanima la flota hundida en las aguas sombrías y establece dominio naval en el estrecho de Ocaso.',
      },
      {
        id: 'act5-ch2',
        orderLabel: 'Capítulo II',
        title: 'Faro Apagado',
        kind: 'CAPITULO',
        description:
          'Extingue la llama sagrada del faro costero para sumir la bahía en una noche perpetua favorable a la legión.',
      },
      {
        id: 'act5-ch3',
        orderLabel: 'Capítulo III',
        title: 'Desembarco en Arkhon',
        kind: 'CAPITULO',
        description:
          'Coordina un desembarco anfibio masivo y toma los muelles fortificados de la liga mercante.',
      },
    ],
  },
  {
    id: 'act-6',
    actNumber: 'ACTO VI',
    subtitle: 'Forja del Hierro Maldito',
    accentColor: '#fb7185',
    glowColor: 'rgba(251, 113, 133, 0.4)',
    sigil: 'blade',
    chapters: [
      {
        id: 'act6-ch1',
        orderLabel: 'Capítulo I',
        title: 'Grietas de Ceniza',
        kind: 'CAPITULO',
        description:
          'Avanza por los valles volcánicos soportando erupciones constantes para sitiar los bastiones de los Clanes de Hierro.',
      },
      {
        id: 'act6-ch2',
        orderLabel: 'Capítulo II',
        title: 'El Yunque Rúnico',
        kind: 'CAPITULO',
        description:
          'Captura el yunque ancestral y templa la hoja necrótica capaz de atravesar armaduras consagradas.',
      },
      {
        id: 'act6-ch3',
        orderLabel: 'Capítulo III',
        title: 'Señor de las Profundidades',
        kind: 'CAPITULO',
        description:
          'Desciende al cráter central y enfrenta al coloso forjado por los maestros herreros antes de que despierte por completo.',
      },
    ],
  },
  {
    id: 'act-7',
    actNumber: 'ACTO VII',
    subtitle: 'La Mirada del Abismo',
    accentColor: '#2dd4bf',
    glowColor: 'rgba(45, 212, 191, 0.42)',
    sigil: 'eye',
    chapters: [
      {
        id: 'act7-ch1',
        orderLabel: 'Capítulo I',
        title: 'Umbral Etéreo',
        kind: 'CAPITULO',
        description:
          'Cruza las grietas dimensionales donde el tiempo se fragmenta y reúne fragmentos de memoria estelar.',
      },
      {
        id: 'act7-ch2',
        orderLabel: 'Capítulo II',
        title: 'Laberinto de Almas',
        kind: 'CAPITULO',
        description:
          'Guía a tus héroes a través de pasajes cambiantes evitando las ilusiones del guardián espectral.',
      },
      {
        id: 'act7-ch3',
        orderLabel: 'Capítulo III',
        title: 'Ojo de la Eternidad',
        kind: 'CAPITULO',
        description:
          'Sella la brecha abisal y doblega al heraldo del vacío para asegurar el dominio absoluto sobre Avantasia.',
      },
    ],
  },
  {
    id: 'act-8',
    actNumber: 'ACTO VIII',
    subtitle: 'El Trono de Avantasia',
    accentColor: '#eab308',
    glowColor: 'rgba(234, 179, 8, 0.42)',
    sigil: 'obelisk',
    chapters: [
      {
        id: 'act8-ch0',
        orderLabel: 'Cinemática',
        title: 'La Última Convergencia',
        kind: 'CINEMATICA',
        description:
          'Todas las huestes supervivientes del mundo conocido convergen ante la Ciudadela Suprema para el choque final.',
      },
      {
        id: 'act8-ch1',
        orderLabel: 'Capítulo I',
        title: 'Murallas del Alba',
        kind: 'CAPITULO',
        description:
          'Rompe la triple línea defensiva de la Alianza del Alba utilizando todo el arsenal arcano desbloqueado.',
      },
      {
        id: 'act8-ch2',
        orderLabel: 'Capítulo II',
        title: 'El Ocaso de los Reyes',
        kind: 'CAPITULO',
        description:
          'Derrota a los tres paladines soberanos en una batalla total por el control del corazón del reino.',
      },
      {
        id: 'act8-ch3',
        orderLabel: 'Capítulo III',
        title: 'Soberano de la Necrópolis',
        kind: 'CAPITULO',
        description:
          'Reclama el Trono Eterno de Avantasia y consagra tu nombre en los anales inmortales de la oscuridad.',
      },
    ],
  },
];

const CAMPAIGN_STORAGE_KEY = 'avantasia_campaign_progress_v1';

export function loadProfileCampaignProgress(
  profileId: string | null
): ProfileCampaignProgress {
  if (!profileId) return {};
  try {
    const raw = window.localStorage.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return {};
    const all = JSON.parse(raw) as Record<string, ProfileCampaignProgress>;
    return all[profileId] ?? {};
  } catch {
    return {};
  }
}

export function saveProfileCampaignProgress(
  profileId: string | null,
  progress: ProfileCampaignProgress
): void {
  if (!profileId) return;
  try {
    const raw = window.localStorage.getItem(CAMPAIGN_STORAGE_KEY);
    const all: Record<string, ProfileCampaignProgress> = raw
      ? (JSON.parse(raw) as Record<string, ProfileCampaignProgress>)
      : {};
    all[profileId] = progress;
    window.localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors
  }
}

export function getActProgress(
  progress: ProfileCampaignProgress,
  actId: string
): ActProgress {
  return (
    progress[actId] ?? {
      unlockedUpTo: 0,
      completedByChapter: {},
    }
  );
}

import { FALLBACK_MAPS, type GameMap, type MatchPlayerSlot, type SlotController } from './maps';

export function buildCampaignMatchConfig(opts: {
  actId: string;
  chapter: CampaignChapter;
  difficulty: CampaignDifficulty;
  playerName: string;
}): { map: GameMap; slots: MatchPlayerSlot[] } {
  const baseMap = FALLBACK_MAPS[0];
  const aiController: SlotController =
    opts.difficulty === 'Fácil'
      ? 'Ordenador (fácil)'
      : opts.difficulty === 'Difícil'
      ? 'Ordenador (cruel)'
      : 'Ordenador (normal)';

  const missionMap: GameMap = {
    ...baseMap,
    name: `${opts.chapter.orderLabel}: ${opts.chapter.title}`,
    description: opts.chapter.description,
    maxPlayers: 2,
    proposedPlayers: '1v1 · Campaña',
  };

  const slots: MatchPlayerSlot[] = [
    {
      slotIndex: 0,
      isHuman: true,
      controller: 'Jugador',
      name: opts.playerName || 'Rey Caído',
      race: 'Muertos Vivientes',
      faction: 'Ejército del Rey Caído',
      team: 1,
      colorId: 'green',
      handicap: 100,
    },
    {
      slotIndex: 1,
      isHuman: false,
      controller: aiController,
      name:
        opts.actId === 'act-1' && opts.chapter.id === 'act1-ch1'
          ? 'Guarnición del Bastión Pálido'
          : 'Alianza del Alba',
      race: 'Humanos',
      faction: 'Alba de Plata',
      team: 2,
      colorId: 'blue',
      handicap: opts.difficulty === 'Difícil' ? 100 : opts.difficulty === 'Fácil' ? 80 : 90,
    },
  ];

  return { map: missionMap, slots };
}
