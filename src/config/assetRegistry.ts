import { ALL_EXPRESSION_ASSET_PATHS } from './expressionRegistry';

export type ParticlePreset =
  | 'THRONE_BURNING'
  | 'SLUM_RAIN'
  | 'BLACKMARKET_DUSK'
  | 'SAFEHOUSE_WARM'
  | 'WINTER_SNOW'
  | 'TIME_REWIND'
  | 'NONE';

export type SilhouetteKind =
  | 'throne'
  | 'slum'
  | 'safehouse'
  | 'market'
  | 'clocktower'
  | 'sewer'
  | 'snow_plaza'
  | 'manor'
  | 'workshop'
  | 'warehouse'
  | 'cathedral';

export interface BgAssetEntry {
  key: string;
  src: string;
  title: string;
  subtitle: string;
  gradient: string;
  accentColor: string;
  silhouette: SilhouetteKind;
  particlePreset: ParticlePreset;
}

export interface CharacterAssetEntry {
  id: string;
  src: string;
  hasRealPortrait?: boolean;
  /** True when the WebP asset is an opaque rectangular portrait (no alpha cutout) and should be framed in a Baroque portrait card on VN stage. */
  isOpaquePortrait?: boolean;
  name: string;
  moniker: string;
  faction: string;
  roleTag: string;
  primaryColor: string;
  secondaryColor: string;
  crestKind: 'blade' | 'crown' | 'shield' | 'flame' | 'bell' | 'herb' | 'goblet' | 'scale' | 'gear' | 'quill' | 'skull' | 'spear';
  poseDefault: string;
}

export interface CgAssetEntry {
  id: string;
  src: string;
  title: string;
  caption: string;
  gradient: string;
  accentColor: string;
  differentialGroup?: string;
  /** Optional NG+ (loop >= 2 or ng_plus_active) cognitive-rift reality CG shown as a brief glitch flash over the illusion CG. */
  ngPlusRealityId?: string;
  ngPlusRealitySrc?: string;
}

export interface MobAssetEntry {
  id: string;
  src: string;
  name: string;
  faction: string;
  stance: string;
  accentColor: string;
}

// ============================================================
// 1. UI & CORE REAL WEBP ASSETS (public/assets/ui/*.webp)
// Aligned strictly with demo_asset_manifest_v2.json
// ============================================================
export const UI_ASSETS = {
  dialogueBox: './assets/ui/ui_dialogue_box_crimson_gold.webp',
  worldMapHub: './assets/ui/map_eldon_city_hub.webp',
  titleBg: './assets/ui/title_bg_crimson_throne.webp',
  titleEmblemWatch: './assets/ui/title_emblem_watch.webp',
  pocketWatch3States: './assets/ui/ui_pocket_watch_wear_3states.webp',
  miliaSdChild: './assets/ui/sd_milia_child_idle_8frame_aligned.webp',
  miliaSdChildAnim: './assets/ui/sd_milia_child_idle_8frame_anim.webp',
  miliaSdChildSingle: './assets/ui/sd_milia_child_idle_single.webp',
  miliaSdAdult: './assets/ui/sd_milia_adult_idle_8frame_aligned.webp',
  miliaSdAdultAnim: './assets/ui/sd_milia_adult_idle_8frame_anim.webp',
  miliaSdAdultSingle: './assets/ui/sd_milia_adult_idle_single.webp',
} as const;

export const DIFFERENTIAL_CG_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['CG-P01a', 'CG-P01b'],
  ['CG-P02a', 'CG-P02b'],
  ['CG-M03_FILTER', 'CG-M03_REALITY'],
];

// Exact manifest of all verified real WebP assets under public/assets/{ui,sprites,bosses,bg,mobs,cg}/
// Guarantees 100% accurate URLs and ZERO 404 probes for not-yet-uploaded friendly NPC / future CG slots.
export const AVAILABLE_REAL_ASSETS: ReadonlySet<string> = new Set([
  // UI & 8-Frame SD (11)
  './assets/ui/ui_dialogue_box_crimson_gold.webp',
  './assets/ui/map_eldon_city_hub.webp',
  './assets/ui/title_bg_crimson_throne.webp',
  './assets/ui/title_emblem_watch.webp',
  './assets/ui/ui_pocket_watch_wear_3states.webp',
  './assets/ui/sd_milia_child_idle_8frame_aligned.webp',
  './assets/ui/sd_milia_child_idle_8frame_anim.webp',
  './assets/ui/sd_milia_child_idle_single.webp',
  './assets/ui/sd_milia_adult_idle_8frame_aligned.webp',
  './assets/ui/sd_milia_adult_idle_8frame_anim.webp',
  './assets/ui/sd_milia_adult_idle_single.webp',

  // 17 Full-Body Character Sprites (Protagonist Reven + 16 Heroine Forms)
  './assets/sprites/00_雷文_绯红披风单手剑.webp',
  './assets/sprites/01_米蕾_幼年麻布衣.webp',
  './assets/sprites/01_米蕾_成年红披风.webp',
  './assets/sprites/02_菲德莉娅_白银轻甲.webp',
  './assets/sprites/03_梅莫莉亚_暗紫哥特法袍.webp',
  './assets/sprites/04_菲莉丝_皮质背心热裤.webp',
  './assets/sprites/05_布兰琪_纯白宫廷礼服.webp',
  './assets/sprites/06_安妮玛_灰白修女服.webp',
  './assets/sprites/07_卡莲_赤狐黑束胸大剑.webp',
  './assets/sprites/08_奥蕾莉亚_黑金哥特折扇.webp',
  './assets/sprites/09_努尔_眼罩黑色夜行衣.webp',
  './assets/sprites/10_蒂克塔_工装背带裤.webp',
  './assets/sprites/11_伊芙蕾丝_暗红高开叉礼服.webp',
  './assets/sprites/12_埃琳娜_素雅复古长裙.webp',
  './assets/sprites/13_克莱尔_贵族蓝白骑装.webp',
  './assets/sprites/14_索莱尔_白金太阳圣女袍.webp',
  './assets/sprites/15_露娜_白薄纱囚服.webp',

  // 25 Character Expression Differential Sprites (01_米蕾_幼年, 02_菲德莉娅, 05_布兰琪)
  ...ALL_EXPRESSION_ASSET_PATHS,

  // 16 Villain & Expedition Boss Portraits (public/assets/bosses/*.webp)
  './assets/bosses/boss_01_scar.webp',
  './assets/bosses/boss_02_jager.webp',
  './assets/bosses/boss_03_victor.webp',
  './assets/bosses/boss_04_marcus.webp',
  './assets/bosses/boss_05_ignaz.webp',
  './assets/bosses/boss_06_gold.webp',
  './assets/bosses/boss_07_judas.webp',
  './assets/bosses/boss_08_corvo.webp',
  './assets/bosses/boss_09_dominic.webp',
  './assets/bosses/boss_10_mors.webp',
  './assets/bosses/boss_11_balk.webp',
  './assets/bosses/boss_12_king_rex.webp',
  './assets/bosses/boss_exp01_frost_behemoth.webp',
  './assets/bosses/boss_exp02_swamp_captain.webp',
  './assets/bosses/boss_exp03_crystal_golem.webp',
  './assets/bosses/boss_exp04_militia_commander.webp',

  // 8 Prologue Event CGs (including M03 illusion/NG+ reality pair & P02c kill-Milia branch)
  './assets/cg/CG-P01a_throne_king_base.webp',
  './assets/cg/CG-P01b_throne_king_toast.webp',
  './assets/cg/CG-P02a_alley_milia_bread.webp',
  './assets/cg/CG-P02b_alley_cloak_armor.webp',
  './assets/cg/CG-P03_safehouse_toast_bun.webp',
  './assets/aistudio/Anima______00130__e0f61360.png',
  './assets/aistudio/CG_Diff_Base_00004__e9ff5646.png',
  './assets/aistudio/Anima______00133__d7797b85.png',

  // 16 Roguelike Widescreen Card Splashes (Awakened Reven + 15 SP1 Heroines)
  './assets/aistudio/splash_16_reven_awakened_0378803b.webp',
  './assets/aistudio/splash_01_milia_hollow_queen_a3a9ae95.webp',
  './assets/aistudio/splash_02_fidelia_executioner_v2_0baacb22.webp',
  './assets/aistudio/splash_03_memoria_teatime_0c591a56.webp',
  './assets/aistudio/splash_04_felis_police_v2_f9e3a9b4.webp',
  './assets/aistudio/splash_05_blanche_monster_v2_0d313630.webp',
  './assets/aistudio/splash_06_karen_onsen_54090c5d.webp',
  './assets/aistudio/splash_07_aurelia_idol_bb7a5032.webp',
  './assets/aistudio/splash_08_tikta_star_81cb26e1.webp',
  './assets/aistudio/splash_09_anima_rock_ed97671f.webp',
  './assets/aistudio/splash_10_yvresse_jk_61fdfe99.webp',
  './assets/aistudio/splash_11_elena_bikini_6b7d7941.webp',
  './assets/aistudio/splash_12_claire_gothic_eb02f8b0.webp',
  './assets/aistudio/splash_13_noor_maid_40a6177e.webp',
  './assets/aistudio/splash_14_soleil_bunny_31792ffc.webp',
  './assets/aistudio/splash_15_luna_overloaded_b04c7e70.webp',

  // Full 23 Battle Mobs (Transparent Left-Facing WebP under public/assets/mobs/)
  './assets/mobs/mob_grain_shadow.webp',
  './assets/mobs/mob_thug.webp',
  './assets/mobs/mob_crossbow.webp',
  './assets/mobs/mob_bomber.webp',
  './assets/mobs/mob_arson_merc.webp',
  './assets/mobs/mob_victor_guard.webp',
  './assets/mobs/mob_snow_wolf.webp',
  './assets/mobs/mob_iron_borer.webp',
  './assets/mobs/mob_frost_golem.webp',
  './assets/mobs/mob_spore_bat.webp',
  './assets/mobs/mob_rift_wraith.webp',
  './assets/mobs/mob_heavy_shield.webp',
  './assets/mobs/mob_chain_hunter.webp',
  './assets/mobs/mob_royal_halberdier.webp',
  './assets/mobs/mob_obsidian_guard.webp',
  './assets/mobs/mob_flag_bearer.webp',
  './assets/mobs/mob_royal_lancer.webp',
  './assets/mobs/mob_temple_monk.webp',
  './assets/mobs/mob_temple_priest.webp',
  './assets/mobs/mob_poison_agent.webp',
  './assets/mobs/mob_rogue_crow.webp',
  './assets/mobs/mob_crystal_mage.webp',
  './assets/mobs/mob_arcane_turret.webp',

  // 27 Scene Backgrounds (BG-01 through BG-26 + BG-20b, 1920x1080)
  './assets/bg/BG-01_slum_alley_rain.webp',
  './assets/bg/BG-02_slum_main_street.webp',
  './assets/bg/BG-03_clinic_interior.webp',
  './assets/bg/BG-04_orphanage.webp',
  './assets/bg/BG-05_safehouse_attic.webp',
  './assets/bg/BG-06_blackmarket_alley.webp',
  './assets/bg/BG-07_tavern_hall.webp',
  './assets/bg/BG-08_tavern_suite.webp',
  './assets/bg/BG-09_magitech_workshop.webp',
  './assets/bg/BG-10_merchant_street_snow.webp',
  './assets/bg/BG-11_royal_granary.webp',
  './assets/bg/BG-12_golden_guild_hall.webp',
  './assets/bg/BG-13_wahrheit_parlor.webp',
  './assets/bg/BG-14_nobility_corridor.webp',
  './assets/bg/BG-15_manor_bedroom.webp',
  './assets/bg/BG-16_cathedral_nave.webp',
  './assets/bg/BG-17_cathedral_dungeon.webp',
  './assets/bg/BG-18_sanctuary_chamber.webp',
  './assets/bg/BG-19_white_avenue.webp',
  './assets/bg/BG-20_throne_hall_intact.webp',
  './assets/bg/BG-20b_throne_hall_burning.webp',
  './assets/bg/BG-21_forbidden_library.webp',
  './assets/bg/BG-22_rose_conservatory.webp',
  './assets/bg/BG-23_princess_chamber.webp',
  './assets/bg/BG-24_city_cliff_overlook.webp',
  './assets/bg/BG-25_wild_camp.webp',
  './assets/bg/BG-26_sunset_wheatfield.webp',
]);

export function resolveAssetUrl(assetPath: string): string {
  const rawBase =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL
      ? (import.meta as { env?: { BASE_URL?: string } }).env!.BASE_URL!
      : './';
  const base = rawBase === '/' ? './' : rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const clean = assetPath.replace(/^(\.\/|\/)+/, '');
  return `${base}${clean}`;
}

export function isRealAssetAvailable(src?: string): boolean {
  if (!src) return false;
  if (AVAILABLE_REAL_ASSETS.has(src)) return true;
  const normalized = `./${src.replace(/^(\.\/|\/)+/, '')}`;
  return AVAILABLE_REAL_ASSETS.has(normalized);
}

const ALL_MAIN_HEROINE_PORTRAIT_IDS = [
  'reven',
  'milia_adult',
  'milia',
  'fidelia',
  'memoria',
  'felis',
  'blanche',
  'anima',
  'karen',
  'aurelia',
  'noor',
  'ticta',
  'ivresse',
  'elena',
  'claire',
  'soleil',
  'luna',
];

export const CHAPTER_PORTRAIT_IDS: Record<string, string[]> = {
  PROLOGUE: ['reven', 'milia', 'milia_adult', 'fidelia', 'king_rex'],
  CHAPTER_01: ['reven', 'milia', 'fidelia', 'anima', 'ivresse', 'felis', 'karen'],
  CHAPTER_02: ['reven', 'milia', 'fidelia', 'karen', 'felis', 'anima', 'aurelia', 'ticta', 'elena', 'claire'],
  EXPEDITION_Y2_Y3: [
    'reven',
    'milia',
    'fidelia',
    'karen',
    'felis',
    'anima',
    'aurelia',
    'ivresse',
    'ticta',
    'elena',
    'claire',
  ],
  CHAPTER_03: ['reven', 'milia', 'fidelia', 'karen', 'felis', 'blanche', 'noor', 'soleil', 'aurelia', 'ivresse'],
  EXPEDITION_Y4: ['reven', 'milia', 'fidelia', 'karen', 'felis', 'blanche', 'noor', 'soleil', 'luna'],
  CHAPTER_04: ['reven', 'milia', 'fidelia', 'karen', 'memoria', 'soleil', 'luna', 'blanche'],
  EXPEDITION_Y5: ['reven', 'milia_adult', 'milia', 'fidelia', 'karen', 'felis', 'memoria', 'blanche', 'soleil', 'luna'],
  CHAPTER_05: ['reven', 'milia_adult', 'milia', 'memoria', 'fidelia', 'karen', 'luna'],
  CHAPTER_05A: ['reven', 'milia_adult', 'milia', 'fidelia', 'karen', 'felis', 'anima', 'aurelia', 'memoria', 'blanche'],
  CHAPTER_05B: ['reven', 'milia_adult', 'milia', 'memoria', 'blanche', 'fidelia', 'karen', 'luna'],
  CHAPTER_05C: ['reven', 'milia_adult', 'milia', 'karen', 'memoria', 'fidelia'],
  CHAPTER_06A: ALL_MAIN_HEROINE_PORTRAIT_IDS,
  CHAPTER_06B: ['reven', 'milia_adult', 'milia', 'blanche', 'memoria', 'fidelia', 'soleil', 'luna'],
  CHAOS_END_D: ['reven', 'milia_adult', 'milia', 'blanche', 'memoria', 'fidelia'],
  CHAOS_AFTERSTORY: ['reven', 'milia_adult', 'milia', 'blanche', 'memoria', 'fidelia'],
  AFF_01_MILIA: ['reven', 'milia', 'milia_adult'],
  AFF_02_FIDELIA: ['reven', 'fidelia'],
  AFF_03_MEMORIA: ['reven', 'memoria'],
  AFF_04_FELIS: ['reven', 'felis'],
  AFF_05_BLANCHE: ['reven', 'blanche'],
  AFF_06_ANIMA: ['reven', 'anima'],
  AFF_07_KAREN: ['reven', 'karen'],
  AFF_08_AURELIA: ['reven', 'aurelia'],
  AFF_09_NULL: ['reven', 'noor'],
  AFF_10_TICKTA: ['reven', 'ticta'],
  AFF_11_IVRESSE: ['reven', 'ivresse'],
  AFF_12_ELENA: ['reven', 'elena'],
  AFF_13_CLAIRE: ['reven', 'claire'],
  AFF_14_SOLEIL: ['reven', 'soleil'],
  AFF_15_LUNA: ['reven', 'luna'],
  BRANCH_ESCAPE_7ROUTES: ['reven', 'milia_adult', 'felis', 'anima', 'aurelia', 'ticta', 'ivresse', 'elena', 'claire'],
  BRANCH_LOYAL_5ROUTES: ['reven', 'milia_adult', 'fidelia', 'noor', 'blanche', 'soleil', 'luna'],
  BRANCH_LONE_3ROUTES: ['reven', 'milia_adult', 'karen', 'memoria'],
  TRUE_ENDING_1V1_AFTERSTORIES: ALL_MAIN_HEROINE_PORTRAIT_IDS,
  LIGHT_HAREM_AFTERSTORY: ALL_MAIN_HEROINE_PORTRAIT_IDS,
  BE_AFTERSTORY_ESCAPE: ['reven', 'milia_adult', 'felis', 'anima', 'aurelia', 'ticta', 'ivresse', 'elena', 'claire'],
  BE_AFTERSTORY_LOYAL: ['reven', 'milia_adult', 'fidelia', 'noor', 'blanche', 'soleil', 'luna'],
  BE_AFTERSTORY_LONE: ['reven', 'milia_adult', 'karen', 'memoria'],
};

const preloadedUrls = new Set<string>();

/**
 * Preload core WebP UI assets (dialogue frame, 8-frame aligned Milia SD, 3-state watch),
 * chapter sprites (including Reven), and Prologue event CGs using `new Image()` so
 * scene/CG/character switches never flicker.
 */
export function preloadCoreAndChapterAssets(chapterId?: string): string[] {
  const urls = new Set<string>([
    UI_ASSETS.dialogueBox,
    UI_ASSETS.miliaSdChild,
    UI_ASSETS.pocketWatch3States,
    UI_ASSETS.worldMapHub,
  ]);
  const ids = chapterId && CHAPTER_PORTRAIT_IDS[chapterId]
    ? CHAPTER_PORTRAIT_IDS[chapterId]
    : ['reven', 'milia', 'milia_adult', 'fidelia', 'anima', 'ivresse', 'felis', 'karen'];

  for (const id of ids) {
    const entry = CHARACTER_REGISTRY[id];
    if (entry?.hasRealPortrait && entry.src) {
      urls.add(entry.src);
    }
  }

  if (!chapterId || chapterId === 'PROLOGUE') {
    for (const cgId of ['CG-P02a', 'CG-P02b', 'CG-P02c', 'CG-P03', 'CG-M03_FILTER', 'CG-M03_REALITY']) {
      const cg = CG_REGISTRY[cgId];
      if (cg?.src) urls.add(cg.src);
    }
    urls.add('./assets/mobs/mob_grain_shadow.webp');
  }

  const loaded: string[] = [];
  if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
    for (const url of urls) {
      if (preloadedUrls.has(url)) continue;
      preloadedUrls.add(url);
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      loaded.push(url);
    }
  }
  return loaded;
}

// ============================================================
// 2. SCENE BACKGROUNDS (ALL 27 REAL 1920x1080 WEBP UNDER public/assets/bg/)
// ============================================================
export const BG_REGISTRY: Record<string, BgAssetEntry> = {
  'BG-01': {
    key: 'BG-01',
    src: './assets/bg/BG-01_slum_alley_rain.webp',
    title: '冷雨死胡同 · 贫民窟暗巷',
    subtitle: 'RAIN-SOAKED SLUM ALLEY',
    gradient: 'linear-gradient(180deg, #131B26 0%, #1A141B 52%, #0B0709 100%)',
    accentColor: '#7EA2C8',
    silhouette: 'slum',
    particlePreset: 'SLUM_RAIN',
  },
  'BG-02': {
    key: 'BG-02',
    src: './assets/bg/BG-02_slum_main_street.webp',
    title: '下城主街 · 泥泞巷道',
    subtitle: 'SLUM MAIN STREET',
    gradient: 'linear-gradient(180deg, #191E26 0%, #1E1418 55%, #0B0608 100%)',
    accentColor: '#8CA7C2',
    silhouette: 'slum',
    particlePreset: 'SLUM_RAIN',
  },
  'BG-03': {
    key: 'BG-03',
    src: './assets/bg/BG-03_clinic_interior.webp',
    title: '半地下医馆 · 苦艾烛光',
    subtitle: 'ABSINTHE CLINIC',
    gradient: 'radial-gradient(ellipse at 50% 38%, #2E3324 0%, #1C1211 56%, #0D0708 100%)',
    accentColor: '#B8D49A',
    silhouette: 'safehouse',
    particlePreset: 'SAFEHOUSE_WARM',
  },
  'BG-04': {
    key: 'BG-04',
    src: './assets/bg/BG-04_orphanage.webp',
    title: '破旧孤儿院 · 屋檐铃声',
    subtitle: 'SLUM ORPHANAGE',
    gradient: 'linear-gradient(180deg, #241A1D 0%, #1B1013 55%, #0D0608 100%)',
    accentColor: '#E5B97B',
    silhouette: 'slum',
    particlePreset: 'SAFEHOUSE_WARM',
  },
  'BG-05': {
    key: 'BG-05',
    src: './assets/bg/BG-05_safehouse_attic.webp',
    title: '贫民窟安全屋 · 暖灯阁楼',
    subtitle: 'SAFEHOUSE ATTIC',
    gradient: 'radial-gradient(ellipse at 52% 38%, #4C2518 0%, #24100E 55%, #100708 100%)',
    accentColor: '#E5A952',
    silhouette: 'safehouse',
    particlePreset: 'SAFEHOUSE_WARM',
  },
  'BG-06': {
    key: 'BG-06',
    src: './assets/bg/BG-06_blackmarket_alley.webp',
    title: '黑夜集市与暗巷',
    subtitle: 'BLACK MARKET ALLEY',
    gradient: 'radial-gradient(ellipse at 45% 28%, #47152E 0%, #200A14 55%, #0D0508 100%)',
    accentColor: '#D4728C',
    silhouette: 'market',
    particlePreset: 'BLACKMARKET_DUSK',
  },
  'BG-07': {
    key: 'BG-07',
    src: './assets/bg/BG-07_tavern_hall.webp',
    title: '黑夜地下酒馆 · 绯酿吧台',
    subtitle: 'MIDNIGHT TAVERN HALL',
    gradient: 'radial-gradient(ellipse at 50% 34%, #521826 0%, #220A10 56%, #0D0507 100%)',
    accentColor: '#E09A5B',
    silhouette: 'market',
    particlePreset: 'SAFEHOUSE_WARM',
  },
  'BG-08': {
    key: 'BG-08',
    src: './assets/bg/BG-08_tavern_suite.webp',
    title: '黑夜酒馆 · 秘室包厢',
    subtitle: 'TAVERN PRIVATE SUITE',
    gradient: 'radial-gradient(ellipse at 50% 36%, #4D1524 0%, #1F080E 58%, #0B0406 100%)',
    accentColor: '#D4AF37',
    silhouette: 'safehouse',
    particlePreset: 'SAFEHOUSE_WARM',
  },
  'BG-09': {
    key: 'BG-09',
    src: './assets/bg/BG-09_magitech_workshop.webp',
    title: '地下魔导工坊 · 齿轮与熔炉',
    subtitle: 'MAGITECH WORKSHOP',
    gradient: 'radial-gradient(ellipse at 55% 42%, #472814 0%, #1D151B 58%, #0B070A 100%)',
    accentColor: '#E89B42',
    silhouette: 'workshop',
    particlePreset: 'THRONE_BURNING',
  },
  'BG-10': {
    key: 'BG-10',
    src: './assets/bg/BG-10_merchant_street_snow.webp',
    title: '商会区主街 · 酷寒暴雪',
    subtitle: 'MERCHANT STREET IN SNOW',
    gradient: 'linear-gradient(180deg, #273244 0%, #241920 56%, #110A0D 100%)',
    accentColor: '#D4AF37',
    silhouette: 'snow_plaza',
    particlePreset: 'WINTER_SNOW',
  },
  'BG-11': {
    key: 'BG-11',
    src: './assets/bg/BG-11_royal_granary.webp',
    title: '王室官粮大仓 · 北仓雪原',
    subtitle: 'ROYAL GRANARY & NORTH WAREHOUSE',
    gradient: 'linear-gradient(180deg, #2C212A 0%, #221016 54%, #0C0608 100%)',
    accentColor: '#D95B5B',
    silhouette: 'warehouse',
    particlePreset: 'WINTER_SNOW',
  },
  'BG-12': {
    key: 'BG-12',
    src: './assets/bg/BG-12_golden_guild_hall.webp',
    title: '多尔商会 · 黄金行会大厅',
    subtitle: 'GOLDEN GUILD HALL',
    gradient: 'radial-gradient(ellipse at 50% 35%, #5C3D18 0%, #25130E 55%, #0E0607 100%)',
    accentColor: '#F3D98B',
    silhouette: 'manor',
    particlePreset: 'SAFEHOUSE_WARM',
  },
  'BG-13': {
    key: 'BG-13',
    src: './assets/bg/BG-13_wahrheit_parlor.webp',
    title: '旧贵族区 · 瓦尔海特宅邸客厅',
    subtitle: 'WAHRHEIT MANOR PARLOR',
    gradient: 'linear-gradient(180deg, #202B3F 0%, #1B131E 58%, #0E080B 100%)',
    accentColor: '#8FB2E0',
    silhouette: 'manor',
    particlePreset: 'WINTER_SNOW',
  },
  'BG-14': {
    key: 'BG-14',
    src: './assets/bg/BG-14_nobility_corridor.webp',
    title: '旧贵族区 · 石柱回廊',
    subtitle: 'NOBILITY CORRIDOR',
    gradient: 'linear-gradient(180deg, #26222E 0%, #1A1016 58%, #0D0609 100%)',
    accentColor: '#D4AF37',
    silhouette: 'manor',
    particlePreset: 'NONE',
  },
  'BG-15': {
    key: 'BG-15',
    src: './assets/bg/BG-15_manor_bedroom.webp',
    title: '贵族邸宅 · 静谧寝室',
    subtitle: 'MANOR BEDROOM',
    gradient: 'radial-gradient(ellipse at 50% 35%, #3B2028 0%, #1B0D12 58%, #0C0508 100%)',
    accentColor: '#E5C07B',
    silhouette: 'manor',
    particlePreset: 'SAFEHOUSE_WARM',
  },
  'BG-16': {
    key: 'BG-16',
    src: './assets/bg/BG-16_cathedral_nave.webp',
    title: '圣辉大教堂 · 穹顶正厅',
    subtitle: 'CATHEDRAL NAVE',
    gradient: 'linear-gradient(180deg, #342B22 0%, #1D1214 56%, #0D0608 100%)',
    accentColor: '#F3D98B',
    silhouette: 'cathedral',
    particlePreset: 'SAFEHOUSE_WARM',
  },
  'BG-17': {
    key: 'BG-17',
    src: './assets/bg/BG-17_cathedral_dungeon.webp',
    title: '圣辉地牢 · 禁闭石室',
    subtitle: 'CATHEDRAL DUNGEON',
    gradient: 'linear-gradient(180deg, #161C1B 0%, #161013 56%, #090607 100%)',
    accentColor: '#7CA38E',
    silhouette: 'sewer',
    particlePreset: 'BLACKMARKET_DUSK',
  },
  'BG-18': {
    key: 'BG-18',
    src: './assets/bg/BG-18_sanctuary_chamber.webp',
    title: '圣所密室 · 辉光圣坛',
    subtitle: 'SANCTUARY CHAMBER',
    gradient: 'radial-gradient(ellipse at 50% 30%, #4E391F 0%, #1E1113 56%, #0B0507 100%)',
    accentColor: '#F5DE98',
    silhouette: 'cathedral',
    particlePreset: 'TIME_REWIND',
  },
  'BG-19': {
    key: 'BG-19',
    src: './assets/bg/BG-19_white_avenue.webp',
    title: '纯白天桥 · 王城大道',
    subtitle: 'WHITE AVENUE & SKYWAY',
    gradient: 'linear-gradient(180deg, #32241F 0%, #1F1215 55%, #0F0709 100%)',
    accentColor: '#E6C875',
    silhouette: 'clocktower',
    particlePreset: 'TIME_REWIND',
  },
  'BG-20': {
    key: 'BG-20',
    src: './assets/bg/BG-20_throne_hall_intact.webp',
    title: '艾尔登王座大殿',
    subtitle: 'ROYAL THRONE HALL',
    gradient: 'radial-gradient(ellipse at 50% 28%, #542818 0%, #220C10 54%, #0C0406 100%)',
    accentColor: '#D4AF37',
    silhouette: 'throne',
    particlePreset: 'NONE',
  },
  'BG-20b': {
    key: 'BG-20b',
    src: './assets/bg/BG-20b_throne_hall_burning.webp',
    title: '燃烧的王座大殿',
    subtitle: 'THRONE OF ASHES',
    gradient: 'radial-gradient(ellipse at 50% 24%, #6D1420 0%, #2A080D 52%, #0C0406 100%)',
    accentColor: '#E0483E',
    silhouette: 'throne',
    particlePreset: 'THRONE_BURNING',
  },
  'BG-21': {
    key: 'BG-21',
    src: './assets/bg/BG-21_forbidden_library.webp',
    title: '王宫禁书馆',
    subtitle: 'FORBIDDEN LIBRARY',
    gradient: 'radial-gradient(ellipse at 50% 35%, #37231C 0%, #190D10 56%, #0B0507 100%)',
    accentColor: '#D4AF37',
    silhouette: 'cathedral',
    particlePreset: 'SAFEHOUSE_WARM',
  },
  'BG-22': {
    key: 'BG-22',
    src: './assets/bg/BG-22_rose_conservatory.webp',
    title: '纯白玫瑰温室',
    subtitle: 'ROSE CONSERVATORY',
    gradient: 'radial-gradient(ellipse at 50% 35%, #3D1C26 0%, #1C0D12 56%, #0B0507 100%)',
    accentColor: '#E298A8',
    silhouette: 'manor',
    particlePreset: 'SAFEHOUSE_WARM',
  },
  'BG-23': {
    key: 'BG-23',
    src: './assets/bg/BG-23_princess_chamber.webp',
    title: '公主寝殿 · 白纱高窗',
    subtitle: 'PRINCESS CHAMBER',
    gradient: 'radial-gradient(ellipse at 50% 35%, #3A252E 0%, #1A0E14 56%, #0B0507 100%)',
    accentColor: '#F3D98B',
    silhouette: 'manor',
    particlePreset: 'NONE',
  },
  'BG-24': {
    key: 'BG-24',
    src: './assets/bg/BG-24_city_cliff_overlook.webp',
    title: '艾尔登悬崖 · 王都俯瞰',
    subtitle: 'CITY CLIFF OVERLOOK',
    gradient: 'linear-gradient(180deg, #272530 0%, #1D1117 55%, #0D0608 100%)',
    accentColor: '#D4AF37',
    silhouette: 'clocktower',
    particlePreset: 'SLUM_RAIN',
  },
  'BG-25': {
    key: 'BG-25',
    src: './assets/bg/BG-25_wild_camp.webp',
    title: '城外荒野 · 残火营地',
    subtitle: 'WILDERNESS CAMP',
    gradient: 'radial-gradient(ellipse at 50% 42%, #4A2116 0%, #1D0D0F 56%, #0B0507 100%)',
    accentColor: '#E57A44',
    silhouette: 'slum',
    particlePreset: 'THRONE_BURNING',
  },
  'BG-26': {
    key: 'BG-26',
    src: './assets/bg/BG-26_sunset_wheatfield.webp',
    title: '落日金麦田',
    subtitle: 'SUNSET WHEATFIELD',
    gradient: 'radial-gradient(ellipse at 50% 32%, #7D441B 0%, #2F150E 56%, #0E0607 100%)',
    accentColor: '#F5C469',
    silhouette: 'slum',
    particlePreset: 'SAFEHOUSE_WARM',
  },
};

// Map every JSON bg string across Prologue, Ch1, Ch2 (plus legacy keys) to the exact 27 real WebPs
const BG_ALIAS_MAP: Record<string, { key: keyof typeof BG_REGISTRY; titleOverride?: string; particleOverride?: ParticlePreset }> = {
  // Legacy keys
  bg_burning_throne: { key: 'BG-20b' },
  bg_slum_alley: { key: 'BG-01' },
  bg_safehouse_room: { key: 'BG-05' },
  bg_night_market: { key: 'BG-06' },
  bg_clocktower_plaza: { key: 'BG-19' },
  bg_sewer_ruins: { key: 'BG-17', titleOverride: '地下印刷所与旧暗渠遗迹' },
  bg_merchant_plaza_snow: { key: 'BG-10' },
  bg_wahrheit_manor_snow: { key: 'BG-13' },
  bg_magitech_workshop: { key: 'BG-09' },
  bg_north_warehouse_snow: { key: 'BG-11' },

  // Prologue / Ch1 / Ch2 JSON identifiers
  BLACK: { key: 'BG-20b', titleOverride: '漆黑之幕', particleOverride: 'NONE' },
  'BG-20_throne_burning': { key: 'BG-20b' },
  'BG-20b_throne_hall_burning': { key: 'BG-20b' },
  'BG-20_throne_hall_intact': { key: 'BG-20' },
  'BG-19_white_skyway': { key: 'BG-19', titleOverride: '纯白天桥 · 王城大道' },
  'BG-19_white_avenue': { key: 'BG-19' },
  'BG-24_capital_cliff_overview': { key: 'BG-24', titleOverride: '艾尔登悬崖 · 王都俯瞰', particleOverride: 'SLUM_RAIN' },
  'BG-24_city_cliff_overlook': { key: 'BG-24' },
  'BG-01_slum_alley_rain': { key: 'BG-01', titleOverride: '冷雨死胡同' },
  'BG-02_slum_street': { key: 'BG-02', titleOverride: '下城泥泞巷道' },
  'BG-02_slum_street.webp': { key: 'BG-02', titleOverride: '下城泥泞巷道' },
  'BG-02_slum_main_street': { key: 'BG-02' },
  'BG-03_clinic_interior': { key: 'BG-03', titleOverride: '半地下医馆 · 苦艾烛光' },
  'BG-03_slum_square_morning.webp': { key: 'BG-02', titleOverride: '下城粮市广场 · 清晨新麦', particleOverride: 'WINTER_SNOW' },
  'BG-04_orphanage': { key: 'BG-04', titleOverride: '破旧孤儿院 · 屋檐铃声', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-05_safehouse_attic': { key: 'BG-05', titleOverride: '贫民窟安全屋 · 暖灯阁楼' },
  'BG-05_safehouse_spring.webp': { key: 'BG-05', titleOverride: '安全屋小院 · 初春融雪', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-06_blackmarket_alley': { key: 'BG-06', titleOverride: '黑夜集市暗巷' },
  'BG-06_blackmarket_alley.webp': { key: 'BG-06', titleOverride: '黑夜集市暗巷' },
  'BG-07_tavern_hall': { key: 'BG-07', titleOverride: '黑夜地下酒馆 · 绯酿吧台', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-08_tavern_suite': { key: 'BG-08' },
  'BG-25_wild_camp': { key: 'BG-25', titleOverride: '城外荒野 · 残火营地', particleOverride: 'THRONE_BURNING' },
  'BG-09_merchant_plaza_snow.webp': { key: 'BG-10', titleOverride: '商会区主街 · 严冬铁闸', particleOverride: 'WINTER_SNOW' },
  'BG-10_d_or_guild_hall.webp': { key: 'BG-12', titleOverride: '多尔商会深夜书房', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-11_wahrheit_manor_snow.webp': { key: 'BG-13', titleOverride: '旧贵族区 · 瓦尔海特宅邸', particleOverride: 'WINTER_SNOW' },
  'BG-12_magitech_workshop.webp': { key: 'BG-09', titleOverride: '贫民窟边缘 · 地下魔导工坊', particleOverride: 'THRONE_BURNING' },
  'BG-13_underground_press.webp': { key: 'BG-06', titleOverride: '黑市暗巷 · 地下印刷所', particleOverride: 'BLACKMARKET_DUSK' },
  'BG-14_riverside_snow_night.webp': { key: 'BG-10', titleOverride: '雪夜河岸货道', particleOverride: 'WINTER_SNOW' },
  'BG-15_north_warehouse_snow.webp': { key: 'BG-11', titleOverride: '城外北仓雪原 · 官粮大仓', particleOverride: 'WINTER_SNOW' },
  'BG-16_garrison_courtyard_snow.webp': { key: 'BG-19', titleOverride: '近卫团卫戍庭院 · 飞雪石阶', particleOverride: 'WINTER_SNOW' },

  // v2.0 Full-Script Semantic BG Filenames (33 imported JSONs + *_latest_aistudio.json under public/data/)
  'BG-01_throne_hall_intact.webp': { key: 'BG-20', titleOverride: '艾尔登王座大殿' },
  'BG-01_throne_hall_bloodmoon.webp': { key: 'BG-20b', titleOverride: '血月侵蚀的王座大殿', particleOverride: 'THRONE_BURNING' },
  'BG-01_throne_hall_burning_mirror.webp': { key: 'BG-20b', titleOverride: '燃烧的王座大殿 · 镜像重演', particleOverride: 'THRONE_BURNING' },
  'BG-02_rainy_alley.webp': { key: 'BG-01', titleOverride: '冷雨死胡同 · 贫民窟暗巷', particleOverride: 'SLUM_RAIN' },
  'BG-02_slums_gray_snow.webp': { key: 'BG-02', titleOverride: '下城灰雪街巷', particleOverride: 'WINTER_SNOW' },
  'BG-03_safehouse_attic.webp': { key: 'BG-05', titleOverride: '贫民窟安全屋 · 暖灯阁楼', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-05_safehouse_dusk.webp': { key: 'BG-05', titleOverride: '贫民窟安全屋 · 暮色阁楼', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-05_town_tavern_warm.webp': { key: 'BG-07', titleOverride: '黑夜地下酒馆 · 绯酿吧台', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-06_forge_workshop.webp': { key: 'BG-09', titleOverride: '地下魔导工坊 · 齿轮与熔炉', particleOverride: 'THRONE_BURNING' },
  'BG-07_underground_clinic.webp': { key: 'BG-03', titleOverride: '半地下医馆 · 苦艾烛光', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-08_tavern_cellar.webp': { key: 'BG-08', titleOverride: '地下酒馆 · 暗室密谈' },
  'BG-10_riverbank_dock.webp': { key: 'BG-06', titleOverride: '河岸码头与暗巷', particleOverride: 'BLACKMARKET_DUSK' },
  'BG-12_palace_rose_greenhouse.webp': { key: 'BG-22', titleOverride: '纯白玫瑰温室', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-14_cathedral_hall.webp': { key: 'BG-16', titleOverride: '圣辉大教堂 · 穹顶正厅', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-16_forbidden_library_tower.webp': { key: 'BG-21', titleOverride: '王宫禁书馆 · 秘录高塔', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-21_royal_antechamber.webp': { key: 'BG-20', titleOverride: '王宫白银偏殿 · 议事堂' },
  'BG-22_forbidden_library.webp': { key: 'BG-21', titleOverride: '王宫禁书馆 · 盲区古塔', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-23_rose_conservatory.webp': { key: 'BG-22', titleOverride: '纯白玫瑰温室', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-24_clocktower_corridor.webp': { key: 'BG-24', titleOverride: '钟楼高台回廊', particleOverride: 'SLUM_RAIN' },
  'BG-25_cathedral_nave.webp': { key: 'BG-16', titleOverride: '圣辉大教堂 · 穹顶正厅', particleOverride: 'SAFEHOUSE_WARM' },
  'BG-25_snowy_road_camp.webp': { key: 'BG-25', titleOverride: '风雪官道 · 远征营地', particleOverride: 'WINTER_SNOW' },
  'BG-26_inquisition_dungeon.webp': { key: 'BG-17', titleOverride: '圣辉地牢 · 深层审讯石室', particleOverride: 'BLACKMARKET_DUSK' },
  'BG-31_north_kiln_snow.webp': { key: 'BG-25', titleOverride: '城北荒废砖窑 · 深冬飞雪', particleOverride: 'WINTER_SNOW' },
  'BG-32_chaos_cellar.webp': { key: 'BG-17', titleOverride: '地下石窖 · 暗红地牢', particleOverride: 'BLACKMARKET_DUSK' },
};

export function resolveBgAsset(bgId?: string): BgAssetEntry {
  if (!bgId) return BG_REGISTRY['BG-05'];
  if (BG_REGISTRY[bgId]) return BG_REGISTRY[bgId];
  const noExt = bgId.replace(/\.webp$/i, '');
  const alias = BG_ALIAS_MAP[bgId] || BG_ALIAS_MAP[noExt];
  if (alias) {
    const base = BG_REGISTRY[alias.key];
    return {
      ...base,
      title: alias.titleOverride || base.title,
      particlePreset: alias.particleOverride ?? base.particlePreset,
    };
  }
  // Support direct prefix matches like "BG-16_cathedral_nave.webp" -> "BG-16"
  const prefixMatch = bgId.match(/^(BG-\d+b?)/i);
  if (prefixMatch) {
    const canon = prefixMatch[1].toUpperCase().replace(/B$/, 'b');
    if (BG_REGISTRY[canon]) return BG_REGISTRY[canon];
  }
  const clean = bgId.toLowerCase();
  if (clean.includes('throne') && clean.includes('burn')) return BG_REGISTRY['BG-20b'];
  if (clean.includes('throne')) return BG_REGISTRY['BG-20'];
  if (clean.includes('snow') || clean.includes('winter')) return BG_REGISTRY['BG-10'];
  if (clean.includes('market') || clean.includes('tavern')) return BG_REGISTRY['BG-06'];
  if (clean.includes('workshop')) return BG_REGISTRY['BG-09'];
  if (clean.includes('manor')) return BG_REGISTRY['BG-13'];
  if (clean.includes('warehouse') || clean.includes('granary')) return BG_REGISTRY['BG-11'];
  if (clean.includes('cathedral') || clean.includes('dungeon')) return BG_REGISTRY['BG-16'];
  if (clean.includes('clinic')) return BG_REGISTRY['BG-03'];
  if (clean.includes('orphanage')) return BG_REGISTRY['BG-04'];
  if (clean.includes('safe')) return BG_REGISTRY['BG-05'];
  if (clean.includes('wheat')) return BG_REGISTRY['BG-26'];
  return BG_REGISTRY['BG-01'];
}

// ============================================================
// 3. CHARACTER & BOSS PORTRAITS (17 REAL 1500px WEBP UNDER public/assets/sprites/)
// Protagonist Reven + 16 Heroine Forms + Baroque Placeholder Cards for Bosses/NPCs
// ============================================================
export const CHARACTER_REGISTRY: Record<string, CharacterAssetEntry> = {
  reven: {
    id: 'reven',
    src: './assets/sprites/00_雷文_绯红披风单手剑.webp',
    hasRealPortrait: true,
    name: '雷文',
    moniker: '绯红刻痕 · 逆刃',
    faction: '赤金特派督察使',
    roleTag: '前排主力',
    primaryColor: '#B82635',
    secondaryColor: '#D4AF37',
    crestKind: 'blade',
    poseDefault: '绯红披风 · 执剑警戒',
  },
  milia: {
    id: 'milia',
    src: './assets/sprites/01_米蕾_幼年麻布衣.webp',
    hasRealPortrait: true,
    name: '米蕾·桑德尔',
    moniker: '灰烬王座 · 幼主',
    faction: '红披风庇护者',
    roleTag: '后排支援',
    primaryColor: '#C82333',
    secondaryColor: '#98D4F5',
    crestKind: 'crown',
    poseDefault: '披红斗篷 · 紧抱面包',
  },
  milia_adult: {
    id: 'milia_adult',
    src: './assets/sprites/01_米蕾_成年红披风.webp',
    hasRealPortrait: true,
    name: '米蕾·桑德尔（成年）',
    moniker: '灰烬王座 · 绯红魔女',
    faction: '逆时终局',
    roleTag: '觉醒形态',
    primaryColor: '#A61B2E',
    secondaryColor: '#98D4F5',
    crestKind: 'crown',
    poseDefault: '红披风猎猎 · 冰蓝独角',
  },
  fidelia: {
    id: 'fidelia',
    src: './assets/sprites/02_菲德莉娅_白银轻甲.webp',
    hasRealPortrait: true,
    name: '菲德莉娅·冯·凯特',
    moniker: '白银法典 · 圣剑',
    faction: '王城第一近卫队',
    roleTag: '前排主力',
    primaryColor: '#3B6EA5',
    secondaryColor: '#E5E7EB',
    crestKind: 'blade',
    poseDefault: '圣银长剑 · 凛然肃立',
  },
  memoria: {
    id: 'memoria',
    src: './assets/sprites/03_梅莫莉亚_暗紫哥特法袍.webp',
    hasRealPortrait: true,
    name: '梅莫莉亚',
    moniker: '终焉织忆 · 暗紫秘术师',
    faction: '时空裂隙记录者',
    roleTag: '秘术盟友',
    primaryColor: '#6D28D9',
    secondaryColor: '#D4AF37',
    crestKind: 'quill',
    poseDefault: '暗紫哥特法袍 · 凝视时流',
  },
  felis: {
    id: 'felis',
    src: './assets/sprites/04_菲莉丝_皮质背心热裤.webp',
    hasRealPortrait: true,
    name: '菲莉丝·克莱',
    moniker: '黑夜银铃 · 窃猫',
    faction: '贫民窟孤儿院',
    roleTag: '后排支援',
    primaryColor: '#8B3A7A',
    secondaryColor: '#E5C07B',
    crestKind: 'bell',
    poseDefault: '暗巷跃影 · 轻巧笑意',
  },
  blanche: {
    id: 'blanche',
    src: './assets/sprites/05_布兰琪_纯白宫廷礼服.webp',
    hasRealPortrait: true,
    name: '布兰琪',
    moniker: '纯白玫瑰 · 宫廷公主',
    faction: '艾尔登王宫',
    roleTag: '宫廷线人物',
    primaryColor: '#E2E8F0',
    secondaryColor: '#D4AF37',
    crestKind: 'crown',
    poseDefault: '纯白宫廷礼服 · 端庄伫立',
  },
  anima: {
    id: 'anima',
    src: './assets/sprites/06_安妮玛_灰白修女服.webp',
    hasRealPortrait: true,
    name: '安妮玛·萨尔维',
    moniker: '苦艾微烛 · 圣女',
    faction: '半地下医馆',
    roleTag: '后排支援',
    primaryColor: '#2E8B63',
    secondaryColor: '#E8D5A8',
    crestKind: 'herb',
    poseDefault: '提灯执药 · 温婉守望',
  },
  karen: {
    id: 'karen',
    src: './assets/sprites/07_卡莲_赤狐黑束胸大剑.webp',
    hasRealPortrait: true,
    name: '卡莲·菲尔',
    moniker: '红莲焦土 · 孤剑',
    faction: '下城独行佣兵',
    roleTag: '前排主力',
    primaryColor: '#D94426',
    secondaryColor: '#F59E0B',
    crestKind: 'flame',
    poseDefault: '大剑横肩 · 灼烈战意',
  },
  aurelia: {
    id: 'aurelia',
    src: './assets/sprites/08_奥蕾莉亚_黑金哥特折扇.webp',
    hasRealPortrait: true,
    name: '奥蕾莉亚·多尔',
    moniker: '黄金天平 · 傲娇千金',
    faction: '多尔商会继承人',
    roleTag: '后排支援',
    primaryColor: '#C59A28',
    secondaryColor: '#F8E3A3',
    crestKind: 'scale',
    poseDefault: '执金折扇 · 傲然扬眉',
  },
  noor: {
    id: 'noor',
    src: './assets/sprites/09_努尔_眼罩黑色夜行衣.webp',
    hasRealPortrait: true,
    name: '努尔',
    moniker: '暗幕独眼 · 夜行影刃',
    faction: '地下暗线',
    roleTag: '潜行暗卫',
    primaryColor: '#334155',
    secondaryColor: '#C82333',
    crestKind: 'blade',
    poseDefault: '黑色夜行衣 · 隐于夜色',
  },
  ticta: {
    id: 'ticta',
    src: './assets/sprites/10_蒂克塔_工装背带裤.webp',
    hasRealPortrait: true,
    name: '蒂克塔',
    moniker: '高频齿轮 · 魔导工匠',
    faction: '地下魔导工坊',
    roleTag: '后排支援',
    primaryColor: '#C87228',
    secondaryColor: '#7DD3FC',
    crestKind: 'gear',
    poseDefault: '推护目镜 · 狂热测频',
  },
  ivresse: {
    id: 'ivresse',
    src: './assets/sprites/11_伊芙蕾丝_暗红高开叉礼服.webp',
    hasRealPortrait: true,
    name: '伊芙蕾丝·米努伊',
    moniker: '午夜绯酿 · 蛛后',
    faction: '黑夜地下酒馆',
    roleTag: '情报盟友',
    primaryColor: '#7E1E4A',
    secondaryColor: '#D4AF37',
    crestKind: 'goblet',
    poseDefault: '执杯倚栏 · 慵懒审视',
  },
  elena: {
    id: 'elena',
    src: './assets/sprites/12_埃琳娜_素雅复古长裙.webp',
    hasRealPortrait: true,
    name: '埃琳娜·瓦尔海特',
    moniker: '雪窗霜兰 · 遗孀',
    faction: '旧贵族瓦尔海特家',
    roleTag: '后排委任',
    primaryColor: '#4A6FA5',
    secondaryColor: '#E2E8F0',
    crestKind: 'quill',
    poseDefault: '素衣执档 · 端庄坚韧',
  },
  claire: {
    id: 'claire',
    src: './assets/sprites/13_克莱尔_贵族蓝白骑装.webp',
    hasRealPortrait: true,
    name: '克莱尔·瓦尔海特',
    moniker: '寒冬雏兰 · 少女',
    faction: '旧贵族瓦尔海特家',
    roleTag: '旧宅盟友',
    primaryColor: '#5B87C4',
    secondaryColor: '#F3D98B',
    crestKind: 'quill',
    poseDefault: '攥紧家徽 · 倔强护母',
  },
  soleil: {
    id: 'soleil',
    src: './assets/sprites/14_索莱尔_白金太阳圣女袍.webp',
    hasRealPortrait: true,
    name: '索莱尔',
    moniker: '白金辉光 · 太阳圣女',
    faction: '圣辉大教堂',
    roleTag: '教廷线人物',
    primaryColor: '#EAB308',
    secondaryColor: '#FEF3C7',
    crestKind: 'crown',
    poseDefault: '白金圣女袍 · 圣辉祈愿',
  },
  luna: {
    id: 'luna',
    src: './assets/sprites/15_露娜_白薄纱囚服.webp',
    hasRealPortrait: true,
    name: '露娜',
    moniker: '孤月囚纱 · 禁塔之影',
    faction: '圣辉地牢',
    roleTag: '隐秘线人物',
    primaryColor: '#94A3B8',
    secondaryColor: '#E2E8F0',
    crestKind: 'bell',
    poseDefault: '白薄纱囚服 · 低眸静候',
  },
  // 16 Real Villain & Expedition Boss Portraits (public/assets/bosses/*.webp)
  boss_01_scar: {
    id: 'boss_01_scar',
    src: './assets/bosses/boss_01_scar.webp',
    hasRealPortrait: true,
    isOpaquePortrait: true,
    name: '斯卡尔·布鲁特',
    moniker: '黑牙恶霸 · 碎骨斧',
    faction: '黑牙帮',
    roleTag: '第一章 BOSS',
    primaryColor: '#7F1D1D',
    secondaryColor: '#B45309',
    crestKind: 'skull',
    poseDefault: '巨斧蓄力 · 狰狞狂笑',
  },
  boss_skar: {
    id: 'boss_skar',
    src: './assets/bosses/boss_01_scar.webp',
    hasRealPortrait: true,
    isOpaquePortrait: true,
    name: '斯卡尔·布鲁特',
    moniker: '黑牙恶霸 · 碎骨斧',
    faction: '黑牙帮',
    roleTag: '第一章 BOSS',
    primaryColor: '#7F1D1D',
    secondaryColor: '#B45309',
    crestKind: 'skull',
    poseDefault: '巨斧蓄力 · 狰狞狂笑',
  },
  boss_karen_ch1: {
    id: 'boss_karen_ch1',
    src: './assets/sprites/07_卡莲_赤狐黑束胸大剑.webp',
    hasRealPortrait: true,
    name: '饥肠辘辘的红发剑士 · 卡莲',
    moniker: '红莲焦土 · 孤剑',
    faction: '下城独行佣兵',
    roleTag: '第一章 精英',
    primaryColor: '#D94426',
    secondaryColor: '#F59E0B',
    crestKind: 'flame',
    poseDefault: '大剑横肩 · 灼烈战意',
  },
  boss_02_jager: {
    id: 'boss_02_jager',
    src: './assets/bosses/boss_02_jager.webp',
    hasRealPortrait: true,
    isOpaquePortrait: true,
    name: '耶格·冯·胡特',
    moniker: '雪夜猎弩 · 捕奴头子',
    faction: '马库斯雇佣暗线',
    roleTag: '第二章 精英',
    primaryColor: '#4C1D24',
    secondaryColor: '#94A3B8',
    crestKind: 'spear',
    poseDefault: '倒钩重弩 · 阴冷瞄准',
  },
  boss_jager: {
    id: 'boss_jager',
    src: './assets/bosses/boss_02_jager.webp',
    hasRealPortrait: true,
    isOpaquePortrait: true,
    name: '耶格·冯·胡特',
    moniker: '雪夜猎弩 · 捕奴头子',
    faction: '马库斯雇佣暗线',
    roleTag: '第二章 精英',
    primaryColor: '#4C1D24',
    secondaryColor: '#94A3B8',
    crestKind: 'spear',
    poseDefault: '倒钩重弩 · 阴冷瞄准',
  },
  boss_03_victor: {
    id: 'boss_03_victor',
    src: './assets/bosses/boss_03_victor.webp',
    hasRealPortrait: true,
    isOpaquePortrait: true,
    name: '维克多·德·凡特',
    moniker: '镀金圣壁 · 近卫副团长',
    faction: '王城第二近卫队',
    roleTag: '第二章 BOSS',
    primaryColor: '#B8860B',
    secondaryColor: '#7C1D28',
    crestKind: 'shield',
    poseDefault: '鎏金塔盾 · 傲慢俯视',
  },
  boss_victor: {
    id: 'boss_victor',
    src: './assets/bosses/boss_03_victor.webp',
    hasRealPortrait: true,
    isOpaquePortrait: true,
    name: '维克多·德·凡特',
    moniker: '镀金圣壁 · 近卫副团长',
    faction: '王城第二近卫队',
    roleTag: '第二章 BOSS',
    primaryColor: '#B8860B',
    secondaryColor: '#7C1D28',
    crestKind: 'shield',
    poseDefault: '鎏金塔盾 · 傲慢俯视',
  },
  boss_04_marcus: {
    id: 'boss_04_marcus',
    src: './assets/bosses/boss_04_marcus.webp',
    hasRealPortrait: true,
    name: '马库斯',
    moniker: '囤粮黑手 · 巨商',
    faction: '马库斯商行',
    roleTag: '商会反派',
    primaryColor: '#6B421B',
    secondaryColor: '#C82333',
    crestKind: 'scale',
    poseDefault: '摩挲银戒 · 阴鸷冷笑',
  },
  marcus: {
    id: 'marcus',
    src: './assets/bosses/boss_04_marcus.webp',
    hasRealPortrait: true,
    name: '马库斯',
    moniker: '囤粮黑手 · 巨商',
    faction: '马库斯商行',
    roleTag: '商会反派',
    primaryColor: '#6B421B',
    secondaryColor: '#C82333',
    crestKind: 'scale',
    poseDefault: '摩挲银戒 · 阴鸷冷笑',
  },
  boss_05_ignaz: {
    id: 'boss_05_ignaz',
    src: './assets/bosses/boss_05_ignaz.webp',
    hasRealPortrait: true,
    isOpaquePortrait: true,
    name: '伊格纳茨',
    moniker: '白衣之毒 · 宫廷炼金师',
    faction: '内务秘药署',
    roleTag: '反派 BOSS',
    primaryColor: '#4D7C0F',
    secondaryColor: '#D4AF37',
    crestKind: 'skull',
    poseDefault: '执毒药瓶 · 诡谲微笑',
  },
  boss_06_gold: {
    id: 'boss_06_gold',
    src: './assets/bosses/boss_06_gold.webp',
    hasRealPortrait: true,
    isOpaquePortrait: true,
    name: '戈尔德',
    moniker: '贪婪账房 · 财政督办',
    faction: '艾尔登税署',
    roleTag: '反派 BOSS',
    primaryColor: '#A16207',
    secondaryColor: '#F3D98B',
    crestKind: 'scale',
    poseDefault: '金秤在握 · 唯利是图',
  },
  boss_07_judas: {
    id: 'boss_07_judas',
    src: './assets/bosses/boss_07_judas.webp',
    hasRealPortrait: true,
    isOpaquePortrait: true,
    name: '犹大',
    moniker: '伪圣审判官',
    faction: '圣辉审讯庭',
    roleTag: '反派 BOSS',
    primaryColor: '#991B1B',
    secondaryColor: '#F3D98B',
    crestKind: 'spear',
    poseDefault: '高举圣印 · 狂热肃清',
  },
  boss_08_corvo: {
    id: 'boss_08_corvo',
    src: './assets/bosses/boss_08_corvo.webp',
    hasRealPortrait: true,
    name: '科尔沃',
    moniker: '黑鸦暗探首领',
    faction: '王室密探署',
    roleTag: '反派 BOSS',
    primaryColor: '#1E293B',
    secondaryColor: '#C82333',
    crestKind: 'blade',
    poseDefault: '黑鸦斗篷 · 影刃出鞘',
  },
  boss_09_dominic: {
    id: 'boss_09_dominic',
    src: './assets/bosses/boss_09_dominic.webp',
    hasRealPortrait: true,
    name: '多米尼克',
    moniker: '圣辉大主教',
    faction: '圣辉大教堂',
    roleTag: '教廷 BOSS',
    primaryColor: '#B45309',
    secondaryColor: '#FEF3C7',
    crestKind: 'crown',
    poseDefault: '白金法杖 · 虚伪神恩',
  },
  boss_10_mors: {
    id: 'boss_10_mors',
    src: './assets/bosses/boss_10_mors.webp',
    hasRealPortrait: true,
    name: '莫尔斯',
    moniker: '深渊执行官',
    faction: '禁塔深处',
    roleTag: '反派 BOSS',
    primaryColor: '#4C1D95',
    secondaryColor: '#C82333',
    crestKind: 'skull',
    poseDefault: '黑雾缭绕 · 死寂降临',
  },
  boss_11_balk: {
    id: 'boss_11_balk',
    src: './assets/bosses/boss_11_balk.webp',
    hasRealPortrait: true,
    name: '巴尔克',
    moniker: '铁血禁军统帅',
    faction: '王宫禁军',
    roleTag: '王城 BOSS',
    primaryColor: '#7C2D12',
    secondaryColor: '#D4AF37',
    crestKind: 'shield',
    poseDefault: '重铠巨戟 · 镇守王门',
  },
  boss_12_king_rex: {
    id: 'boss_12_king_rex',
    src: './assets/bosses/boss_12_king_rex.webp',
    hasRealPortrait: true,
    name: '雷克斯',
    moniker: '伪金王座 · 国王',
    faction: '艾尔登王室',
    roleTag: '王室暴君',
    primaryColor: '#7A1219',
    secondaryColor: '#D4AF37',
    crestKind: 'crown',
    poseDefault: '高踞王座 · 醉态狂妄',
  },
  king_rex: {
    id: 'king_rex',
    src: './assets/bosses/boss_12_king_rex.webp',
    hasRealPortrait: true,
    name: '雷克斯',
    moniker: '伪金王座 · 国王',
    faction: '艾尔登王室',
    roleTag: '王室暴君',
    primaryColor: '#7A1219',
    secondaryColor: '#D4AF37',
    crestKind: 'crown',
    poseDefault: '高踞王座 · 醉态狂妄',
  },
  boss_exp01_frost_behemoth: {
    id: 'boss_exp01_frost_behemoth',
    src: './assets/bosses/boss_exp01_frost_behemoth.webp',
    hasRealPortrait: true,
    name: '寒岩巨兽 · 霜脊暴熊',
    moniker: '融雪商道关底 BOSS',
    faction: '冰谷魔物',
    roleTag: '远征关底 BOSS',
    primaryColor: '#1D4ED8',
    secondaryColor: '#93C5FD',
    crestKind: 'skull',
    poseDefault: '霜晶披甲 · 咆哮震谷',
  },
  boss_frost_ridge_bear: {
    id: 'boss_frost_ridge_bear',
    src: './assets/bosses/boss_exp01_frost_behemoth.webp',
    hasRealPortrait: true,
    name: '寒岩巨兽 · 霜脊暴熊',
    moniker: '融雪商道关底 BOSS',
    faction: '冰谷魔物',
    roleTag: '远征关底 BOSS',
    primaryColor: '#1D4ED8',
    secondaryColor: '#93C5FD',
    crestKind: 'skull',
    poseDefault: '霜晶披甲 · 咆哮震谷',
  },
  boss_exp02_swamp_captain: {
    id: 'boss_exp02_swamp_captain',
    src: './assets/bosses/boss_exp02_swamp_captain.webp',
    hasRealPortrait: true,
    name: '黑沼流寇大统领',
    moniker: '黑沼泽商路关底 BOSS',
    faction: '黑沼流寇',
    roleTag: '远征关底 BOSS',
    primaryColor: '#14532D',
    secondaryColor: '#86EFAC',
    crestKind: 'blade',
    poseDefault: '魔气缠身 · 毒刃横挥',
  },
  boss_swamp_bandit_chief: {
    id: 'boss_swamp_bandit_chief',
    src: './assets/bosses/boss_exp02_swamp_captain.webp',
    hasRealPortrait: true,
    name: '黑沼流寇大统领',
    moniker: '黑沼泽商路关底 BOSS',
    faction: '黑沼流寇',
    roleTag: '远征关底 BOSS',
    primaryColor: '#14532D',
    secondaryColor: '#86EFAC',
    crestKind: 'blade',
    poseDefault: '魔气缠身 · 毒刃横挥',
  },
  boss_exp03_crystal_golem: {
    id: 'boss_exp03_crystal_golem',
    src: './assets/bosses/boss_exp03_crystal_golem.webp',
    hasRealPortrait: true,
    name: '失控古魔导晶核巨像',
    moniker: '赤晶废矿关底 BOSS',
    faction: '古代遗构',
    roleTag: '远征关底 BOSS',
    primaryColor: '#9F1239',
    secondaryColor: '#FDE047',
    crestKind: 'gear',
    poseDefault: '赤晶过载 · 重锤轰鸣',
  },
  boss_ancient_crystal_colossus: {
    id: 'boss_ancient_crystal_colossus',
    src: './assets/bosses/boss_exp03_crystal_golem.webp',
    hasRealPortrait: true,
    name: '失控古魔导晶核巨像',
    moniker: '赤晶废矿关底 BOSS',
    faction: '古代遗构',
    roleTag: '远征关底 BOSS',
    primaryColor: '#9F1239',
    secondaryColor: '#FDE047',
    crestKind: 'gear',
    poseDefault: '赤晶过载 · 重锤轰鸣',
  },
  boss_exp04_militia_commander: {
    id: 'boss_exp04_militia_commander',
    src: './assets/bosses/boss_exp04_militia_commander.webp',
    hasRealPortrait: true,
    name: '北境溃军前锋统领',
    moniker: '北境荒原关底 BOSS',
    faction: '北境溃军',
    roleTag: '远征关底 BOSS',
    primaryColor: '#7F1D1D',
    secondaryColor: '#E5E7EB',
    crestKind: 'spear',
    poseDefault: '残甲染血 · 死战不退',
  },
  boss_north_vanguard_commander: {
    id: 'boss_north_vanguard_commander',
    src: './assets/bosses/boss_exp04_militia_commander.webp',
    hasRealPortrait: true,
    name: '北境溃军前锋统领',
    moniker: '北境荒原关底 BOSS',
    faction: '北境溃军',
    roleTag: '远征关底 BOSS',
    primaryColor: '#7F1D1D',
    secondaryColor: '#E5E7EB',
    crestKind: 'spear',
    poseDefault: '残甲染血 · 死战不退',
  },
  // Friendly NPC Baroque Placeholder Cards (unproduced portraits stay dark crimson-gold cards)
  volt: {
    id: 'volt',
    src: './assets/sprites/npc_volt.webp',
    hasRealPortrait: false,
    name: '伏特宗师',
    moniker: '废铁堆里的旧宫廷锻师',
    faction: '地下魔导工坊',
    roleTag: '工坊宗师',
    primaryColor: '#78350F',
    secondaryColor: '#D97706',
    crestKind: 'gear',
    poseDefault: '醉卧铁堆 · 听音辨钢',
  },
  bruno: {
    id: 'bruno',
    src: './assets/sprites/npc_bruno.webp',
    hasRealPortrait: false,
    name: '布鲁诺',
    moniker: '赤锤会首领 · 铁匠',
    faction: '赤锤会',
    roleTag: '下城工匠',
    primaryColor: '#9A3412',
    secondaryColor: '#D4AF37',
    crestKind: 'flame',
    poseDefault: '抡锤怒视 · 铁骨铮铮',
  },
  abel: {
    id: 'abel',
    src: './assets/sprites/npc_abel.webp',
    hasRealPortrait: false,
    name: '阿贝尔',
    moniker: '地下印刷所 · 老学者',
    faction: '自由小报社',
    roleTag: '地下笔杆',
    primaryColor: '#374151',
    secondaryColor: '#D4AF37',
    crestKind: 'quill',
    poseDefault: '扶镜校稿 · 墨香沉静',
  },
};

/**
 * Resolve character portrait strictly by `speakerId` (v2.0 JSON schema).
 * - Whenever `speakerId` starts with `"boss_"`, prioritizes `./assets/bosses/${speakerId}.webp`.
 */
export function resolveCharacterBySpeakerId(
  speakerId?: string,
  adultAwakened = false,
  speakerDisplayName?: string
): CharacterAssetEntry | null {
  if (!speakerId) return null;
  const raw = speakerId.trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();

  if (lower.startsWith('boss_')) {
    if (CHARACTER_REGISTRY[lower]) return CHARACTER_REGISTRY[lower];
    const bossSrc = `./assets/bosses/${lower}.webp`;
    const available = isRealAssetAvailable(bossSrc);
    return {
      id: lower,
      src: bossSrc,
      hasRealPortrait: available,
      name: speakerDisplayName || raw,
      moniker: '反派强敌',
      faction: '敌对阵营',
      roleTag: 'BOSS',
      primaryColor: '#7F1D1D',
      secondaryColor: '#D4AF37',
      crestKind: 'skull',
      poseDefault: '威压逼近',
    };
  }

  if (CHARACTER_REGISTRY[lower]) return CHARACTER_REGISTRY[lower];
  return resolveCharacterBySpriteId(raw, adultAwakened);
}

export function resolveCharacterBySpriteId(spriteId?: string, adultAwakened = false): CharacterAssetEntry | null {
  if (!spriteId) return null;
  const lower = spriteId.trim().toLowerCase();
  if (lower.startsWith('boss_') && CHARACTER_REGISTRY[lower]) {
    return CHARACTER_REGISTRY[lower];
  }
  const u = spriteId.toUpperCase();
  if (u.includes('REVEN')) return CHARACTER_REGISTRY.reven;
  if (u.includes('MILIA_CHILD')) return CHARACTER_REGISTRY.milia;
  if (u.includes('MILIA_ADULT') || u.includes('MILIA_DEMON')) return CHARACTER_REGISTRY.milia_adult;
  if (u.includes('MILIA')) return adultAwakened ? CHARACTER_REGISTRY.milia_adult : CHARACTER_REGISTRY.milia;
  if (u.includes('FIDELIA')) return CHARACTER_REGISTRY.fidelia;
  if (u.includes('MEMORIA')) return CHARACTER_REGISTRY.memoria;
  if (u.includes('FELIS')) return CHARACTER_REGISTRY.felis;
  if (u.includes('BLANCHE')) return CHARACTER_REGISTRY.blanche;
  if (u.includes('ANIMA')) return CHARACTER_REGISTRY.anima;
  if (u.includes('KAREN')) return CHARACTER_REGISTRY.karen;
  if (u.includes('AURELIA')) return CHARACTER_REGISTRY.aurelia;
  if (u.includes('NOOR') || u.includes('NULL')) return CHARACTER_REGISTRY.noor;
  if (u.includes('TICTA') || u.includes('TICKTA')) return CHARACTER_REGISTRY.ticta;
  if (u.includes('IVRESSE') || u.includes('YVRESSE')) return CHARACTER_REGISTRY.ivresse;
  if (u.includes('ELENA')) return CHARACTER_REGISTRY.elena;
  if (u.includes('CLAIRE')) return CHARACTER_REGISTRY.claire;
  if (u.includes('SOLEIL')) return CHARACTER_REGISTRY.soleil;
  if (u.includes('LUNA')) return CHARACTER_REGISTRY.luna;
  if (u.includes('REX')) return CHARACTER_REGISTRY.king_rex;
  if (u.includes('SKAR') || u.includes('SCAR')) return CHARACTER_REGISTRY.boss_skar;
  if (u.includes('JAGER')) return CHARACTER_REGISTRY.boss_jager;
  if (u.includes('VICTOR')) return CHARACTER_REGISTRY.boss_victor;
  if (u.includes('MARCUS')) return CHARACTER_REGISTRY.marcus;
  if (u.includes('IGNAZ')) return CHARACTER_REGISTRY.boss_05_ignaz;
  if (u.includes('GOLD')) return CHARACTER_REGISTRY.boss_06_gold;
  if (u.includes('JUDAS')) return CHARACTER_REGISTRY.boss_07_judas;
  if (u.includes('CORVO')) return CHARACTER_REGISTRY.boss_08_corvo;
  if (u.includes('DOMINIC')) return CHARACTER_REGISTRY.boss_09_dominic;
  if (u.includes('MORS')) return CHARACTER_REGISTRY.boss_10_mors;
  if (u.includes('BALK')) return CHARACTER_REGISTRY.boss_11_balk;
  if (u.includes('FROST_BEHEMOTH') || u.includes('FROST_RIDGE_BEAR')) return CHARACTER_REGISTRY.boss_exp01_frost_behemoth;
  if (u.includes('SWAMP_CAPTAIN') || u.includes('SWAMP_BANDIT_CHIEF')) return CHARACTER_REGISTRY.boss_exp02_swamp_captain;
  if (u.includes('CRYSTAL_GOLEM') || u.includes('CRYSTAL_COLOSSUS')) return CHARACTER_REGISTRY.boss_exp03_crystal_golem;
  if (u.includes('MILITIA_COMMANDER') || u.includes('VANGUARD_COMMANDER')) return CHARACTER_REGISTRY.boss_exp04_militia_commander;
  if (u.includes('VOLT')) return CHARACTER_REGISTRY.volt;
  if (u.includes('BRUNO')) return CHARACTER_REGISTRY.bruno;
  if (u.includes('ABEL')) return CHARACTER_REGISTRY.abel;
  return null;
}

/**
 * Detects offscreen / unseen voice speaker labels (e.g. 门外女声, 画外音, 远处的声音, ？？？, 广播)
 * so the VN stage NEVER spawns a character portrait before the character physically enters the scene.
 */
const OFFSCREEN_SPEAKER_RE =
  /门外|画外音|声音|远处|广播|传声|门后|窗外|隔着门|^\s*[？?]{2,}\s*$|[？?]{3,}/;

export function isOffscreenSpeaker(speaker?: string): boolean {
  if (!speaker) return false;
  const s = speaker.trim();
  if (!s) return false;
  return OFFSCREEN_SPEAKER_RE.test(s);
}

export function resolveCharacterBySpeaker(
  speaker?: string,
  adultAwakened = false,
  speakerId?: string
): CharacterAssetEntry | null {
  // Never spawn a portrait for offscreen/unseen voices (e.g. "门外女声", "画外音", "远处声音", "？？？", "广播")
  if (isOffscreenSpeaker(speaker)) {
    return null;
  }
  // Priority 1: Explicit speakerId (e.g. boss_03_victor -> ./assets/bosses/boss_03_victor.webp)
  if (speakerId) {
    const byId = resolveCharacterBySpeakerId(speakerId, adultAwakened, speaker);
    if (byId) return byId;
  }
  if (!speaker || speaker === '旁白' || speaker === '公文大意') return null;
  const s = speaker.trim();
  if (s.includes('雷文')) return CHARACTER_REGISTRY.reven;
  if (s.includes('成年米蕾') || s.includes('魔王米蕾') || s.includes('绯红魔女')) {
    return CHARACTER_REGISTRY.milia_adult;
  }
  if (s.includes('幼年米蕾')) return CHARACTER_REGISTRY.milia;
  if (s.includes('米蕾')) return adultAwakened ? CHARACTER_REGISTRY.milia_adult : CHARACTER_REGISTRY.milia;
  if (s.includes('菲德莉娅')) return CHARACTER_REGISTRY.fidelia;
  if (s.includes('梅莫莉亚')) return CHARACTER_REGISTRY.memoria;
  if (
    s.includes('菲莉丝') ||
    s.includes('窃猫') ||
    s.includes('贼猫') ||
    s.includes('猫耳') ||
    s.includes('黑夜银铃')
  ) {
    return CHARACTER_REGISTRY.felis;
  }
  if (s.includes('布兰琪')) return CHARACTER_REGISTRY.blanche;
  if (s.includes('安妮玛')) return CHARACTER_REGISTRY.anima;
  if (s.includes('卡莲')) return CHARACTER_REGISTRY.karen;
  if (s.includes('奥蕾莉亚') || s.includes('骄纵的少女')) return CHARACTER_REGISTRY.aurelia;
  if (s.includes('努尔')) return CHARACTER_REGISTRY.noor;
  if (s.includes('蒂克塔')) return CHARACTER_REGISTRY.ticta;
  if (s.includes('伊芙蕾丝')) return CHARACTER_REGISTRY.ivresse;
  if (s.includes('埃琳娜')) return CHARACTER_REGISTRY.elena;
  if (s.includes('克莱尔')) return CHARACTER_REGISTRY.claire;
  if (s.includes('索莱尔')) return CHARACTER_REGISTRY.soleil;
  if (s.includes('露娜')) return CHARACTER_REGISTRY.luna;
  if (s.includes('斯卡尔')) return CHARACTER_REGISTRY.boss_skar;
  if (s.includes('耶格')) return CHARACTER_REGISTRY.boss_jager;
  if (s.includes('维克多')) return CHARACTER_REGISTRY.boss_victor;
  if (s.includes('马库斯')) return CHARACTER_REGISTRY.marcus;
  if (s.includes('伊格纳茨')) return CHARACTER_REGISTRY.boss_05_ignaz;
  if (s.includes('戈尔德')) return CHARACTER_REGISTRY.boss_06_gold;
  if (s.includes('犹大')) return CHARACTER_REGISTRY.boss_07_judas;
  if (s.includes('科尔沃')) return CHARACTER_REGISTRY.boss_08_corvo;
  if (s.includes('多米尼克')) return CHARACTER_REGISTRY.boss_09_dominic;
  if (s.includes('莫尔斯')) return CHARACTER_REGISTRY.boss_10_mors;
  if (s.includes('巴尔克')) return CHARACTER_REGISTRY.boss_11_balk;
  if (s.includes('雷克斯')) return CHARACTER_REGISTRY.king_rex;
  if (s.includes('伏特')) return CHARACTER_REGISTRY.volt;
  if (s.includes('布鲁诺')) return CHARACTER_REGISTRY.bruno;
  if (s.includes('阿贝尔')) return CHARACTER_REGISTRY.abel;
  // Generic NPC baroque card fallback (no real portrait — never misassign another character!)
  return {
    id: `npc_${s}`,
    src: '',
    hasRealPortrait: false,
    name: s,
    moniker: '艾尔登王都 · 人物',
    faction: '王都众生',
    roleTag: '剧情角色',
    primaryColor: '#5C222B',
    secondaryColor: '#D4AF37',
    crestKind: 'quill',
    poseDefault: '伫立于阴影之中',
  };
}

// ============================================================
// 4. FULL 23 BATTLE MOBS (TRANSPARENT LEFT-FACING WEBP + EXPEDITION ALIASES)
// ============================================================
export const MOB_REGISTRY: Record<string, MobAssetEntry> = {
  // Canonical 23 Transparent Left-Facing Mob WebPs under public/assets/mobs/
  mob_grain_shadow: { id: 'mob_grain_shadow', src: './assets/mobs/mob_grain_shadow.webp', name: '低阶劫粮魔影', faction: '贫民窟暗影', stance: '佝偻扑击', accentColor: '#9E1B32' },
  mob_thug: { id: 'mob_thug', src: './assets/mobs/mob_thug.webp', name: '黑牙帮打手', faction: '黑牙帮', stance: '铁棍挥砸', accentColor: '#B45309' },
  mob_crossbow: { id: 'mob_crossbow', src: './assets/mobs/mob_crossbow.webp', name: '暗巷连弩手', faction: '黑牙帮', stance: '高威胁狙击', accentColor: '#DC2626' },
  mob_bomber: { id: 'mob_bomber', src: './assets/mobs/mob_bomber.webp', name: '黑市炼金掷弹手', faction: '黑牙帮', stance: '背负火药桶 · 殉爆破盾', accentColor: '#EA580C' },
  mob_arson_merc: { id: 'mob_arson_merc', src: './assets/mobs/mob_arson_merc.webp', name: '纵火雇佣兵', faction: '马库斯暗线', stance: '火把突袭', accentColor: '#C2410C' },
  mob_victor_guard: { id: 'mob_victor_guard', src: './assets/mobs/mob_victor_guard.webp', name: '副团长亲信护卫', faction: '第二近卫队', stance: '长矛列阵', accentColor: '#CA8A04' },
  mob_snow_wolf: { id: 'mob_snow_wolf', src: './assets/mobs/mob_snow_wolf.webp', name: '雪原饿狼', faction: '北境雪原', stance: '群狼扑袭', accentColor: '#60A5FA' },
  mob_iron_borer: { id: 'mob_iron_borer', src: './assets/mobs/mob_iron_borer.webp', name: '地底噬铁虫', faction: '赤晶废矿', stance: '钻甲啃蚀', accentColor: '#B45309' },
  mob_frost_golem: { id: 'mob_frost_golem', src: './assets/mobs/mob_frost_golem.webp', name: '冰霜岩傀', faction: '寒谷魔物', stance: '重冰砸击', accentColor: '#38BDF8' },
  mob_spore_bat: { id: 'mob_spore_bat', src: './assets/mobs/mob_spore_bat.webp', name: '毒孢翼蝠', faction: '黑沼魔群', stance: '低空毒雾', accentColor: '#4ADE80' },
  mob_rift_wraith: { id: 'mob_rift_wraith', src: './assets/mobs/mob_rift_wraith.webp', name: '裂隙怨灵', faction: '时空裂隙', stance: '精神侵蚀', accentColor: '#A855F7' },
  mob_heavy_shield: { id: 'mob_heavy_shield', src: './assets/mobs/mob_heavy_shield.webp', name: '重盾步兵', faction: '黑盾军团', stance: '铁壁推进', accentColor: '#64748B' },
  mob_chain_hunter: { id: 'mob_chain_hunter', src: './assets/mobs/mob_chain_hunter.webp', name: '锁链捕奴手', faction: '黑市暗线', stance: '铁链束缚', accentColor: '#9F1239' },
  mob_royal_halberdier: { id: 'mob_royal_halberdier', src: './assets/mobs/mob_royal_halberdier.webp', name: '王城重戟卫', faction: '王宫禁军', stance: '重甲列阵', accentColor: '#B8860B' },
  mob_obsidian_guard: { id: 'mob_obsidian_guard', src: './assets/mobs/mob_obsidian_guard.webp', name: '黑曜石矿坑守卫', faction: '古代矿卫', stance: '黑曜重斧', accentColor: '#7C3AED' },
  mob_flag_bearer: { id: 'mob_flag_bearer', src: './assets/mobs/mob_flag_bearer.webp', name: '禁军旗手', faction: '王城近卫', stance: '振旗鼓舞', accentColor: '#DC2626' },
  mob_royal_lancer: { id: 'mob_royal_lancer', src: './assets/mobs/mob_royal_lancer.webp', name: '王室长枪卫', faction: '王城禁军', stance: '长枪突刺', accentColor: '#D97706' },
  mob_temple_monk: { id: 'mob_temple_monk', src: './assets/mobs/mob_temple_monk.webp', name: '圣辉苦修士', faction: '圣辉大教堂', stance: '铁杖戒律', accentColor: '#EAB308' },
  mob_temple_priest: { id: 'mob_temple_priest', src: './assets/mobs/mob_temple_priest.webp', name: '圣辉审讯祭司', faction: '圣辉大教堂', stance: '伪圣祷言', accentColor: '#F59E0B' },
  mob_poison_agent: { id: 'mob_poison_agent', src: './assets/mobs/mob_poison_agent.webp', name: '白衣毒剂密探', faction: '内务秘药署', stance: '剧毒飞针', accentColor: '#65A30D' },
  mob_rogue_crow: { id: 'mob_rogue_crow', src: './assets/mobs/mob_rogue_crow.webp', name: '黑鸦暗杀者', faction: '王室密探署', stance: '双刃背刺', accentColor: '#475569' },
  mob_crystal_mage: { id: 'mob_crystal_mage', src: './assets/mobs/mob_crystal_mage.webp', name: '赤晶魔导师', faction: '赤晶秘团', stance: '晶核射线', accentColor: '#E11D48' },
  mob_arcane_turret: { id: 'mob_arcane_turret', src: './assets/mobs/mob_arcane_turret.webp', name: '魔导浮游炮台', faction: '宫廷铸造署', stance: '充能炮击', accentColor: '#0284C7' },

  // Numbered Demo & Expedition Encounter Aliases
  mob_grain_shadow_a: { id: 'mob_grain_shadow_a', src: './assets/mobs/mob_grain_shadow.webp', name: '低阶劫粮魔影 A', faction: '贫民窟暗影', stance: '佝偻扑击', accentColor: '#9E1B32' },
  mob_grain_shadow_b: { id: 'mob_grain_shadow_b', src: './assets/mobs/mob_grain_shadow.webp', name: '低阶劫粮魔影 B', faction: '贫民窟暗影', stance: '侧翼骚扰', accentColor: '#9E1B32' },
  mob_thug_1: { id: 'mob_thug_1', src: './assets/mobs/mob_thug.webp', name: '黑牙帮打手', faction: '黑牙帮', stance: '铁棍挥砸', accentColor: '#B45309' },
  mob_skar_thug: { id: 'mob_skar_thug', src: './assets/mobs/mob_thug.webp', name: '黑牙帮打手', faction: '黑牙帮', stance: '护卫阵型', accentColor: '#B45309' },
  mob_crossbow_1: { id: 'mob_crossbow_1', src: './assets/mobs/mob_crossbow.webp', name: '暗巷连弩手', faction: '黑牙帮', stance: '高威胁狙击', accentColor: '#DC2626' },
  mob_bomber_1: { id: 'mob_bomber_1', src: './assets/mobs/mob_bomber.webp', name: '黑市炼金掷弹手', faction: '黑牙帮', stance: '背负火药桶 · 殉爆破盾', accentColor: '#EA580C' },
  mob_skar_bomber: { id: 'mob_skar_bomber', src: './assets/mobs/mob_bomber.webp', name: '黑市炼金掷弹手', faction: '黑牙帮', stance: '火药桶连锁破盾', accentColor: '#EA580C' },
  mob_arson_merc_1: { id: 'mob_arson_merc_1', src: './assets/mobs/mob_arson_merc.webp', name: '纵火雇佣兵 A', faction: '马库斯暗线', stance: '火把突袭', accentColor: '#C2410C' },
  mob_arson_merc_2: { id: 'mob_arson_merc_2', src: './assets/mobs/mob_arson_merc.webp', name: '纵火雇佣兵 B', faction: '马库斯暗线', stance: '纵火断后', accentColor: '#C2410C' },
  mob_victor_guard_1: { id: 'mob_victor_guard_1', src: './assets/mobs/mob_victor_guard.webp', name: '副团长亲信护卫 A', faction: '第二近卫队', stance: '长矛列阵', accentColor: '#CA8A04' },
  mob_victor_guard_2: { id: 'mob_victor_guard_2', src: './assets/mobs/mob_victor_guard.webp', name: '副团长亲信护卫 B', faction: '第二近卫队', stance: '圆盾掩护', accentColor: '#CA8A04' },
};

const EXPEDITION_MOB_KEYWORD_MAP: Array<{ pattern: RegExp; key: string }> = [
  { pattern: /snow_wolf|waste_wolf|silver_spine_wolf/i, key: 'mob_snow_wolf' },
  { pattern: /iron_worm|iron_borer|ironjaw/i, key: 'mob_iron_borer' },
  { pattern: /ice_bear|frost_golem|ice_boar/i, key: 'mob_frost_golem' },
  { pattern: /spore_bat|swamp_slime|acid_frog|venom_croc/i, key: 'mob_spore_bat' },
  { pattern: /rift_wraith|corrupted_sentinel/i, key: 'mob_rift_wraith' },
  { pattern: /heavy_shield|heavy_blackshield|blackshield_centurion/i, key: 'mob_heavy_shield' },
  { pattern: /chain_hunter|mire_ambusher|swamp_bandit/i, key: 'mob_chain_hunter' },
  { pattern: /royal_halberdier|north_deserter|tax_enforcer/i, key: 'mob_royal_halberdier' },
  { pattern: /obsidian_guard/i, key: 'mob_obsidian_guard' },
  { pattern: /flag_bearer/i, key: 'mob_flag_bearer' },
  { pattern: /royal_lancer|spear_bandit/i, key: 'mob_royal_lancer' },
  { pattern: /temple_monk/i, key: 'mob_temple_monk' },
  { pattern: /temple_priest|inquisitor/i, key: 'mob_temple_priest' },
  { pattern: /poison_agent/i, key: 'mob_poison_agent' },
  { pattern: /rogue_crow|shadow_stalker/i, key: 'mob_rogue_crow' },
  { pattern: /crystal_mage|crystal_golem|crystal_drone/i, key: 'mob_crystal_mage' },
  { pattern: /arcane_turret|crystal_lamp/i, key: 'mob_arcane_turret' },
  { pattern: /crossbow|shadow_archer|crimson_crossbow/i, key: 'mob_crossbow' },
  { pattern: /bomber|siege_sapper/i, key: 'mob_bomber' },
  { pattern: /arson/i, key: 'mob_arson_merc' },
  { pattern: /thug|bandit|guild_enforcer|ferry_bandit/i, key: 'mob_thug' },
  { pattern: /victor_guard/i, key: 'mob_victor_guard' },
  { pattern: /grain_shadow/i, key: 'mob_grain_shadow' },
];

export function resolveMobAsset(mobId?: string): MobAssetEntry | null {
  if (!mobId) return null;
  if (MOB_REGISTRY[mobId]) return MOB_REGISTRY[mobId];
  // Strip trailing instance suffixes like "_1", "_2", "_a", "_b"
  const stripped = mobId.replace(/_(?:[0-9]+|[a-z])$/i, '');
  if (MOB_REGISTRY[stripped]) return MOB_REGISTRY[stripped];
  for (const rule of EXPEDITION_MOB_KEYWORD_MAP) {
    if (rule.pattern.test(mobId) && MOB_REGISTRY[rule.key]) {
      return MOB_REGISTRY[rule.key];
    }
  }
  return null;
}

// ============================================================
// 5. EVENT CG REGISTRY (5 REAL 1920x1080 PROLOGUE CGs + CH1/2 PLACEHOLDERS)
// ============================================================
export const CG_REGISTRY: Record<string, CgAssetEntry> = {
  // Real Prologue CGs (Differential Pairs: P01a/P01b, P02a/P02b, plus P03)
  'CG-P01a': {
    id: 'CG-P01a',
    src: './assets/cg/CG-P01a_throne_king_base.webp',
    title: 'CG-P01a · 燃烧王座与暴君敕令',
    caption: '穹顶烈焰翻涌，胖国王雷克斯高踞伪金王座咆哮敕令，窗外钟楼上隐现绯红魔女剪影。',
    gradient: 'radial-gradient(ellipse at 50% 40%, #8C1A2A 0%, #24090E 55%, #0A0406 100%)',
    accentColor: '#E54B4B',
    differentialGroup: 'P01',
  },
  'CG-P01b': {
    id: 'CG-P01b',
    src: './assets/cg/CG-P01b_throne_king_toast.webp',
    title: 'CG-P01b · 伪金举杯 · 逆时授命',
    caption: '雷克斯端起盛满红酒的金杯大笑举杯，火星与酒液在摇曳火光中折射出腐朽的红。',
    gradient: 'radial-gradient(ellipse at 50% 40%, #8C1A2A 0%, #24090E 55%, #0A0406 100%)',
    accentColor: '#F3D98B',
    differentialGroup: 'P01',
  },
  'CG-P02a': {
    id: 'CG-P02a',
    src: './assets/cg/CG-P02a_alley_milia_bread.webp',
    title: 'CG-P02a · 雨夜暗巷 · 紧抱发霉面包的幼年米蕾',
    caption: '冰冷的雨丝砸在发黑木箱旁，蜷缩在积水里的蓝紫发少女紧抱半块长毛黑面包微微发抖。',
    gradient: 'linear-gradient(180deg, #162231 0%, #1C1118 55%, #0A0507 100%)',
    accentColor: '#98D4F5',
    differentialGroup: 'P02',
  },
  'CG-P02b': {
    id: 'CG-P02b',
    src: './assets/cg/CG-P02b_alley_cloak_armor.webp',
    title: 'CG-P02b · 披上红披风 · 露出冷铁肩甲',
    caption: '温暖厚重的绯红披风轻轻裹住瑟瑟发抖的瘦小身躯，卸下披风的雷文露出雨中微凉的银铁肩甲。',
    gradient: 'linear-gradient(180deg, #2B131B 0%, #1A0E15 55%, #0A0507 100%)',
    accentColor: '#C82333',
    differentialGroup: 'P02',
  },
  'CG-P02c': {
    id: 'CG-P02c',
    src: './assets/aistudio/Anima______00133__d7797b85.png',
    title: 'CG-P02c · 泪眼拔剑 · 暗巷弑幼',
    caption: '冷雨顺着眼角滑落，雷文紧握剑柄俯视着蜷缩在木巷积水中的幼年米蕾，做出了最残酷的抉择。',
    gradient: 'linear-gradient(135deg, #3A0A12 0%, #14060A 55%, #080406 100%)',
    accentColor: '#DC2626',
    differentialGroup: 'P02',
  },
  'CG-P03': {
    id: 'CG-P03',
    src: './assets/cg/CG-P03_safehouse_toast_bun.webp',
    title: 'CG-P03 · 安全屋暖灯与热麦饼',
    caption: '炭火噼啪作响，裹在宽大红披风里的幼年米蕾双手捧着烤得金黄的热麦饼，眼眶微红。',
    gradient: 'radial-gradient(ellipse at 50% 42%, #6E331A 0%, #25100D 56%, #0D0506 100%)',
    accentColor: '#F5C469',
  },

  'CG-M03_FILTER': {
    id: 'CG-M03_FILTER',
    src: './assets/aistudio/Anima______00130__e0f61360.png',
    title: 'CG-M03 · 贫民窟劫粮魔影',
    caption: '泥泞街角杂粮散落一地，扭曲的黑影在雨雾中扑向护住儿子的灰发妇人。',
    gradient: 'radial-gradient(ellipse at 50% 42%, #4A1420 0%, #1D0A10 56%, #0A0406 100%)',
    accentColor: '#C82333',
    differentialGroup: 'M03',
    ngPlusRealityId: 'CG-M03_REALITY',
    ngPlusRealitySrc: './assets/aistudio/CG_Diff_Base_00004__e9ff5646.png',
  },
  'CG-M03_REALITY': {
    id: 'CG-M03_REALITY',
    src: './assets/aistudio/CG_Diff_Base_00004__e9ff5646.png',
    title: 'CG-M03（真实）· 王室士兵夜袭贫民窟',
    caption: '认知滤镜裂开的刹那，扭曲魔影露出真容——那竟是高举火把、挥舞钢剑劫掠民粮的王室红披风士兵。',
    gradient: 'radial-gradient(ellipse at 50% 42%, #5C1420 0%, #1D0A10 56%, #0A0406 100%)',
    accentColor: '#E11D48',
    differentialGroup: 'M03',
  },

  // Unproduced Ch1 / Ch2 CGs (Baroque Crimson-Gold Horizontal Placeholder Cards)
  'CG-E01': {
    id: 'CG-E01',
    src: './assets/cg/cg_e01_ash_boy.webp',
    title: 'CG-E01 · 换皮的火海',
    caption: '冲天烈焰之中，燃烧王城之外站立的已不再是蓝发少女，而是一名满眼炽怒的黑发少年。',
    gradient: 'radial-gradient(ellipse at 50% 38%, #8F151E 0%, #2B070B 56%, #090304 100%)',
    accentColor: '#FF5C5C',
  },
  'CG-H07-A': {
    id: 'CG-H07-A',
    src: './assets/cg/cg_h07_karen_pie.webp',
    title: 'CG-H07 · 暗巷里的热肉饼',
    caption: '红发大剑佣兵卡莲攥着油纸包裹的热腾腾肉饼，怔怔盯着面前递来食物的赤金督察使。',
    gradient: 'radial-gradient(ellipse at 50% 42%, #6E2514 0%, #240D0E 56%, #0C0506 100%)',
    accentColor: '#F59E0B',
  },
  'CG-M05': {
    id: 'CG-M05',
    src: './assets/cg/cg_m05_skar_wax_seal.webp',
    title: 'CG-M05 · 黑牙帮的紫红火漆印',
    caption: '碎裂的账簿与染血的王室红蜡残片散落在黑市地砖之上，指向更高处的阴影。',
    gradient: 'radial-gradient(ellipse at 50% 42%, #5C1220 0%, #22090F 56%, #0B0406 100%)',
    accentColor: '#D4AF37',
  },
  'CG-M06': {
    id: 'CG-M06',
    src: './assets/cg/cg_m06_gilded_shatter.webp',
    title: 'CG-M06 · 镀金铁壁的崩碎',
    caption: '耀眼华丽的纯金圣盾在漫天飞雪中寸寸裂开蛛网纹，碎成满地刷漆薄铁片。',
    gradient: 'radial-gradient(ellipse at 50% 45%, #8A5D14 0%, #3E1019 52%, #0D0507 100%)',
    accentColor: '#F3D98B',
  },
  'CG-PROLOGUE-WATCH': {
    id: 'CG-PROLOGUE-WATCH',
    src: './assets/cg/cg_prologue_watch.webp',
    title: '绯红之刻 · 青铜怀表倒转',
    caption: '表盖弹开的瞬间，燃烧的王座大殿与飞溅的火星静止在无声的雪白里。',
    gradient: 'radial-gradient(ellipse at 50% 40%, #8C1A2A 0%, #24090E 55%, #0A0406 100%)',
    accentColor: '#E54B4B',
  },
};

const CG_ALIAS_MAP: Record<string, string> = {
  // Note: CG-P01a/CG-P01b depict the endgame shattered golden mother-dial clock behind the throne;
  // do NOT alias Prologue opening CG-M01 to CG-P01a.
  'CG-M03': 'CG-M03_FILTER',
  'CG-M04_CRY': 'CG-P02a',
  'CG-M04_WARN': 'CG-P02a',
  'CG-M04_STUNNED': 'CG-P02b',
};

export function resolveCgAsset(cgId?: string, fallbackCaption?: string): CgAssetEntry {
  const canonicalId = cgId ? CG_ALIAS_MAP[cgId] || cgId : undefined;
  if (canonicalId && CG_REGISTRY[canonicalId]) {
    return {
      ...CG_REGISTRY[canonicalId],
      caption: fallbackCaption || CG_REGISTRY[canonicalId].caption,
    };
  }
  return {
    id: cgId || 'CG-EVENT',
    src: `./assets/cg/${(cgId || 'cg_event').toLowerCase().replace(/[^a-z0-9_]/g, '_')}.webp`,
    title: cgId || '关键剧情 CG',
    caption: fallbackCaption || '命运的指针在这一瞬留下难以磨灭的绯红刻痕。',
    gradient: 'radial-gradient(ellipse at 50% 42%, #6E1826 0%, #220A0F 58%, #0B0406 100%)',
    accentColor: '#D4AF37',
  };
}

/**
 * Pure helper: resolve the NG+ cognitive-rift reality CG overlay for a differential illusion CG.
 * Returns null on Playthrough 1 (ng_plus_active=false and loop_count <= 1) or when no real asset exists.
 */
export function resolveNgPlusRealityCg(
  cgEntry: CgAssetEntry | null | undefined,
  metaState: { ng_plus_active?: boolean; loop_count?: number } | null | undefined
): { id: string; src: string; title: string } | null {
  if (!cgEntry?.ngPlusRealitySrc) return null;
  const isNgPlusLoop = Boolean(metaState?.ng_plus_active || (metaState?.loop_count ?? 1) >= 2);
  if (!isNgPlusLoop) return null;
  if (!isRealAssetAvailable(cgEntry.ngPlusRealitySrc)) return null;
  const realityId = cgEntry.ngPlusRealityId || `${cgEntry.id}_REALITY`;
  const realityEntry = CG_REGISTRY[realityId];
  return {
    id: realityId,
    src: cgEntry.ngPlusRealitySrc,
    title: realityEntry?.title || cgEntry.title,
  };
}

/**
 * 16 Widescreen Splash Card Assets mounted for Forbidden Library Roguelike mode:
 * Protagonist Reven (Awakened) + all 15 SP1 Heroine Alternate Forms.
 */
export const ROGUELIKE_CARD_SPLASH_ASSETS: Readonly<Record<string, string>> = {
  reven: './assets/aistudio/splash_16_reven_awakened_0378803b.webp',
  sp_milia_redcloak: './assets/aistudio/splash_01_milia_hollow_queen_a3a9ae95.webp',
  sp_fidelia_casual: './assets/aistudio/splash_02_fidelia_executioner_v2_0baacb22.webp',
  sp_memoria_starweaver: './assets/aistudio/splash_03_memoria_teatime_0c591a56.webp',
  sp_felis_police: './assets/aistudio/splash_04_felis_police_v2_f9e3a9b4.webp',
  sp_blanche_crimson_queen: './assets/aistudio/splash_05_blanche_monster_v2_0d313630.webp',
  sp_karen_summer: './assets/aistudio/splash_06_karen_onsen_54090c5d.webp',
  sp_aurelia_idol: './assets/aistudio/splash_07_aurelia_idol_bb7a5032.webp',
  sp_tikta_redcarpet: './assets/aistudio/splash_08_tikta_star_81cb26e1.webp',
  sp_anima_rock: './assets/aistudio/splash_09_anima_rock_ed97671f.webp',
  sp_evelys_jk: './assets/aistudio/splash_10_yvresse_jk_61fdfe99.webp',
  sp_elena_yacht: './assets/aistudio/splash_11_elena_bikini_6b7d7941.webp',
  sp_claire_knight_dress: './assets/aistudio/splash_12_claire_gothic_eb02f8b0.webp',
  sp_noor_shadow_blade: './assets/aistudio/splash_13_noor_maid_40a6177e.webp',
  sp_soliel_bunny: './assets/aistudio/splash_14_soleil_bunny_31792ffc.webp',
  sp_luna_midnight: './assets/aistudio/splash_15_luna_overloaded_b04c7e70.webp',
};

/**
 * Resolve the display card art for any Roguelike character:
 * - Uses mounted 16:9 widescreen splash art for Awakened Reven and all 15 SP1 heroines.
 * - Falls back cleanly to the character's verified full-body WebP sprite for original heroines.
 */
export function resolveRoguelikeCharacterCardArt(
  charId: string,
  portraitCharKey: string,
  explicitSplashUrl?: string
): { src: string; isWidescreenSplash: boolean } {
  const splash = explicitSplashUrl || ROGUELIKE_CARD_SPLASH_ASSETS[charId];
  if (splash && isRealAssetAvailable(splash)) {
    return { src: splash, isWidescreenSplash: true };
  }
  const baseEntry = resolveCharacterBySpeakerId(portraitCharKey);
  if (baseEntry && isRealAssetAvailable(baseEntry.src)) {
    return { src: baseEntry.src, isWidescreenSplash: false };
  }
  return { src: './assets/sprites/00_雷文_绯红披风单手剑.webp', isWidescreenSplash: false };
}

