export class AudioAnalyzer {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.source = null;
    this.fftSize = 1024;
    this.fftData = null;
    this.timeDomain = null;
    this.audioData = {
      fft: new Float32Array(0),
      waveform: new Float32Array(0),
      bass: 0, mid: 0, treble: 0, energy: 0,
      beat: false, bpm: 0, binCount: 0,
    };
    // Beat detection state
    this._beatHistory = [];
    this._lastBeatTime = 0;
    this._energyHistory = [];
    this._bpmIntervals = [];
  }

  async connectStream(stream) {
    this.ctx = new AudioContext();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = this.fftSize;
    this.analyser.smoothingTimeConstant = 0.8;

    this.source = this.ctx.createMediaStreamSource(stream);
    this.source.connect(this.analyser);

    const bins = this.analyser.frequencyBinCount;
    this.fftData = new Uint8Array(bins);
    this.timeDomain = new Uint8Array(bins);
    this.audioData.binCount = bins;
    this.audioData.fft = new Float32Array(bins);
    this.audioData.waveform = new Float32Array(bins);
  }

  update() {
    if (!this.analyser) return this.audioData;

    this.analyser.getByteFrequencyData(this.fftData);
    this.analyser.getByteTimeDomainData(this.timeDomain);

    const bins = this.fftData.length;
    const fft = this.audioData.fft;
    const wave = this.audioData.waveform;

    // Normalize FFT to 0-1 and waveform to -1..1
    for (let i = 0; i < bins; i++) {
      fft[i] = this.fftData[i] / 255;
      wave[i] = (this.timeDomain[i] / 128) - 1;
    }

    // Frequency bands
    const bassEnd = Math.floor(bins * 0.1);
    const midEnd = Math.floor(bins * 0.4);
    let bass = 0, mid = 0, treble = 0;

    for (let i = 0; i < bassEnd; i++) bass += fft[i];
    for (let i = bassEnd; i < midEnd; i++) mid += fft[i];
    for (let i = midEnd; i < bins; i++) treble += fft[i];

    bass /= bassEnd || 1;
    mid /= (midEnd - bassEnd) || 1;
    treble /= (bins - midEnd) || 1;

    this.audioData.bass = bass;
    this.audioData.mid = mid;
    this.audioData.treble = treble;
    this.audioData.energy = (bass + mid + treble) / 3;

    // Beat detection (energy spike)
    const now = performance.now();
    this._energyHistory.push(bass);
    if (this._energyHistory.length > 60) this._energyHistory.shift();

    const avgEnergy = this._energyHistory.reduce((a, b) => a + b, 0) / this._energyHistory.length;
    const isBeat = bass > avgEnergy * 1.4 && bass > 0.15 && (now - this._lastBeatTime) > 200;

    if (isBeat) {
      if (this._lastBeatTime > 0) {
        this._bpmIntervals.push(now - this._lastBeatTime);
        if (this._bpmIntervals.length > 20) this._bpmIntervals.shift();
      }
      this._lastBeatTime = now;
    }
    this.audioData.beat = isBeat;

    // BPM estimate
    if (this._bpmIntervals.length > 4) {
      const avg = this._bpmIntervals.reduce((a, b) => a + b, 0) / this._bpmIntervals.length;
      this.audioData.bpm = Math.round(60000 / avg);
    }

    return this.audioData;
  }

  disconnect() {
    if (this.source) this.source.disconnect();
    if (this.ctx) this.ctx.close();
    this.analyser = null;
    this.source = null;
    this.ctx = null;
  }
}
