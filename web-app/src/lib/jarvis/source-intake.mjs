const sha = /^[a-f0-9]{40}$/i
const slug = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/
export const MAX_CANDIDATE_FILE_BYTES = 8_000_000_000
export const SOURCE_DECISIONS = Object.freeze(['investigate', 'adopt', 'reject'])
const check = (v,m) => {if(!v) throw Error(m)}
export function classifySource(value) {
  check(typeof value === 'string' && value.trim(), 'An HTTPS source URL is required')
  let u
  try {u = new URL(value.trim())} catch {throw Error('An HTTPS source URL is required')}
  check(u.protocol==='https:' && !u.username && !u.password && !u.port, 'Source must use HTTPS without embedded credentials or a custom port')
  const socialHosts={
    'instagram.com': /^\/(?:p|reel|tv)\/[\w-]+\/?$/,
    'x.com': /^\/(?:[\w]+\/status|i\/web\/status)\/\d+\/?$/,
    'twitter.com': /^\/(?:[\w]+\/status|i\/web\/status)\/\d+\/?$/,
    'linkedin.com': /^\/(?:posts\/[\w.%:-]+|feed\/update\/urn(?::|%3[aA])[\w.%:-]+)\/?$/,
    'threads.com': /^\/@[\w.]+\/post\/[\w-]+\/?$/,
    'threads.net': /^\/@[\w.]+\/post\/[\w-]+\/?$/,
  };
  const host=u.hostname.replace(/^www\./,'');
  if(Object.hasOwn(socialHosts,host)){
    check(socialHosts[host].test(u.pathname), 'Paste the individual post link, not a feed or saved page')
    u.search='';u.hash='';
    return {url:u.href,kind:'social-post',project:host,revision:null,file:null}
  }
  check(['github.com','huggingface.co'].includes(u.hostname), 'Use a GitHub, Hugging Face or supported social post link')
  const parts=u.pathname.split('/').filter(Boolean)
  const space=u.hostname==='huggingface.co' && parts[0]==='spaces'
  const dataset=u.hostname==='huggingface.co' && parts[0]==='datasets' && parts.length>=3 && parts.slice(1,3).every(p=>slug.test(p))
  const projectParts=space||dataset?parts.slice(1):parts
  check(projectParts.length>=2 && projectParts.slice(0,2).every(p=>slug.test(p)), 'Use a repository, model or Space URL')
  const [owner,name,verb,revision,...path]=projectParts
  const github=u.hostname==='github.com'
  const modeOk=github?['blob','tree','commit'].includes(verb):['blob','tree','resolve'].includes(verb)
  // All query fields are dropped to avoid retaining tokens/tracking parameters.
  // GitHub line anchors are retained only when shaped as source line references.
  u.search=''
  if(!github||!/^#L\d+(?:-L\d+)?$/.test(u.hash)) u.hash=''
  const pinned=modeOk && sha.test(revision??'')?revision.toLowerCase():null
  const file=!github&&!space&&!dataset&&['blob','resolve'].includes(verb)&&path.length?path.at(-1):null
  return {url:u.href,kind:github?'github':space?'hf-space':dataset?'hf-dataset':'hf-model',project:owner+'/'+name,revision:pinned,file}
}
const text=(s,label)=>{check(typeof s==='string'&&s.trim(),label+' is required');return s.trim()}
export function normalizeSourceReview(input) {
  const source=classifySource(input?.url)
  check(SOURCE_DECISIONS.includes(input?.decision), 'Choose a review decision')
  const expected=text(input?.expected,'An acceptance criterion')
  const bytes=input.bytes??null
  check(bytes===null||(Number.isSafeInteger(bytes)&&bytes>0),'Enter a positive exact byte count')
  if(bytes!==null)check(source.kind==='hf-model','File size applies only to model candidates')
  const license=input.license===undefined?'':input.license
  check(typeof license==='string','Invalid license field')
  if(input.decision==='adopt')check(source.revision && license.trim(), 'Adoption requires a commit-pinned source and a recorded license')
  return {url:source.url,decision:input.decision,expected,bytes,license:license.trim()}
}
export function candidateAssessment(review) {
  const s=classifySource(review.url)
  if(s.kind!=='hf-model')return {source:s,fit:null}
  const name=s.file??''
  const supported=/\.gguf$/i.test(name) && !/-of-\d{2,}/i.test(name) && !/mmproj/i.test(name)
  const fit=review.bytes>MAX_CANDIDATE_FILE_BYTES?'over-limit':
    !s.revision||!supported||review.bytes===null?'needs-evidence':'declared-size-fits'
  return {source:s,fit}
}
export function checkSourceReview(review) {
  // Previous releases could store a size for dataset URLs classified as models.
  const legacySize=review?.bytes!==null && classifySource(review?.url).kind==='hf-dataset'
  if(legacySize)check(Number.isSafeInteger(review.bytes)&&review.bytes>0,'Invalid historical file size')
  const n=normalizeSourceReview(legacySize?{...review,bytes:null}:review)
  if(legacySize)n.bytes=review.bytes
  check(Object.keys(review).length===Object.keys(n).length&&Object.keys(n).every(k=>n[k]===review[k]), 'Invalid stored source review')
  return n
}

// Import only data supplied by the user. No HTML, network, automatic adoption or execution.
export const SOURCE_IMPORT_MAX_ROWS = 100
export const SOURCE_IMPORT_MAX_BYTES = 262_144
const sourceKey = (url,title) => JSON.stringify([url,title])
const importFields = ['url','title','idea','expected']
export function parseSourceImport(raw) {
  check(typeof raw==='string' && raw.length<=SOURCE_IMPORT_MAX_BYTES &&
    new TextEncoder().encode(raw).length<=SOURCE_IMPORT_MAX_BYTES,'Source import exceeds 256 KiB')
  const lines=raw.trim().split(/\r?\n/)
  if(lines[0]==='\x60\x60\x60jsonl'){
    check(lines.at(-1)==='\x60\x60\x60','Close the Markdown jsonl fence')
    lines.shift();lines.pop()
  }
  const rows=[]
  const seen=new Set()
  for(let i=0;i<lines.length;i++){
    if(!lines[i].trim())continue
    try {
      check(rows.length<SOURCE_IMPORT_MAX_ROWS,'Source import exceeds 100 entries')
      const row=JSON.parse(lines[i])
      check(row && !Array.isArray(row) && typeof row==='object' &&
        Object.keys(row).length===importFields.length && importFields.every(k=>Object.hasOwn(row,k)),
        'Each entry requires only url, title, idea and expected')
      const title=text(row.title,'A title'),body=text(row.idea,'An idea')
      check(title.length<=160&&body.length<=2000,'Use at most 160 title and 2000 idea characters')
      check(typeof row.url==='string'&&row.url.length<=2048,'Use at most 2048 URL characters')
      const review=normalizeSourceReview({url:row.url,expected:row.expected,decision:'investigate'})
      check(review.expected.length<=500,'Use at most 500 acceptance criterion characters')
      const key=sourceKey(review.url,title)
      check(!seen.has(key),'Duplicate source and title in this import')
      seen.add(key); rows.push({title,body,review})
    }catch(error){throw Error(`Import row ${i+1}: ${error instanceof SyntaxError?'Invalid JSON':error.message}`)}
  }
  check(rows.length>0,'Paste at least one source entry')
  return rows
}

export function previewSourceImport(raw, existing) {
  const keys=new Set(existing.filter(n=>n.review).map(n=>sourceKey(n.review.url,n.title)))
  const rows=parseSourceImport(raw)
  for(const [index,row] of rows.entries()){
    check(!keys.has(sourceKey(row.review.url,row.title)),`Entry ${index+1} already exists in this project`)
  }
  return rows
}

// These are references and proposed checks, never installed dependencies or agent directives.
export const SOURCE_STARTER_JSONL = [
  {url:'https://huggingface.co/datasets/bigcode/bigcodebench',title:'Fixed local coding comparison',
    idea:'Use the same fixtures and exact model tags in the existing loopback benchmark. Keep the output as data, and do not execute model-written code.',
    expected:'Each receipt includes 6 scores, latency and the exact installed digest.'},
  {url:'https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF',title:'Small coding model baseline',
    idea:'If an eligible model is already installed on the device, compare it with another installed candidate. Do not fetch any weights from this inbox.',
    expected:'The receipt shows reported disk bytes, p95 and correctness; absent system RAM remains unmeasured.'},
  {url:'https://github.com/aden-hive/hive/blob/main/docs/key_concepts/goals_outcome.md',title:'Acceptance criterion per project idea',
    idea:'Keep proposed changes in the inbox until there is an observable success criterion. Retain the source separately from the decision.',
    expected:'The project shows the source, acceptance criterion and investigate status before any adoption.'},
  {url:'https://huggingface.co/spaces/bigcode/bigcodebench-evaluator',title:'Offline dependency boundary',
    idea:'Use hosted Spaces for discovery only. Keep the intake and evaluation usable without a hosted inference account.',
    expected:'The import completes with no external requests; the benchmark only calls the existing loopback runtime.'},
].map(row=>JSON.stringify(row)).join('\n')
