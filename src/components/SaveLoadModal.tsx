import React from 'react';
import { X, Save, FolderOpen, Trash2 } from 'lucide-react';
import { SAVE_SCREEN_NOTE } from '../utils/storage';
import { BaroqueFrame } from './BaroqueFrame';
import { PocketWatchBadge } from './PocketWatchBadge';
import type { SaveSlotRecord } from '../types/game';

interface SaveLoadModalProps {
  mode: 'save_and_load' | 'load_only';
  autoSave: SaveSlotRecord | null;
  manualSlots: Record<string, SaveSlotRecord>;
  hiddenSoulWear: number;
  onSaveSlot: (slotId: string) => void;
  onLoadRecord: (record: SaveSlotRecord) => void;
  onDeleteSlot: (slotId: string) => void;
  onClose: () => void;
}

const SLOT_IDS = ['slot_1', 'slot_2', 'slot_3'];

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({
  mode,
  autoSave,
  manualSlots,
  hiddenSoulWear,
  onSaveSlot,
  onLoadRecord,
  onDeleteSlot,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-5" data-testid="save-load-modal">
      <BaroqueFrame className="w-full max-w-2xl p-5">
        <div className="flex items-center justify-between border-b border-[#D4AF37]/35 pb-3">
          <div className="flex items-center gap-3">
            <PocketWatchBadge hiddenSoulWear={hiddenSoulWear} size="sm" />
            <h3 className="font-display text-lg font-bold tracking-[0.16em] text-[#F5DE98]">
              {mode === 'load_only' ? '读取本地冒险记录' : '本地离线存档与读取'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭存档界面"
            className="rounded-sm border border-[#A8842E]/65 p-1 text-[#D8C7B2] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Explicit Save Screen Diegetic Note (0 wear on normal save/load) */}
        <p className="mt-3 rounded-sm border border-[#D4AF37]/30 bg-[#1B090E]/90 px-3.5 py-2 font-story text-xs leading-relaxed text-[#E5D3BC]">
          {SAVE_SCREEN_NOTE}
        </p>

        <div className="mt-4 space-y-2.5">
          {/* Auto-Save Slot */}
          <div className="flex items-center justify-between gap-3 rounded-sm border border-[#D4AF37]/55 bg-[#210B10] p-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded-sm bg-[#8E182B] px-1.5 py-0.5 text-[10px] font-bold text-[#FFF4DC]">
                  AUTO
                </span>
                <span className="font-display text-sm font-bold text-[#FFF4DC]">
                  {autoSave ? autoSave.chapterTitle : '尚无自动存档'}
                </span>
              </div>
              {autoSave && (
                <div className="mt-1 text-xs text-[#CBBBA6]">
                  {autoSave.dateLabel} · {autoSave.locationLabel} · Lv.{autoSave.level} · {autoSave.funds} S
                </div>
              )}
            </div>
            {autoSave && (
              <button
                type="button"
                onClick={() => onLoadRecord(autoSave)}
                className="baroque-interactive flex items-center gap-1 rounded-sm border border-[#F3D98B] bg-[#7C1424] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>读取</span>
              </button>
            )}
          </div>

          {/* 3 Manual Slots */}
          {SLOT_IDS.map((slotId, idx) => {
            const rec = manualSlots[slotId];
            return (
              <div
                key={slotId}
                className="flex items-center justify-between gap-3 rounded-sm border border-[#A8842E]/55 bg-[#16070A] p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-latin text-xs font-bold text-[#D4AF37]">SLOT 0{idx + 1}</span>
                    <span className="truncate font-display text-sm font-bold text-[#FFF4DC]">
                      {rec ? rec.chapterTitle : '空存档槽'}
                    </span>
                  </div>
                  {rec ? (
                    <div className="mt-1 text-xs text-[#CBBBA6]">
                      {rec.dateLabel} · {rec.locationLabel} · Lv.{rec.level} · {rec.funds} S
                    </div>
                  ) : (
                    <div className="mt-1 text-[11px] text-[#8E7D6C]">可用于随时记录当前冒险进度</div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {mode === 'save_and_load' && (
                    <button
                      type="button"
                      onClick={() => onSaveSlot(slotId)}
                      className="baroque-interactive flex items-center gap-1 rounded-sm border border-[#D4AF37]/80 bg-[#2A0E14] px-2.5 py-1.5 text-xs text-[#F5DE98] cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>保存</span>
                    </button>
                  )}
                  {rec && (
                    <>
                      <button
                        type="button"
                        onClick={() => onLoadRecord(rec)}
                        className="baroque-interactive flex items-center gap-1 rounded-sm border border-[#F3D98B]/80 bg-[#7C1424] px-2.5 py-1.5 text-xs text-white cursor-pointer"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        <span>读取</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSlot(slotId)}
                        aria-label={`删除存档槽 ${idx + 1}`}
                        className="rounded-sm border border-[#6E2A33] bg-[#1E080C] p-1.5 text-[#D89AA2] hover:text-white cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </BaroqueFrame>
    </div>
  );
};
