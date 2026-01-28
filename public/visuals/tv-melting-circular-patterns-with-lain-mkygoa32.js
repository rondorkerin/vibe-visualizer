export default {
  name: 'TV Melting Circular Patterns with Lain',
  knobs: [
    { name: 'meltIntensity', type: 'slider', min: 0, max: 1, default: 0.6, label: 'Melt Intensity' },
    { name: 'ringCount', type: 'slider', min: 3, max: 25, default: 12, label: 'Ring Count' },
    { name: 'glowColor', type: 'color', default: '#00ffcc', label: 'Glow Color' },
    { name: 'staticColor', type: 'color', default: '#8844ff', label: 'Static Color' },
    { name: 'scanlines', type: 'toggle', default: true, label: 'Scanlines' },
    { name: 'lainMode', type: 'select', options: ['ghost', 'silhouette', 'glitch'], default: 'ghost', label: 'Lain Mode' },
  ],
  code: `({
    setup(ctx, canvas, params) {
      this.prevFrame = null;
      this.glitchOffset = 0;
    },
    draw(ctx, canvas, audioData, params, time) {
      const { fft, waveform, bass, mid, treble, energy, beat, binCount } = audioData;
      const w = canvas.width, h = canvas.height;
      const cx = w / 2, cy = h / 2;
      const melt = params.meltIntensity || 0.6;
      const rings = Math.floor(params.ringCount || 12);
      const glow = params.glowColor || '#00ffcc';
      const staticCol = params.staticColor || '#8844ff';
      const showScanlines = params.scanlines !== undefined ? params.scanlines : true;
      const lainMode = params.lainMode || 'ghost';

      // TV static background with melt feedback
      const imgData = ctx.getImageData(0, 0, w, h);
      const px = imgData.data;
      const meltAmt = Math.floor(melt * (2 + bass * 6));
      for (let y = h - 1; y >= meltAmt; y--) {
        for (let x = 0; x < w; x++) {
          const src = ((y - meltAmt) * w + x) * 4;
          const dst = (y * w + x) * 4;
          px[dst] = px[src] * 0.92;
          px[dst + 1] = px[src + 1] * 0.92;
          px[dst + 2] = px[src + 2] * 0.92;
          px[dst + 3] = px[src + 3] * 0.95;
        }
      }
      ctx.putImageData(imgData, 0, 0);

      // Darken overlay
      ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
      ctx.fillRect(0, 0, w, h);

      // TV static noise bursts on beat
      if (beat || energy > 0.7) {
        const noiseCount = Math.floor(50 + energy * 200);
        for (let i = 0; i < noiseCount; i++) {
          const nx = Math.random() * w;
          const ny = Math.random() * h;
          const bright = Math.random() * 255;
          ctx.fillStyle = 'rgba(' + bright + ',' + bright + ',' + bright + ',' + (0.1 + energy * 0.3) + ')';
          ctx.fillRect(nx, ny, 1 + Math.random() * 3, 1);
        }
      }

      // Melting circular patterns - audio reactive rings
      const maxR = Math.min(w, h) * 0.45;
      for (let i = 0; i < rings; i++) {
        const t = i / rings;
        const fftIdx = Math.floor(t * Math.min(binCount, fft.length));
        const fftVal = fft[fftIdx] || 0;
        const baseR = t * maxR * (0.3 + energy * 0.7);
        const phase = time * (0.5 + mid) + i * 0.4;

        // Melt distortion per ring
        const meltY = Math.sin(time * 1.5 + i * 0.7) * melt * 30 * bass;
        const wobX = Math.cos(time * 0.8 + i * 0.3) * melt * 15 * treble;

        ctx.save();
        ctx.translate(cx + wobX, cy + meltY);

        // Draw distorted circle using waveform data
        ctx.beginPath();
        const segments = 64;
        for (let s = 0; s <= segments; s++) {
          const angle = (s / segments) * Math.PI * 2;
          const wIdx = Math.floor((s / segments) * Math.min(waveform.length, binCount));
          const wVal = waveform[wIdx] || 0;
          const distort = 1 + wVal * 0.3 * melt + fftVal * 0.5;
          const r = baseR * distort + Math.sin(angle * 3 + phase) * 5 * treble;
          const px = Math.cos(angle) * r;
          const py = Math.sin(angle) * r + Math.sin(angle * 2 + time * 2) * melt * 10 * bass;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        const alpha = (1 - t * 0.6) * (0.2 + fftVal * 0.8);
        ctx.strokeStyle = glow;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1 + fftVal * 4;
        ctx.shadowColor = glow;
        ctx.shadowBlur = 5 + fftVal * 20;
        ctx.stroke();

        // Inner ring with second color
        if (i % 3 === 0) {
          ctx.strokeStyle = staticCol;
          ctx.shadowColor = staticCol;
          ctx.globalAlpha = alpha * 0.6;
          ctx.lineWidth = 0.5 + bass * 2;
          ctx.beginPath();
          const innerR = baseR * 0.7;
          for (let s = 0; s <= segments; s++) {
            const angle = (s / segments) * Math.PI * 2 + time * 0.3;
            const r = innerR + Math.sin(angle * 5 + time * 3) * 8 * mid;
            const px = Math.cos(angle) * r;
            const py = Math.sin(angle) * r;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }

        ctx.restore();
      }

      // Lain figure - centered silhouette/ghost
      ctx.save();
      const lainAlpha = 0.3 + bass * 0.5;
      const glitchX = beat ? (Math.random() - 0.5) * 20 : 0;
      const lainScale = 0.8 + energy * 0.3;

      ctx.translate(cx + glitchX, cy + h * 0.05);
      ctx.scale(lainScale, lainScale);
      ctx.globalAlpha = lainAlpha;

      if (lainMode === 'glitch') {
        this.glitchOffset = beat ? (Math.random() - 0.5) * 30 : this.glitchOffset * 0.9;
      }

      const lainX = (lainMode === 'glitch') ? this.glitchOffset : 0;

      // Head
      ctx.beginPath();
      ctx.arc(lainX, -60, 22 + mid * 5, 0, Math.PI * 2);
      if (lainMode === 'silhouette') {
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fill();
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.strokeStyle = lainMode === 'glitch' ? staticCol : glow;
        ctx.shadowColor = lainMode === 'glitch' ? staticCol : glow;
        ctx.shadowBlur = 15 + treble * 20;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Hair - long straight lines
      ctx.beginPath();
      const hairStrands = 12;
      for (let s = 0; s < hairStrands; s++) {
        const ha = (s / hairStrands) * Math.PI - Math.PI * 0.15;
        const hx1 = lainX + Math.cos(ha) * 22;
        const hy1 = -60 + Math.sin(ha) * 18;
        const hLen = 50 + Math.sin(time + s) * 8 * bass + s * 3;
        const hx2 = hx1 + Math.cos(ha + 0.3) * hLen * 0.3 + Math.sin(time * 2 + s) * melt * 5;
        const hy2 = hy1 + hLen;
        ctx.moveTo(hx1, hy1);
        ctx.quadraticCurveTo(hx1 + Math.sin(time + s) * 5, hy1 + hLen * 0.5, hx2, hy2);
      }
      ctx.strokeStyle = lainMode === 'silhouette' ? glow : (lainMode === 'glitch' ? staticCol : glow);
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = lainAlpha * 0.7;
      ctx.stroke();

      // Eyes - small glowing dots
      ctx.globalAlpha = 0.5 + treble * 0.5;
      ctx.shadowBlur = 10 + beat * 20;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lainX - 8, -63, 2 + treble, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lainX + 8, -63, 2 + treble, 0, Math.PI * 2);
      ctx.fill();

      // Body outline
      ctx.globalAlpha = lainAlpha;
      ctx.beginPath();
      ctx.moveTo(lainX - 12, -38);
      ctx.lineTo(lainX - 20 - bass * 5, 40);
      ctx.lineTo(lainX + 20 + bass * 5, 40);
      ctx.lineTo(lainX + 12, -38);
      ctx.closePath();
      if (lainMode === 'silhouette') {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fill();
      }
      ctx.strokeStyle = lainMode === 'glitch' ? staticCol : glow;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();

      // Scanlines
      if (showScanlines) {
        ctx.globalAlpha = 0.06 + bass * 0.04;
        ctx.fillStyle = '#000';
        for (let y = 0; y < h; y += 3) {
          ctx.fillRect(0, y, w, 1);
        }
      }

      // Horizontal glitch lines on beat
      if (beat) {
        const lines = 3 + Math.floor(Math.random() * 5);
        for (let i = 0; i < lines; i++) {
          const gy = Math.random() * h;
          const gw = 50 + Math.random() * 200;
          const gx = Math.random() * w;
          ctx.globalAlpha = 0.3 + Math.random() * 0.4;
          ctx.fillStyle = Math.random() > 0.5 ? glow : staticCol;
          ctx.fillRect(gx, gy, gw, 1 + Math.random() * 2);
        }
      }

      // CRT vignette
      ctx.globalAlpha = 1;
      const grad = ctx.createRadialGradient(cx, cy, maxR * 0.3, cx, cy, maxR * 1.5);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.7)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  })`,
};
