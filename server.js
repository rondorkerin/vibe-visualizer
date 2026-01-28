const express = require('express');
const fs = require('fs');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');

const app = express();
const PORT = process.env.PORT || 3000;
const LIBRARY_DIR = path.join(__dirname, 'library');
const MANIFEST_PATH = path.join(LIBRARY_DIR, 'manifest.json');

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Claude API proxy
app.post('/api/generate', async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) return res.status(400).json({ error: 'prompt required' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'ANTHROPIC_API_KEY not set' });

  const client = new Anthropic();

  const systemPrompt = `You are a visual code generator for an audio-reactive canvas engine.

You MUST return ONLY a JSON object with these fields (no markdown, no code fences):
{
  "name": "Short Visual Name",
  "knobs": [
    { "name": "paramName", "type": "slider", "min": 0, "max": 1, "default": 0.5, "label": "Param Label" },
    { "name": "colorParam", "type": "color", "default": "#ff00ff", "label": "Color" },
    { "name": "toggle", "type": "toggle", "default": true, "label": "Enable X" },
    { "name": "mode", "type": "select", "options": ["a","b","c"], "default": "a", "label": "Mode" }
  ],
  "code": "the full JS code as a string (escaped)"
}

The "code" field must be a string containing a JS object with:
- setup(ctx, canvas, params) - called once on init
- draw(ctx, canvas, audioData, params, time) - called every frame

audioData has: { fft: Float32Array (0-1 normalized), waveform: Float32Array (-1 to 1), bass: 0-1, mid: 0-1, treble: 0-1, energy: 0-1, beat: boolean, bpm: number, binCount: number }

params contains current knob values keyed by knob name.

The code string should look like:
"({ setup(ctx, canvas, params) { /* ... */ }, draw(ctx, canvas, audioData, params, time) { /* ... */ } })"

Important rules:
- Use ctx (CanvasRenderingContext2D) for all drawing
- canvas.width and canvas.height for dimensions
- Clear or don't clear based on desired effect
- Make visuals reactive to audioData - use bass, mid, treble, beat, energy, fft, waveform
- Use time (seconds) for animation
- Make it visually stunning, creative, and reactive
- Keep code reasonably sized
- The code must be valid JS that can be eval'd`;

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [{ role: 'user', content: `Generate an audio-reactive visual for: "${prompt}"` }],
      system: systemPrompt,
    });

    const text = message.content[0].text;
    // Try to parse the JSON response
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      // Try extracting JSON from possible markdown wrapping
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        parsed = JSON.parse(match[0]);
      } else {
        throw new Error('Failed to parse Claude response as JSON');
      }
    }

    res.json(parsed);
  } catch (err) {
    console.error('Claude API error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Library CRUD
function readManifest() {
  try {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  } catch {
    return [];
  }
}

function writeManifest(data) {
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(data, null, 2));
}

app.get('/api/library', (req, res) => {
  res.json(readManifest());
});

app.post('/api/library', (req, res) => {
  const { name, prompt, code, knobs, tags } = req.body;
  if (!name || !code) return res.status(400).json({ error: 'name and code required' });

  const manifest = readManifest();
  const entry = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name,
    prompt: prompt || '',
    code,
    knobs: knobs || [],
    tags: tags || [],
    createdAt: new Date().toISOString(),
  };
  manifest.push(entry);
  writeManifest(manifest);
  res.json(entry);
});

app.delete('/api/library/:id', (req, res) => {
  let manifest = readManifest();
  manifest = manifest.filter(v => v.id !== req.params.id);
  writeManifest(manifest);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Vibe Visuals running at http://localhost:${PORT}`);
});
