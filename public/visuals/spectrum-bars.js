export default {
  name: 'Spectrum Bars',
  knobs: [
    { name: 'color1', type: 'color', default: '#06b6d4', label: 'Color 1' },
    { name: 'color2', type: 'color', default: '#a855f7', label: 'Color 2' },
    { name: 'barCount', type: 'slider', min: 16, max: 128, default: 64, label: 'Bar Count' },
    { name: 'mirror', type: 'toggle', default: true, label: 'Mirror' },
  ],
  code: `({
    setup(ctx, canvas, params) {},
    draw(ctx, canvas, audioData, params, time) {
      const { fft, energy } = audioData;
      const w = canvas.width, h = canvas.height;
      const count = Math.floor(params.barCount || 64);
      const barW = w / count;

      for (let i = 0; i < count; i++) {
        const fi = Math.floor((i / count) * fft.length);
        const val = fft[fi] || 0;
        const barH = val * h * 0.7;
        const t = i / count;
        const r = parseInt((params.color1 || '#06b6d4').slice(1), 16);
        const r2 = parseInt((params.color2 || '#a855f7').slice(1), 16);
        const cr = ((r >> 16) & 0xff) * (1 - t) + ((r2 >> 16) & 0xff) * t;
        const cg = ((r >> 8) & 0xff) * (1 - t) + ((r2 >> 8) & 0xff) * t;
        const cb = (r & 0xff) * (1 - t) + (r2 & 0xff) * t;
        const color = 'rgb(' + Math.round(cr) + ',' + Math.round(cg) + ',' + Math.round(cb) + ')';

        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 8 + energy * 12;

        const x = i * barW;
        ctx.fillRect(x, h - barH, barW - 1, barH);

        if (params.mirror) {
          ctx.fillRect(x, 0, barW - 1, barH);
        }
      }
      ctx.shadowBlur = 0;
    }
  })`,
};
