export class VisualRunner {
  constructor() {
    this.visual = null; // { setup, draw }
    this.initialized = false;
  }

  load(codeString) {
    this.initialized = false;
    try {
      // Evaluate the code string to get the visual object
      const fn = new Function(`return ${codeString}`);
      this.visual = fn();
      return true;
    } catch (e) {
      console.error('Failed to load visual:', e);
      this.visual = null;
      return false;
    }
  }

  setup(ctx, canvas, params) {
    if (!this.visual || !this.visual.setup) return;
    try {
      this.visual.setup(ctx, canvas, params);
    } catch (e) {
      console.error('Visual setup error:', e);
    }
    this.initialized = true;
  }

  draw(ctx, canvas, audioData, params, time) {
    if (!this.visual || !this.visual.draw) return;
    if (!this.initialized) this.setup(ctx, canvas, params);
    try {
      this.visual.draw(ctx, canvas, audioData, params, time);
    } catch (e) {
      // Silently ignore frame errors to avoid console spam
    }
  }
}
