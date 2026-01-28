export default {
  name: 'Particle Field',
  knobs: [
    { name: 'color', type: 'color', default: '#f472b6', label: 'Color' },
    { name: 'count', type: 'slider', min: 50, max: 500, default: 200, label: 'Particles' },
    { name: 'size', type: 'slider', min: 1, max: 8, default: 3, label: 'Size' },
    { name: 'speed', type: 'slider', min: 0.1, max: 3, default: 1, label: 'Speed' },
  ],
  code: `({
    particles: [],
    setup(ctx, canvas, params) {
      this.particles = [];
      const n = params.count || 200;
      for (let i = 0; i < n; i++) {
        this.particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 2,
          vy: (Math.random() - 0.5) * 2,
          life: Math.random(),
        });
      }
    },
    draw(ctx, canvas, audioData, params, time) {
      const { bass, treble, beat, energy } = audioData;
      const w = canvas.width, h = canvas.height;
      const spd = (params.speed || 1) * (0.5 + energy * 2);
      const sz = (params.size || 3) * (0.5 + bass);
      const color = params.color || '#f472b6';

      // Ensure particle count matches
      while (this.particles.length < (params.count || 200)) {
        this.particles.push({ x: w/2, y: h/2, vx: (Math.random()-0.5)*4, vy: (Math.random()-0.5)*4, life: 1 });
      }
      if (this.particles.length > (params.count || 200)) {
        this.particles.length = Math.floor(params.count || 200);
      }

      for (const p of this.particles) {
        p.x += p.vx * spd;
        p.y += p.vy * spd;

        if (beat) {
          p.vx += (Math.random() - 0.5) * 8 * bass;
          p.vy += (Math.random() - 0.5) * 8 * bass;
        }

        // Damping
        p.vx *= 0.98;
        p.vy *= 0.98;

        // Drift with treble
        p.vy += Math.sin(time + p.x * 0.01) * treble * 0.3;
        p.vx += Math.cos(time + p.y * 0.01) * treble * 0.3;

        // Wrap
        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h;
        if (p.y > h) p.y = 0;

        const alpha = 0.3 + energy * 0.7;
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, sz, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  })`,
};
