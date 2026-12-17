export type UiTheme = 'royal_illusion' | 'chaos_tyrant';
export type ChapterId =
  | 'PROLOGUE'
  | 'CHAPTER_01'
  | 'CHAPTER_02'
  | 'CHAPTER_03'
  | 'CHAPTER_04'
  | 'CHAPTER_05'
  | 'CHAPTER_05A'
  | 'CHAPTER_05B'
  | 'CHAPTER_05C'
  | 'CHAPTER_06A'
  | 'CHAPTER_06B'
  | 'EXPEDITION_Y2_Y3'
  | 'EXPEDITION_Y4'
  | 'EXPEDITION_Y5'
  | 'CHAOS_END_D'
  | 'CHAOS_AFTERSTORY'
  | 'TRUE_ENDING_1V1_AFTERSTORIES'
  | 'LIGHT_HAREM_AFTERSTORY'
  | 'BE_AFTERSTORY_ESCAPE'
  | 'BE_AFTERSTORY_LOYAL'
  | 'BE_AFTERSTORY_LONE'
  | (string & {});
export type ScreenMode = 'title' | 'vn' | 'map_hub' | 'battle' | 'expedition' | 'ending' | 'roguelike';

export type BreakAttr = 'slash' | 'pierce' | 'magitech' | 'mental' | 'support';
export type SkillModuleKey = 'A' | 'B';

export interface StoryEffects {
  flags?: Record<string, boolean | number | string>;
  storyFlagsAdd?: string[];
  addClues?: string[];
  addInventory?: Record<string, number>;
  consumeInventory?: Record<string, number>;
  macro?: Partial<{
    funds: number;
    royal_alert: number;
    slum_morale: number;
    merits: number;
  }>;
  district_intel?: Record<string, number>;
  protagonist?: Partial<{
    soul_wear: number;
    corruption: number;
    awakening: number;
    loyal_tendency: number;
  }>;
  affection?: Record<string, number>;
  trust?: Record<string, number>;
  recruitHeroine?: string;
  addFrontline?: string;
  addSupport?: string;
  unlockDistricts?: string[];
  advanceTimeline?: Partial<TimelineState>;
  permanentPartyGrowth?: PermanentPartyGrowth;
  skillUpgradesAdd?: string[];
}

export interface StoryChoiceOption {
  id: string;
  label: string;
  next: string;
  key?: string;
  isTrap?: boolean;
  glitchReject?: boolean;
  rejectHint?: string;
  theme?: UiTheme;
  costFunds?: number;
  effects?: StoryEffects;
  // Raw fields supported from Ch1/Prologue JSON
  setFlags?: Record<string, boolean | number | string>;
  macroDelta?: Record<string, number>;
  districtIntelDelta?: Record<string, number>;
  protagonistDelta?: Record<string, number>;
  heroineDelta?: Record<string, { affection?: number; trust?: number }>;
  addInventory?: Record<string, number>;
  addClues?: string[];
}

export interface StoryNode {
  id: string;
  chapterId?: ChapterId;
  section?: string;
  /** Internal scene identifier (e.g. "Scene 2-1-2") used to clear stale portraits across same-BG scene cuts. */
  sceneId?: string;
  /** Force-clear all previous stage portraits/NPC cards upon entering this beat. */
  resetStageRoster?: boolean;
  /** Canonical charKeys (e.g. ['marcus', 'boss_victor']) that explicitly exit the stage on this beat. */
  exitCharKeys?: string[];
  type:
    | 'subtitle'
    | 'dialogue'
    | 'narration'
    | 'choice'
    | 'four_choice'
    | 'battle'
    | 'expedition_trigger'
    | 'sandbox_hub'
    | 'condition_branch'
    | 'system_notice'
    | 'montage'
    | 'cg_cutin'
    | 'chapter_end'
    | 'ending';
  bg?: string;
  bgm?: string;
  se?: string;
  effect?: string;
  vfx?: string;
  vfxGlitch?: 'light' | 'medium' | 'heavy';
  theme?: UiTheme;
  speaker?: string;
  /** Canonical speaker identifier from v2.0 JSON (e.g. "boss_03_victor", "boss_12_king_rex", "hero_milia"). */
  speakerId?: string;
  moniker?: string;
  portraitId?: string;
  expression?: string;
  emotion?: string;
  mood?: string;
  costume?: string;
  sprites?: Array<{ id: string; pos: 'left' | 'right' | 'center' }>;
  portraitMotion?: 'hop' | 'startle' | 'normal';
  text?: string;
  title?: string;
  subtitle?: string;
  /** Translucent gilded chapter/act banner overline carried from stripped title nodes (never shown in dialogue box or history). */
  bannerOverline?: string;
  /** Translucent gilded chapter/act banner main title carried from stripped title nodes (never shown in dialogue box or history). */
  bannerTitle?: string;
  paragraphs?: string[];
  next?: string | null;
  nextChapterId?: ChapterId;
  choices?: StoryChoiceOption[];
  prompt?: string;
  battleId?: string;
  expeditionId?: string;
  allowNgPlusEliteSkip?: boolean;
  ngPlusEliteSkipStages?: number[];
  recordClearedDungeon?: string;
  recordSeenScene?: string;
  triggerTheaterQueueSlot?: 'S1' | 'S2' | 'S3' | 'S4';
  sandboxTurnId?: string;
  condition?: {
    hasInventory?: string;
    minCount?: number;
    hasFlag?: string;
  };
  trueNext?: string;
  falseNext?: string;
  cgId?: string;
  cgCaption?: string;
  hideSprites?: boolean;
  isNgPlusOnly?: boolean;
  silentEffects?: StoryEffects;
  // System notice direct actions (Ch1 JSON compatibility)
  recruitHeroine?: string;
  addFrontline?: string;
  addSupport?: string;
  addClues?: string[];
  advanceTurn?: boolean;
  endingId?: string;
  endingCategory?: EndingCategory;
  rewindTargetNodeId?: string;
  unlocks?: string[];
  unlockNgPlus?: boolean;
}

export type EndingCategory = 'early_bad_end' | 'chapter_clear' | 'mid_branch' | 'final_chapter';

export interface TimelineState {
  year: number;
  month: number;
  day: number;
  seasonLabel: string;
  turn: number;
  time_of_day: string;
  ap: number;
  max_ap: number;
  /** Optional full era/scene timestamp override (e.g. "王历 742 年 · 霜月 · 王城陷落之夜" in Prologue Section 1). */
  customHeader?: string;
}

export interface HeroineRelation {
  id: string;
  affection: number;
  trust: number;
  recruited: boolean;
}

export interface EquipmentLoadout {
  weaponId: string;
  weaponLevel: number; // 1..5
  accessoryId: string | null;
}

export interface ActiveAssignment {
  slotIndex: number;
  assigneeId: string;
  taskId: string;
  taskName: string;
  turnsRemaining: number;
  rewardSilver: number;
  rewardIntelDistrict?: string;
  rewardIntelAmount?: number;
  rewardMorale?: number;
  rewardItem?: string;
}

export interface PermanentPartyGrowth {
  hp?: number;
  atk?: number;
  def?: number;
  spd?: number;
  mdefPct?: number;
  breakEfficiencyPct?: number;
}

export interface CampBuffOption {
  id: 'buff_break_plus1' | 'buff_crit_15' | 'buff_regen_12' | string;
  name: string;
  desc: string;
}

export interface ExpeditionItemReward {
  id: string;
  name: string;
  qty: number;
  desc?: string;
  ng1Category?: string;
  ngPlusAwakeningBonus?: number;
}

export interface ExpeditionRewards {
  meritsDelta: number;
  funds: number;
  felisSilverBonusCap: number;
  affection: number;
  trust: number;
  permanentPartyGrowth?: PermanentPartyGrowth;
  skillUpgrades?: string[];
  items?: ExpeditionItemReward[];
}

export interface ExpeditionStageDef {
  stage: number;
  battleId: string;
  name: string;
  stageType: 'normal' | 'elite' | 'elite_dual_wave' | 'mid_boss' | 'final_boss';
  fixedExpPool: number;
  midBossReward?: {
    permanentPartyGrowth?: PermanentPartyGrowth;
    campRest?: boolean;
    campBuffOptions?: CampBuffOption[];
  } | null;
}

export interface ExpeditionDef {
  expeditionId: string;
  order: number;
  title: string;
  date: string;
  category: string;
  bg: string;
  bgm?: string;
  summary: string;
  totalStages: number;
  ngPlusEliteSkipStages: number[];
  theaterQueueSlot: 'S1' | 'S2' | 'S3' | 'S4';
  recommendedLv: number;
  stages: ExpeditionStageDef[];
  rewards: ExpeditionRewards;
}

export interface TheaterQueueVignette {
  id: string;
  heroineId: string;
  heroineName: string;
  title: string;
  subtitle: string;
  bg: string;
  lines: Array<{ speaker?: string; text: string }>;
}

export interface MetaState {
  loop_count: number;
  ng_plus_active: boolean;
  awakening_floor: number;
  inherited_clues: string[];
  endings_unlocked: string[];
  gallery_unlocked: string[];
  cleared_dungeons: string[];
  seen_scenes: string[];
}

export interface RunState {
  chapterId: ChapterId;
  currentNodeId: string;
  uiTheme: UiTheme;
  flags: Record<string, boolean | number | string>;
  storyFlags: string[];
  timeline: TimelineState;
  macro: {
    funds: number;
    royal_alert: number;
    slum_morale: number;
    merits: number;
    district_intel: Record<string, number>;
    unlocked_districts: string[];
  };
  protagonist: {
    soul_wear: number; // HIDDEN: never render numeric values in UI!
    corruption: number;
    awakening: number;
    loyal_tendency: number;
  };
  progression: {
    level: number;
    exp: number;
    nextLevelExp: number;
  };
  party: {
    frontline: string[];
    support: string[];
    bench: string[];
  };
  heroines: Record<string, HeroineRelation>;
  skillModules: Record<string, SkillModuleKey>;
  equipment: Record<string, EquipmentLoadout>;
  ownedAccessories: string[];
  clues: string[];
  inventory: Record<string, number>;
  visitedSpots: string[];
  assignmentsUnlocked: boolean;
  activeAssignments: ActiveAssignment[];
  patrolCompletedTurns: string[];
  permanentPartyGrowth?: PermanentPartyGrowth;
  skillUpgrades?: string[];
  viewedTheaters?: string[];
}

export interface SaveSlotRecord {
  slotId: string;
  label: string;
  savedAt: string;
  chapterTitle: string;
  dateLabel: string;
  locationLabel: string;
  level: number;
  funds: number;
  runState: RunState;
}

// ============================================================
// WORLD MAP HUB & SANDBOX TYPES
// ============================================================
export interface WorldMapLandmark {
  id: string;
  name: string;
  district: string;
  xPct: number;
  yPct: number;
  crestColor: string;
  iconHint: string;
  unlockedInCh1: boolean;
  unlockedInCh2?: boolean;
}

export interface SandboxSpotDef {
  spotId: string;
  landmarkId: string;
  name: string;
  district: string;
  apCost: number;
  ambientDesc: string;
  targetNodeId: string;
  returnTurnId: string;
}

export interface SandboxTurnConfig {
  turnId: string;
  chapterId: ChapterId;
  title: string;
  dateLabel: string;
  timeOfDay: string;
  maxAp: number;
  nextNodeAfterApDepleted: string;
  spots: SandboxSpotDef[];
  allowPatrolBattleId?: string;
  allowShop?: boolean;
  allowBlacksmith?: boolean;
  allowAssignments?: boolean;
}

// ============================================================
// CATALOG: EQUIPMENT, ITEMS, SKILLS, SUPPORT CARDS
// ============================================================
export interface WeaponDef {
  id: string;
  ownerId: string;
  name: string;
  baseAtk: number;
  atkPerLevel: number;
  bonusDefPerLevel?: number;
  bonusSpd?: number;
  passiveDesc: string;
  temperCosts: number[]; // cost for Lv1->2, Lv2->3, Lv3->4, Lv4->5
}

export interface AccessoryDef {
  id: string;
  name: string;
  price: number;
  atkBonus?: number;
  defBonus?: number;
  hpBonus?: number;
  spdBonus?: number;
  critBonus?: number;
  desc: string;
}

export interface ConsumableDef {
  id: string;
  name: string;
  price: number;
  iconKey: string;
  target: 'ally' | 'all_allies' | 'enemy' | 'all_enemies';
  desc: string;
  healHp?: number;
  healPct?: number;
  tpGain?: number;
  cleanse?: boolean;
  shieldDamage?: number;
  breakAttr?: BreakAttr;
  damage?: number;
  atkDebuffPct?: number;
  defDebuffPct?: number;
  shopAvailable?: boolean;
}

export interface UnitSkillDef {
  id: string;
  name: string;
  module: SkillModuleKey | 'BASE';
  tpCost: number;
  attr: BreakAttr;
  mult: number;
  shieldBreak: number;
  target: 'enemy' | 'all_enemies' | 'ally' | 'self' | 'all_allies';
  isUltimate?: boolean;
  desc: string;
  special?: 'taunt_guard' | 'self_buff_atk' | 'armor_crack' | 'bleed_strike' | 'team_rally' | 'ignore_def_half';
}

export interface SupportCardDef {
  id: string;
  heroineId: string;
  name: string;
  cdTurns: number;
  attr: BreakAttr;
  desc: string;
  cutinQuote: string;
  effectKind: 'heal_single' | 'smoke_screen' | 'herb_aoe_heal' | 'bounty_mark' | 'magitech_shock' | 'frost_ward';
}

// ============================================================
// BATTLE ENGINE TYPES
// ============================================================
export interface BattleEnemySpec {
  id: string;
  name: string;
  archetype: 'normal' | 'fragile_high_threat' | 'elite' | 'boss';
  hp: number;
  atk: number;
  def: number;
  spd: number;
  shield: number;
  shieldMaxEscalation?: number;
  weaknesses: BreakAttr[];
  resistances?: string[];
  chargeSkill?: {
    interval: number;
    name: string;
    target: 'single' | 'all';
    desc?: string;
  };
  onDeathTrigger?: string;
  ngPlusFlashHuman?: boolean;
  ngPlusGlitchTitle?: string;
  branch4ADebuff?: string;
  tutorialTrigger?: string;
  phase2TriggerHpPct?: number;
  mechanic?: string;
  trait?: string;
}

export interface BattleTutorialStep {
  step: number;
  title: string;
  text: string;
}

export interface BattleEncounterDef {
  id: string;
  name: string;
  bg: string;
  particlePreset: string;
  bgm?: string;
  forcedParty?: string[];
  supportLocked?: boolean;
  allowRetreat?: boolean;
  isTutorial?: boolean;
  tutorialSteps?: BattleTutorialStep[];
  expReward: number;
  silverReward: number;
  felisDoubleCapBonus: number;
  specialSetup?: string;
  enemies: BattleEnemySpec[];
  waves?: BattleEnemySpec[][];
  stageType?: string;
  expeditionId?: string;
}

export interface BattleUnitState {
  id: string;
  name: string;
  moniker: string;
  side: 'ally' | 'enemy';
  archetype?: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  ct: number; // 0..100 action gauge
  tp: number; // 0..5 individual TP
  maxTp: number;
  shield: number;
  maxShield: number;
  baseMaxShield: number;
  shieldEscalationCount: number;
  shieldMaxEscalation: number;
  broken: boolean;
  weaknesses: BreakAttr[];
  resistances: string[];
  atkMod: number;
  defMod: number;
  guarding: boolean;
  taunting: boolean;
  bountyMarked: boolean;
  bleedTurns: number;
  chargeCounter: number;
  isCharging: boolean;
  chargeSkill?: {
    interval: number;
    name: string;
    target: 'single' | 'all';
    desc?: string;
  };
  onDeathTrigger?: string;
  ngPlusFlashHuman?: boolean;
  ngPlusGlitchTitle?: string;
  phase2TriggerHpPct?: number;
  phase2Activated?: boolean;
  mechanic?: string;
  trait?: string;
  turnCount: number;
}

export interface ActionOrderEntry {
  unitId: string;
  name: string;
  side: 'ally' | 'enemy';
  isCurrent: boolean;
  ticksAway: number;
}

export interface CutinEvent {
  id: string;
  actorId: string;
  actorName: string;
  title: string;
  quote: string;
  accentColor: string;
}

export interface BattleLogEntry {
  id: string;
  text: string;
  tone: 'info' | 'ally' | 'enemy' | 'break' | 'warning' | 'system';
}

export interface BattleResultSummary {
  victory: boolean;
  retreated?: boolean;
  expGained: number;
  silverBase: number;
  felisBonusSilver: number;
  totalSilver: number;
  leveledUpFrom: number;
  leveledUpTo: number;
  itemsRefundedOnDefeat?: Record<string, number>;
}

export interface BattleState {
  encounter: BattleEncounterDef;
  phase: 'player_turn' | 'enemy_turn' | 'victory' | 'defeat';
  round: number;
  activeUnitId: string;
  allies: BattleUnitState[];
  enemies: BattleUnitState[];
  supportCards: {
    cardId: string;
    remainingCd: number;
  }[];
  supportUsedThisTurn: boolean;
  itemsUsedCount: number;
  maxItemsPerBattle: number;
  itemsConsumedThisBattle: Record<string, number>;
  battleInventorySnapshot: Record<string, number>;
  turnOrderPreview: ActionOrderEntry[];
  logs: BattleLogEntry[];
  lastCutin: CutinEvent | null;
  result: BattleResultSummary | null;
  currentWaveIndex: number;
  totalWaves: number;
  waves: BattleEnemySpec[][];
  activeCampBuffs: string[];
}
