// SPDX-License-Identifier: Apache-2.0
// Verify only; never extract, chmod or execute downloaded release binaries.
// Stage verified seed data or unexecuted release inputs into a fresh directory.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, mkdtempSync, rmSync, statSync, copyFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const manifest = JSON.parse(readFileSync(new URL('../docs/jarvis-build-inputs.json', import.meta.url), 'utf8'));
const repoRe = /^(AtomicBot-ai\/atomic-chat-core|oven-sh\/bun|astral-sh\/uv|asg017\/sqlite-vec)$/;
const safeName = /^[A-Za-z0-9][A-Za-z0-9._-]{0,150}$/;
const sha256 = b => createHash('sha256').update(b).digest('hex');
const gitBlob = b => createHash('sha1').update('blob ' + b.length + '\0').update(b).digest('hex');
const boundedSize = x => Number.isSafeInteger(x) && x > 0 && x <= 128 * 1024 * 1024;
function valid(m) {
  if (m?.schemaVersion !== 1 || !Array.isArray(m.assets) || m.assets.length !== 11 ||
      m.catalog?.repo !== 'AtomicBot-ai/atomic-chat-model-catalog' ||
      !/^[a-f0-9]{40}$/.test(m.catalog.commit) ||
      !Array.isArray(m.catalog.files) || m.catalog.files.length !== 2) return false;
  const names = new Set();
  let total = 0;
  for (const a of m.assets) {
    if (!a || !repoRe.test(a.repo) || !safeName.test(a.tag) || !safeName.test(a.name) ||
        a.tag.toLowerCase() === 'latest' || a.tag.toLowerCase() === 'main' ||
        !boundedSize(a.size) || !/^[a-f0-9]{64}$/.test(a.sha256) || names.has(a.name)) return false;
    names.add(a.name);
    total += a.size;
  }
  for (const f of m.catalog.files) {
    if (!f || !['catalog.json.gz', 'catalog.idx.json.gz'].includes(f.name) ||
        !boundedSize(f.size) || !/^[a-f0-9]{40}$/.test(f.gitBlobSha1) || !/^[a-f0-9]{64}$/.test(f.sha256) || names.has(f.name)) return false;
    names.add(f.name);
    total += f.size;
  }
  return total <= 650 * 1024 * 1024;
}
function verify(bytes, size, digest, algorithm) {
  return bytes.length === size &&
    (algorithm === 'sha256' ? sha256(bytes) : algorithm === 'gitBlobSha1' ? gitBlob(bytes) : '') === digest;
}
function selfTest() {
  const b = Buffer.from('synthetic fixture');
  const clone = () => structuredClone(manifest);
  const cases = [
    () => assert(valid(manifest)),
    () => assert(verify(b,b.length,sha256(b),'sha256')),
    () => assert(verify(b,b.length,gitBlob(b),'gitBlobSha1')),
    () => assert(!verify(Buffer.from('tampered'),b.length,sha256(b),'sha256')),
    () => assert(!verify(b,b.length+1,sha256(b),'sha256')),
    () => assert(!verify(b,b.length,'0'.repeat(40),'gitBlobSha1')),
    () => assert(!verify(b,b.length,sha256(b),'unknown')),
    () => { const m=clone();m.assets[0].tag='latest';assert(!valid(m)); },
    () => { const m=clone();m.assets[0].repo='unknown/repo';assert(!valid(m)); },
    () => { const m=clone();m.assets[0].name='../escape';assert(!valid(m)); },
    () => { const m=clone();m.assets[0].size=Infinity;assert(!valid(m)); },
    () => { const m=clone();m.assets[0].sha256='invalid';assert(!valid(m)); },
    () => { const m=clone();m.assets[1].name=m.assets[0].name;assert(!valid(m)); },
    () => { const m=clone();m.catalog.commit='main';assert(!valid(m)); },
    () => { const m=clone();m.catalog.files[0].name='other.gz';assert(!valid(m)); },
    () => { const m=clone();m.catalog.files[1].name=m.catalog.files[0].name;assert(!valid(m)); },
    () => { const m=clone();delete m.catalog.files[0].sha256;assert(!valid(m)); },
  ];
  for (const test of cases) test();
  console.log('BUILD_INPUT_SELF_TEST ' + cases.length + '/' + cases.length + ' PASS');
}
function download(url, target, size) {
  const r = spawnSync('curl', ['--disable','--fail','--silent','--show-error','--location',
    '--proto','=https','--proto-redir','=https','--max-redirs','5','--connect-timeout','20',
    '--max-time','180','--max-filesize',String(size),'--output',target,url],
    {stdio:'inherit',timeout:190000});
  if (r.error || r.status !== 0 || statSync(target).size !== size) throw Error('Download rejected');
  return readFileSync(target);
}
function run(destination, stageSidecars = false) {
  assert(valid(manifest), 'Invalid manifest');
  assert(!existsSync(destination), 'Destination must not exist');
  const temp = mkdtempSync(join(tmpdir(),'jarvis-inputs-'));
  try {
    for (const a of manifest.assets) {
      const file = join(temp,a.name);
      const bytes = download('https://github.com/'+a.repo+'/releases/download/'+a.tag+'/'+a.name,file,a.size);
      assert(verify(bytes,a.size,a.sha256,'sha256'), 'Digest mismatch: '+a.name);
      console.log('VERIFIED_SHA256 '+a.name+' '+a.sha256+' '+a.size);
    }
    const sums = readFileSync(join(temp,'SHA256SUMS'),'utf8');
    for (const a of manifest.assets.filter(a=>a.repo==='AtomicBot-ai/atomic-chat-core'&&a.name!=='SHA256SUMS')) {
      const matching = sums.split(/\r?\n/).filter(l=>l.trim().replace(/\s+\*/,'  ').split(/\s+/).slice(1).join(' ')===a.name);
      assert.equal(matching.length,1,'Missing or duplicate checksum entry');
      assert.equal(matching[0].trim().split(/\s+/)[0],a.sha256,'Release checksum list mismatch');
    }
    if (stageSidecars) {
      fsHelpers.mkdirSync(destination, {mode:0o700});
      for (const a of manifest.assets) copyFileSync(join(temp,a.name),join(destination,a.name));
      console.log('SIDECAR_INPUT_BYTES_PASS '+manifest.assets.length);
      return;
    }
    for (const f of manifest.catalog.files) {
      const file = join(temp,f.name);
      const bytes = download('https://raw.githubusercontent.com/'+manifest.catalog.repo+'/'+manifest.catalog.commit+'/dist/'+f.name,file,f.size);
      assert(verify(bytes,f.size,f.gitBlobSha1,'gitBlobSha1'),'Git blob mismatch: '+f.name);
      assert(verify(bytes,f.size,f.sha256,'sha256'),'Catalog SHA256 mismatch: '+f.name);
      console.log('VERIFIED_CATALOG '+f.name+' git='+f.gitBlobSha1+' sha256='+sha256(bytes)+' '+f.size);
    }
    // Only the two verified data files survive. Binary files are never executed.
    const { mkdirSync } = fsHelpers;
    mkdirSync(destination, {mode:0o700});
    for (const f of manifest.catalog.files) copyFileSync(join(temp,f.name),join(destination,'seed-'+f.name));
    console.log('BUILD_INPUT_BYTES_PASS '+(manifest.assets.length+manifest.catalog.files.length));
  } finally { rmSync(temp,{recursive:true,force:true}); }
}
import * as fsHelpers from 'node:fs';
try {
  if (process.argv.length===3 && process.argv[2]==='--self-test') selfTest();
  else if (process.argv.length===4 && process.argv[2]==='--verify-and-stage-catalog') run(resolve(process.argv[3]));
  else if (process.argv.length===4 && process.argv[2]==='--verify-and-stage-sidecars') run(resolve(process.argv[3]), true);
  else throw Error('Unsupported invocation');
} catch (e) { console.error('Build input validation failed:',e.message);process.exitCode=2; }
