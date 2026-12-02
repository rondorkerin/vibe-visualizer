export default {
  name: 'Dancing Cosmic Unicorn Nexus',
  knobs: [
    { name: 'hornColor', type: 'color', default: '#ff66ff', label: 'Horn Color' },
    { name: 'rainbowSat', type: 'slider', min: 0, max: 1, default: 0.9, label: 'Rainbow Saturation' },
    { name: 'starColor', type: 'color', default: '#ffffff', label: 'Star Color' },
    { name: 'nexusColor', type: 'color', default: '#aa00ff', label: 'Nexus Color' },
    { name: 'unicornCount', type: 'slider', min: 1, max: 12, default: 6, label: 'Unicorn Count' },
    { name: 'sparkleCount', type: 'slider', min: 50, max: 600, default: 250, label: 'Sparkle Count' },
    { name: 'rainbowWidth', type: 'slider', min: 1, max: 20, default: 6, label: 'Rainbow Width' },
    { name: 'spiralSpeed', type: 'slider', min: 0, max: 3, default: 1, label: 'Spiral Speed' },
    { name: 'glow', type: 'slider', min: 0, max: 40, default: 20, label: 'Glow' },
    { name: 'trail', type: 'slider', min: 0, max: 0.95, default: 0.18, label: 'Trail' },
    { name: 'mode', type: 'select', options: ['nexus', 'galaxy', 'rave', 'dream'], default: 'nexus', label: 'Mode' },
    { name: 'showHorns', type: 'toggle', default: true, label: 'Show Horns' },
  ],
  code: `({
    setup(ctx, canvas, params) {
      this.sparkles = [];
      for (let i = 0; i < 600; i++) {
        this.sparkles.push({
          angle: Math.random() * Math.PI * 2,
          radius: Math.random(),
          speed: 0.2 + Math.random() * 1.5,
          size: 0.5 + Math.random() * 2.5,
          hue: Math.random() * 360,
          phase: Math.random() * Math.PI * 2,
        });
      }
      this.stars = [];
      for (let i = 0; i < 200; i++) {
        this.stars.push({
          x: Math.random(),
          y: Math.random(),
          size: Math.random() * 1.5 + 0.3,
          twinkle: Math.random() * Math.PI * 2,
          drift: Math.random() * 0.0002 + 0.00005,
        });
      }
      this.beatPulse = 0;
      this.energyTrail = 0;
      this.rotation = 0;
      this.hornFlash = 0;
    },
    draw(ctx, canvas, audioData, params, time) {
      const { bass, mid, treble, energy, beat, fft, waveform } = audioData;
      const w = canvas.width, h = canvas.height;
      const cx = w / 2, cy = h / 2;
      const minDim = Math.min(w, h);

      const trail = params.trail !== undefined ? params.trail : 0.18;
      ctx.fillStyle = 'rgba(5,0,15,' + (1 - trail) + ')';
      ctx.fillRect(0, 0, w, h);

      if (beat) { this.beatPulse = 1; this.hornFlash = 1; }
      this.beatPulse *= 0.9;
      this.hornFlash *= 0.85;
      this.energyTrail = this.energyTrail * 0.85 + energy * 0.15;

      const spiralSpeed = params.spiralSpeed !== undefined ? params.spiralSpeed : 1;
      this.rotation += 0.003 * spiralSpeed + bass * 0.02 + this.beatPulse * 0.04;

      const mode = params.mode || 'nexus';
      const glow = (params.glow || 20) * (0.5 + energy * 1.2);
      const sat = (params.rainbowSat !== undefined ? params.rainbowSat : 0.9) * 100;

      // ============== STARFIELD BACKGROUND ==============
      const starColor = params.starColor || '#ffffff';
      ctx.fillStyle = starColor;
      ctx.shadowColor = starColor;
      ctx.shadowBlur = 4 + treble * 12;
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        s.twinkle += s.drift * 1000 + treble * 0.05;
        s.y += s.drift * (1 + energy * 4);
        if (s.y > 1) s.y = 0;
        const tw = 0.4 + 0.6 * Math.sin(s.twinkle + time * 2);
        ctx.globalAlpha = tw * (0.5 + treble * 0.8);
        const sx = s.x * w;
        const sy = s.y * h;
        const sr = s.size * (1 + this.beatPulse * 0.8);
        ctx.fillRect(sx - sr/2, sy - sr/2, sr, sr);
      }
      ctx.globalAlpha = 1;

      // ============== NEXUS PORTAL (center) ==============
      const nexusColor = params.nexusColor || '#aa00ff';
      const nexusRadius = minDim * (0.08 + bass * 0.15 + this.beatPulse * 0.1);

      // Pulsing portal rings
      const ringCount = 8;
      for (let r = ringCount; r >= 1; r--) {
        const rad = nexusRadius * (1 + r * 0.4) * (1 + Math.sin(time * 2 + r * 0.5) * 0.1);
        const grad = ctx.createRadialGradient(cx, cy, rad * 0.6, cx, cy, rad);
        const hue = (time * 40 + r * 30 + bass * 200) % 360;
        grad.addColorStop(0, 'hsla(' + hue + ',' + sat + '%,60%,0)');
        grad.addColorStop(0.7, 'hsla(' + hue + ',' + sat + '%,60%,' + (0.15 + this.beatPulse * 0.3) + ')');
        grad.addColorStop(1, 'hsla(' + hue + ',' + sat + '%,60%,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Core nexus
      ctx.shadowBlur = glow * 2;
      ctx.shadowColor = nexusColor;
      const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, nexusRadius);
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.3, nexusColor);
      coreGrad.addColorStop(1, 'rgba(50,0,80,0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, nexusRadius, 0, Math.PI * 2);
      ctx.fill();

      // ============== WAVEFORM RAINBOW SPIRAL ==============
      const rainbowWidth = params.rainbowWidth || 6;
      const wfLen = waveform.length;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const spiralTurns = mode === 'galaxy' ? 5 : (mode === 'dream' ? 2 : 3);
      const rainbowBands = 7;
      for (let band = 0; band < rainbowBands; band++) {
        const hue = (band / rainbowBands) * 360;
        ctx.strokeStyle = 'hsl(' + hue + ',' + sat + '%,60%)';
        ctx.shadowColor = 'hsl(' + hue + ',' + sat + '%,60%)';
        ctx.shadowBlur = glow * 0.6;
        ctx.lineWidth = rainbowWidth * (0.5 + bass * 0.8);
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        const samples = 200;
        for (let i = 0; i <= samples; i++) {
          const t = i / samples;
          const wfIdx = Math.floor(t * wfLen);
          const wave = waveform[wfIdx] || 0;
          const angle = t * Math.PI * 2 * spiralTurns + this.rotation + band * 0.08;
          const baseR = nexusRadius * 1.5 + t * minDim * 0.35;
          const r = baseR + wave * 60 * (0.5 + mid * 1.5) + band * 4;
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // ============== DANCING UNICORNS ==============
      const unicornCount = Math.floor(params.unicornCount || 6);
      const hornColor = params.hornColor || '#ff66ff';
      const orbitRadius = minDim * (0.28 + this.energyTrail * 0.1);

      for (let u = 0; u < unicornCount; u++) {
        const baseAngle = (u / unicornCount) * Math.PI * 2;
        // Dancing motion - bobs to bass
        const danceY = Math.sin(time * 4 + u * 1.3) * 25 * (0.4 + bass * 2);
        const danceR = orbitRadius + Math.sin(time * 2 + u) * 30 * (0.5 + mid);
        const angle = baseAngle + this.rotation * (mode === 'rave' ? 2 : 1);

        const ux = cx + Math.cos(angle) * danceR;
        const uy = cy + Math.sin(angle) * danceR + danceY;

        // Unicorn head glow (circle body)
        const headRadius = minDim * 0.025 * (1 + this.beatPulse * 0.5 + bass * 0.4);
        const hue = (u * (360 / unicornCount) + time * 30) % 360;
        ctx.shadowBlur = glow;
        ctx.shadowColor = 'hsl(' + hue + ',' + sat + '%,70%)';
        const bodyGrad = ctx.createRadialGradient(ux, uy, 0, ux, uy, headRadius);
        bodyGrad.addColorStop(0, '#ffffff');
        bodyGrad.addColorStop(0.5, 'hsl(' + hue + ',' + sat + '%,80%)');
        bodyGrad.addColorStop(1, 'hsla(' + hue + ',' + sat + '%,60%,0)');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.arc(ux, uy, headRadius, 0, Math.PI * 2);
        ctx.fill();

        // Horn - pointed up, glowing
        if (params.showHorns) {
          const hornAngle = angle + Math.PI / 2 + Math.sin(time * 3 + u) * 0.2;
          const hornLen = minDim * 0.06 * (1 + this.hornFlash * 0.8 + treble * 0.6);
          const hornBaseX = ux;
          const hornBaseY = uy - headRadius * 0.8;
          const hornTipX = hornBaseX + Math.cos(hornAngle - Math.PI/2) * hornLen;
          const hornTipY = hornBaseY + Math.sin(hornAngle - Math.PI/2) * hornLen;

          ctx.strokeStyle = hornColor;
          ctx.shadowColor = hornColor;
          ctx.shadowBlur = glow * 1.5 * (1 + this.hornFlash);
          ctx.lineWidth = 3 + this.hornFlash * 4 + treble * 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(hornBaseX, hornBaseY);
          ctx.lineTo(hornTipX, hornTipY);
          ctx.stroke();

          // Horn sparkle tip
          ctx.fillStyle = '#ffffff';
          ctx.shadowBlur = glow * 2;
          ctx.beginPath();
          ctx.arc(hornTipX, hornTipY, 2 + this.hornFlash * 4 + treble * 3, 0, Math.PI * 2);
          ctx.fill();

          // Mane streaks (rainbow trailing behind)
          ctx.lineWidth = 2 + bass * 3;
          for (let m = 0; m < 5; m++) {
            const maneHue = (hue + m * 40) % 360;
            ctx.strokeStyle = 'hsla(' + maneHue + ',' + sat + '%,65%,0.7)';
            ctx.shadowColor = 'hsl(' + maneHue + ',' + sat + '%,65%)';
            ctx.shadowBlur = glow * 0.5;
            const maneAngle = -angle + Math.PI;
            const trailLen = headRadius * (3 + m * 1.5) * (1 + bass * 0.8);
            const swirl = Math.sin(time * 5 + m + u) * 0.4;
            ctx.beginPath();
            ctx.moveTo(ux, uy);
            ctx.quadraticCurveTo(
              ux + Math.cos(maneAngle + swirl) * trailLen * 0.5,
              uy + Math.sin(maneAngle + swirl) * trailLen * 0.5 - m * 4,
              ux + Math.cos(maneAngle) * trailLen,
              uy + Math.sin(maneAngle) * trailLen + m * 6
            );
            ctx.stroke();
          }
        }

        // Connection beam from unicorn to nexus
        if (mode === 'nexus' || mode === 'rave') {
          const beamHue = (hue + time * 60) % 360;
          ctx.strokeStyle = 'hsla(' + beamHue + ',' + sat + '%,70%,' + (0.2 + this.beatPulse * 0.5) + ')';
          ctx.shadowColor = 'hsl(' + beamHue + ',' + sat + '%,70%)';
          ctx.shadowBlur = glow;
          ctx.lineWidth = 1 + bass * 3 + this.beatPulse * 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(ux, uy);
          ctx.stroke();
        }
      }

      // ============== COSMIC SPARKLES ==============
      const sparkleCount = Math.min(Math.floor(params.sparkleCount || 250), this.sparkles.length);
      const fftLen = fft.length;
      ctx.shadowBlur = glow * 0.8;
      for (let i = 0; i < sparkleCount; i++) {
        const sp = this.sparkles[i];
        const fftIdx = Math.floor((i / sparkleCount) * Math.min(fftLen, 256));
        const fftVal = fft[fftIdx] || 0;

        sp.angle += sp.speed * 0.005 * spiralSpeed + fftVal * 0.04;
        sp.phase += 0.05 + treble * 0.2;

        const r = sp.radius * minDim * 0.55 * (1 + Math.sin(sp.phase) * 0.2 + fftVal * 0.6);
        const sx = cx + Math.cos(sp.angle) * r;
        const sy = cy + Math.sin(sp.angle) * r;

        const sparkHue = (sp.hue + time * 60 + fftVal * 200) % 360;
        const alpha = 0.4 + fftVal * 0.6 + this.beatPulse * 0.3;
        ctx.fillStyle = 'hsla(' + sparkHue + ',' + sat + '%,70%,' + alpha + ')';
        ctx.shadowColor = 'hsl(' + sparkHue + ',' + sat + '%,70%)';
        const size = sp.size * (1 + fftVal * 4 + this.beatPulse * 1.5);

        // Star shape (4-point)
        ctx.beginPath();
        ctx.moveTo(sx, sy - size);
        ctx.lineTo(sx + size * 0.3, sy - size * 0.3);
        ctx.lineTo(sx + size, sy);
        ctx.lineTo(sx + size * 0.3, sy + size * 0.3);
        ctx.lineTo(sx, sy + size);
        ctx.lineTo(sx - size * 0.3, sy + size * 0.3);
        ctx.lineTo(sx - size, sy);
        ctx.lineTo(sx - size * 0.3, sy - size * 0.3);
        ctx.closePath();
        ctx.fill();
      }

      // ============== FFT BURSTS ON BEAT ==============
      if (this.beatPulse > 0.5) {
        const burstCount = 16;
        ctx.shadowBlur = glow * 2;
        for (let b = 0; b < burstCount; b++) {
          const ang = (b / burstCount) * Math.PI * 2 + this.rotation;
          const fftIdx = Math.floor((b / burstCount) * Math.min(fftLen, 64));
          const len = minDim * 0.15 * this.beatPulse * (0.5 + (fft[fftIdx] || 0) * 2);
          const burstHue = (b * 25 + time * 80) % 360;
          ctx.strokeStyle = 'hsla(' + burstHue + ',' + sat + '%,70%,' + this.beatPulse + ')';
          ctx.shadowColor = 'hsl(' + burstHue + ',' + sat + '%,70%)';
          ctx.lineWidth = 2 + this.beatPulse * 4;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * nexusRadius, cy + Math.sin(ang) * nexusRadius);
          ctx.lineTo(cx + Math.cos(ang) * (nexusRadius + len), cy + Math.sin(ang) * (nexusRadius + len));
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }
  })`,
};
