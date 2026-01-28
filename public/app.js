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
const contextMenu = document.getElementById('context-menu');
const remixOverlay = document.getElementById('remix-overlay');
const remixName = document.getElementById('remix-name');
const remixPrompt = document.getElementById('remix-prompt');
const remixStatus = document.getElementById('remix-status');
const remixGenerate = document.getElementById('remix-generate');
const remixCancel = document.getElementById('remix-cancel');

// Engine
const audio = new AudioAnalyzer();
const mixer = new LayerMixer(canvas);
const knobs = new KnobManager(knobsContainer);

let selectedLayerId = null;
let contextLayerId = null; // layer targeted by right-click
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
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    stream.getVideoTracks().forEach(t => t.stop());
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      await audio.connectStream(micStream);
      audioStatus.textContent = 'Mic audio';
    } else {
      await audio.connectStream(new MediaStream(audioTracks));
      audioStatus.textContent = 'System audio';
    }
  } catch (e) {
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      await audio.connectStream(micStream);
      audioStatus.textContent = 'Mic audio';
    } catch (e2) {
      audioStatus.textContent = 'Audio failed';
    }
  }
});

// ── Prompt bar ──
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
    remixOverlay.classList.remove('open');
    contextMenu.classList.remove('open');
    if (document.getElementById('cmd-overlay')) document.getElementById('cmd-overlay').classList.remove('open');
  }
});

async function generateVisual(prompt) {
  const resp = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });
  if (!resp.ok) {
    const err = await resp.json();
    throw new Error(err.error || 'Generation failed');
  }
  return resp.json();
}

promptInput.addEventListener('keydown', async (e) => {
  if (e.key !== 'Enter' || !promptInput.value.trim()) return;
  const prompt = promptInput.value.trim();
  promptInput.disabled = true;
  promptStatus.textContent = 'Generating visual...';
  try {
    const data = await generateVisual(prompt);
    const layer = mixer.addLayer(data.name || 'Generated', data.code, data.knobs, prompt);
    selectLayer(layer.id);
    renderLayerStack();
    promptOverlay.classList.remove('open');
    promptStatus.textContent = '';
    loadLibrary();
  } catch (err) {
    promptStatus.textContent = 'Error: ' + err.message;
  }
  promptInput.disabled = false;
});

// ── Layer stack UI ──
function renderLayerStack() {
  layerStack.innerHTML = '';
  for (let i = 0; i < mixer.layers.length; i++) {
    const layer = mixer.layers[i];
    const card = document.createElement('div');
    card.className = 'layer-card' + (layer.id === selectedLayerId ? ' selected' : '') + (!layer.visible ? ' hidden-layer' : '');
    card.innerHTML = `
      <div class="layer-card-header">
        <button class="layer-vis-btn ${layer.visible ? '' : 'off'}" data-id="${layer.id}" title="Toggle visibility">${layer.visible ? '&#9673;' : '&#9675;'}</button>
        <span class="layer-card-name">${layer.name}</span>
        <span style="font-size:9px;color:var(--dim);margin-left:auto">${i + 1}</span>
        <button class="layer-card-remove" data-id="${layer.id}">&times;</button>
      </div>
      <div class="layer-controls">
        <select data-id="${layer.id}" class="blend-select">
          ${BLEND_MODES.map(m => `<option value="${m}" ${m === layer.blendMode ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
        <input type="range" min="0" max="1" step="0.01" value="${layer.opacity}" data-id="${layer.id}" class="opacity-slider">
        <span style="font-size:9px;color:var(--dim)">${Math.round(layer.scale * 100)}%</span>
        <button class="layer-card-reset" data-id="${layer.id}" title="Reset position/scale" style="background:none;border:none;color:var(--dim);cursor:pointer;font-size:11px;padding:0 2px;">R</button>
      </div>
    `;
    // Left click to select
    card.addEventListener('click', (e) => {
      if (e.target.closest('.layer-card-remove') || e.target.closest('.layer-card-reset') || e.target.closest('.layer-vis-btn') || e.target.closest('select') || e.target.closest('input')) return;
      selectLayer(layer.id);
    });
    // Right click for context menu
    card.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showContextMenu(e.clientX, e.clientY, layer.id);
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
  layerStack.querySelectorAll('.layer-vis-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const layer = mixer.layers.find(l => l.id === btn.dataset.id);
      if (layer) layer.visible = !layer.visible;
      renderLayerStack();
    });
  });
  layerStack.querySelectorAll('.layer-card-reset').forEach(btn => {
    btn.addEventListener('click', () => {
      const layer = mixer.layers.find(l => l.id === btn.dataset.id);
      if (layer) { layer.x = 0; layer.y = 0; layer.scale = 1; }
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
    for (const k of layer.knobDefs) {
      if (layer.params[k.name] !== undefined) knobs.values[k.name] = layer.params[k.name];
    }
    rightPanel.classList.add('open');
  } else {
    rightPanel.classList.remove('open');
  }
  renderLayerStack();
}

// ── Context menu ──
function showContextMenu(x, y, layerId) {
  contextLayerId = layerId;
  contextMenu.style.left = x + 'px';
  contextMenu.style.top = y + 'px';
  contextMenu.classList.add('open');
}

document.addEventListener('click', () => { contextMenu.classList.remove('open'); });

document.getElementById('ctx-toggle').addEventListener('click', () => {
  const layer = mixer.layers.find(l => l.id === contextLayerId);
  if (layer) layer.visible = !layer.visible;
  renderLayerStack();
});

document.getElementById('ctx-remove').addEventListener('click', () => {
  mixer.removeLayer(contextLayerId);
  if (selectedLayerId === contextLayerId) {
    selectedLayerId = null;
    rightPanel.classList.remove('open');
  }
  renderLayerStack();
});

document.getElementById('ctx-duplicate').addEventListener('click', () => {
  const src = mixer.layers.find(l => l.id === contextLayerId);
  if (!src) return;
  const layer = mixer.addLayer(src.name + ' copy', src.code, src.knobDefs, src.prompt);
  layer.params = { ...src.params };
  layer.blendMode = src.blendMode;
  layer.opacity = src.opacity;
  selectLayer(layer.id);
  renderLayerStack();
});

document.getElementById('ctx-rename').addEventListener('click', () => {
  const layer = mixer.layers.find(l => l.id === contextLayerId);
  if (!layer) return;
  const name = window.prompt('Rename layer:', layer.name);
  if (name && name.trim()) {
    layer.name = name.trim();
    renderLayerStack();
  }
});

// ── Remix: right-click → new visual from editable prompt ──
document.getElementById('ctx-remix').addEventListener('click', () => {
  const src = mixer.layers.find(l => l.id === contextLayerId);
  if (!src) return;
  remixName.value = src.name;
  remixPrompt.value = src.prompt || '';
  remixStatus.textContent = '';
  remixOverlay.classList.add('open');
  remixPrompt.focus();
  remixPrompt.select();
});

remixCancel.addEventListener('click', () => {
  remixOverlay.classList.remove('open');
});

remixGenerate.addEventListener('click', async () => {
  const name = remixName.value.trim();
  const prompt = remixPrompt.value.trim();
  if (!prompt) { remixStatus.textContent = 'Enter a prompt'; return; }
  remixGenerate.disabled = true;
  remixStatus.textContent = 'Generating visual...';
  try {
    const data = await generateVisual(prompt);
    const layer = mixer.addLayer(name || data.name || 'Remixed', data.code, data.knobs, prompt);
    selectLayer(layer.id);
    renderLayerStack();
    remixOverlay.classList.remove('open');
    loadLibrary();
  } catch (err) {
    remixStatus.textContent = 'Error: ' + err.message;
  }
  remixGenerate.disabled = false;
});

// ── Add layer from builtins ──
addLayerBtn.addEventListener('click', () => {
  const builtinIndex = mixer.layers.filter(l => BUILTINS.some(b => b.name === l.name)).length % BUILTINS.length;
  const vis = BUILTINS[builtinIndex];
  const layer = mixer.addLayer(vis.name, vis.code, vis.knobs, '');
  selectLayer(layer.id);
  renderLayerStack();
});

// ── Library ──
libraryBtn.addEventListener('click', () => {
  libraryPanel.classList.toggle('open');
  if (libraryPanel.classList.contains('open')) loadLibrary();
});

async function loadLibrary() {
  try {
    const resp = await fetch('/api/generated-visuals');
    const generated = await resp.json();
    const resp2 = await fetch('/api/library');
    const saved = await resp2.json();
    library = [...generated, ...saved];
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
      const id = btn.dataset.id;
      if (id.endsWith('.js')) {
        await fetch('/api/generated-visuals/' + id, { method: 'DELETE' });
      } else {
        await fetch('/api/library/' + id, { method: 'DELETE' });
      }
      loadLibrary();
    });
  });
}

librarySearch.addEventListener('input', () => {
  renderLibrary(librarySearch.value.toLowerCase());
});

// ── Command Menu (` to open) ──
const cmdOverlay = document.getElementById('cmd-overlay');
const cmdSearch = document.getElementById('cmd-search');
const cmdListEl = document.getElementById('cmd-list');

const COMMANDS = [
  { label: 'Generate Visual', key: 'Cmd+K', action: () => { promptOverlay.classList.add('open'); promptInput.value = ''; promptInput.focus(); } },
  { label: 'Toggle Library', key: 'L', action: () => { libraryPanel.classList.toggle('open'); if (libraryPanel.classList.contains('open')) loadLibrary(); } },
  { label: 'Add Builtin Layer', key: '+', action: () => addLayerBtn.click() },
  { label: 'Toggle Selected Visibility', key: 'V', action: () => { const l = mixer.layers.find(l => l.id === selectedLayerId); if (l) { l.visible = !l.visible; renderLayerStack(); } } },
  { label: 'Expand Selected (scale up)', key: ']', action: () => { const l = mixer.layers.find(l => l.id === selectedLayerId); if (l) { l.scale = Math.min(5, l.scale + 0.2); renderLayerStack(); } } },
  { label: 'Contract Selected (scale down)', key: '[', action: () => { const l = mixer.layers.find(l => l.id === selectedLayerId); if (l) { l.scale = Math.max(0.1, l.scale - 0.2); renderLayerStack(); } } },
  { label: 'Reset Selected Transform', key: '0', action: () => { const l = mixer.layers.find(l => l.id === selectedLayerId); if (l) { l.x = 0; l.y = 0; l.scale = 1; renderLayerStack(); } } },
  { label: 'Rename Selected', action: () => { const l = mixer.layers.find(l => l.id === selectedLayerId); if (l) { const n = window.prompt('Rename:', l.name); if (n && n.trim()) { l.name = n.trim(); renderLayerStack(); } } } },
  { label: 'Remix Selected (new from prompt)', action: () => { const l = mixer.layers.find(l => l.id === selectedLayerId); if (l) { remixName.value = l.name; remixPrompt.value = l.prompt || ''; remixStatus.textContent = ''; remixOverlay.classList.add('open'); remixPrompt.focus(); remixPrompt.select(); } } },
  { label: 'Duplicate Selected', action: () => { const src = mixer.layers.find(l => l.id === selectedLayerId); if (src) { const l = mixer.addLayer(src.name + ' copy', src.code, src.knobDefs, src.prompt); l.params = { ...src.params }; l.blendMode = src.blendMode; l.opacity = src.opacity; selectLayer(l.id); renderLayerStack(); } } },
  { label: 'Remove Selected', action: () => { if (selectedLayerId) { mixer.removeLayer(selectedLayerId); selectedLayerId = null; rightPanel.classList.remove('open'); renderLayerStack(); } } },
  { label: 'Select Next Layer', key: 'Tab', action: () => { if (!mixer.layers.length) return; const idx = mixer.layers.findIndex(l => l.id === selectedLayerId); selectLayer(mixer.layers[(idx + 1) % mixer.layers.length].id); } },
  { label: 'Toggle Knobs Panel', key: 'P', action: () => rightPanel.classList.toggle('open') },
];

let cmdActiveIdx = 0;
let cmdFiltered = [...COMMANDS];

function renderCmdList() {
  cmdListEl.innerHTML = '';
  cmdFiltered.forEach((cmd, i) => {
    const el = document.createElement('div');
    el.className = 'cmd-item' + (i === cmdActiveIdx ? ' active' : '');
    el.innerHTML = `<span class="cmd-item-label">${cmd.label}</span>${cmd.key ? `<span class="cmd-item-key">${cmd.key}</span>` : ''}`;
    el.addEventListener('click', () => { runCmd(cmd); });
    el.addEventListener('mouseenter', () => { cmdActiveIdx = i; renderCmdList(); });
    cmdListEl.appendChild(el);
  });
}

function openCmdMenu() {
  cmdSearch.value = '';
  cmdActiveIdx = 0;
  cmdFiltered = [...COMMANDS];
  renderCmdList();
  cmdOverlay.classList.add('open');
  cmdSearch.focus();
}

function closeCmdMenu() {
  cmdOverlay.classList.remove('open');
}

function runCmd(cmd) {
  closeCmdMenu();
  cmd.action();
}

cmdSearch.addEventListener('input', () => {
  const q = cmdSearch.value.toLowerCase();
  cmdFiltered = COMMANDS.filter(c => c.label.toLowerCase().includes(q));
  cmdActiveIdx = 0;
  renderCmdList();
});

cmdSearch.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); cmdActiveIdx = (cmdActiveIdx + 1) % cmdFiltered.length; renderCmdList(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); cmdActiveIdx = (cmdActiveIdx - 1 + cmdFiltered.length) % cmdFiltered.length; renderCmdList(); }
  else if (e.key === 'Enter') { e.preventDefault(); if (cmdFiltered[cmdActiveIdx]) runCmd(cmdFiltered[cmdActiveIdx]); }
  else if (e.key === 'Escape') { closeCmdMenu(); }
});

cmdOverlay.addEventListener('click', (e) => { if (e.target === cmdOverlay) closeCmdMenu(); });

// ` key and keyboard shortcuts
document.addEventListener('keydown', (e) => {
  // Don't fire shortcuts if typing in an input
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

  if (e.key === '`') { e.preventDefault(); openCmdMenu(); return; }
  if (e.key === 'v' || e.key === 'V') { const l = mixer.layers.find(l => l.id === selectedLayerId); if (l) { l.visible = !l.visible; renderLayerStack(); } }
  if (e.key === ']') { const l = mixer.layers.find(l => l.id === selectedLayerId); if (l) { l.scale = Math.min(5, l.scale + 0.2); renderLayerStack(); } }
  if (e.key === '[') { const l = mixer.layers.find(l => l.id === selectedLayerId); if (l) { l.scale = Math.max(0.1, l.scale - 0.2); renderLayerStack(); } }
  if (e.key === '0') { const l = mixer.layers.find(l => l.id === selectedLayerId); if (l) { l.x = 0; l.y = 0; l.scale = 1; renderLayerStack(); } }
  if (e.key === 'Tab') { e.preventDefault(); if (mixer.layers.length) { const idx = mixer.layers.findIndex(l => l.id === selectedLayerId); selectLayer(mixer.layers[(idx + 1) % mixer.layers.length].id); } }
});

// ── Drag to move / scroll to resize ──
let dragging = false;
let dragStartX = 0, dragStartY = 0;
let layerStartX = 0, layerStartY = 0;

canvas.addEventListener('mousedown', (e) => {
  if (!selectedLayerId) return;
  dragging = true;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  const layer = mixer.layers.find(l => l.id === selectedLayerId);
  if (layer) { layerStartX = layer.x; layerStartY = layer.y; }
});

window.addEventListener('mousemove', (e) => {
  if (!dragging || !selectedLayerId) return;
  const layer = mixer.layers.find(l => l.id === selectedLayerId);
  if (!layer) return;
  layer.x = layerStartX + (e.clientX - dragStartX);
  layer.y = layerStartY + (e.clientY - dragStartY);
});

window.addEventListener('mouseup', () => { dragging = false; });

canvas.addEventListener('wheel', (e) => {
  if (!selectedLayerId) return;
  e.preventDefault();
  const layer = mixer.layers.find(l => l.id === selectedLayerId);
  if (!layer) return;
  const delta = e.deltaY > 0 ? -0.05 : 0.05;
  layer.scale = Math.max(0.1, Math.min(5, layer.scale + delta));
}, { passive: false });

canvas.addEventListener('dblclick', () => {
  if (!selectedLayerId) return;
  const layer = mixer.layers.find(l => l.id === selectedLayerId);
  if (layer) { layer.x = 0; layer.y = 0; layer.scale = 1; }
});

// ── Render loop ──
let startTime = performance.now();

function frame() {
  if (!running) return;
  const time = (performance.now() - startTime) / 1000;
  const audioData = audio.update();
  bpmDisplay.textContent = audioData.bpm ? audioData.bpm + ' BPM' : '-- BPM';
  mixer.draw(audioData, time);
  requestAnimationFrame(frame);
}

// Init: add default visual
const defaultVisual = BUILTINS[0];
const layer = mixer.addLayer(defaultVisual.name, defaultVisual.code, defaultVisual.knobs, '');
selectLayer(layer.id);
renderLayerStack();
loadLibrary();
requestAnimationFrame(frame);
