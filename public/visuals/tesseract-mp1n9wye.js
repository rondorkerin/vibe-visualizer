export default {
  name: 'Tesseract',
  knobs: [
    { name: 'color1', type: 'color', default: '#00ffff', label: 'Inner Color' },
    { name: 'color2', type: 'color', default: '#ff00ff', label: 'Outer Color' },
    { name: 'rotSpeed', type: 'slider', min: 0, max: 3, default: 1, label: 'Rotation Speed' },
    { name: 'size', type: 'slider', min: 0.1, max: 0.5, default: 0.25, label: 'Size' },
    { name: 'glow', type: 'slider', min: 0, max: 40, default: 20, label: 'Glow' },
    { name: 'thickness', type: 'slider', min: 0.5, max: 6, default: 2, label: 'Thickness' },
    { name: 'wobble', type: 'slider', min: 0, max: 2, default: 1, label: 'Beat Wobble' },
    { name: 'trail', type: 'slider', min: 0, max: 0.95, default: 0.25, label: 'Trail' },
    { name: 'mode', type: 'select', options: ['4d', '5d-projection', 'shatter'], default: '4d', label: 'Mode' },
    { name: 'vertices', type: 'toggle', default: true, label: 'Show Vertices' },
  ],
  code: `({
    setup(ctx, canvas, params) {
      this.verts4d = [];
      for (let i = 0; i < 16; i++) {
        this.verts4d.push([
          (i & 1) ? 1 : -1,
          (i & 2) ? 1 : -1,
          (i & 4) ? 1 : -1,
          (i & 8) ? 1 : -1,
        ]);
      }
      this.edges = [];
      for (let i = 0; i < 16; i++) {
        for (let j = i + 1; j < 16; j++) {
          let diff = 0;
          for (let k = 0; k < 4; k++) {
            if (this.verts4d[i][k] !== this.verts4d[j][k]) diff++;
          }
          if (diff === 1) this.edges.push([i, j]);
        }
      }
      this.beatPulse = 0;
      this.shatterOffsets = this.verts4d.map(() => [0, 0, 0, 0]);
    },
    draw(ctx, canvas, audioData, params, time) {
      const { bass, mid, treble, energy, beat, fft } = audioData;
      const w = canvas.width, h = canvas.height;
      const cx = w / 2, cy = h / 2;

      const trail = params.trail || 0.25;
      ctx.fillStyle = 'rgba(0,0,0,' + (1 - trail) + ')';
      ctx.fillRect(0, 0, w, h);

      if (beat) this.beatPulse = 1;
      this.beatPulse *= 0.92;

      const rotSpeed = params.rotSpeed || 1;
      const t = time * rotSpeed;
      const wobble = (params.wobble || 1) * this.beatPulse;

      const a = t * 0.5 + bass * 1.2;
      const b = t * 0.7 + mid * 1.0;
      const c = t * 0.3 + treble * 0.8;
      const d = t * 0.4 + energy * 1.5;
      const e = t * 0.6;
      const f = t * 0.2 + wobble * 2;

      const scale = Math.min(w, h) * (params.size || 0.25) * (1 + this.beatPulse * 0.3 + bass * 0.4);
      const mode = params.mode || '4d';

      if (mode === 'shatter') {
        for (let i = 0; i < 16; i++) {
          const off = this.shatterOffsets[i];
          off[0] = off[0] * 0.9 + (Math.random() - 0.5) * energy * 0.4;
          off[1] = off[1] * 0.9 + (Math.random() - 0.5) * energy * 0.4;
          off[2] = off[2] * 0.9 + (Math.random() - 0.5) * energy * 0.4;
          off[3] = off[3] * 0.9 + (Math.random() - 0.5) * energy * 0.4;
          if (beat) {
            off[0] += (Math.random() - 0.5) * 1.5;
            off[1] += (Math.random() - 0.5) * 1.5;
            off[2] += (Math.random() - 0.5) * 1.5;
            off[3] += (Math.random() - 0.5) * 1.5;
          }
        }
      } else {
        for (let i = 0; i < 16; i++) {
          this.shatterOffsets[i][0] *= 0.85;
          this.shatterOffsets[i][1] *= 0.85;
          this.shatterOffsets[i][2] *= 0.85;
          this.shatterOffsets[i][3] *= 0.85;
        }
      }

      const projected = [];
      for (let i = 0; i < 16; i++) {
        let [x, y, z, wv] = this.verts4d[i];
        const off = this.shatterOffsets[i];
        x += off[0]; y += off[1]; z += off[2]; wv += off[3];

        // XW rotation
        let ca = Math.cos(a), sa = Math.sin(a);
        let nx = x * ca - wv * sa;
        let nw = x * sa + wv * ca;
        x = nx; wv = nw;

        // YW rotation
        let cb = Math.cos(b), sb = Math.sin(b);
        let ny = y * cb - wv * sb;
        nw = y * sb + wv * cb;
        y = ny; wv = nw;

        // ZW rotation
        let cc = Math.cos(c), sc = Math.sin(c);
        let nz = z * cc - wv * sc;
        nw = z * sc + wv * cc;
        z = nz; wv = nw;

        // XY rotation
        let cd = Math.cos(d), sd = Math.sin(d);
        nx = x * cd - y * sd;
        ny = x * sd + y * cd;
        x = nx; y = ny;

        // XZ rotation
        let ce = Math.cos(e), se = Math.sin(e);
        nx = x * ce - z * se;
        nz = x * se + z * ce;
        x = nx; z = nz;

        // YZ rotation
        let cf = Math.cos(f), sf = Math.sin(f);
        ny = y * cf - z * sf;
        nz = y * sf + z * cf;
        y = ny; z = nz;

        // 4D -> 3D projection
        const wDist = 3 + (mode === '5d-projection' ? Math.sin(t * 0.3) * 0.8 : 0);
        const wProj = 1 / (wDist - wv);
        x *= wProj * 2;
        y *= wProj * 2;
        z *= wProj * 2;

        // 3D -> 2D projection
        const zDist = 4;
        const zProj = 1 / (zDist - z);
        const px = cx + x * scale * zProj * 2;
        const py = cy + y * scale * zProj * 2;
        const depth = (wv + 1.5) / 3;
        projected.push({ x: px, y: py, depth: Math.max(0, Math.min(1, depth)), z });
      }

      const c1 = params.color1 || '#00ffff';
      const c2 = params.color2 || '#ff00ff';
      const thickness = params.thickness || 2;
      const glow = (params.glow || 20) * (0.5 + energy * 1.5);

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

      const sortedEdges = this.edges.map((edge, idx) => {
        const p1 = projected[edge[0]];
        const p2 = projected[edge[1]];
        return { edge, depth: (p1.depth + p2.depth) / 2, zAvg: (p1.z + p2.z) / 2 };
      }).sort((a, b) => a.zAvg - b.zAvg);

      ctx.lineCap = 'round';
      ctx.shadowBlur = glow;

      const fftLen = fft.length;
      for (let ei = 0; ei < sortedEdges.length; ei++) {
        const { edge, depth } = sortedEdges[ei];
        const p1 = projected[edge[0]];
        const p2 = projected[edge[1]];

        const fftIdx = Math.floor((ei / sortedEdges.length) * Math.min(fftLen, 128));
        const fftVal = fft[fftIdx] || 0;

        const col = lerpColor(c1, c2, depth);
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.globalAlpha = 0.4 + depth * 0.6;
        ctx.lineWidth = thickness * (0.5 + depth) * (1 + fftVal * 1.5 + this.beatPulse * 0.8);

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      if (params.vertices) {
        for (let i = 0; i < projected.length; i++) {
          const p = projected[i];
          const col = lerpColor(c1, c2, p.depth);
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = glow * 1.5;
          ctx.globalAlpha = 0.6 + p.depth * 0.4;
          const r = (2 + p.depth * 3) * (1 + this.beatPulse * 1.2 + bass * 0.8);
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }
  })`,
};
