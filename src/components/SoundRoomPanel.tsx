import React from 'react';
import { Music, Play, Square, Volume2, VolumeX } from 'lucide-react';
import { audioManager, useAudioManager } from '../utils/AudioManager';

interface SoundRoomPanelProps {
  compact?: boolean;
}

/**
 * Compact Baroque Sound Room (音乐室) for auditioning BGM-01 ~ BGM-09
 * directly from the Title Appreciation catalog or the Debug Panel.
 */
export const SoundRoomPanel: React.FC<SoundRoomPanelProps> = ({ compact = false }) => {
  const audio = useAudioManager();
  const tracks = audioManager.getSoundRoomTracks();
  const volumePct = Math.round(audio.bgmVolume * 100);

  return (
    <div className="space-y-2" data-testid="sound-room-panel">
      {/* Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#D4AF37]/50 bg-[#1B080D]/92 px-3 py-2 text-[11px]">
        <div className="flex min-w-0 items-center gap-2">
          <Music className="h-3.5 w-3.5 shrink-0 text-[#F3D98B]" />
          <div className="min-w-0">
            <div className="truncate font-display text-xs font-bold text-[#F5DE98]">
              音乐室（Sound Room · BGM-01～09）
            </div>
            <div className="truncate text-[10px] text-[#CBBBA6]">
              {audio.muted
                ? '当前处于静音状态'
                : audio.status === 'playing' && audio.currentTrackId
                ? `正在播放：${audio.currentTrackId} · ${audio.currentTrackTitle || ''}`
                : audio.status === 'missing' && audio.currentTrackId
                ? `${audio.currentTrackId} 本地音频未放入（已静默跳过）`
                : '点选下方曲目即可交叉淡入试听（MP3 优先，404 自动回退原名 WAV）'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-sm border border-[#A8842E]/55 bg-[#120508]/90 px-2 py-1">
            <button
              type="button"
              onClick={() => audioManager.toggleMute()}
              aria-label={audio.muted ? '取消静音' : '静音'}
              className="text-[#F3D98B] hover:text-white cursor-pointer"
            >
              {audio.muted ? (
                <VolumeX className="h-3.5 w-3.5 text-[#C82333]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={audio.muted ? 0 : volumePct}
              aria-label="音乐室 BGM 音量"
              onChange={(e) => audioManager.setBgmVolume(Number(e.target.value) / 100)}
              className="h-1.5 w-16 cursor-pointer appearance-none rounded-full bg-[#3A141D] accent-[#D4AF37]"
            />
            <span className="w-7 text-right font-num text-[10px] text-[#D8C7B2]">
              {audio.muted ? '0%' : `${volumePct}%`}
            </span>
          </div>

          <button
            type="button"
            data-testid="sound-room-stop-btn"
            onClick={() => audioManager.stopBgm()}
            className="baroque-interactive flex items-center gap-1 rounded-sm border border-[#9E1B32]/80 bg-[#2C0911] px-2.5 py-1 text-[10px] font-bold text-[#FFD8DD] hover:border-[#F3D98B] cursor-pointer"
          >
            <Square className="h-2.5 w-2.5 fill-current" />
            <span>淡出停止</span>
          </button>
        </div>
      </div>

      {/* BGM-01 ~ BGM-09 Audition Grid */}
      <div
        className={[
          'grid grid-cols-1 gap-1.5',
          compact ? 'sm:grid-cols-3' : 'sm:grid-cols-2 md:grid-cols-3',
        ].join(' ')}
      >
        {tracks.map(({ id, spec }) => {
          const isSelected = audio.currentTrackId === id;
          const isPlaying = isSelected && audio.status === 'playing' && !audio.muted;
          const isMissing = isSelected && audio.status === 'missing';

          return (
            <button
              key={id}
              type="button"
              data-testid={`sound-room-track-${id}`}
              onClick={() => {
                if (isPlaying) {
                  audioManager.stopBgm();
                } else {
                  if (audio.muted) {
                    audioManager.setMuted(false);
                  }
                  void audioManager.playBgm(id, { forceRetry: isMissing, isSoundRoom: true });
                }
              }}
              className={[
                'baroque-interactive group flex items-center justify-between gap-2 rounded-sm border px-2.5 py-2 text-left cursor-pointer',
                isPlaying
                  ? 'border-[#F3D98B] bg-[#360C16]/95 shadow-[0_0_14px_rgba(212,175,55,0.28)]'
                  : isSelected
                  ? 'border-[#D4AF37]/80 bg-[#240A11]/95'
                  : 'border-[#A8842E]/55 bg-[#18070C]/92 hover:border-[#F3D98B]',
              ].join(' ')}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-num text-[10px] font-bold tracking-wider text-[#D4AF37]">
                    {id}
                  </span>
                  {isPlaying && (
                    <span className="text-[9px] font-medium text-[#F3D98B]">播放中</span>
                  )}
                  {isMissing && (
                    <span className="text-[9px] text-[#CBBBA6]">未加载</span>
                  )}
                </div>
                <div className="mt-0.5 truncate font-display text-xs font-bold text-[#FFF4DC] group-hover:text-white">
                  {spec.title}
                </div>
              </div>

              <span
                aria-hidden="true"
                className={[
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border',
                  isPlaying
                    ? 'border-[#F3D98B] bg-[#8E182B] text-white'
                    : 'border-[#A8842E]/60 bg-[#220910] text-[#F3D98B] group-hover:border-[#F3D98B]',
                ].join(' ')}
              >
                {isPlaying ? (
                  <Square className="h-2.5 w-2.5 fill-current" />
                ) : (
                  <Play className="h-3 w-3 fill-current" />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
