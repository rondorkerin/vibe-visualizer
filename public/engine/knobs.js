export class KnobManager {
  constructor(container) {
    this.container = container;
    this.values = {};
    this._defs = [];
  }

  setKnobs(knobDefs, onChange) {
    this._defs = knobDefs || [];
    this.container.innerHTML = '';
    this.values = {};

    for (const knob of this._defs) {
      this.values[knob.name] = knob.default !== undefined ? knob.default : 0;
      const group = document.createElement('div');
      group.className = 'knob-group';

      const label = document.createElement('div');
      label.className = 'knob-label';
      label.textContent = knob.label || knob.name;
      group.appendChild(label);

      if (knob.type === 'slider') {
        const input = document.createElement('input');
        input.type = 'range';
        input.min = knob.min ?? 0;
        input.max = knob.max ?? 1;
        input.step = knob.step ?? ((knob.max ?? 1) - (knob.min ?? 0)) / 100;
        input.value = knob.default ?? 0.5;
        const valSpan = document.createElement('div');
        valSpan.className = 'knob-value';
        valSpan.textContent = Number(input.value).toFixed(2);
        input.addEventListener('input', () => {
          this.values[knob.name] = parseFloat(input.value);
          valSpan.textContent = Number(input.value).toFixed(2);
          if (onChange) onChange(this.values);
        });
        group.appendChild(input);
        group.appendChild(valSpan);
      } else if (knob.type === 'color') {
        const input = document.createElement('input');
        input.type = 'color';
        input.value = knob.default || '#ffffff';
        input.addEventListener('input', () => {
          this.values[knob.name] = input.value;
          if (onChange) onChange(this.values);
        });
        group.appendChild(input);
      } else if (knob.type === 'toggle') {
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = knob.default ?? false;
        this.values[knob.name] = input.checked;
        input.addEventListener('change', () => {
          this.values[knob.name] = input.checked;
          if (onChange) onChange(this.values);
        });
        group.appendChild(input);
      } else if (knob.type === 'select') {
        const sel = document.createElement('select');
        for (const opt of (knob.options || [])) {
          const o = document.createElement('option');
          o.value = opt;
          o.textContent = opt;
          sel.appendChild(o);
        }
        sel.value = knob.default || '';
        sel.addEventListener('change', () => {
          this.values[knob.name] = sel.value;
          if (onChange) onChange(this.values);
        });
        group.appendChild(sel);
      }

      this.container.appendChild(group);
    }
  }

  getValues() {
    return { ...this.values };
  }
}
