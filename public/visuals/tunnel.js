export default {
  name: 'Tunnel',
  knobs: [
    { name: 'color', type: 'color', default: '#06b6d4', label: 'Color' },
    { name: 'rings', type: 'slider', min: 5, max: 30, default: 15, label: 'Rings' },
    { name: 'speed', type: 'slider', min: 0.2, max: 3, default: 1, label: 'Speed' },
    { name: 'shape', type: 'select', options: ['circle', 'square', 'hexagon'], default: 'circle', label: 'Shape' },
  ],
  code: `({
    setup(ctx, canvas, params) {},
    draw(ctx, canvas, audioData, params, time) {
      const { energy, bass, mid, beat } = audioData;
      const w = canvas.width, h = canvas.height;
      const cx = w / 2, cy = h / 2;
      const maxR = Math.max(w, h) * 0.7;
      const rings = Math.floor(params.rings || 15);
      const spd = (params.speed || 1) * (0.5 + energy);
      const color = params.color || '#06b6d4';
      const shape = params.shape || 'circle';

      for (let i = rings; i >= 0; i--) {
        const phase = ((time * spd + i * 0.15) % 1);
        const r = phase * maxR;
        const alpha = (1 - phase) * (0.3 + bass * 0.7);
        const lineW = 1 + mid * 3;
        const wobble = beat ? Math.sin(time * 10 + i) * 10 * bass : 0;

        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lineW;

        ctx.beginPath();
        if (shape === 'circle') {
          ctx.arc(cx + wobble, cy + wobble, r, 0, Math.PI * 2);
        } else if (shape === 'square') {
          ctx.rect(cx - r + wobble, cy - r + wobble, r * 2, r * 2);
        } else if (shape === 'hexagon') {
          for (let s = 0; s < 6; s++) {
            const angle = (Math.PI / 3) * s - Math.PI / 6;
            const hx = cx + Math.cos(angle) * r + wobble;
            const hy = cy + Math.sin(angle) * r + wobble;
            if (s === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  })`,
};
