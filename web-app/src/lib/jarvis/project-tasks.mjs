const MAX_TASKS=100
const transitions={ready:['active','blocked'],active:['blocked','done'],blocked:['ready','active'],done:['ready']}
const err=message=>{throw Error('Project task: '+message)}
const good=(v,max)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max
const requirement={blocked:'blocker',done:'evidence'}
export function taskTransitions(status){return Object.hasOwn(transitions,status)?[...transitions[status]]:[]}
export function validateTasks(tasks){
  if(!Array.isArray(tasks)||tasks.length>MAX_TASKS)err('invalid or oversized task list')
  const ids=new Set()
  for(const t of tasks){
    if(!t||!good(t.id,200)||ids.has(t.id)||!good(t.title,160)||!good(t.criterion,800)||
      !Object.hasOwn(transitions,t.status)||!Number.isSafeInteger(t.version)||t.version<1||
      !Number.isFinite(t.updatedAt)||!Number.isFinite(t.createdAt)||t.updatedAt<t.createdAt||
      (requirement[t.status]?!good(t.receipt,1200):t.receipt!==''))err('invalid task')
    ids.add(t.id)
  }
  return tasks
}
export function changeTask(tasks,action,now,newId){
  validateTasks(tasks)
  if(action.type==='task-create'){
    const title=typeof action.title==='string'?action.title.trim():''
    const criterion=typeof action.criterion==='string'?action.criterion.trim():''
    if(tasks.some(x=>x.title===title))err('a task with that title already exists')
    return validateTasks([...tasks,{id:newId,status:'ready',title,criterion,receipt:'',version:1,createdAt:now,updatedAt:now}])
  }
  const task=tasks.find(x=>x.id===action.id)
  if(!task||task.version!==action.base)err('task changed; reload before continuing')
  if(action.type!=='task-transition'||!taskTransitions(task.status).includes(action.status))err('invalid status transition')
  const required=requirement[action.status]
  const receipt=typeof action.receipt==='string'?action.receipt.trim():''
  if(required&&!good(receipt,1200))err(required+' is required')
  if(!required&&receipt)err('unexpected receipt')
  return validateTasks(tasks.map(t=>t.id===task.id?{...task,status:action.status,receipt,version:task.version+1,updatedAt:Math.max(now,task.updatedAt)}:t))
}
