export default {
  name: 'Crazy Thick Wavy Lines Static TV Multi Color Snow',
  knobs: [
    { name: 'lineCount', type: 'slider', min: 0, max: 1, default: 0.5, label: 'Line Count' },
    { name: 'thickness', type: 'slider', min: 0, max: 1, default: 0.6, label: 'Thickness' },
    { name: 'staticAmount', type: 'slider', min: 0, max: 1, default: 0.5, label: 'Static Amount' },
    { name: 'waveIntensity', type: 'slider', min: 0, max: 1, default: 0.7, label: 'Wave Intensity' },
    { name: 'colorShift', type: 'slider', min: 0, max: 1, default: 0.5, label: 'Color Shift' },
    { name: 'snowDensity', type: 'slider', min: 0, max: 1, default: 0.4, label: 'Snow Density' },
    { name: 'scanlines', type: 'toggle', default: true, label: 'Scanlines' },
    { name: 'palette', type: 'select', options: ['rainbow', 'neon', 'pastel', 'hot'], default: 'neon', label: 'Palette' }
  ],
  code: `({
    setup(ctx, canvas, params) {
      this.snowPixels = [];
    },
    draw(ctx, canvas, audioData, params, time) {
      const w = canvas.width;
      const h = canvas.height;
      const { bass, mid, treble, energy, beat, fft, waveform } = audioData;

      // Dim background for trails
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(0, 0, w, h);

      // --- TV Static / Snow layer ---
      const snowCount = Math.floor((params.snowDensity * 8000 + energy * 6000));
      const staticAlpha = 0.15 + params.staticAmount * 0.5 + energy * 0.3;
      for (let i = 0; i < snowCount; i++) {
        const sx = Math.random() * w;
        const sy = Math.random() * h;
        const bright = Math.random();
        const sz = 1 + Math.random() * 2;
        if (Math.random() < 0.3 + params.colorShift * 0.4) {
          const hue = (time * 60 + Math.random() * 360) % 360;
          ctx.fillStyle = 'hsla(' + hue + ', 100%, ' + (50 + bright * 40) + '%, ' + (staticAlpha * bright) + ')';
        } else {
          const v = Math.floor(bright * 255);
          ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (staticAlpha * bright) + ')';
        }
        ctx.fillRect(sx, sy, sz, sz);
      }

      // --- Crazy thick wavy lines ---
      const numLines = Math.floor(5 + params.lineCount * 25 + bass * 10);
      const baseThick = 2 + params.thickness * 18 + bass * 12;

      const palettes = {
        rainbow: function(i, t) { return 'hsl(' + ((i * 37 + t * 80) % 360) + ', 100%, 55%)'; },
        neon: function(i, t) {
          const hues = [320, 180, 60, 120, 280];
          return 'hsl(' + (hues[i % hues.length] + t * 40) % 360 + ', 100%, 60%)';
        },
        pastel: function(i, t) { return 'hsl(' + ((i * 47 + t * 30) % 360) + ', 70%, 75%)'; },
        hot: function(i, t) { return 'hsl(' + ((i * 15 + t * 50) % 60) + ', 100%, ' + (45 + Math.sin(t + i) * 15) + '%)'; }
      };
      const getColor = palettes[params.palette] || palettes.neon;

      for (let i = 0; i < numLines; i++) {
        const norm = i / numLines;
        const yBase = norm * h;
        const freq = 1 + i * 0.3 + mid * 4;
        const amp = (20 + params.waveIntensity * 80 + energy * 60) * (0.5 + Math.sin(time * 0.5 + i) * 0.5);
        const thick = baseThick * (0.4 + fft[Math.min(i * 2, fft.length - 1)] * 3);

        ctx.beginPath();
        ctx.lineWidth = Math.max(1, thick + (beat ? 6 : 0));
        ctx.strokeStyle = getColor(i, time);
        ctx.shadowColor = getColor(i, time);
        ctx.shadowBlur = beat ? 20 + bass * 30 : 4 + energy * 10;

        const segments = 60;
        for (let s = 0; s <= segments; s++) {
          const sx = (s / segments) * w;
          const wIdx = Math.floor((s / segments) * (waveform.length - 1));
          const waveVal = waveform[wIdx] || 0;
          const fftIdx = Math.floor((s / segments) * (fft.length / 2));
          const fftVal = fft[fftIdx] || 0;

          const distort = beat ? (Math.random() - 0.5) * 30 * bass : 0;
          const sy = yBase
            + Math.sin(sx * freq * 0.01 + time * (2 + i * 0.2)) * amp
            + waveVal * (40 + energy * 80)
            + fftVal * 30 * params.waveIntensity
            + distort
            + Math.sin(time * 3 + i + s * 0.1) * treble * 20;

          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      ctx.shadowBlur = 0;

      // --- Horizontal glitch slices on beat ---
      if (beat && Math.random() < 0.7) {
        const sliceCount = 3 + Math.floor(Math.random() * 5);
        for (let s = 0; s < sliceCount; s++) {
          const sy = Math.floor(Math.random() * h);
          const sh = 2 + Math.floor(Math.random() * 15);
          const shift = (Math.random() - 0.5) * 60 * bass;
          try {
            const imgData = ctx.getImageData(0, sy, w, sh);
            ctx.putImageData(imgData, shift, sy);
          } catch(e) {}
        }
      }

      // --- Scanlines ---
      if (params.scanlines) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        for (let y = 0; y < h; y += 3) {
          ctx.fillRect(0, y, w, 1);
        }
        // Moving scanline bar
        const barY = (time * 80 + bass * 200) % (h + 40) - 20;
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(0, barY, w, 20);
      }

      // --- VHS color bleed on high energy ---
      if (energy > 0.6) {
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(255,0,80,' + ((energy - 0.6) * 0.15) + ')';
        ctx.fillRect(3, 0, w, h);
        ctx.fillStyle = 'rgba(0,200,255,' + ((energy - 0.6) * 0.12) + ')';
        ctx.fillRect(-3, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  })`,
};
