// Project deletion recovery: durable intent in the same localStorage record as the folder removal.
function readProjectState(storage,key){
  const raw=storage.getItem(key);
  if(raw===null)return {state:{folders:[],pendingMemoryPurges:[]},version:0};
  const data=JSON.parse(raw);
  if(!data||typeof data!=="object"||!data.state||!Array.isArray(data.state.folders))throw Error("Invalid project storage");
  const folders=data.state.folders;
  const ids=new Set();
  for(const folder of folders){
    if(!folder||typeof folder.id!=="string"||!folder.id||ids.has(folder.id))throw Error("Invalid project identity");
    ids.add(folder.id);
  }
  const pending=data.state.pendingMemoryPurges===undefined?[]:data.state.pendingMemoryPurges;
  if(!Array.isArray(pending)||pending.some(id=>typeof id!=="string"||!id||ids.has(id))||new Set(pending).size!==pending.length)throw Error("Invalid project deletion journal");
  return {...data,state:{...data.state,folders,pendingMemoryPurges:pending}};
}

function writeProjectState(storage,key,data){
  const raw=JSON.stringify(data);
  storage.setItem(key,raw);
  if(storage.getItem(key)!==raw)throw Error("Project storage write could not be verified");
}

function replaceProjectFolders(storage,key,folders){
  const current=readProjectState(storage,key);
  const pending=new Set(current.state.pendingMemoryPurges);
  if(folders.some(folder=>pending.has(folder.id)))throw Error("Cannot restore a project with an unresolved deletion");
  writeProjectState(storage,key,{...current,state:{...current.state,folders}});
}

function commitProjectDeletion(storage,key,id){
  const current=readProjectState(storage,key);
  if(current.state.pendingMemoryPurges.includes(id))return true;
  if(!current.state.folders.some(folder=>folder.id===id))return false;
  writeProjectState(storage,key,{...current,state:{...current.state,folders:current.state.folders.filter(folder=>folder.id!==id),pendingMemoryPurges:[...current.state.pendingMemoryPurges,id]}});
  return true;
}

async function recoverProjectDeletion(storage,key,id,purge){
  const before=readProjectState(storage,key);
  if(!before.state.pendingMemoryPurges.includes(id))return false;
  // A journal entry is created in the same storage write that removes the project.
  // Never infer deletion from a missing project or a failed/corrupt read.
  await purge(id);
  const after=readProjectState(storage,key);
  if(after.state.folders.some(folder=>folder.id===id))throw Error("Project reappeared during deletion recovery");
  if(after.state.pendingMemoryPurges.includes(id))writeProjectState(storage,key,{...after,state:{...after.state,pendingMemoryPurges:after.state.pendingMemoryPurges.filter(value=>value!==id)}});
  return true;
}
export {readProjectState,replaceProjectFolders,commitProjectDeletion,recoverProjectDeletion};
