// SPDX-License-Identifier: Apache-2.0
// Local, static macOS foundation preflight. Does not launch the app, alter files,
// download dependencies, verify runtime isolation or grant authorization.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

function inspectFoundation(config, overlay, capabilities) {
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const own = (x,k) => Object.prototype.hasOwnProperty.call(x,k);
  const checks = [];
  const add = (id, passed) => checks.push({id, passed: passed === true});
  const valid = object(config) && object(overlay) && Array.isArray(capabilities) &&
    capabilities.length > 0 && capabilities.every(c => object(c) && typeof c.identifier === 'string' &&
    Array.isArray(c.permissions) && c.permissions.every(p => typeof p === 'string' || (object(p) && typeof p.identifier === 'string')));
  add('CONFIG_SHAPE', valid);
  if (!valid) return {status:'BLOCKED', checks, runtimeApproval:false};
  add('APP_IDENTITY', config.identifier === 'io.jarvisultra.workspace');
  const updater = config.plugins?.updater;
  add('NO_UPDATER_ENDPOINTS', updater === undefined || (object(updater) && Array.isArray(updater.endpoints) && updater.endpoints.length === 0));
  add('ASSET_PROTOCOL_DISABLED', config.app?.security?.assetProtocol?.enable === false);
  add('NO_REMOTE_PRIVILEGED_CAPABILITIES', capabilities.every(c => !own(c,'remote') ||
    (object(c.remote) && Array.isArray(c.remote.urls) && c.remote.urls.length === 0)));
  add('NO_UPDATER_CAPABILITY', capabilities.every(c => c.permissions.every(p => !(typeof p === 'string' ? p : p.identifier).startsWith('updater:'))));
  add('NO_UNREVIEWED_MACOS_OVERRIDE', !own(overlay,'identifier') && !own(overlay,'plugins') &&
    (!own(overlay,'app') || (object(overlay.app) && !own(overlay.app,'security'))));
  return {status:checks.every(c=>c.passed)?'STATIC_CHECKS_PASS_NOT_RUNTIME_APPROVAL':'BLOCKED', checks, runtimeApproval:false};
}

function selfTest() {
  const base = {identifier:'io.jarvisultra.workspace',plugins:{updater:{endpoints:[]}},app:{security:{assetProtocol:{enable:false}}}};
  const caps = [{identifier:'local',permissions:['core:default']}];
  const expect = (label, condition) => {if (!condition) throw new Error('FAIL '+label); return label;};
  const pass = x => x.status === 'STATIC_CHECKS_PASS_NOT_RUNTIME_APPROVAL' && x.runtimeApproval === false;
  const fail = x => x.status === 'BLOCKED' && x.runtimeApproval === false;
  return [
    expect('safe synthetic fixture',pass(inspectFoundation(base,{},caps))),
    expect('reject upstream identity',fail(inspectFoundation({...base,identifier:'chat.atomic.app'},{},caps))),
    expect('reject updater endpoint',fail(inspectFoundation({...base,plugins:{updater:{endpoints:['https://example.invalid']}}},{},caps))),
    expect('reject enabled asset protocol',fail(inspectFoundation({...base,app:{security:{assetProtocol:{enable:true}}}},{},caps))),
    expect('reject remote grants',fail(inspectFoundation(base,{},[{...caps[0],remote:{urls:['http://*']}}]))),
    expect('reject updater permission',fail(inspectFoundation(base,{},[{...caps[0],permissions:[{identifier:'updater:allow-check'}]}]))),
    expect('reject overlay identity override',fail(inspectFoundation(base,{identifier:'other'},caps))),
    expect('reject overlay security override',fail(inspectFoundation(base,{app:{security:{}}},caps))),
    expect('reject overlay plugin override',fail(inspectFoundation(base,{plugins:{}},caps))),
    expect('reject missing capabilities',fail(inspectFoundation(base,{},[]))),
    expect('reject malformed permission',fail(inspectFoundation(base,{},[{identifier:'local',permissions:[null]}]))),
    expect('reject malformed config',fail(inspectFoundation(null,{},caps))),
    expect('reject malformed updater',fail(inspectFoundation({...base,plugins:{updater:null}},{},caps))),
    expect('reject malformed remote config',fail(inspectFoundation(base,{},[{...caps[0],remote:null}]))),
    expect('allow missing updater configuration',pass(inspectFoundation({...base,plugins:{}},{},caps)))
  ];
}

try {
  if (process.argv.length === 3 && process.argv[2] === '--self-test') {
    const results = selfTest();
    console.log(JSON.stringify({passed:results.length,results},null,2));
  } else if (process.argv.length === 2) {
    const root = fileURLToPath(new URL('../',import.meta.url));
    const read = path => JSON.parse(readFileSync(resolve(root,path),'utf8'));
    const caps = readdirSync(resolve(root,'src-tauri/capabilities')).filter(n=>n.endsWith('.json')).sort().map(n=>read('src-tauri/capabilities/'+n));
    const report = inspectFoundation(read('src-tauri/tauri.conf.json'),read('src-tauri/tauri.macos.conf.json'),caps);
    console.log(JSON.stringify(report,null,2));
    process.exitCode = report.status === 'BLOCKED' ? 2 : 0;
  } else {
    throw new Error('Usage: node scripts/jarvis-foundation-preflight.mjs [--self-test]');
  }
} catch {
  // Avoid printing configuration values or potentially sensitive exception text.
  console.error('Preflight failed: invalid or unavailable input.');
  process.exitCode = 2;
}
