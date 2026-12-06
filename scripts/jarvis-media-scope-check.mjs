// SPDX-License-Identifier: Apache-2.0
// Static, experimental macOS media allowlist. No files are served or granted.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ALLOW = Object.freeze([
  '$APPDATA/data/images/*.png',
  '$APPDATA/data/images/*.jpg',
  '$APPDATA/data/images/*.webp',
  '$APPDATA/data/videos/*.webm',
  '$APPDATA/data/videos/*.mp4',
  '$APPDATA/data/videos/*.png',
  '$APPDATA/data/audios/*.wav',
]);

function exactKeys(value, expected) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).sort().join('\u0000') === [...expected].sort().join('\u0000');
}

function inspect(config) {
  if (!exactKeys(config, ['app']) || !exactKeys(config.app, ['security'])
    || !exactKeys(config.app.security, ['assetProtocol'])) return false;
  const a = config.app.security.assetProtocol;
  if (!exactKeys(a, ['enable', 'scope']) || a.enable !== true
    || !exactKeys(a.scope, ['requireLiteralLeadingDot', 'allow'])
    || a.scope.requireLiteralLeadingDot !== true || !Array.isArray(a.scope.allow)) return false;
  return a.scope.allow.length === ALLOW.length && new Set(a.scope.allow).size === ALLOW.length
    && ALLOW.every(pattern => a.scope.allow.includes(pattern));
}

function fixture(allow = [...ALLOW], leadingDot = true) {
  return { app: { security: { assetProtocol: { enable: true,
    scope: { requireLiteralLeadingDot: leadingDot, allow } } } } };
}

function selfTest() {
  const cases = [
    ['exact scope', fixture(), true],
    ['reordered scope', fixture([...ALLOW].reverse()), true],
    ['global wildcard', fixture(['**/*']), false],
    ['whole application directory', fixture(['$APPDATA/**/*']), false],
    ['home directory', fixture([...ALLOW, '$HOME/**/*']), false],
    ['credential-like data', fixture([...ALLOW, '$APPDATA/data/*.json']), false],
    ['script access', fixture([...ALLOW, '$APPDATA/data/images/*.js']), false],
    ['recursive media access', fixture([...ALLOW.slice(1), '$APPDATA/data/images/**/*.png']), false],
    ['hidden file access', fixture([...ALLOW], false), false],
    ['missing pattern', fixture(ALLOW.slice(1)), false],
    ['duplicate pattern', fixture([...ALLOW.slice(1), ALLOW[1]]), false],
    ['invalid pattern list', fixture(null), false],
    ['non-string pattern', fixture([...ALLOW.slice(1), 7]), false],
    ['unknown configuration field', { ...fixture(), identifier: 'other' }, false],
    ['unknown security field', { app: { security: { ...fixture().app.security, csp: null } } }, false],
    ['disabled protocol', { app: { security: { assetProtocol: { ...fixture().app.security.assetProtocol, enable: false } } } }, false],
    ['null config', null, false],
    ['missing config', {}, false],
  ];
  for (const [label, input, expected] of cases) assert.equal(inspect(input), expected, label);
  return cases.length;
}

try {
  if (process.argv.length === 3 && process.argv[2] === '--self-test') {
    console.log(JSON.stringify({ passed: selfTest(), runtimeApproval: false }));
  } else if (process.argv.length === 2) {
    const file = new URL('../src-tauri/tauri.jarvis-media-experiment.conf.json', import.meta.url);
    const ok = inspect(JSON.parse(readFileSync(file, 'utf8')));
    console.log(JSON.stringify({ status: ok ? 'EXPERIMENT_SCOPE_STATIC_PASS' : 'BLOCKED', runtimeApproval: false }));
    process.exitCode = ok ? 0 : 2;
  } else {
    throw new Error('Unsupported arguments');
  }
} catch {
  console.error('Media scope check failed.');
  process.exitCode = 2;
}
