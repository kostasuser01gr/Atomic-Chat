#!/usr/bin/env node
import {execFileSync} from 'node:child_process';
import {realpathSync} from 'node:fs';
import {validateRepoEvidence} from '../web-app/src/lib/jarvis/project-memory.mjs';

const args=process.argv.slice(2);
if(args.length<6||args[0]!=='--root'||args[2]!=='--repository'||args[4]!=='--commit')throw Error('Usage: node scripts/jarvis-export-repository-evidence.mjs --root /absolute/repository/root --repository owner/name --commit FULL_SHA [--source tracked/path ...]');
const root=realpathSync(args[1]),repository=args[3],commit=args[5].toLowerCase();
if(!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repository)||repository.length>200||!/^[0-9a-f]{40}$/.test(commit))throw Error('Expected owner/name and full SHA-1 commit');
const env={PATH:process.env.PATH??'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',LC_ALL:'C'};
const git=(...command)=>execFileSync('git',['-C',root,'--no-pager','-c','protocol.allow=never',...command],{env,timeout:10000,maxBuffer:4*1024*1024,stdio:['ignore','pipe','pipe']});
const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
if(realpathSync(decode(git('rev-parse','--show-toplevel')).trim())!==root)throw Error('Expected exact repository root');
if(decode(git('rev-parse','--show-object-format')).trim()!=='sha1')throw Error('Only SHA-1 repositories are currently supported');
if(decode(git('cat-file','-t',commit)).trim()!=='commit')throw Error('Expected commit object');
const tree=decode(git('rev-parse',commit+'^{tree}')).trim();
const raw=decode(git('ls-tree','-r','-z','--full-tree',commit));
const rows=raw?raw.split('\0'):[];
if(rows.length&&rows.pop()!=='')throw Error('Invalid git output framing');
const entries=rows.map(row=>{
 const match=/^(100644|100755|120000|160000) (blob|commit) ([a-f0-9]{40})\t([\s\S]+)$/.exec(row);
 if(!match)throw Error('Unexpected Git tree record');
 return {mode:match[1],type:match[2],oid:match[3],path:match[4]};
});
const sourcePaths=[];
for(let i=6;i<args.length;i+=2){
 if(args[i]!=='--source'||!args[i+1])throw Error('Expected --source tracked/path');
 sourcePaths.push(args[i+1]);
}
const byPath=new Map(entries.map(entry=>[entry.path,entry]));
const sources=[...new Set(sourcePaths)].map(path=>{
 const entry=byPath.get(path);
 if(!entry||!['100644','100755'].includes(entry.mode))throw Error('Not a committed regular file: '+path);
 const bytes=git('cat-file','blob',entry.oid);
 const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
 if(text.includes('\0'))throw Error('Not a text blob: '+path);
 return {path,oid:entry.oid,text};
});
const manifest=validateRepoEvidence({schema:'jarvis.git-tree.v1',repository,commit,tree,totalEntries:rows.length,truncated:false,entries,...(sources.length?{sources}:{})});
process.stdout.write(JSON.stringify(manifest,null,2)+'\n');
