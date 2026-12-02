export default {
  name: 'Pulsing Waveform 5D Vortex',
  knobs: [
    { name: 'color1', type: 'color', default: '#00ffff', label: 'Near Color' },
    { name: 'color2', type: 'color', default: '#ff00aa', label: 'Far Color' },
    { name: 'rings', type: 'slider', min: 4, max: 40, default: 18, label: 'Ring Count' },
    { name: 'samples', type: 'slider', min: 32, max: 256, default: 128, label: 'Samples/Ring' },
    { name: 'rotSpeed', type: 'slider', min: 0, max: 3, default: 1, label: 'Rotation Speed' },
    { name: 'vortexSpeed', type: 'slider', min: 0, max: 3, default: 1, label: 'Vortex Speed' },
    { name: 'amplitude', type: 'slider', min: 0, max: 3, default: 1, label: 'Wave Amplitude' },
    { name: 'thickness', type: 'slider', min: 0.5, max: 6, default: 1.5, label: 'Thickness' },
    { name: 'glow', type: 'slider', min: 0, max: 40, default: 18, label: 'Glow' },
    { name: 'trail', type: 'slider', min: 0, max: 0.95, default: 0.55, label: 'Trail' },
    { name: 'mode', type: 'select', options: ['vortex', 'spiral', 'tunnel', 'shockwave'], default: 'vortex', label: 'Mode' },
    { name: 'connect', type: 'toggle', default: true, label: 'Connect Rings' },
  ],
  code: `({
    setup(ctx, canvas, params) {
      this.beatPulse = 0;
      this.shockwaves = [];
      this.phase = 0;
    },
    draw(ctx, canvas, audioData, params, time) {
      const { waveform, fft, bass, mid, treble, energy, beat } = audioData;
      const w = canvas.width, h = canvas.height;
      const cx = w / 2, cy = h / 2;

      const trail = params.trail || 0.55;
      ctx.fillStyle = 'rgba(0,0,0,' + (1 - trail) + ')';
      ctx.fillRect(0, 0, w, h);

      if (beat) {
        this.beatPulse = 1;
        if ((params.mode || 'vortex') === 'shockwave') {
          this.shockwaves.push({ age: 0, strength: 1 });
          if (this.shockwaves.length > 12) this.shockwaves.shift();
        }
      }
      this.beatPulse *= 0.9;

      const rotSpeed = params.rotSpeed || 1;
      const vortexSpeed = params.vortexSpeed || 1;
      this.phase += 0.016 * vortexSpeed * (0.5 + energy);

      const rings = Math.floor(params.rings || 18);
      const samples = Math.floor(params.samples || 128);
      const amp = params.amplitude || 1;
      const thickness = params.thickness || 1.5;
      const glow = (params.glow || 18) * (0.5 + energy * 1.2);
      const mode = params.mode || 'vortex';
      const connect = params.connect !== false;

      const c1 = params.color1 || '#00ffff';
      const c2 = params.color2 || '#ff00aa';

      function lerpColor(a, b, t) {
        const ah = a.replace('#', '');
        const bh = b.replace('#', '');
        const ar = parseInt(ah.slice(0,2), 16), ag = parseInt(ah.slice(2,4), 16), ab = parseInt(ah.slice(4,6), 16);
        const br = parseInt(bh.slice(0,2), 16), bg = parseInt(bh.slice(2,4), 16), bb = parseInt(bh.slice(4,6), 16);
        const r = Math.round(ar + (br - ar) * t);
        const g = Math.round(ag + (bg - ag) * t);
        const bl = Math.round(ab + (bb - ab) * t);
        return 'rgb(' + r + ',' + g + ',' + bl + ')';
      }

      const baseScale = Math.min(w, h) * 0.45;
      const t = time * rotSpeed;

      // 5D rotation angles (5 axes, 10 rotation planes — we use 5 of them)
      const a1 = t * 0.4 + bass * 1.3;
      const a2 = t * 0.55 + mid * 1.1;
      const a3 = t * 0.7 + treble * 0.9;
      const a4 = t * 0.33 + energy * 1.6;
      const a5 = t * 0.22 + this.phase * 0.7;

      const wfLen = waveform.length;
      const fftLen = fft.length;

      // Build all ring points in 5D, then project
      const ringPoints = [];

      for (let r = 0; r < rings; r++) {
        // each ring lives at a depth w-coord in 4th & 5th dims, animated
        const ringPhase = (r / rings + this.phase) % 1;
        // depth from far (0) to near (1) using ringPhase
        const depth = ringPhase;

        // ring radius shrinks toward center for vortex effect
        let ringRadius;
        let zCoord;
        if (mode === 'tunnel') {
          ringRadius = 1.0;
          zCoord = (depth - 0.5) * 6;
        } else if (mode === 'spiral') {
          ringRadius = 0.3 + depth * 1.2;
          zCoord = (depth - 0.5) * 5 + Math.sin(depth * 8 + this.phase) * 0.6;
        } else if (mode === 'shockwave') {
          ringRadius = 0.4 + depth * 1.4;
          zCoord = (depth - 0.5) * 4;
        } else {
          // vortex
          ringRadius = 0.15 + depth * 1.3;
          zCoord = (depth - 0.5) * 5;
        }

        // 4th-dim coord based on ring index + audio
        const wCoord4 = Math.cos(ringPhase * Math.PI * 2 + a5) * (0.4 + mid * 0.4);
        // 5th-dim coord
        const wCoord5 = Math.sin(ringPhase * Math.PI * 2 + a4) * (0.4 + treble * 0.3);

        // shockwave bursts push ring outward
        let burst = 0;
        if (mode === 'shockwave') {
          for (let s = 0; s < this.shockwaves.length; s++) {
            const sw = this.shockwaves[s];
            const dist = Math.abs(depth - sw.age);
            if (dist < 0.15) {
              burst += sw.strength * (1 - dist / 0.15) * 0.5;
            }
          }
        }

        const points = [];
        for (let i = 0; i < samples; i++) {
          const theta = (i / samples) * Math.PI * 2;
          // sample waveform — wrap and shift per ring for traveling wave
          const wfIdx = Math.floor(((i / samples) + r * 0.07 + this.phase * 0.5) * wfLen) % wfLen;
          const wfVal = waveform[(wfIdx + wfLen) % wfLen] || 0;

          // fft for spike accents
          const fftIdx = Math.floor((i / samples) * Math.min(fftLen, 256));
          const fftVal = fft[fftIdx] || 0;

          // local amplitude modulation
          const waveAmp = wfVal * amp * (0.25 + ringRadius * 0.5) + fftVal * 0.2 * amp;
          const ringSpike = 1 + waveAmp + this.beatPulse * 0.15 * depth + burst;

          // 5D point: (x, y, z, w4, w5)
          let x = Math.cos(theta) * ringRadius * ringSpike;
          let y = Math.sin(theta) * ringRadius * ringSpike;
          let z = zCoord;
          let w4 = wCoord4 + waveAmp * 0.3;
          let w5 = wCoord5;

          // ---- 5D rotations ----
          // rotation in (x, w4) plane
          let ca = Math.cos(a1), sa = Math.sin(a1);
          let nx = x * ca - w4 * sa;
          let nw = x * sa + w4 * ca;
          x = nx; w4 = nw;

          // rotation in (y, w5) plane
          let cb = Math.cos(a2), sb = Math.sin(a2);
          let ny = y * cb - w5 * sb;
          nw = y * sb + w5 * cb;
          y = ny; w5 = nw;

          // rotation in (z, w4) plane
          let cc = Math.cos(a3), sc = Math.sin(a3);
          let nz = z * cc - w4 * sc;
          nw = z * sc + w4 * cc;
          z = nz; w4 = nw;

          // rotation in (w4, w5) plane
          let cd = Math.cos(a4), sd = Math.sin(a4);
          let nw4 = w4 * cd - w5 * sd;
          let nw5 = w4 * sd + w5 * cd;
          w4 = nw4; w5 = nw5;

          // rotation in (x, y) plane — global swirl
          let ce = Math.cos(a5 * 0.4), se = Math.sin(a5 * 0.4);
          nx = x * ce - y * se;
          ny = x * se + y * ce;
          x = nx; y = ny;

          // ---- project 5D -> 4D ----
          const w5Dist = 3.0;
          const p5 = 1 / Math.max(0.1, w5Dist - w5);
          x *= p5; y *= p5; z *= p5; w4 *= p5;

          // 4D -> 3D
          const w4Dist = 2.8;
          const p4 = 1 / Math.max(0.1, w4Dist - w4);
          x *= p4; y *= p4; z *= p4;

          // 3D -> 2D
          const zDist = 3.0;
          const pz = 1 / Math.max(0.1, zDist - z);
          const px = cx + x * baseScale * pz * 1.6;
          const py = cy + y * baseScale * pz * 1.6;

          // depth used for color & alpha — closer to viewer = higher
          const visualDepth = Math.max(0, Math.min(1, pz * 0.5));

          points.push({ x: px, y: py, depth: visualDepth, w4, w5, fftVal, wfVal });
        }
        ringPoints.push({ points, depth, ringPhase });
      }

      // age shockwaves
      if (mode === 'shockwave') {
        for (let s = 0; s < this.shockwaves.length; s++) {
          this.shockwaves[s].age += 0.012 * vortexSpeed;
          this.shockwaves[s].strength *= 0.98;
        }
        this.shockwaves = this.shockwaves.filter(sw => sw.age < 1.2 && sw.strength > 0.05);
      }

      // sort rings by ringPhase so far ones draw first
      const order = ringPoints
        .map((rp, idx) => ({ idx, key: rp.ringPhase }))
        .sort((a, b) => a.key - b.key);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // draw rings
      for (let oi = 0; oi < order.length; oi++) {
        const ring = ringPoints[order[oi].idx];
        const pts = ring.points;
        const colT = ring.ringPhase;
        const col = lerpColor(c2, c1, colT);

        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = glow * (0.4 + colT * 0.9);
        ctx.globalAlpha = 0.25 + colT * 0.75;
        ctx.lineWidth = thickness * (0.4 + colT * 1.4) * (1 + this.beatPulse * 0.5 + bass * 0.4);

        ctx.beginPath();
        for (let i = 0; i <= pts.length; i++) {
          const p = pts[i % pts.length];
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }

      // connect rings along radial threads (creates the tunnel/vortex weave)
      if (connect && ringPoints.length > 1) {
        const orderedRings = order.map(o => ringPoints[o.idx]);
        const threadCount = Math.min(samples, 64);
        const step = Math.max(1, Math.floor(samples / threadCount));

        for (let i = 0; i < samples; i += step) {
          ctx.beginPath();
          for (let rIdx = 0; rIdx < orderedRings.length; rIdx++) {
            const p = orderedRings[rIdx].points[i];
            if (rIdx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          const threadCol = lerpColor(c2, c1, (i / samples + this.phase * 0.5) % 1);
          ctx.strokeStyle = threadCol;
          ctx.shadowColor = threadCol;
          ctx.shadowBlur = glow * 0.3;
          ctx.globalAlpha = 0.18 + treble * 0.4;
          ctx.lineWidth = thickness * 0.5 * (1 + this.beatPulse * 0.4);
          ctx.stroke();
        }
      }

      // beat ring burst — accent flash from center
      if (this.beatPulse > 0.4) {
        const flashRadius = (1 - this.beatPulse) * Math.min(w, h) * 0.6;
        ctx.beginPath();
        ctx.arc(cx, cy, flashRadius, 0, Math.PI * 2);
        const flashCol = lerpColor(c1, c2, 1 - this.beatPulse);
        ctx.strokeStyle = flashCol;
        ctx.shadowColor = flashCol;
        ctx.shadowBlur = glow * 2;
        ctx.globalAlpha = this.beatPulse * 0.6;
        ctx.lineWidth = thickness * 2 * this.beatPulse;
        ctx.stroke();
      }

      // bright center singularity
      const coreR = (4 + bass * 30 + this.beatPulse * 40);
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
      grad.addColorStop(0, c1);
      grad.addColorStop(0.5, lerpColor(c1, c2, 0.5));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.7 + this.beatPulse * 0.3;
      ctx.fillStyle = grad;
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }
  })`,
};
