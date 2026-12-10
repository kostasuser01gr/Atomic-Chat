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
  const projectParts=space?parts.slice(1):parts
  check(projectParts.length>=2 && projectParts.slice(0,2).every(p=>slug.test(p)), 'Use a repository, model or Space URL')
  const [owner,name,verb,revision,...path]=projectParts
  const github=u.hostname==='github.com'
  const modeOk=github?['blob','tree','commit'].includes(verb):['blob','tree','resolve'].includes(verb)
  // All query fields are dropped to avoid retaining tokens/tracking parameters.
  // GitHub line anchors are retained only when shaped as source line references.
  u.search=''
  if(!github||!/^#L\d+(?:-L\d+)?$/.test(u.hash)) u.hash=''
  const pinned=modeOk && sha.test(revision??'')?revision.toLowerCase():null
  const file=!github&&!space&&['blob','resolve'].includes(verb)&&path.length?path.at(-1):null
  return {url:u.href,kind:github?'github':space?'hf-space':'hf-model',project:owner+'/'+name,revision:pinned,file}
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
  const n=normalizeSourceReview(review)
  check(Object.keys(review).length===Object.keys(n).length&&Object.keys(n).every(k=>n[k]===review[k]), 'Invalid stored source review')
  return n
}
