// Unified project graph from persisted evidence, with explicit ambiguity.
import {validateRepositoryGraph} from './project-memory.mjs';
const id=(...parts)=>JSON.stringify(parts);

const JS_EXTENSIONS=['.ts','.tsx','.js','.jsx','.mts','.cts','.mjs','.cjs','.json'];
function relativeLiteralPath(from,specifier){
  if(typeof specifier!=='string'||(!specifier.startsWith('./')&&!specifier.startsWith('../'))||/[\\?#\u0000-\u001f]/.test(specifier))return null;
  const stack=from.split('/').slice(0,-1);
  for(const part of specifier.split('/')){
    if(!part||part==='.')continue;
    if(part==='..'){if(!stack.length)return null;stack.pop()}else stack.push(part);
  }
  return stack.join('/');
}
function dependenciesFor(manifest,graph){
  const files=new Map(manifest.entries.filter(entry=>['100644','100755'].includes(entry.mode)).map(entry=>[entry.path,entry]));
  const rows=[];
  for(const file of graph.files){
    for(const fact of file.facts?.imports??[]){
      let status='unresolved-language',targets=[];
      if(fact.kind==='js-import'||fact.kind==='js-reexport'){
        const spec=fact.specifier;
        if(!spec)status='nonliteral';
        else if(!spec.startsWith('./')&&!spec.startsWith('../'))status='external-or-alias';
        else {
          const path=relativeLiteralPath(file.path,spec);
          if(path===null)status='unresolved';
          else {
            // Exact tracked paths are evidence, not compiler resolution. Collect
            // extension/index and TS substitution alternatives without picking
            // a winner based on unimported tsconfig or package metadata.
            const candidates=new Set([path]);
            if(!/\.[^/]+$/.test(path)){
              for(const ext of JS_EXTENSIONS){candidates.add(path+ext);candidates.add(path+'/index'+ext)}
            }else{
              const alternatives=path.endsWith('.js')?['.ts','.tsx']:path.endsWith('.mjs')?['.mts']:path.endsWith('.cjs')?['.cts']:[];
              for(const ext of alternatives)candidates.add(path.slice(0,path.lastIndexOf('.'))+ext);
            }
            targets=[...candidates].filter(p=>files.has(p)).map(p=>({path:p,oid:files.get(p).oid}));
            status=targets.length>1?'ambiguous':targets.length===1?targets[0].path===path?'literal-path-match':'candidate':'unresolved';
          }
        }
      }
      rows.push({path:file.path,oid:file.oid,...fact,status,targets,syntaxErrors:file.facts.syntax_errors});
    }
  }
  return rows;
}
export function repositoryDependencies(state){
  if(!state.repositoryGraph||!state.repositoryEvidence)return [];
  const graph=validateRepositoryGraph(state.repositoryEvidence,state.repositoryGraph);
  return dependenciesFor(state.repositoryEvidence,graph);
}

export function buildProjectGraph(state){
  if(state.deleted)throw Error('Project memory was deleted');
  const nodes=new Map(),edges=new Map();
  const add=(node)=>{nodes.set(node.id,node);return node.id};
  const link=(from,to,relation)=>{const key=id(from,relation,to);edges.set(key,{from,to,relation})};
  const root=add({id:id('project',state.projectId),type:'project',label:state.projectId});
  for(const note of state.notes){const node=add({id:id('note',note.id),type:'note',label:note.title,kind:note.kind});link(root,node,'contains')}
  for(const edge of state.links)link(id('note',edge.from),id('note',edge.to),edge.relation);
  if(state.checkpoint){const checkpoint=add({id:id('checkpoint',state.projectId),type:'checkpoint',label:state.checkpoint.goal,trust:'user-reported'});link(root,checkpoint,'contains')}
  const manifest=state.repositoryEvidence;
  if(manifest){
    const repo=add({id:id('repository',manifest.repository,manifest.commit),type:'repository',label:manifest.repository,commit:manifest.commit,trust:'imported-unverified'});link(root,repo,'contains');
    for(const entry of manifest.entries){
      const file=add({id:id('file',entry.path,entry.oid),type:'file',label:entry.path,path:entry.path,oid:entry.oid});link(repo,file,'contains');
    }
    if(state.repositoryGraph){
      const graph=validateRepositoryGraph(manifest,state.repositoryGraph);
      for(const dependency of dependenciesFor(manifest,graph)){
        const parent=id('file',dependency.path,dependency.oid);
        const node=add({id:id('import',dependency.path,dependency.oid,dependency.kind,dependency.line,dependency.text),type:'import',label:dependency.specifier??dependency.text,path:dependency.path,oid:dependency.oid,line:dependency.line,kind:dependency.kind,trust:dependency.status});
        link(parent,node,'declares-import');
        for(const target of dependency.targets)link(node,id('file',target.path,target.oid),dependency.status==='literal-path-match'?'literal-path-match':'module-candidate');
      }
      for(const file of graph.files){
        if(!file.facts)continue;
        const parent=id('file',file.path,file.oid);
        for(const [role,rows] of [['definition',file.facts.definitions],['occurrence',file.facts.occurrences]]){
          for(const row of rows){
            const name=add({id:id('identifier',row.name),type:'identifier',label:row.name,trust:'same-name-candidate'});
            const node=add({id:id(role,file.path,file.oid,row.name,row.line,row.kind??null),type:role,label:row.name,path:file.path,oid:file.oid,line:row.line,kind:row.kind});
            link(parent,node,role==='definition'?'declares':'contains-occurrence');
            link(node,name,'same-identifier-name');
          }
        }
      }
    }
  }
  return {nodes:[...nodes.values()],edges:[...edges.values()]};
}
export function searchGraphSymbols(state,query){
  if(!state.repositoryGraph||!state.repositoryEvidence||!query.trim())return [];
  const graph=validateRepositoryGraph(state.repositoryEvidence,state.repositoryGraph),term=query.trim().toLowerCase(),results=[];
  for(const file of graph.files){
    if(!file.facts)continue;
    for(const [role,rows] of [['definition',file.facts.definitions],['occurrence',file.facts.occurrences]]){
      for(const row of rows)if(row.name.toLowerCase().includes(term))results.push({path:file.path,oid:file.oid,line:row.line,name:row.name,role,kind:row.kind,syntaxErrors:file.facts.syntax_errors});
    }
  }
  return results.sort((a,b)=>(a.role===b.role?0:a.role==='definition'?-1:1)||(a.name<b.name?-1:a.name>b.name?1:0)||(a.path<b.path?-1:a.path>b.path?1:0)||a.line-b.line);
}
