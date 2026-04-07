export function GameCanvas({ engine }) {
  return (
    <>
      <canvas ref={engine.starCanvasRef} className="star-canvas" />
      <canvas ref={engine.canvasRef} className="game-canvas" />
      <div className="scanlines" />
    </>
  );
}
