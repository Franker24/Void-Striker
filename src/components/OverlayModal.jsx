import { animated, useTransition } from '@react-spring/web';

export function OverlayModal({ title, visible, onClose, children }) {
  const transition = useTransition(visible, {
    from: { opacity: 0, transform: 'scale(0.96)' },
    enter: { opacity: 1, transform: 'scale(1)' },
    leave: { opacity: 0, transform: 'scale(0.98)' }
  });

  return transition((style, item) =>
    item ? (
      <div className="modal-backdrop" onClick={onClose}>
        <animated.div className="modal-panel" style={style} onClick={event => event.stopPropagation()}>
          <h2>{title}</h2>
          {children}
          <button className="btn-neon btn-controls close-btn" onClick={onClose}>CLOSE</button>
        </animated.div>
      </div>
    ) : null
  );
}
