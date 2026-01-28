export default {
  name: 'Expanding Contracting Concentric Rings Frenetic',
  knobs: [
    { name: 'ringCount', type: 'slider', min: 5, max: 40, default: 20, label: 'Ring Count' },
    { name: 'speed', type: 'slider', min: 0.5, max: 5, default: 2, label: 'Speed' },
    { name: 'vortexStrength', type: 'slider', min: 0, max: 1, default: 0.6, label: 'Vortex Strength' },
    { name: 'color1', type: 'color', default: '#ff00ff', label: 'Color 1' },
    { name: 'color2', type: 'color', default: '#00ffff', label: 'Color 2' },
    { name: 'trailFade', type: 'slider', min: 0.01, max: 0.3, default: 0.08, label: 'Trail Fade' },
    { name: 'frenetic', type: 'slider', min: 0, max: 1, default: 0.7, label: 'Frenetic' },
    { name: 'mirror', type: 'toggle', default: true, label: 'Mirror Mode' }
  ],
  code: `({
    setup(ctx, canvas, params) {
      this.angles = [];
      for (let i = 0; i < 50; i++) this.angles[i] = 0;
    },
    draw(ctx, canvas, audioData, params, time) {
      const { bass, mid, treble, energy, beat, fft, waveform, binCount } = audioData;
      const w = canvas.width, h = canvas.height;
      const cx = w / 2, cy = h / 2;
      const maxR = Math.hypot(cx, cy);
      const count = Math.floor(params.ringCount || 20);
      const spd = (params.speed || 2) * (0.5 + energy * 1.5);
      const vortex = (params.vortexStrength || 0.6) * (0.5 + treble);
      const frenetic = params.frenetic || 0.7;
      const fade = params.trailFade || 0.08;

      ctx.fillStyle = 'rgba(0,0,0,' + (fade + energy * 0.05) + ')';
      ctx.fillRect(0, 0, w, h);

      const parseHex = (hex) => {
        const r = parseInt(hex.slice(1,3), 16);
        const g = parseInt(hex.slice(3,5), 16);
        const b = parseInt(hex.slice(5,7), 16);
        return [r, g, b];
      };
      const c1 = parseHex(params.color1 || '#ff00ff');
      const c2 = parseHex(params.color2 || '#00ffff');

      const breathe = Math.sin(time * spd) * 0.3 + 0.7;
      const freneticPulse = beat ? 1.3 : 1.0;
      const shake = beat ? (Math.random() - 0.5) * 8 * frenetic : 0;

      ctx.save();
      ctx.translate(cx + shake, cy + shake);

      for (let i = 0; i < count; i++) {
        const t = i / count;
        const fftIdx = Math.floor(t * Math.min(binCount, fft.length));
        const fftVal = fft[fftIdx] || 0;

        const baseR = t * maxR * 0.85;
        const expand = Math.sin(time * spd * 2 + i * 0.5) * frenetic * 40 * bass;
        const contract = Math.cos(time * spd * 1.3 + i * 0.7) * frenetic * 30 * mid;
        const r = Math.max(5, (baseR + expand + contract) * breathe * freneticPulse + fftVal * 60);

        if (!this.angles[i]) this.angles[i] = 0;
        this.angles[i] += vortex * (0.02 + energy * 0.04) * (i % 2 === 0 ? 1 : -1);

        const mixT = (Math.sin(time + i * 0.3) * 0.5 + 0.5);
        const cr = Math.floor(c1[0] * (1 - mixT) + c2[0] * mixT);
        const cg = Math.floor(c1[1] * (1 - mixT) + c2[1] * mixT);
        const cb = Math.floor(c1[2] * (1 - mixT) + c2[2] * mixT);
        const alpha = (0.3 + fftVal * 0.5 + energy * 0.3) * (1 - t * 0.4);

        ctx.save();
        ctx.rotate(this.angles[i]);

        const segments = 64;
        const lineW = 1 + fftVal * 4 + bass * 2;
        ctx.lineWidth = lineW;
        ctx.strokeStyle = 'rgba(' + cr + ',' + cg + ',' + cb + ',' + Math.min(1, alpha) + ')';

        ctx.beginPath();
        for (let s = 0; s <= segments; s++) {
          const a = (s / segments) * Math.PI * 2;
          const wIdx = Math.floor((s / segments) * Math.min(waveform.length, 128));
          const wVal = waveform[wIdx] || 0;
          const wobble = wVal * frenetic * 25 * energy;
          const px = Math.cos(a) * (r + wobble);
          const py = Math.sin(a) * (r + wobble);
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        if (beat && fftVal > 0.5) {
          ctx.shadowBlur = 15;
          ctx.shadowColor = 'rgba(' + cr + ',' + cg + ',' + cb + ',0.6)';
          ctx.stroke();
          ctx.shadowBlur = 0;
        }

        if (params.mirror) {
          ctx.save();
          ctx.scale(-1, 1);
          ctx.globalAlpha = alpha * 0.3;
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();
      }

      if (beat) {
        ctx.beginPath();
        ctx.arc(0, 0, bass * maxR * 0.15, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + c1[0] + ',' + c1[1] + ',' + c1[2] + ',' + (0.4 * energy) + ')';
        ctx.fill();
      }

      ctx.restore();
    }
  })`,
};
