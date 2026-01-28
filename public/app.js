import { AudioAnalyzer } from './engine/audio-analyzer.js';
import { LayerMixer } from './engine/layer-mixer.js';
import { KnobManager } from './engine/knobs.js';

// Built-in visuals
import waveform from './visuals/waveform.js';
import spectrumBars from './visuals/spectrum-bars.js';
import particleField from './visuals/particle-field.js';
import tunnel from './visuals/tunnel.js';
import fractalPulse from './visuals/fractal-pulse.js';

const BUILTINS = [waveform, spectrumBars, particleField, tunnel, fractalPulse];
const BLEND_MODES = [
  'source-over', 'lighter', 'multiply', 'screen', 'overlay',
  'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference',
];

// DOM
const canvas = document.getElementById('main-canvas');
const audioBtn = document.getElementById('audio-btn');
const audioStatus = document.getElementById('audio-status');
const bpmDisplay = document.getElementById('bpm-display');
const promptOverlay = document.getElementById('prompt-overlay');
const promptInput = document.getElementById('prompt-input');
const promptStatus = document.getElementById('prompt-status');
const layerStack = document.getElementById('layer-stack');
const addLayerBtn = document.getElementById('add-layer-btn');
const rightPanel = document.getElementById('right-panel');
const knobsContainer = document.getElementById('knobs-container');
const libraryPanel = document.getElementById('library-panel');
const libraryBtn = document.getElementById('library-btn');
const librarySearch = document.getElementById('library-search');
const libraryList = document.getElementById('library-list');
const promptHint = document.getElementById('prompt-hint');

// Engine
const audio = new AudioAnalyzer();
const mixer = new LayerMixer(canvas);
const knobs = new KnobManager(knobsContainer);

let selectedLayerId = null;
let library = [];
let running = true;

// Resize
function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  mixer.resize(canvas.width, canvas.height);
}
window.addEventListener('resize', resize);
resize();

// Audio source
audioBtn.addEventListener('click', async () => {
  try {
    // Try display media (system audio)
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    // Stop video tracks, we only need audio
    stream.getVideoTracks().forEach(t => t.stop());
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      // Fallback to mic
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      await audio.connectStream(micStream);
      audioStatus.textContent = 'Mic audio';
    } else {
      const audioStream = new MediaStream(audioTracks);
      await audio.connectStream(audioStream);
      audioStatus.textContent = 'System audio';
    }
  } catch (e) {
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      await audio.connectStream(micStream);
      audioStatus.textContent = 'Mic audio';
    } catch (e2) {
      audioStatus.textContent = 'Audio failed';
      console.error(e2);
    }
  }
});

// Prompt bar
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault();
    promptOverlay.classList.toggle('open');
    if (promptOverlay.classList.contains('open')) {
      promptInput.value = '';
      promptStatus.textContent = '';
      promptInput.focus();
    }
  }
  if (e.key === 'Escape') {
    promptOverlay.classList.remove('open');
    libraryPanel.classList.remove('open');
  }
});

promptInput.addEventListener('keydown', async (e) => {
  if (e.key !== 'Enter' || !promptInput.value.trim()) return;
  const prompt = promptInput.value.trim();
  promptInput.disabled = true;
  promptStatus.textContent = 'Generating visual...';

  try {
    const resp = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    if (!resp.ok) {
      const err = await resp.json();
      throw new Error(err.error || 'Generation failed');
    }
    const data = await resp.json();
    // Add as layer
    const layer = mixer.addLayer(data.name || 'Generated', data.code, data.knobs, prompt);
    selectLayer(layer.id);
    renderLayerStack();
    promptOverlay.classList.remove('open');
    promptStatus.textContent = '';

    // Auto-save to library
    await saveToLibrary(data.name || 'Generated', prompt, data.code, data.knobs);
    loadLibrary();
  } catch (err) {
    promptStatus.textContent = 'Error: ' + err.message;
  }
  promptInput.disabled = false;
});

// Layer stack UI
function renderLayerStack() {
  layerStack.innerHTML = '';
  for (const layer of mixer.layers) {
    const card = document.createElement('div');
    card.className = 'layer-card' + (layer.id === selectedLayerId ? ' selected' : '');
    card.innerHTML = `
      <div class="layer-card-header">
        <span class="layer-card-name">${layer.name}</span>
        <button class="layer-card-remove" data-id="${layer.id}">&times;</button>
      </div>
      <div class="layer-controls">
        <select data-id="${layer.id}" class="blend-select">
          ${BLEND_MODES.map(m => `<option value="${m}" ${m === layer.blendMode ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
        <input type="range" min="0" max="1" step="0.01" value="${layer.opacity}" data-id="${layer.id}" class="opacity-slider">
      </div>
    `;
    card.addEventListener('click', (e) => {
      if (e.target.closest('.layer-card-remove') || e.target.closest('select') || e.target.closest('input')) return;
      selectLayer(layer.id);
    });
    layerStack.appendChild(card);
  }

  // Bind controls
  layerStack.querySelectorAll('.layer-card-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      mixer.removeLayer(btn.dataset.id);
      if (selectedLayerId === btn.dataset.id) {
        selectedLayerId = null;
        rightPanel.classList.remove('open');
      }
      renderLayerStack();
    });
  });
  layerStack.querySelectorAll('.blend-select').forEach(sel => {
    sel.addEventListener('change', () => {
      const layer = mixer.layers.find(l => l.id === sel.dataset.id);
      if (layer) layer.blendMode = sel.value;
    });
  });
  layerStack.querySelectorAll('.opacity-slider').forEach(sl => {
    sl.addEventListener('input', () => {
      const layer = mixer.layers.find(l => l.id === sl.dataset.id);
      if (layer) layer.opacity = parseFloat(sl.value);
    });
  });
}

function selectLayer(id) {
  selectedLayerId = id;
  const layer = mixer.layers.find(l => l.id === id);
  if (layer) {
    knobs.setKnobs(layer.knobDefs, (vals) => {
      layer.params = { ...layer.params, ...vals };
    });
    // Sync current values
    for (const k of layer.knobDefs) {
      if (layer.params[k.name] !== undefined) knobs.values[k.name] = layer.params[k.name];
    }
    rightPanel.classList.add('open');
  } else {
    rightPanel.classList.remove('open');
  }
  renderLayerStack();
}

// Add layer from builtins picker
addLayerBtn.addEventListener('click', () => {
  // Show a simple picker: cycle through builtins + library
  const allVisuals = [...BUILTINS.map(b => ({ ...b, source: 'builtin' })), ...library.map(l => ({ ...l, source: 'library' }))];
  if (allVisuals.length === 0) return;

  // Simple: add next builtin in round-robin
  const builtinIndex = mixer.layers.filter(l => BUILTINS.some(b => b.name === l.name)).length % BUILTINS.length;
  const vis = BUILTINS[builtinIndex];
  const layer = mixer.addLayer(vis.name, vis.code, vis.knobs, '');
  selectLayer(layer.id);
  renderLayerStack();
});

// Library
libraryBtn.addEventListener('click', () => {
  libraryPanel.classList.toggle('open');
  if (libraryPanel.classList.contains('open')) loadLibrary();
});

async function loadLibrary() {
  try {
    const resp = await fetch('/api/library');
    library = await resp.json();
  } catch { library = []; }
  renderLibrary();
}

function renderLibrary(filter = '') {
  libraryList.innerHTML = '';
  const filtered = filter ? library.filter(v => v.name.toLowerCase().includes(filter) || (v.prompt || '').toLowerCase().includes(filter)) : library;
  for (const vis of filtered) {
    const item = document.createElement('div');
    item.className = 'lib-item';
    item.innerHTML = `
      <div>
        <div class="lib-item-name">${vis.name}</div>
        <div class="lib-item-prompt">${vis.prompt || ''}</div>
      </div>
      <button class="lib-item-delete" data-id="${vis.id}">&times;</button>
    `;
    item.addEventListener('click', (e) => {
      if (e.target.closest('.lib-item-delete')) return;
      const layer = mixer.addLayer(vis.name, vis.code, vis.knobs || [], vis.prompt || '');
      selectLayer(layer.id);
      renderLayerStack();
    });
    libraryList.appendChild(item);
  }

  libraryList.querySelectorAll('.lib-item-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      await fetch('/api/library/' + btn.dataset.id, { method: 'DELETE' });
      loadLibrary();
    });
  });
}

librarySearch.addEventListener('input', () => {
  renderLibrary(librarySearch.value.toLowerCase());
});

async function saveToLibrary(name, prompt, code, knobDefs) {
  try {
    await fetch('/api/library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, prompt, code, knobs: knobDefs, tags: [] }),
    });
  } catch (e) { console.error('Save failed:', e); }
}

// Render loop
let startTime = performance.now();

function frame() {
  if (!running) return;
  const time = (performance.now() - startTime) / 1000;
  const audioData = audio.update();

  // Update BPM display
  bpmDisplay.textContent = audioData.bpm ? audioData.bpm + ' BPM' : '-- BPM';

  mixer.draw(audioData, time);
  requestAnimationFrame(frame);
}

// Add a default visual on start
const defaultVisual = BUILTINS[0];
const layer = mixer.addLayer(defaultVisual.name, defaultVisual.code, defaultVisual.knobs, '');
selectLayer(layer.id);
renderLayerStack();
loadLibrary();

requestAnimationFrame(frame);
