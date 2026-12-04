/* Scenario exchange helpers for Cognitive-geometry/index.html.
 * Load this classic script after the app's inline script so it can access
 * scenarios, customScenarios, selectedScenarioName, and filterScenarios.
 */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const allowedCategories = new Set(['Stress', 'Growth', 'Social', 'Learning', 'Trauma', 'Opportunity']);

  function downloadScenarioFile(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function packageScenarios(entries) {
    return {
      version: '1.0',
      application: 'Response Space Explorer',
      exported: new Date().toISOString(),
      scenarioCount: Object.keys(entries).length,
      scenarios: entries
    };
  }

  function exportAllScenarios() {
    downloadScenarioFile(packageScenarios(customScenarios), 'scenario-library.json');
  }

  function exportSelectedScenario() {
    const name = selectedScenarioName || '';
    const scenario = customScenarios[name] || scenarios[name];
    if (!name || !scenario) {
      alert('Select a scenario to export.');
      return;
    }
    downloadScenarioFile(packageScenarios({ [name]: scenario }), `${name.replace(/[^\w.-]+/g, '_')}.json`);
  }

  function validateAndNormalizeScenario(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Each scenario must be an object.');
    }
    for (const key of ['time', 'identity', 'knowledge', 'emotion']) {
      if (!(key in value) || !Number.isFinite(Number(value[key]))) {
        throw new Error(`Scenario is missing a valid ${key} value.`);
      }
    }
    const now = new Date().toISOString();
    const category = allowedCategories.has(value.category) ? value.category : 'Stress';
    return {
      description: typeof value.description === 'string' ? value.description : '',
      category,
      author: typeof value.author === 'string' ? value.author : 'Imported',
      created: typeof value.created === 'string' ? value.created : now,
      modified: typeof value.modified === 'string' ? value.modified : now,
      time: Number(value.time),
      identity: Number(value.identity),
      knowledge: Number(value.knowledge),
      emotion: Number(value.emotion)
    };
  }

  function readScenarioFile(mode) {
    const input = $('scenarioFileInput');
    input.value = '';
    input.onchange = event => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          if (!data || !data.scenarios || typeof data.scenarios !== 'object' || Array.isArray(data.scenarios)) {
            throw new Error('Invalid scenario-library format.');
          }
          const entries = Object.entries(data.scenarios);
          if (!entries.length) throw new Error('The file contains no scenarios.');
          const normalized = {};
          for (const [name, scenario] of entries) {
            if (typeof name !== 'string' || !name.trim()) throw new Error('Scenario names cannot be empty.');
            normalized[name.trim()] = validateAndNormalizeScenario(scenario);
          }
          const action = mode === 'merge' ? 'Merge' : 'Import';
          if (!confirm(`${action} ${Object.keys(normalized).length} scenarios?`)) return;
          if (mode === 'replace') {
            customScenarios = normalized;
          } else {
            for (const [name, scenario] of Object.entries(normalized)) {
              let target = name;
              let suffix = 1;
              while (Object.prototype.hasOwnProperty.call(customScenarios, target) || Object.prototype.hasOwnProperty.call(scenarios, target)) {
                target = `${name}_${suffix++}`;
              }
              customScenarios[target] = scenario;
            }
          }
          localStorage.setItem('customScenarios', JSON.stringify(customScenarios));
          filterScenarios();
          alert(mode === 'merge' ? 'Scenario library merged.' : 'Scenario library imported.');
        } catch (error) {
          alert(`Scenario import failed: ${error.message}`);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  function importScenarioLibrary() {
    readScenarioFile('replace');
  }

  function mergeScenarioLibrary() {
    readScenarioFile('merge');
  }

  function addScenarioExchangeUI() {
    const library = $('scenarioLibrary');
    if (!library || $('scenarioExchange')) return;
    const panel = document.createElement('div');
    panel.id = 'scenarioExchange';
    panel.innerHTML = '<hr><h3>Scenario Exchange</h3><div class="actions"><button type="button" data-exchange="all">Export All</button><button type="button" data-exchange="selected">Export Selected</button><button type="button" data-exchange="import">Import</button><button type="button" data-exchange="merge">Merge</button></div><input id="scenarioFileInput" type="file" accept=".json,application/json" hidden>';
    panel.addEventListener('click', event => {
      const action = event.target.closest('button')?.dataset.exchange;
      if (action === 'all') exportAllScenarios();
      if (action === 'selected') exportSelectedScenario();
      if (action === 'import') importScenarioLibrary();
      if (action === 'merge') mergeScenarioLibrary();
    });
    library.before(panel);
  }

  Object.assign(window, { exportAllScenarios, exportSelectedScenario, importScenarioLibrary, mergeScenarioLibrary });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addScenarioExchangeUI, { once: true });
  else addScenarioExchangeUI();
})();
