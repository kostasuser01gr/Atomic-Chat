// Unified project graph from persisted evidence, with explicit ambiguity.
import {validateRepositoryGraph} from './project-memory.mjs';
const id=(...parts)=>JSON.stringify(parts);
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
