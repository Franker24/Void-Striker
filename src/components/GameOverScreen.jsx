import { animated, useSpring } from '@react-spring/web';

export function GameOverScreen({ visible, score, kills, wave, onRetry, onMenu }) {
  const spring = useSpring({
    opacity: visible ? 1 : 0,
    transform: visible ? 'scale(1)' : 'scale(1.03)',
    pointerEvents: visible ? 'auto' : 'none'
  });

  return (
    <animated.div className="gameover-screen" style={spring}>
      <h1>GAME OVER</h1>
      <div className="final-score">SCORE: {score} · KILLS: {kills} · WAVE: {wave}</div>
      <div className="gameover-actions">
        <button className="btn-neon btn-play" onClick={onRetry}>RETRY</button>
        <button className="btn-neon btn-controls" onClick={onMenu}>MENU</button>
      </div>
    </animated.div>
  );
}
