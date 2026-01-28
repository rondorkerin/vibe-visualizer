export default {
  name: 'Fractal Pulse',
  knobs: [
    { name: 'color', type: 'color', default: '#f59e0b', label: 'Color' },
    { name: 'depth', type: 'slider', min: 2, max: 7, default: 5, label: 'Depth' },
    { name: 'branches', type: 'slider', min: 2, max: 6, default: 3, label: 'Branches' },
    { name: 'spread', type: 'slider', min: 0.2, max: 1.5, default: 0.7, label: 'Spread' },
  ],
  code: `({
    setup(ctx, canvas, params) {},
    draw(ctx, canvas, audioData, params, time) {
      const { bass, mid, treble, energy, beat } = audioData;
      const w = canvas.width, h = canvas.height;
      const cx = w / 2, cy = h / 2;
      const color = params.color || '#f59e0b';
      const maxDepth = Math.floor(params.depth || 5);
      const branches = Math.floor(params.branches || 3);
      const spread = params.spread || 0.7;

      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10 + energy * 20;
      ctx.lineWidth = 1.5;

      const baseLen = 80 + bass * 60;
      const breathe = 1 + Math.sin(time * 2) * 0.15 * mid;
      const rotation = time * 0.3 + (beat ? 0.2 : 0);

      function drawBranch(x, y, angle, len, depth) {
        if (depth <= 0 || len < 2) return;
        const ex = x + Math.cos(angle) * len;
        const ey = y + Math.sin(angle) * len;

        const alpha = depth / maxDepth;
        ctx.globalAlpha = alpha * (0.4 + energy * 0.6);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        const shrink = 0.65 + treble * 0.15;
        const angleSpread = spread * breathe;
        for (let b = 0; b < branches; b++) {
          const t = branches === 1 ? 0 : (b / (branches - 1)) - 0.5;
          const newAngle = angle + t * angleSpread * 2;
          drawBranch(ex, ey, newAngle, len * shrink, depth - 1);
        }
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotation);
      const arms = branches;
      for (let a = 0; a < arms; a++) {
        const angle = (Math.PI * 2 / arms) * a - Math.PI / 2;
        drawBranch(0, 0, angle, baseLen * breathe, maxDepth);
      }
      ctx.restore();

      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }
  })`,
};
