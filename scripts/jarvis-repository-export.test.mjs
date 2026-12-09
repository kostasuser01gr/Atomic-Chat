import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {verifySourceBlobs,searchRepositorySources} from '../web-app/src/lib/jarvis/repository-source.mjs';
test('exports immutable real Git tree without reading working-tree or untracked contents',()=>{
 const root=mkdtempSync(join(tmpdir(),'jarvis-git-fixture-'));
 const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const script=fileURLToPath(new URL('./jarvis-export-repository-evidence.mjs',import.meta.url));
 try{
  git('init','--object-format=sha1');git('config','user.name','Synthetic');git('config','user.email','fixture@example.invalid');
  writeFileSync(join(root,'first.txt'),'fixture first');git('add','first.txt');git('commit','-m','first');
  const first=git('rev-parse','HEAD'),oid=git('rev-parse','HEAD:first.txt'),tree=git('rev-parse','HEAD^{tree}');
  writeFileSync(join(root,'second.txt'),'fixture second');git('add','second.txt');git('commit','-m','second');
  writeFileSync(join(root,'first.txt'),'dirty worktree');writeFileSync(join(root,'untracked.txt'),'not tracked');
  const output=execFileSync(process.execPath,[script,'--root',root,'--repository','example/demo','--commit',first],{encoding:'utf8'});
  const data=JSON.parse(output);
  assert.equal(data.commit,first);assert.equal(data.tree,tree);assert.equal(data.totalEntries,1);
  assert.deepEqual(data.entries,[{path:'first.txt',oid,mode:'100644',type:'blob'}]);
  assert.ok(!output.includes('dirty worktree')&&!output.includes('fixture first')&&!output.includes('untracked.txt'));
  assert.throws(()=>execFileSync(process.execPath,[script,'--root',root,'--repository','example/demo','--commit','HEAD'],{stdio:'pipe'}));
 }finally{rmSync(root,{recursive:true,force:true})}
});

test('exports selected immutable source and every tracked path',async()=>{
 const root=mkdtempSync(join(tmpdir(),'jarvis-source-fixture-'));
 const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const script=fileURLToPath(new URL('./jarvis-export-repository-evidence.mjs',import.meta.url));
 try{
  git('init','--object-format=sha1');git('config','user.name','Synthetic');git('config','user.email','fixture@example.invalid');
  for(let i=0;i<101;i++)writeFileSync(join(root,'file-'+i+'.ts'),'export const restoreSnapshot = '+i+';\n');
  git('add','.');git('commit','-m','source');const commit=git('rev-parse','HEAD');
  writeFileSync(join(root,'file-100.ts'),'uncommitted data');writeFileSync(join(root,'untracked.ts'),'untracked data');
  const args=[script,'--root',root,'--repository','example/demo','--commit',commit];
  const manifest=JSON.parse(execFileSync(process.execPath,[...args,'--source','file-100.ts'],{encoding:'utf8'}));
  assert.equal(manifest.entries.length,101);assert.equal(manifest.truncated,false);
  assert.equal(manifest.sources[0].text,'export const restoreSnapshot = 100;\n');
  await verifySourceBlobs(manifest);
  assert.equal(searchRepositorySources(manifest,'restore snapshot')[0].path,'file-100.ts');
  assert.throws(()=>execFileSync(process.execPath,[...args,'--source','untracked.ts'],{stdio:'pipe'}));
 }finally{rmSync(root,{recursive:true,force:true})}
});
