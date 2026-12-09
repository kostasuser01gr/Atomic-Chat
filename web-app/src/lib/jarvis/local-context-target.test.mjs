import test from 'node:test';
import assert from 'node:assert/strict';
import {admitLocalTarget,sameTarget,validAnswer} from './local-context-target.mjs';
test('exact local destination and bounded known weight admission',()=>{
 const provider={provider:'llamacpp-upstream'},model={id:'fixture',sizeBytes:4096};
 const target=admitLocalTarget(provider.provider,provider,model);
 assert.deepEqual(target,{provider:'llamacpp-upstream',modelId:'fixture',sizeBytes:4096});
 assert.equal(admitLocalTarget('openai',{provider:'openai'},model),null);
 for(const p of [{...provider,custom_endpoint:true},{...provider,account_remote:{}},{provider:'mlx'}])assert.equal(admitLocalTarget(provider.provider,p,model),null);
 for(const m of [{...model,sizeBytes:0},{...model,sizeBytes:8000000001},{...model,sizeBytes:undefined},{...model,embedding:true},{...model,missing:true},{...model,decision:true}])assert.equal(admitLocalTarget(provider.provider,provider,m),null);
 assert.ok(sameTarget(target,target));assert.ok(!sameTarget(target,{...target,modelId:'other'}));
 const answer={provider:target.provider,model_id:target.modelId,text:'Synthetic',finish_reason:'stop',prompt_tokens:1024,context_tokens:8192,output_budget:7168};
 assert.ok(validAnswer(answer,target));assert.ok(validAnswer({...answer,text:'x'.repeat(17000)},target));assert.ok(!validAnswer({...answer,output_budget:1},target));assert.ok(!validAnswer({...answer,provider:'openai'},target));assert.ok(!validAnswer({...answer,text:''},target));assert.ok(!validAnswer({...answer,finish_reason:'tool_calls'},target));
});
