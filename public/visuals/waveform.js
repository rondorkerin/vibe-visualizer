export default {
  name: 'Waveform',
  knobs: [
    { name: 'color', type: 'color', default: '#a855f7', label: 'Color' },
    { name: 'thickness', type: 'slider', min: 1, max: 10, default: 3, label: 'Thickness' },
    { name: 'glow', type: 'slider', min: 0, max: 40, default: 15, label: 'Glow' },
    { name: 'mirror', type: 'toggle', default: false, label: 'Mirror' },
  ],
  code: `({
    setup(ctx, canvas, params) {},
    draw(ctx, canvas, audioData, params, time) {
      const { waveform, energy } = audioData;
      const w = canvas.width, h = canvas.height;
      const color = params.color || '#a855f7';
      const thick = params.thickness || 3;
      const glowAmt = (params.glow || 15) * (0.5 + energy);

      ctx.shadowColor = color;
      ctx.shadowBlur = glowAmt;
      ctx.strokeStyle = color;
      ctx.lineWidth = thick + energy * 3;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      ctx.beginPath();
      const len = waveform.length;
      for (let i = 0; i < len; i++) {
        const x = (i / len) * w;
        const y = h / 2 + waveform[i] * h * 0.4;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (params.mirror) {
        ctx.beginPath();
        for (let i = 0; i < len; i++) {
          const x = (i / len) * w;
          const y = h / 2 - waveform[i] * h * 0.4;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      ctx.shadowBlur = 0;
    }
  })`,
};
