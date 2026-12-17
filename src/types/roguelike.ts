import type { BreakAttr } from './game';

export type RoguelikeRarity = '1_star_white' | '2_star_blue' | '3_star_purple' | '4_star_gold';
export type RelicCategory = 'archetype' | 'general' | 'abyss_key';
export type InitialCurseId = 'blood_core_leak' | 'heavy_hourglass' | 'void_drain' | 'rift_lockdown';
export type GlobalDistortionId =
  | 'hypothermia_ash_snow'
  | 'scorched_echo'
  | 'time_turbulence'
  | 'blood_tax'
  | 'toxic_miasma'
  | 'fragile_space';

export type DebuffKind = 'burn' | 'poison' | 'def_down' | 'atk_down' | 'vulnerable' | 'stun' | 'freeze' | 'bind';
export type HardCcKind = 'stun' | 'freeze' | 'bind';
export type TrueDamageSourceKind = 'fixed' | 'ratio' | 'max_hp_pct' | 'dot_max_hp_pct' | 'environment_max_hp_pct';

export interface MandatoryGuardrailDefaults {
  basic_attack_net_tp_cap: number;
  passive_or_counter_tp_triggers_per_round_cap: number;
  ult_min_tp_cost_after_reduction: number;
  boss_timestop_immunity_rounds: number;
  boss_hard_lock_override: 'push_action_bar_25pct' | string;
  debuff_extension_excludes_hard_cc: HardCcKind[];
  resource_to_true_dmg_single_cast_cap: string | number;
  max_hp_pct_true_dmg_lens_exempt: boolean;
  weapon_quench_scope: 'base_weapon_atk_only' | string;
}

export interface SuppressionTierConfig {
  tier: number;
  hp_mult: number;
  atk_mult: number;
  spd_mult: number;
  shop_mult: number;
  init_curses: number;
  distortions_per_floor: number;
  boss_lock_thresholds: number[];
}

export interface FloorBaselineConfig {
  floor: number;
  name: string;
  mob_hp: number;
  elite_hp: number;
  boss_hp: number;
  boss_def: number;
  boss_shield: number;
  boss_atk_norm: number;
  boss_atk_skill: number;
  coin_mob: number;
  coin_elite: number;
  coin_boss: number;
}

export interface PendingHeroineSpSlot {
  slot_id: string;
  status: 'RESERVED' | 'ACTIVE';
  heroine_base_id: string | null;
  codename: string | null;
  recommended_archetypes: string[];
  skill_kit_summary: string | null;
  guardrail_overrides: Partial<CharacterGuardrailProfile>;
  baseStats?: {
    hp: number;
    atk: number;
    weaponBaseAtk: number;
    def: number;
    spd: number;
    breakAttr: BreakAttr;
  };
}

export interface PendingArchetypeSlot {
  archetype_id: string;
  status: 'RESERVED' | 'ACTIVE';
  name: string | null;
  core_mechanic: string | null;
  synergy_4: string | null;
  synergy_9: string | null;
  synergy_15: string | null;
  synergy_heroine_tags: string[];
  is_conditional?: boolean;
}

export interface RoguelikeBalanceConfigV212 {
  schema_version: string;
  mode: string;
  title: string;
  formulas: {
    def_constant: number;
    damage_formula: string;
    aligned_with_mainline: boolean;
    original_weapon_quench_mult: number;
    original_weapon_quench_scope: string;
    break_mult_shielded: number;
    break_mult_broken: number;
    crit_mult: number;
    true_dmg_lens_mult: number;
    true_dmg_lens_excludes_max_hp_pct: boolean;
    ult_tp_cost_min_floor: number;
    timestop_immunity_rounds: number;
  };
  combat_rules: {
    formation: string;
    column_swap_limit_per_round: number;
    cutin_ult_ambush_dmg_reduction: number;
    cutin_ult_ambush_duration_rounds: number;
    tp: {
      initial_default: number;
      max_default: number;
      backline_auto_gain_per_round: number;
      on_hit_gain: number;
      post_battle_carry_ratio: number;
      post_battle_carry_floor: number;
    };
    hp_sustain: {
      cross_battle_carry: number;
      post_win_heal_missing_hp_t0_t6: number;
      post_win_heal_missing_hp_t7_t10: number;
      boss_clear_heal_max_hp_t0_t6: number;
      boss_clear_heal_max_hp_t7_t10: number;
    };
  };
  relic_system: {
    total_relics: number;
    archetype_count: number;
    relics_per_archetype: number;
    general_relics: number;
    abyss_keys: number;
    synergy_tiers: number[];
    main_path_weight_mult: number;
    max_banned_paths: number;
    post_battle_choices: number;
    guaranteed_main_path_slots_per_run: number;
    special_archetype_updates: {
      '06_sin_abyss': {
        locked_at_low_tier: boolean;
        tier1_white_10: string;
        tier2_blue_6_and_tier3_purple_4: string;
        tier4_gold_2_and_synergy_4_9_15: string;
        tier_15_death_immunity_cap: string;
      };
      '11_swap_rotation': {
        tier_4: string;
        tier_9: string;
        tier_15: string;
      };
      '18_basic_attack_mastery': {
        tier_15: string;
      };
    };
    character_guardrails: {
      sp_anima_rock: string;
      sp_elena_yacht: string;
      sp_soliel_bunny: {
        ult_max_extra_coin_spend: number;
        max_extra_true_dmg_cards_from_coins: number;
      };
      sp_felis_police: {
        handcuff_lock_boss_override: string;
      };
      sp_evelys_jk: {
        ult_extend_debuffs_excludes_hard_cc: HardCcKind[];
      };
      sp_aurelia_idol: {
        passive_tp_gain_max_per_round: number;
      };
      sp_tikta_redcarpet: {
        turret_counter_tp_gain_max_per_round: number;
      };
    };
  };
  suppression_tiers: SuppressionTierConfig[];
  initial_curses: {
    blood_core_leak: { round_end_hp_loss: string; non_lethal_min_hp: number };
    heavy_hourglass: { team_spd_mod: number; shop_price_mod: number };
    void_drain: { battle_start_tp_delta: number; min_tp: number; preserves_50pct_carry: boolean };
    rift_lockdown: { disable_pocket_watch_floors: number[] };
  };
  global_distortions: {
    hypothermia_ash_snow: {
      round_end_all_units_true_dmg_max_hp_pct: number;
      player_heal_mod: number;
      body_warmth_condition: string;
      body_warmth_frost_dmg_mult: number;
    };
    scorched_echo: { on_skill_self_and_random_enemy_burn_stacks: number; burn_dmg_mod: number };
    time_turbulence: { enemy_spd_mod: number; player_on_hit_extra_tp: number };
    blood_tax: {
      min_floor: number;
      skill_coin_cost: number;
      insufficient_coin_hp_cost_current_pct: number;
      enemy_normal_dmg_taken_mod: number;
    };
    toxic_miasma: { battle_start_all_units_poison_stacks: number; attack_spread_chance: number };
    fragile_space: {
      on_swap_all_units_true_dmg_max_hp_pct: number;
      enemy_toughness_dmg_pct: number;
      natural_round_cap_via_3_columns: number;
    };
  };
  floors_t0_baseline: FloorBaselineConfig[];
  economy_and_shop: {
    relic_prices: Record<RoguelikeRarity, number>;
    consumable_price: number;
    anvil_upgrade_price: number;
    purify_curse_price: number;
    shop_reroll_base: number;
    shop_reroll_step: number;
    aurelia_vault: {
      deposit_cap_per_run: number;
      withdraw_cap_per_run: number;
      total_cap: number;
      leftover_to_pages_ratio: number;
    };
  };
  expansion_slots: {
    version_series: string;
    heroine_sp_expansion: {
      current_roster_count: number;
      id_convention: string;
      reserved_waves: string[];
      allow_same_heroine_dual_deploy: boolean;
      mandatory_guardrail_defaults: MandatoryGuardrailDefaults;
      pending_entries: PendingHeroineSpSlot[];
    };
    relic_archetype_expansion: {
      current_archetype_ids: string;
      reserved_archetype_ids: string[];
      standard_pack_structure: {
        relics_per_new_archetype: number;
        rarity_split: Record<RoguelikeRarity, number>;
        synergy_tiers: number[];
        conditional_archetype_dual_track_rule: string;
      };
      anti_dilution_scaling: {
        target_active_archetypes_after_ban: number;
        dynamic_ban_cap_formula: string;
        dynamic_main_weight_formula_if_active_gt_12: string;
        reference_table: Array<{
          archetype_count: number;
          max_banned_paths: number;
          zero_ban_w_main: number;
          total_relics: number;
        }>;
      };
      pending_archetypes: PendingArchetypeSlot[];
    };
  };
}

export interface CharacterGuardrailProfile {
  basicAttackNetTpCap: number;
  passiveOrCounterTpMaxPerRound: number;
  ultMinTpCostAfterReduction: number;
  bossTimestopImmunityRounds: number;
  bossHardLockPushPct: number;
  debuffExtensionExcludesHardCc: HardCcKind[];
  maxExtraCoinSpend?: number;
  maxExtraTrueDmgCards?: number;
  weaponQuenchScope: 'base_weapon_atk_only' | string;
  maxHpPctTrueDmgLensExempt: boolean;
}

export interface RoguelikeSkillKit {
  basicName: string;
  basicMult: number;
  basicShieldDmg: number;
  basicHits?: number;
  skillName: string;
  skillTpCost: number;
  skillMult: number;
  skillShieldDmg: number;
  skillTarget: 'single' | 'all' | 'ally_heal';
  skillEffectTag?:
    | 'handcuff_lock'
    | 'burn'
    | 'poison'
    | 'shield_team'
    | 'heal_team'
    | 'def_down'
    | 'timestop'
    | 'extra_action';
  ultName: string;
  ultTpCost: number;
  ultMult: number;
  ultShieldDmg: number;
  ultTarget: 'single' | 'all' | 'ally_heal';
  ultEffectTag?:
    | 'coin_true_dmg_cards'
    | 'extend_debuffs'
    | 'timestop'
    | 'execute'
    | 'cleanse_heal'
    | 'true_dmg_burst';
}

export interface RoguelikeCharacterDef {
  id: string;
  baseHeroineId: string;
  name: string;
  title: string;
  formKind: 'original' | 'sp1' | 'sp2' | 'sp3';
  portraitCharKey: string;
  cardSplashUrl?: string;
  breakAttr: BreakAttr;
  recommendedArchetypes: string[];
  baseHp: number;
  baseAtk: number;
  weaponBaseAtk: number;
  baseDef: number;
  baseSpd: number;
  baseCritRate: number;
  kit: RoguelikeSkillKit;
  passiveSummary: string;
  guardrails: CharacterGuardrailProfile;
}

export interface RelicStatModifiers {
  atkPct?: number;
  hpPct?: number;
  defFlat?: number;
  spdPct?: number;
  critRate?: number;
  critDmg?: number;
  dmgBonusPct?: number;
  basicDmgPct?: number;
  skillDmgPct?: number;
  ultDmgPct?: number;
  shieldPowerPct?: number;
  healPowerPct?: number;
  trueDmgFixed?: number;
  trueDmgAtkRatio?: number;
  ultTpDiscount?: number;
  isTrueDmgLens?: boolean;
}

export interface RoguelikeRelicDef {
  id: string;
  name: string;
  category: RelicCategory;
  archetypeId: string | null;
  rarity: RoguelikeRarity;
  description: string;
  dualTrackCondition?: 'has_curse' | 'conditional_archetype';
  stats: RelicStatModifiers;
  curseBoundOnly?: boolean;
}

export interface RoguelikeArchetypeDef {
  id: string;
  name: string;
  shortName: string;
  coreMechanic: string;
  synergy4Desc: string;
  synergy9Desc: string;
  synergy15Desc: string;
  isConditional?: boolean;
  lockedAtLowTier?: boolean;
  heroineTags: string[];
}

export interface RoguelikeUnitRuntime {
  charId: string;
  baseHeroineId: string;
  name: string;
  portraitCharKey: string;
  cardSplashUrl?: string;
  breakAttr: BreakAttr;
  column: 0 | 1 | 2;
  row: 'front' | 'back';
  maxHp: number;
  hp: number;
  shield: number;
  atk: number;
  weaponBaseAtk: number;
  weaponQuenched: boolean;
  def: number;
  spd: number;
  critRate: number;
  tp: number;
  maxTp: number;
  alive: boolean;
  ambushDrPct: number;
  ambushDrRounds: number;
  usedActiveOrBreakThisRound: boolean;
  passiveTpTriggersThisRound: number;
  deathImmunityUsedThisBattle: boolean;
  nextCoreOrUltTpDiscount: number;
  burnStacks: number;
  poisonStacks: number;
  debuffs: Array<{ kind: DebuffKind; turns: number; value?: number }>;
  actionGauge: number;
}

export interface RoguelikeEnemyRuntime {
  id: string;
  name: string;
  role: 'mob' | 'elite' | 'boss';
  assetKey: string;
  maxHp: number;
  hp: number;
  def: number;
  spd: number;
  atkNorm: number;
  atkSkill: number;
  maxShield: number;
  shield: number;
  broken: boolean;
  weaknesses: BreakAttr[];
  actionGauge: number;
  burnStacks: number;
  poisonStacks: number;
  debuffs: Array<{ kind: DebuffKind; turns: number; value?: number }>;
  bossLockThresholds: number[];
  triggeredLockThresholds: number[];
  timestopImmunityRounds: number;
  chargeCounter: number;
}

export interface RoguelikeBattleLog {
  id: string;
  round: number;
  text: string;
  tone: 'info' | 'damage' | 'true_dmg' | 'heal' | 'swap' | 'guardrail' | 'danger' | 'synergy';
}

export interface RoguelikeBattleState {
  floor: number;
  nodeType: 'mob' | 'elite' | 'boss';
  round: number;
  phase: 'player_turn' | 'victory' | 'defeat';
  activeUnitIndex: number;
  units: RoguelikeUnitRuntime[];
  enemies: RoguelikeEnemyRuntime[];
  columnSwapsUsedThisRound: [number, number, number];
  distinctColumnsSwappedThisRound: number[];
  rotationMomentumStacks: number;
  resonanceTriggeredThisRound: boolean;
  pocketWatchUsedThisBattle: boolean;
  activeDistortions: GlobalDistortionId[];
  activeCurses: InitialCurseId[];
  logs: RoguelikeBattleLog[];
}

export type FloorNodeKind = 'mob' | 'elite' | 'shop' | 'anvil' | 'boss';

export interface FloorMapNode {
  index: number;
  kind: FloorNodeKind;
  title: string;
  subtitle: string;
  cleared: boolean;
}

export interface ShopItemOffer {
  id: string;
  kind: 'relic' | 'consumable';
  relicId?: string;
  name: string;
  description: string;
  rarity?: RoguelikeRarity;
  basePrice: number;
  finalPrice: number;
  sold: boolean;
}

export interface AureliaVaultMeta {
  storedCoins: number;
  libraryPages: number;
  highestTierCleared: number;
  totalRunsCompleted: number;
}

export interface RoguelikeRunState {
  phase: 'lobby' | 'floor_map' | 'battle' | 'reward' | 'shop' | 'anvil' | 'settlement';
  suppressionTier: number;
  floor: number;
  nodeIndex: number;
  floorNodes: FloorMapNode[];
  mainArchetypeId: string;
  bannedArchetypeIds: string[];
  allowSameHeroineDualDeploy: boolean;
  formationCharIds: [string, string, string, string, string, string];
  partyState: Array<{
    charId: string;
    hp: number;
    maxHp: number;
    tp: number;
    weaponQuenched: boolean;
    anvilLevel: number;
  }>;
  relicIds: string[];
  curses: InitialCurseId[];
  floorDistortions: GlobalDistortionId[];
  coins: number;
  guaranteedMainPathSlotsRemaining: number;
  vaultDepositedThisRun: number;
  vaultWithdrawnThisRun: number;
  shopRerollCount: number;
  shopOffers: ShopItemOffer[];
  pendingRewardChoices: RoguelikeRelicDef[];
  pendingRewardSource: 'mob' | 'elite' | 'boss' | null;
  battle: RoguelikeBattleState | null;
  outcome: 'ongoing' | 'victory' | 'defeat';
  pagesEarnedOnSettlement: number;
  lastRunSummary: string;
}
