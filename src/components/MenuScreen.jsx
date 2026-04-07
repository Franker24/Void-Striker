import { animated, useSpring } from '@react-spring/web';

export function MenuScreen({
  visible,
  username,
  onUsernameChange,
  onPlay,
  onShowControls,
  onShowScores
}) {
  const spring = useSpring({
    opacity: visible ? 1 : 0,
    transform: visible ? 'scale(1)' : 'scale(0.98)',
    pointerEvents: visible ? 'auto' : 'none'
  });

  return (
    <animated.div className="menu-screen" style={spring}>
      <div className="menu-stars-glow" />
      <div className="logo-wrap">
        <span className="logo-main">VOID STRIKER</span>
        <span className="logo-sub">React + Three.js Edition</span>
      </div>

      <div className="menu-divider" />

      <div className="username-wrap">
        <label htmlFor="username-input">ENTER PILOT NAME</label>
        <input
          id="username-input"
          value={username}
          maxLength={12}
          spellCheck="false"
          onChange={event => onUsernameChange(event.target.value)}
        />
      </div>

      <div className="menu-buttons">
        <button className="btn-neon btn-play" onClick={onPlay}>LAUNCH MISSION</button>
        <button className="btn-neon btn-controls" onClick={onShowControls}>CONTROLS</button>
        <button className="btn-neon btn-scores" onClick={onShowScores}>HIGH SCORES</button>
      </div>
    </animated.div>
  );
}
