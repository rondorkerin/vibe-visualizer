require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const app = express();
const PORT = process.env.PORT || 4500;
const LIBRARY_DIR = path.join(__dirname, 'library');
const MANIFEST_PATH = path.join(LIBRARY_DIR, 'manifest.json');
const VISUALS_DIR = path.join(__dirname, 'public', 'visuals');

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function buildClaudePrompt(userPrompt, filename) {
  return `Create a new audio-reactive visual file at public/visuals/${filename}

The file must follow the EXACT same format as the other visual files in public/visuals/ (like waveform.js, spectrum-bars.js, etc). Look at those files for reference.

The format is:
export default {
  name: 'Visual Name',
  knobs: [
    { name: 'paramName', type: 'slider', min: 0, max: 1, default: 0.5, label: 'Param Label' },
    { name: 'colorParam', type: 'color', default: '#ff00ff', label: 'Color' },
    { name: 'toggle', type: 'toggle', default: true, label: 'Enable X' },
    { name: 'mode', type: 'select', options: ['a','b','c'], default: 'a', label: 'Mode' }
  ],
  code: \`({
    setup(ctx, canvas, params) { },
    draw(ctx, canvas, audioData, params, time) { }
  })\`,
};

audioData has: { fft (Float32Array 0-1), waveform (Float32Array -1 to 1), bass (0-1), mid (0-1), treble (0-1), energy (0-1), beat (boolean), bpm (number), binCount (number) }

params contains current knob values keyed by knob name.

Rules:
- Use ctx (CanvasRenderingContext2D) for all drawing
- canvas.width and canvas.height for dimensions
- Make visuals HIGHLY reactive to audioData - use bass, mid, treble, beat, energy, fft, waveform
- Use time (seconds) for animation
- Make it visually stunning, creative, and reactive
- The code template string must be valid JS that can be eval'd

The user wants: "${userPrompt}"

Create ONLY the file public/visuals/${filename} - do not modify any other files.`;
}

// Claude CLI - have it write a visual file into the codebase
app.post('/api/generate', async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) return res.status(400).json({ error: 'prompt required' });

  const slug = prompt.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const filename = `${slug}-${Date.now().toString(36)}.js`;
  const filePath = path.join(VISUALS_DIR, filename);

  const claudePrompt = buildClaudePrompt(prompt, filename);

  try {
    // Run claude CLI and let it write the file directly
    const claudeOutput = await new Promise((resolve, reject) => {
      // Strip ANTHROPIC_API_KEY so claude CLI uses the Claude Code subscription
      const env = { ...process.env };
      delete env.ANTHROPIC_API_KEY;
      const proc = spawn('claude', ['--dangerously-skip-permissions', '-p'], {
        cwd: path.join(__dirname),
        timeout: 120000,
        env,
      });
      let stdout = '';
      let stderr = '';
      proc.stdout.on('data', (d) => { stdout += d; });
      proc.stderr.on('data', (d) => { stderr += d; });
      proc.on('close', (code) => {
        if (code !== 0) {
          console.error('claude stdout:', stdout);
          console.error('claude stderr:', stderr);
          return reject(new Error(stdout || stderr || `claude exited with code ${code}`));
        }
        resolve(stdout);
      });
      proc.on('error', reject);
      proc.stdin.write(claudePrompt);
      proc.stdin.end();
    });
    console.log('Claude finished. Output:', claudeOutput.slice(0, 200));

    // Read back the file claude created
    if (!fs.existsSync(filePath)) {
      // Check if claude named it slightly differently
      const files = fs.readdirSync(VISUALS_DIR).filter(f => f.includes(slug));
      if (files.length > 0) {
        const actual = path.join(VISUALS_DIR, files[files.length - 1]);
        const content = fs.readFileSync(actual, 'utf8');
        const parsed = parseVisualFile(content);
        parsed._filename = files[files.length - 1];
        return res.json(parsed);
      }
      throw new Error('Claude did not create the visual file');
    }

    const content = fs.readFileSync(filePath, 'utf8');
    const parsed = parseVisualFile(content);
    parsed._filename = filename;
    res.json(parsed);
  } catch (err) {
    console.error('Claude CLI error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Parse a visual .js file to extract name, knobs, code
function parseVisualFile(content) {
  try {
    // Use a Function to evaluate the module's default export
    // Strip "export default" and trailing semicolons to get the object
    const objStr = content.replace(/^export\s+default\s+/, '').replace(/;\s*$/, '');
    const obj = new Function(`return ${objStr}`)();
    return {
      name: obj.name || 'Generated',
      knobs: obj.knobs || [],
      code: obj.code || '',
    };
  } catch (e) {
    console.error('Failed to parse visual file:', e);
    throw new Error('Generated file could not be parsed');
  }
}

// List generated visuals (non-builtin files in visuals dir)
const BUILTIN_VISUALS = ['waveform.js', 'spectrum-bars.js', 'particle-field.js', 'tunnel.js', 'fractal-pulse.js'];

app.get('/api/generated-visuals', (req, res) => {
  try {
    const files = fs.readdirSync(VISUALS_DIR).filter(f => f.endsWith('.js') && !BUILTIN_VISUALS.includes(f));
    const visuals = [];
    for (const file of files) {
      try {
        const content = fs.readFileSync(path.join(VISUALS_DIR, file), 'utf8');
        const parsed = parseVisualFile(content);
        parsed._filename = file;
        parsed.id = file;
        visuals.push(parsed);
      } catch {}
    }
    res.json(visuals);
  } catch {
    res.json([]);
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

// Delete a generated visual file
app.delete('/api/generated-visuals/:filename', (req, res) => {
  const filePath = path.join(VISUALS_DIR, req.params.filename);
  if (BUILTIN_VISUALS.includes(req.params.filename)) {
    return res.status(400).json({ error: 'Cannot delete builtin visual' });
  }
  try {
    fs.unlinkSync(filePath);
    res.json({ ok: true });
  } catch {
    res.status(404).json({ error: 'File not found' });
  }
});

app.listen(PORT, () => {
  console.log(`Vibe Visuals running at http://localhost:${PORT}`);
});
