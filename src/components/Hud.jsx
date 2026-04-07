import { animated, useSpring } from '@react-spring/web';

export function Hud({ visible, hud, playerName }) {
  const spring = useSpring({
    opacity: visible ? 1 : 0,
    transform: visible ? 'translate3d(0,0,0)' : 'translate3d(0,10px,0)',
    pointerEvents: 'none'
  });

  return (
    <animated.div className="hud" style={spring}>
      <div className="score-box">
        <div>SCORE <span>{hud.score}</span></div>
        <div>WAVE <span>{hud.wave}</span></div>
        <div>KILLS <span>{hud.kills}</span></div>
      </div>

      <div className="lives-box">
        <div>{playerName}</div>
        <div>SHIELDS <span>{hud.shields}</span></div>
        <div>COMBO <span>x{hud.combo}</span></div>
      </div>

      <div className="crosshair" />

      <div className="health-bar-wrap">
        <div className="meter-label">HULL INTEGRITY</div>
        <div className="meter-bg">
          <div
            className="meter-fill health"
            style={{
              width: `${hud.health}%`,
              background: hud.health > 50 ? 'var(--neon-cyan)' : hud.health > 25 ? 'var(--neon-orange)' : 'var(--neon-pink)'
            }}
          />
        </div>
      </div>

      <div className="boost-bar-wrap">
        <div className="meter-label purple">BOOST</div>
        <div className="meter-bg purple">
          <div className="meter-fill purple" style={{ width: `${hud.boost}%` }} />
        </div>
      </div>

      <div className="ammo-box">
        LASER INFINITE
        <br />
        <span>MISSILES: {hud.missiles}</span>
      </div>
    </animated.div>
  );
}
