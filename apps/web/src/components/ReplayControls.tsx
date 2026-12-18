import { formatElapsed } from '../lib/format';
import { IconPause, IconPlay } from './Icons';

interface ReplayControlsProps {
  currentTime: number;
  maxTime: number;
  playing: boolean;
  speed: number;
  onScrub: (time: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: number) => void;
}

export function ReplayControls({ currentTime, maxTime, playing, speed, onScrub, onTogglePlay, onSpeedChange }: ReplayControlsProps) {
  const jump = (time: number) => onScrub(Math.min(maxTime, time));
  return (
    <section className="controls-panel" aria-label="Replay controls">
      <div className="transport-row">
        <button type="button" className="play-button" data-testid="play-pause" onClick={onTogglePlay} aria-label={playing ? 'Pause replay' : 'Play replay'}>
          {playing ? <IconPause size={18} /> : <IconPlay size={18} />}
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>
        <div className="time-display">
          <span data-testid="current-time-label">{formatElapsed(currentTime)}</span>
          <span className="muted"> / {formatElapsed(maxTime)}</span>
        </div>
        <label className="speed-control">
          Speed
          <select value={speed} onChange={(event) => onSpeedChange(Number(event.target.value))} aria-label="Replay speed">
            <option value={600}>600×</option>
            <option value={1800}>1,800×</option>
            <option value={3600}>3,600×</option>
            <option value={7200}>7,200×</option>
          </select>
        </label>
      </div>
      <input
        className="time-scrubber"
        data-testid="time-scrubber"
        aria-label="Replay time in seconds after call"
        type="range"
        min={0}
        max={maxTime}
        step={60}
        value={Math.floor(currentTime)}
        onChange={(event) => onScrub(Number(event.target.value))}
      />
      <div className="checkpoint-row" role="group" aria-label="Checkpoint jumps">
        <span className="row-label">Jump to</span>
        <button type="button" data-testid="jump-high" className="chip-button" onClick={() => jump(3600)}>High +1h</button>
        <button type="button" data-testid="jump-24h" className="chip-button" onClick={() => jump(86_400)}>24h</button>
        <button type="button" data-testid="jump-week" className="chip-button" onClick={() => jump(604_800)} disabled={maxTime < 604_800}>7d</button>
      </div>
    </section>
  );
}
