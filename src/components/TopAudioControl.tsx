import React from 'react';
import { Volume2, VolumeX, Music } from 'lucide-react';
import { audioManager, useAudioManager } from '../utils/AudioManager';

interface TopAudioControlProps {
  compact?: boolean;
  className?: string;
}

/**
 * Compact Baroque top-bar audio control:
 * - One-click mute button
 * - Live BGM volume slider (0%–100%)
 * - Gentle non-intrusive indicator when local audio files are not loaded yet
 */
export const TopAudioControl: React.FC<TopAudioControlProps> = ({
  compact = false,
  className = '',
}) => {
  const audio = useAudioManager();
  const volumePct = Math.round(audio.bgmVolume * 100);
  const showMissingHint = !audio.muted && audio.status === 'missing' && audio.missingAudioDetected;

  const tooltip = audio.muted
    ? '已静音（点击恢复声音）'
    : showMissingHint
    ? `BGM 音频未加载（${audio.currentTrackId || '本地音频未放入'}，已静默跳过）`
    : audio.currentTrackTitle
    ? `正在播放：${audio.currentTrackId} · ${audio.currentTrackTitle}（点击静音）`
    : '一键静音';

  return (
    <div
      data-testid="top-audio-control"
      data-audio-status={audio.status}
      className={`flex items-center gap-1.5 rounded-sm border border-[#A8842E]/70 bg-[#18070B]/92 px-2 py-1 shadow-[0_3px_12px_rgba(0,0,0,0.55)] ${className}`}
    >
      {/* One-Click Mute Button + Subtle Unloaded Indicator */}
      <button
        type="button"
        data-testid="audio-mute-toggle-btn"
        onClick={(e) => {
          e.stopPropagation();
          audioManager.toggleMute();
        }}
        title={tooltip}
        aria-label={audio.muted ? '取消静音' : '一键静音'}
        className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-[#F3D98B] transition-colors hover:bg-[#2E0E16] hover:text-white cursor-pointer"
      >
        {audio.muted ? (
          <VolumeX className="h-3.5 w-3.5 text-[#C82333]" />
        ) : showMissingHint ? (
          <Music className="h-3.5 w-3.5 text-[#CBBBA6]" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-[#F3D98B]" />
        )}
        {showMissingHint && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#18070B] bg-[#D4AF37]/85"
          />
        )}
      </button>

      {/* BGM Volume Slider */}
      <div className="flex items-center gap-1.5">
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={audio.muted ? 0 : volumePct}
          aria-label="BGM 音量"
          data-testid="bgm-volume-slider"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            e.stopPropagation();
            const nextVal = Number(e.target.value) / 100;
            audioManager.setBgmVolume(nextVal);
          }}
          className={[
            'h-1.5 cursor-pointer appearance-none rounded-full bg-[#3A141D] accent-[#D4AF37]',
            compact ? 'w-14 sm:w-16' : 'w-16 sm:w-20',
          ].join(' ')}
        />
        <span className="hidden w-7 text-right font-num text-[10px] text-[#D8C7B2] sm:inline">
          {audio.muted ? '0%' : `${volumePct}%`}
        </span>
      </div>

      {/* Gentle non-blocking "未加载" micro-cue when local audio files aren't placed yet */}
      {showMissingHint && (
        <span
          data-testid="audio-missing-hint"
          title="预览环境暂未放入本地音频文件，已自动静默跳过"
          className="hidden border-l border-[#D4AF37]/25 pl-1.5 text-[10px] tracking-wide text-[#CBBBA6]/85 md:inline"
        >
          未加载
        </span>
      )}
    </div>
  );
};
