import { VisualRunner } from './visual-runner.js';

export class LayerMixer {
  constructor(mainCanvas) {
    this.mainCanvas = mainCanvas;
    this.mainCtx = mainCanvas.getContext('2d');
    this.layers = []; // { id, name, runner, canvas, ctx, opacity, blendMode, knobs, code, prompt }
  }

  addLayer(name, codeString, knobDefs, prompt) {
    const canvas = document.createElement('canvas');
    canvas.width = this.mainCanvas.width;
    canvas.height = this.mainCanvas.height;
    const ctx = canvas.getContext('2d');
    const runner = new VisualRunner();
    runner.load(codeString);

    const layer = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      name,
      runner,
      canvas,
      ctx,
      opacity: 1,
      blendMode: 'source-over',
      knobDefs: knobDefs || [],
      params: {},
      code: codeString,
      prompt: prompt || '',
      // Transform: position, scale
      x: 0,
      y: 0,
      scale: 1,
      visible: true,
    };

    // Set default params
    for (const k of layer.knobDefs) {
      layer.params[k.name] = k.default !== undefined ? k.default : 0;
    }

    this.layers.push(layer);
    return layer;
  }

  removeLayer(id) {
    this.layers = this.layers.filter(l => l.id !== id);
  }

  resize(w, h) {
    for (const layer of this.layers) {
      layer.canvas.width = w;
      layer.canvas.height = h;
      layer.runner.initialized = false;
    }
  }

  draw(audioData, time) {
    const { mainCtx, mainCanvas } = this;
    mainCtx.clearRect(0, 0, mainCanvas.width, mainCanvas.height);

    for (const layer of this.layers) {
      if (!layer.visible) continue;
      layer.ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
      layer.runner.draw(layer.ctx, layer.canvas, audioData, layer.params, time);

      mainCtx.save();
      mainCtx.globalAlpha = layer.opacity;
      mainCtx.globalCompositeOperation = layer.blendMode;
      // Apply transform: translate + scale from center
      const cw = layer.canvas.width * layer.scale;
      const ch = layer.canvas.height * layer.scale;
      const dx = layer.x + (layer.canvas.width - cw) / 2;
      const dy = layer.y + (layer.canvas.height - ch) / 2;
      mainCtx.drawImage(layer.canvas, dx, dy, cw, ch);
      mainCtx.restore();
    }
  }
}
