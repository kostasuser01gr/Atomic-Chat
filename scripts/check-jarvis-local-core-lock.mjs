// SPDX-License-Identifier: Apache-2.0
// Local build-generated archive fingerprint exception only. No package is executed.
import { readFileSync } from 'node:fs';
function normalizeLock(source) {
  if(typeof source !== "string" || source.length > 4*1024*1024 || source.includes("\r")) throw Error("Invalid lockfile");
  let count=0;
  const hashes=new Set(),checksums=new Set(),keys=new Set();
  const normalized=source.split(/\n(?=[^\s#])/).map(block=>{
    if(!block.includes('resolution: "@janhq/core@file:../../core/package.tgz')) return block;
    const head=block.split("\n")[0];
    const headMatch=head.match(/^"@janhq\/core@file:\.\.\/\.\.\/core\/package\.tgz::locator=([A-Za-z0-9%._-]+)":$/);
    if(!headMatch || keys.has(head)) throw Error("Unexpected local package key");
    keys.add(head);
    const matches=[...block.matchAll(/^  resolution: "@janhq\/core@file:\.\.\/\.\.\/core\/package\.tgz#\.\.\/\.\.\/core\/package\.tgz::hash=([a-f0-9]{6})&locator=([A-Za-z0-9%._-]+)"$/gm)];
    const sums=[...block.matchAll(/^  checksum: (10c0\/[a-f0-9]{128})$/gm)];
    if(matches.length!==1 || sums.length!==1 || matches[0][2]!==headMatch[1]) throw Error("Invalid local package fingerprint");
    hashes.add(matches[0][1]);checksums.add(sums[0][1]);count++;
    return block.replace(matches[0][0],matches[0][0].replace("::hash="+matches[0][1],"::hash=<local>"))
      .replace(sums[0][0],"  checksum: <local>");
  }).join("\n");
  if(count!==19 || hashes.size!==1 || checksums.size!==1) throw Error("Unexpected local package inventory");
  return {normalized,count,hash:[...hashes][0],checksum:[...checksums][0]};
}
function guard(before,after) {
  const b=normalizeLock(before),a=normalizeLock(after);
  if(b.normalized!==a.normalized) throw Error("Non-local resolution, dependency, metadata or checksum drift");
  return {count:a.count,oldHash:b.hash,newHash:a.hash,oldChecksum:b.checksum,newChecksum:a.checksum};
}
function selfTest(base) {
  const b=normalizeLock(base);
  const localNew=base.replaceAll("::hash="+b.hash+"&locator=","::hash=123abc&locator=").replaceAll("  checksum: "+b.checksum,"  checksum: 10c0/"+"a".repeat(128));
  const reject=(candidate)=>{try { guard(base,candidate); } catch { return; } throw Error("Unsafe drift accepted");};
  if(guard(base,base).count!==19 || guard(base,localNew).newHash!=="123abc") throw Error("Valid fixture rejected");
  reject(localNew.replace('resolution: "zod@npm:3.24.1"','resolution: "zod@npm:3.24.2"'));
  reject(localNew.replace(/(^  checksum: 10c0\/)([a-f0-9]{128})/m,(_,p,h)=>p+(h[0]==="f"?"e":"f")+h.slice(1)));
  reject(localNew.replace("    rxjs: \"npm:^7.8.1\"","    rxjs: \"npm:^7.8.2\""));
  reject(localNew.replace("::hash=123abc&locator=","::hash=987abc&locator="));
  reject(localNew.replace("  cacheKey: 10c0","  cacheKey: 10c1"));
  reject(localNew.replace(/(^  checksum: 10c0\/a{128}\n)/m,""));
  reject(localNew.replace(/(^"@janhq\/core@file:[^\n]+\n(?:[ \t][^\n]*\n)+)/m,""));
  return 9;
}
try {
  if(process.argv.length===4 && process.argv[2]==='--self-test') {
    console.log('LOCAL_CORE_LOCK_GUARD_TESTS_PASS '+selfTest(readFileSync(process.argv[3],'utf8')));
  } else if(process.argv.length===4) {
    const result=guard(readFileSync(process.argv[2],'utf8'),readFileSync(process.argv[3],'utf8'));
    console.log('LOCAL_CORE_LOCK_GUARD_PASS '+JSON.stringify(result));
  } else throw Error('Expected baseline and candidate lockfile paths');
} catch(e) { console.error('Local core lock guard rejected:',e.message);process.exitCode=2; }
