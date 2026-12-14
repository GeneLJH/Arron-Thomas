import React, { useState } from 'react';
import { BookOpen, Compass, Heart, GitBranch, Crown, Sparkles, Flame, Music } from 'lucide-react';
import {
  getStoryRegistryByCategory,
  type StoryCategory,
  type StoryRegistryEntry,
} from '../config/storyRegistry';
import { SmartAsset } from './SmartAsset';
import { SoundRoomPanel } from './SoundRoomPanel';
import type { ChapterId } from '../types/game';

interface StoryCatalogTabsProps {
  onLaunchScript: (chapterId: ChapterId, sectionKeyOrIndex?: string | number) => void;
  compact?: boolean;
  activeChapterId?: ChapterId;
}

type CatalogTabId = StoryCategory | 'sound_room';

interface TabDef {
  id: CatalogTabId;
  label: string;
  countLabel: string;
  icon: React.FC<{ className?: string }>;
}

const PRIMARY_TABS: TabDef[] = [
  { id: 'mainline', label: '主线章节', countLabel: '(10)', icon: BookOpen },
  { id: 'expedition_chaos', label: '远征与混沌', countLabel: '(5)', icon: Compass },
  { id: 'affection', label: '15 女主好感剧场', countLabel: '(15)', icon: Heart },
  { id: 'mid_branch', label: '中期分歧结局', countLabel: '(3)', icon: GitBranch },
];

const AFTERSTORY_TABS: TabDef[] = [
  { id: 'true_ending_1v1', label: '真结局 1v1 后日谈', countLabel: '（15）', icon: Crown },
  { id: 'light_harem', label: '光明后宫后日谈', countLabel: '（12）', icon: Sparkles },
  { id: 'be_afterstory', label: '中期 BE 悲剧后日谈', countLabel: '（15）', icon: Flame },
  { id: 'sound_room', label: '音乐室 Sound Room', countLabel: '（9）', icon: Music },
];

export const StoryCatalogTabs: React.FC<StoryCatalogTabsProps> = ({
  onLaunchScript,
  compact = false,
  activeChapterId,
}) => {
  const [activeTab, setActiveTab] = useState<CatalogTabId>('mainline');
  const entries: StoryRegistryEntry[] =
    activeTab === 'sound_room' ? [] : getStoryRegistryByCategory(activeTab);

  const renderTabButton = (tab: TabDef) => {
    const Icon = tab.icon;
    const selected = activeTab === tab.id;
    return (
      <button
        key={tab.id}
        type="button"
        role="tab"
        aria-selected={selected}
        data-testid={`catalog-tab-${tab.id}`}
        onClick={() => setActiveTab(tab.id)}
        className={[
          'flex items-center justify-center gap-1 rounded-sm border px-2 py-1.5 text-[11px] font-bold tracking-wider transition-all cursor-pointer',
          selected
            ? 'border-[#F3D98B] bg-gradient-to-r from-[#6E1222] via-[#8E182B] to-[#6E1222] text-[#FFF4DC] shadow-[0_0_12px_rgba(200,35,51,0.4)]'
            : 'border-[#A8842E]/45 bg-[#16070B]/90 text-[#CBBBA6] hover:border-[#D4AF37]/80 hover:text-[#FFF3D1]',
        ].join(' ')}
      >
        <Icon className="h-3 w-3 shrink-0" />
        <span className="truncate">{tab.label}</span>
        <span className="font-num text-[10px] opacity-80">{tab.countLabel}</span>
      </button>
    );
  };

  return (
    <div className="w-full" data-testid="story-catalog-tabs">
      {/* Two-Row Baroque Category & Afterstory Gallery Tabs */}
      <div role="tablist" aria-label="全剧本目录分类" className="space-y-1.5">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {PRIMARY_TABS.map(renderTabButton)}
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {AFTERSTORY_TABS.map(renderTabButton)}
        </div>
      </div>

      {/* Tab Content Panel (Scrollable with dark-gold scrollbar) */}
      <div
        className={[
          'history-scrollbar mt-2 overflow-y-auto pr-1',
          compact ? 'max-h-[196px] md:max-h-[224px]' : 'max-h-[48vh]',
        ].join(' ')}
      >
        {/* Tab 1 & Tab 2: Mainline (10) & Expedition/Chaos (5) */}
        {(activeTab === 'mainline' || activeTab === 'expedition_chaos') && (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {entries.map((entry) => {
              const isCurrent = activeChapterId === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  data-testid={`jump-chapter-${entry.id}`}
                  onClick={() => onLaunchScript(entry.id)}
                  className={[
                    'baroque-interactive group rounded-sm border px-3 py-2 text-left cursor-pointer',
                    isCurrent
                      ? 'border-[#F3D98B] bg-[#310C15]/95'
                      : 'border-[#A8842E]/65 bg-[#1A080D]/92 hover:border-[#F3D98B]',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate font-display text-xs font-bold text-[#F5DE98] group-hover:text-white md:text-sm">
                      {entry.shortLabel}
                    </span>
                    <span className="shrink-0 rounded-sm border border-[#D4AF37]/55 bg-[#340E16] px-1.5 py-0.5 text-[9px] tracking-wider text-[#F5DE98]">
                      已实装
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#E6D5BE]">
                    {entry.title.includes('：') ? entry.title.split('：')[1] : entry.title}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-[#A89684]">{entry.eraLabel}</div>
                </button>
              );
            })}
          </div>
        )}

        {/* Tab 3: 15 Heroine Personal Affection Theaters (with 4-stage quick jump buttons) */}
        {activeTab === 'affection' && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {entries.map((entry) => {
              const sections = entry.defaultSections || [];
              return (
                <div
                  key={entry.id}
                  data-testid={`affection-card-${entry.id}`}
                  className="flex items-center gap-2.5 rounded-sm border border-[#A8842E]/60 bg-[#1A080D]/92 p-2"
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-sm border border-[#D4AF37]/60 bg-[#120609]">
                    <SmartAsset
                      kind="sprite"
                      assetKey={entry.heroineId}
                      alt={entry.shortLabel}
                      compactCard
                      objectTopCenter
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-display text-xs font-bold text-[#F5DE98]">
                        {entry.shortLabel}
                      </span>
                      <span className="truncate text-[10px] text-[#B8A692]">{entry.subtitle.split(' · ')[0]}</span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-4 gap-1">
                      {sections.map((sec) => (
                        <button
                          key={sec.key}
                          type="button"
                          data-testid={`jump-${entry.id}-${sec.key}`}
                          onClick={() => onLaunchScript(entry.id, sec.stageIndex ?? sec.key)}
                          className="baroque-interactive rounded-sm border border-[#A8842E]/70 bg-[#270B12] px-1 py-1 text-center text-[10px] font-medium text-[#FFF4DC] hover:border-[#F3D98B] hover:bg-[#5E1120] cursor-pointer"
                        >
                          {sec.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 4: 3 Mid-Branch Core Endings (7 / 5 / 3 routes via sectionEntryNodes) */}
        {activeTab === 'mid_branch' && (
          <div className="space-y-2">
            {entries.map((entry) => {
              const sections = entry.defaultSections || [];
              return (
                <div
                  key={entry.id}
                  data-testid={`mid-branch-card-${entry.id}`}
                  className="rounded-sm border border-[#A8842E]/65 bg-[#1A080D]/92 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-display text-xs font-bold text-[#F5DE98] md:text-sm">
                        {entry.title}
                      </div>
                      <div className="truncate text-[10px] text-[#CBBBA6]">{entry.subtitle}</div>
                    </div>
                    <button
                      type="button"
                      data-testid={`jump-chapter-${entry.id}`}
                      onClick={() => onLaunchScript(entry.id)}
                      className="baroque-interactive shrink-0 rounded-sm border border-[#D4AF37]/75 bg-[#5E1120] px-2.5 py-1 text-[10px] font-bold text-[#FFF4DC] cursor-pointer"
                    >
                      从头进入
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {sections.map((sec) => (
                      <button
                        key={sec.key}
                        type="button"
                        data-testid={`jump-${entry.id}-${sec.key}`}
                        onClick={() => onLaunchScript(entry.id, sec.key)}
                        className="baroque-interactive rounded-sm border border-[#A8842E]/65 bg-[#250A11] px-2 py-1 text-[10px] font-medium text-[#F5ECE0] hover:border-[#F3D98B] hover:bg-[#4F0F1C] cursor-pointer"
                      >
                        {sec.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 5: True Ending 1v1 Personal Afterstories (15 Heroine Routes — strictly isolated from Light Harem) */}
        {activeTab === 'true_ending_1v1' && entries[0] && (
          <div className="space-y-2" data-testid="gallery-true-ending-1v1">
            <div className="flex items-center justify-between gap-2 rounded-sm border border-[#D4AF37]/50 bg-[#1B080D]/92 px-3 py-1.5 text-[11px] text-[#F5DE98]">
              <span>真结局【绯红破晓】· 单人 1v1 独立世界线（全篇豁免雪花屏）</span>
              <span className="shrink-0 text-[10px] text-[#CBBBA6]">15 条路线</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {(entries[0].defaultSections || []).map((sec) => (
                <button
                  key={sec.key}
                  type="button"
                  data-testid={`jump-TRUE_ENDING_1V1_AFTERSTORIES-${sec.key}`}
                  onClick={() => onLaunchScript('TRUE_ENDING_1V1_AFTERSTORIES', sec.key)}
                  className="baroque-interactive group flex items-center gap-2 rounded-sm border border-[#A8842E]/65 bg-[#1A080D]/92 p-2 text-left hover:border-[#F3D98B] cursor-pointer"
                >
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-sm border border-[#D4AF37]/60 bg-[#120609]">
                    <SmartAsset
                      kind="sprite"
                      assetKey={sec.heroineId}
                      alt={sec.label}
                      compactCard
                      objectTopCenter
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-xs font-bold text-[#F5DE98] group-hover:text-white">
                      {sec.label}
                    </div>
                    <div className="truncate text-[10px] text-[#B8A692]">单人 1v1 后日谈</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tab 6: Light Harem Afterstory (12 Parts — strictly isolated from 1v1) */}
        {activeTab === 'light_harem' && entries[0] && (
          <div className="space-y-2" data-testid="gallery-light-harem">
            <div className="flex items-center justify-between gap-2 rounded-sm border border-[#D4AF37]/50 bg-[#1B080D]/92 px-3 py-1.5 text-[11px] text-[#F5DE98]">
              <span>真结局【光明后宫】· 全员独立世界线（全篇豁免雪花屏）</span>
              <button
                type="button"
                data-testid="jump-chapter-LIGHT_HAREM_AFTERSTORY"
                onClick={() => onLaunchScript('LIGHT_HAREM_AFTERSTORY')}
                className="baroque-interactive shrink-0 rounded-sm border border-[#D4AF37]/75 bg-[#5E1120] px-2 py-0.5 text-[10px] font-bold text-[#FFF4DC] cursor-pointer"
              >
                从第一幕开始
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {(entries[0].defaultSections || []).map((sec) => (
                <button
                  key={sec.key}
                  type="button"
                  data-testid={`jump-LIGHT_HAREM_AFTERSTORY-${sec.key}`}
                  onClick={() => onLaunchScript('LIGHT_HAREM_AFTERSTORY', sec.key)}
                  className="baroque-interactive group flex items-center justify-between gap-2 rounded-sm border border-[#A8842E]/65 bg-[#1A080D]/92 px-3 py-2 text-left hover:border-[#F3D98B] cursor-pointer"
                >
                  <span className="truncate font-display text-xs font-bold text-[#F5DE98] group-hover:text-white">
                    {sec.label}
                  </span>
                  <span className="shrink-0 font-num text-[10px] text-[#B8A692]">
                    {sec.key}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tab 7: Mid-Branch BE Tragic Afterstories (3 Bundles: 7 + 5 + 3 = 15 Routes) */}
        {activeTab === 'be_afterstory' && (
          <div className="space-y-2" data-testid="gallery-be-afterstory">
            {entries.map((entry) => {
              const sections = entry.defaultSections || [];
              return (
                <div
                  key={entry.id}
                  data-testid={`be-afterstory-card-${entry.id}`}
                  className="rounded-sm border border-[#9E1B32]/70 bg-[#1A080D]/92 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-display text-xs font-bold text-[#F5DE98] md:text-sm">
                        {entry.title}
                      </div>
                      <div className="truncate text-[10px] text-[#CBBBA6]">{entry.subtitle}</div>
                    </div>
                    <button
                      type="button"
                      data-testid={`jump-chapter-${entry.id}`}
                      onClick={() => onLaunchScript(entry.id)}
                      className="baroque-interactive shrink-0 rounded-sm border border-[#D4AF37]/75 bg-[#5E1120] px-2.5 py-1 text-[10px] font-bold text-[#FFF4DC] cursor-pointer"
                    >
                      从头进入
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {sections.map((sec) => (
                      <button
                        key={sec.key}
                        type="button"
                        data-testid={`jump-${entry.id}-${sec.key}`}
                        onClick={() => onLaunchScript(entry.id, sec.key)}
                        className="baroque-interactive rounded-sm border border-[#9E1B32]/70 bg-[#250A11] px-2 py-1 text-[10px] font-medium text-[#F5ECE0] hover:border-[#F3D98B] hover:bg-[#5A1020] cursor-pointer"
                      >
                        {sec.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {/* Tab 8: Sound Room (BGM-01 ~ BGM-09 Audition) */}
        {activeTab === 'sound_room' && <SoundRoomPanel compact={compact} />}
      </div>
    </div>
  );
};
