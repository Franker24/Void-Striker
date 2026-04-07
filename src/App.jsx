import { useState } from 'react';
import { animated, useSpring, useTransition } from '@react-spring/web';
import { GameCanvas } from './components/GameCanvas.jsx';
import { MenuScreen } from './components/MenuScreen.jsx';
import { Hud } from './components/Hud.jsx';
import { OverlayModal } from './components/OverlayModal.jsx';
import { GameOverScreen } from './components/GameOverScreen.jsx';
import { getHighScores } from './game/storage.js';
import { useGameEngine } from './game/useGameEngine.js';

export default function App() {
  const [username, setUsername] = useState('PILOT');
  const [controlsOpen, setControlsOpen] = useState(false);
  const [scoresOpen, setScoresOpen] = useState(false);
  const [scores, setScores] = useState(() => getHighScores());

  const engine = useGameEngine({
    onGameOver: () => setScores(getHighScores())
  });

  const shellSpring = useSpring({
    from: { opacity: 0, transform: 'scale(1.02)' },
    to: { opacity: 1, transform: 'scale(1)' }
  });

  const waveTransition = useTransition(engine.waveBanner, {
    from: { opacity: 0, transform: 'translate3d(-50%, -46%, 0) scale(0.96)' },
    enter: { opacity: 1, transform: 'translate3d(-50%, -50%, 0) scale(1)' },
    leave: { opacity: 0, transform: 'translate3d(-50%, -56%, 0) scale(1.04)' }
  });

  const comboTransition = useTransition(engine.comboFlash, {
    from: { opacity: 0, transform: 'translate3d(-50%, 10px, 0) scale(0.95)' },
    enter: { opacity: 1, transform: 'translate3d(-50%, 0, 0) scale(1)' },
    leave: { opacity: 0, transform: 'translate3d(-50%, -8px, 0) scale(1.04)' }
  });

  const assetTransition = useTransition(engine.assetStatus, {
    from: { opacity: 0, transform: 'translate3d(-50%, 12px, 0)' },
    enter: { opacity: 1, transform: 'translate3d(-50%, 0, 0)' },
    leave: { opacity: 0, transform: 'translate3d(-50%, 12px, 0)' }
  });

  return (
    <animated.div className="app-shell" style={shellSpring}>
      <GameCanvas engine={engine} />

      <Hud visible={engine.screen === 'playing' || engine.screen === 'paused'} hud={engine.hud} playerName={engine.playerName} />

      {waveTransition((style, item) =>
        item ? (
          <animated.div className="wave-banner" style={style}>
            {item}
          </animated.div>
        ) : null
      )}

      {comboTransition((style, item) =>
        item ? (
          <animated.div className="combo-text" style={style}>
            {item}
          </animated.div>
        ) : null
      )}

      {assetTransition((style, item) =>
        item ? (
          <animated.div className="asset-status" style={style}>
            {item}
          </animated.div>
        ) : null
      )}

      <MenuScreen
        visible={engine.screen === 'menu'}
        username={username}
        onUsernameChange={value => setUsername(value.toUpperCase())}
        onPlay={() => engine.startGame(username)}
        onShowControls={() => setControlsOpen(true)}
        onShowScores={() => {
          setScores(getHighScores());
          setScoresOpen(true);
        }}
      />

      <OverlayModal title="CONTROLS" visible={controlsOpen} onClose={() => setControlsOpen(false)}>
        <div className="control-list">
          {[
            ['WASD / ARROWS', 'Move ship'],
            ['SPACE / Left Click', 'Fire laser'],
            ['F / Right Click', 'Fire missile'],
            ['SHIFT', 'Boost'],
            ['ESC', 'Pause / Resume']
          ].map(([key, description]) => (
            <div className="control-row" key={key}>
              <span className="ctrl-key">{key}</span>
              <span className="ctrl-desc">{description}</span>
            </div>
          ))}
        </div>
      </OverlayModal>

      <OverlayModal title="PAUSED" visible={engine.screen === 'paused'} onClose={() => engine.resumeGame()}>
        <div className="pause-copy">Mission paused.</div>
        <div className="pause-actions">
          <button className="btn-neon btn-play" onClick={() => engine.resumeGame()}>RESUME</button>
          <button className="btn-neon btn-controls" onClick={() => engine.goMenu()}>MENU</button>
        </div>
      </OverlayModal>

      <OverlayModal title="HIGH SCORES" visible={scoresOpen} onClose={() => setScoresOpen(false)}>
        <div className="score-list">
          {scores.length === 0 ? (
            <div className="empty-state">No scores yet.</div>
          ) : (
            scores.map((entry, index) => (
              <div className="score-row" key={`${entry.name}-${entry.score}-${index}`}>
                <span>{index + 1}. {entry.name}</span>
                <span>{entry.score}</span>
              </div>
            ))
          )}
        </div>
      </OverlayModal>

      <GameOverScreen
        visible={engine.screen === 'gameover'}
        score={engine.gameOver.score}
        kills={engine.gameOver.kills}
        wave={engine.gameOver.wave}
        onRetry={() => engine.restartGame()}
        onMenu={() => engine.goMenu()}
      />
    </animated.div>
  );
}
