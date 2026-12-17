/*
 Claude Code·Codex·Kiro 연말 결산: node year-in-review.js [이름]
 이 PC의 Claude Code 기록(~/.claude), Codex 기록(~/.codex), Kiro CLI 기록(~/.kiro), 작업한 폴더의 커밋 날짜를 읽기만 하고, 개수를 세서 결과 HTML 하나를 만들어 연다.
 하나만 써도 되고, 여럿을 쓰면 합쳐서 센다.
 네트워크로 보내는 것은 없다. 대화 내용과 프로젝트 이름은 결과에 넣지 않는다.
*/
const fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process'),zlib=require('zlib');
const TEMPLATE=fs.readFileSync(path.join(__dirname,'template.html'),'utf8');
const EN=JSON.parse(fs.readFileSync(path.join(__dirname,'en.json'),'utf8'));
// 알림과 파일 이름은 컴퓨터 언어를 따른다. 결과 페이지는 브라우저 언어를 따르고 거기서 바꿀 수 있다
const KO=/^ko/i.test(Intl.DateTimeFormat().resolvedOptions().locale)||/^ko/i.test(process.env.LC_ALL||process.env.LANG||''),L=(ko,en)=>KO?ko:en;
let GAL=null;try{GAL=JSON.parse(fs.readFileSync(path.join(__dirname,'gallery.json'),'utf8'))}catch{}
const now=new Date,year=now.getMonth()?now.getFullYear():now.getFullYear()-1;

// 1. 기록 폴더 찾기
function roots(){
 const E=process.env,homes=[os.homedir()];
 const sh=(c,a,enc)=>{try{return cp.execFileSync(c,a,{timeout:8000,windowsHide:true,stdio:['ignore','pipe','ignore']}).toString(enc||'utf8').replace(/[\0\r]/g,'').trim()}catch{return''}};
 if(E.ONLY_HOME);else if(process.platform==='win32'){ // ONLY_HOME 은 시험할 때 다른 홈 폴더를 안 보게 한다
  // VS Code의 Node는 \\호스트 경로를 막으므로 이 PC 안의 WSL만 허용
  if(process.uncHostAllowlist)process.uncHostAllowlist.add('wsl.localhost');
  for(const d of sh('wsl.exe',['-l','-q'],'utf16le').split('\n').map(x=>x.trim()).filter(x=>x&&!/^docker|\s/.test(x))){
   const h=`\\\\wsl.localhost\\${d}\\home`;try{for(const u of fs.readdirSync(h))homes.push(path.join(h,u))}catch{console.log(L(`WSL(${d}) 기록은 읽지 못해서 빠졌어요.`,`Could not read the history in WSL (${d}), so it is not included.`))}}
 }else if(/microsoft/i.test(os.release())){
  const w=sh('cmd.exe',['/c','echo %USERPROFILE%']);if(/^[A-Z]:/i.test(w))homes.push(sh('wslpath',['-u',w]));
 }
 const is=x=>{try{return fs.statSync(x).isDirectory()}catch{return false}};
 return homes.flatMap((h,i)=>{const c=!i&&E.CLAUDE_CONFIG_DIR||path.join(h,'.claude'),x=!i&&E.CODEX_HOME||path.join(h,'.codex'),
   // Kiro CLI는 예전 대화를 DB 하나에, 요즘 대화를 파일로 남긴다
   db=['.local/share/kiro-cli','Library/Application Support/kiro-cli','AppData/Local/Kiro-Cli'].map(p=>path.join(h,p,'data.sqlite3')).filter(p=>fs.existsSync(p));
  return[{tool:'claude',base:c,dirs:[path.join(c,'projects')].filter(is)},{tool:'codex',base:x,dirs:['sessions','archived_sessions'].map(n=>path.join(x,n)).filter(is)},{tool:'kiro',base:path.join(h,'.kiro'),dirs:[path.join(h,'.kiro','sessions','cli')].filter(is),db}]}).filter(r=>r.dirs.length||r.db&&r.db.length);
}
function files(dir,out=[]){let l=[];try{l=fs.readdirSync(dir,{withFileTypes:true})}catch{}
 for(const e of l){const p=path.join(dir,e.name);if(e.isDirectory())files(p,out);else if(/\.jsonl(\.zst)?$/.test(e.name))out.push(p)}return out}

// 2. 세기 (같은 메시지·응답·도구 실행은 id로 한 번만)
const M=new Map,Q=new Map,T=new Map,dirs=new Set;
const skip=/^(<task-notification|<local-command|<command-name|<command-message|\[Request interrupted|<bash-|Caveat:|<system-reminder>\n\[SYSTEM)/;
// 종류 끝의 + 는 명령이면 테스트·린트·빌드, 쓰기면 문서 파일이라는 표시다. 경로와 명령은 여기서만 보고 저장하지 않는다
const edit=p=>/\.(mdx?|txt|rst|adoc|tex|docx?|pptx?|pdf|hwpx?)$/i.test(String(p||'').trim())?'파일 쓰기·수정+':'파일 쓰기·수정';
const kind=(n,i={})=>/^(Bash|PowerShell)$/.test(n)?shell(i.command):/^(BashOutput|Monitor)$/.test(n)?'명령 실행':/^(Read|Grep|Glob|LS)$/.test(n)?'파일 읽기·검색':/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(n)?edit(i.file_path||i.notebook_path):/^Web(Search|Fetch)$/.test(n)?'웹 조사':/^(Agent|Task|Workflow)$/.test(n)?'에이전트에 맡김':/^mcp__/.test(n)?'외부 서비스 연결':'기타';
function line(l,pj,side){
 const a=l.includes('"type":"assistant"');
 // 클로드가 일하는 도중에 보낸 메시지는 따로 저장된다
 if(!side&&l.includes('"type":"queued_command"')){let d;try{d=JSON.parse(l)}catch{return}
  const q=d.attachment,t=Date.parse(d.timestamp);if(d.type==='attachment'&&q&&q.type==='queued_command'){
   const o=q.origin&&(q.origin.kind||q.origin),s=(Array.isArray(q.prompt)?q.prompt.map(b=>b&&b.text||'').join(' '):q.prompt||'').trim();
   if(t&&q.commandMode==='prompt'&&!q.isMeta&&(!o||o==='human')&&!skip.test(s))Q.set(q.source_uuid||d.uuid,[t,pj,d.sessionId]);return}}
 if(!a&&(side||!l.includes('"type":"user"')||l.includes('"type":"tool_result"')))return;
 let d;try{d=JSON.parse(l)}catch{return}
 const t=Date.parse(d.timestamp),m=d.message;if(!t||!m)return;const c=m.content;if(d.cwd)dirs.add(d.cwd);
 if(d.type==='assistant'){
  if(m.model==='<synthetic>')return;const u=m.usage||{},k=m.id||d.uuid,o=M.get(k),out=u.output_tokens||0;
  if(!o||out>o[2])M.set(k,[o?o[0]:t,m.model||'',out,u.cache_read_input_tokens||0]);
  if(Array.isArray(c))for(const b of c)if(b&&b.type==='tool_use'&&!T.has(b.id))T.set(b.id,[t,kind(b.name||'',b.input||{}),0,d.sessionId]);
 }else if(d.type==='user'){
  if(d.isSidechain||d.isMeta||d.isCompactSummary||d.promptSource==='system'||/^sdk/.test(d.entrypoint||''))return;
  const og=d.origin&&(d.origin.kind||d.origin);if(og&&og!=='human')return;
  const s=(Array.isArray(c)?c.filter(b=>b&&b.type==='text').map(b=>b.text).join(' '):c||'').trim();if(skip.test(s))return;
  Q.set(d.uuid,[t,pj,d.sessionId]);
 }}
// 파일을 한 줄씩 넘긴다. Codex는 일주일 지난 기록을 .zst로 압축해 두므로 풀어서 읽는다
let packed=0;
function each(f,fn){
 const td=new TextDecoder;let s='';const eat=b=>{s+=td.decode(b,{stream:true});const ls=s.split('\n');s=ls.pop();ls.forEach(fn)};
 if(f.endsWith('.zst')){let b;
  try{b=zlib.zstdDecompressSync?zlib.zstdDecompressSync(fs.readFileSync(f)):cp.execFileSync('zstd',['-dcq',f],{maxBuffer:1<<30,windowsHide:true,stdio:['ignore','pipe','ignore']})}catch{packed++;return false}
  for(let i=0;i<b.length;i+=8388608)eat(b.subarray(i,i+8388608));if(s)fn(s);return true}
 const b=Buffer.allocUnsafe(8388608);let h,n;try{h=fs.openSync(f,'r')}catch{return false}
 try{while((n=fs.readSync(h,b,0,b.length,null))>0)eat(b.subarray(0,n));if(s)fn(s)}catch{}finally{fs.closeSync(h)}return true}
const slug=p=>p.replace(/^.*[\\/]\.codex[\\/]worktrees[\\/][^\\/]+[\\/]/,'').replace(/[^a-zA-Z0-9]/g,'-').toLowerCase();

// Codex 기록: 파일 하나가 대화 하나. 갈라져 나온 대화(fork)는 앞부분에 원래 대화가 복사돼 있어 그만큼 뺀다
const past=new Map,live=new Set;
const LOOK=/^(cat|bat|head|tail|nl|less|more|wc|ls|dir|tree|find|fd|rg|grep|egrep|ag|stat|file|type|findstr|jq|get-content|gc|get-childitem|gci|select-string|sls)$/i;
const TEST=new RegExp('^(?:\\w+=\\S+\\s+)*(?:(?:npx|pnpm|yarn|bunx?|sudo|time|timeout|(?:uv|poetry) run|python3? -m|bundle exec)\\s+(?:(?:-\\S+|\\d+\\w?|exec|dlx)\\s+)*)*(?:(?:jest|vitest|mocha|cypress|playwright test|pytest|unittest|rspec|phpunit|eslint|biome|prettier --check|stylelint|ruff|mypy|pyright|flake8|pylint|py_compile|rubocop|shellcheck|golangci-lint|ktlint|detekt|swiftlint|tsc|xcodebuild|node --(?:test|check)|next build|vite build)\\b'
 +'|(?:npm|pnpm|yarn|bun)(?: run| -\\S+(?: (?!run|test|lint|build|check|type)\\S+)?)* (?:test|lint|build|check|type-?check)\\b|(?:go|cargo|dotnet|swift|flutter|deno|make) (?:-\\S+ )*(?:test|vet|build|check|clippy|lint|analyze)\\b|(?:\\S*[\\\\/])?(?:gradlew?|mvnw?)(?:\\.bat|\\.cmd)?\\b.*(?:test|build|check|lint|verify|package|compile|assemble))','i');
function shell(c){ // 파일 읽기와 검색도 명령으로 하는 일이 많으므로 첫 명령을 보고 나눈다. 명령 내용은 저장하지 않는다
 if(Array.isArray(c))c=/^(.*[\\/])?(ba|z|da)?sh$|powershell|pwsh|cmd(\.exe)?$/i.test(c[0]||'')?c[c.length-1]:c.join(' ');
 c=String(c||'').trim().replace(/^(cd|pushd|set-location)\s+("[^"]*"|'[^']*'|\S+)\s*(&&|;|\n)\s*/i,'');
 if(/\bapply_patch\b/.test(c.slice(0,200)))return patch(c);
 if(c.slice(0,2e3).split(/&&|\|\||[;\n]/).some(x=>TEST.test(x.trim())))return'명령 실행+';
 const w=c.split(/\s+/);return LOOK.test(w[0])&&!/(^|[^>&\d])>{1,2}\s*(?!\/dev\/null|&)\S/.test(c.split('\n')[0])||w[0]==='sed'&&w[1]==='-n'||w[0]==='git'&&/^(grep|ls-files)$/.test(w[1])?'파일 읽기·검색':'명령 실행'}
const patch=s=>edit((String(s||'').match(/^\*\*\* (?:Add|Update) File: (.+)$/m)||[])[1]);
function tool(p){
 const n=p.name||'',arg=()=>{try{return JSON.parse(p.arguments)}catch{return{input:p.input}}};
 if(p.type==='local_shell_call')return[shell(p.action&&p.action.command)];
 if(p.type==='web_search_call')return['웹 조사'];
 if(p.type!=='function_call'&&p.type!=='custom_tool_call')return['기타'];
 if(/^mcp__/.test(p.namespace||'')||/^mcp__/.test(n))return['외부 서비스 연결'];
 // 명령 하나에 여러 도구를 묶어 부르는 방식
 if(n==='exec'&&p.type==='custom_tool_call'){const a=[...(p.input||'').matchAll(/\btools\.(\w+)\s*\(([^\n]{0,200})/g)].flatMap(m=>/^mcp__/.test(m[1])?['외부 서비스 연결']:named(m[1],()=>({cmd:(m[2].match(/\bcmd["']?\s*:\s*["'`]([^\n]*)/)||[])[1]})));return a.length?a:['명령 실행']}
 return named(n,arg)}
function named(n,arg){
 if(/^(write_stdin|wait|wait_agent|list_agents|close_agent)$/.test(n))return[]; // 돌고 있는 일을 기다리는 호출
 if(/^(shell|shell_command|exec_command|container\.exec)$/.test(n)){const a=arg();return[shell(a.cmd||a.command)]}
 return[n==='apply_patch'?patch(arg().input):n==='spawn_agent'?'에이전트에 맡김':n==='view_image'?'파일 읽기·검색':/^web[_.]?(search|run|fetch)/.test(n)?'웹 조사':'기타']}
function codex(f){
 let meta,own,cwd='',model='',prev=null;const ev=[],say=[];
 const ok=each(f,l=>{
  if(!/"(session_meta|turn_context|token_count|user_message|UserMessage|[a-z_]+_call)"/.test(l))return;
  let d;try{d=JSON.parse(l)}catch{return}const p=d.payload,t=Date.parse(d.timestamp);if(!p||!t)return;
  if(d.type==='session_meta'){if(meta)return;meta=p;cwd=p.cwd||'';if(cwd)dirs.add(cwd);
   // 스크립트로 돌린 실행, 하위 에이전트, 자동 실행은 직접 보낸 메시지가 아니다
   own=(!p.source||typeof p.source==='string'&&!/^(exec|mcp)$/.test(p.source))&&(!p.thread_source||p.thread_source==='user');return}
  if(d.type==='turn_context'){if(p.model)model=p.model;if(p.cwd&&p.cwd!==cwd){cwd=p.cwd;dirs.add(cwd)}return}
  const old=meta&&meta.subagent_history_start_ordinal>d.ordinal;
  if(d.type==='event_msg'){
   if(p.type==='token_count'){const u=p.info&&p.info.total_token_usage,o=p.info&&p.info.last_token_usage;if(!u)return;
    // 같은 값이 여러 번 저장되므로 누적값이 늘어난 만큼만 센다
    const g=k=>Math.max(0,prev&&u.total_tokens>=prev.total_tokens?(u[k]||0)-(prev[k]||0):(o||u)[k]||0);if(prev&&u.total_tokens===prev.total_tokens)return;
    const x=[g('output_tokens'),g('cached_input_tokens')];prev=u;if(!old)ev.push({t,m:model,x})}
   else{const it=p.item,s=p.type==='user_message'?p.message||'':p.type==='item_completed'&&it&&it.type==='UserMessage'?(it.content||[]).map(c=>c.text||'').join(' '):null;
    if(s===null||old)return;const h=s.length+':'+s.slice(0,300);say.push(h);ev.push({t,h,cwd,q:!skip.test(s.trim())})}
  }else if(d.type==='response_item'&&/_call$/.test(p.type)&&!old)tool(p).forEach((k,i)=>ev.push({t,k,id:(p.call_id||p.id||f+ev.length)+'/'+i}))});
 if(!ok||!meta)return;
 const id=meta.id||f;past.set(id,say);live.add(id);if(meta.session_id)live.add(meta.session_id);
 const from=past.get(meta.forked_from_id);let same=0,cut=0;
 if(from){while(same<say.length&&say[same]===from[same])same++;
  if(same){let n=0;cut=ev.findIndex(e=>e.h!==undefined&&n++===same);if(cut<0)cut=ev.length}}
 ev.slice(cut).forEach((e,i)=>{
  if(e.k){if(!T.has(e.id))T.set(e.id,[e.t,e.k,0,meta.session_id||id])}
  else if(e.x)M.set(id+'/'+(cut+i),[e.t,e.m,...e.x]);
  else if(own&&e.q)Q.set(id+'/'+(cut+i),[e.t,slug(e.cwd),meta.session_id||id,'codex'])});
}

// Kiro CLI 기록. 토큰은 남지 않으므로 메시지와 도구 실행만 센다. 같은 대화가 두 곳에 있을 수 있어 시각과 길이가 같은 메시지는 한 번만 센다
const kiroKind=(n,i)=>/^(shell|execute_bash|execute_cmd)$/.test(n)?shell(i.command):n==='use_aws'?'명령 실행':/^(fs_read|read|grep|glob|code)$/.test(n)?'파일 읽기·검색':/^(fs_write|write)$/.test(n)?edit(i.path):/^web_(search|fetch)$/.test(n)?'웹 조사':/^(subagent|use_subagent|delegate|spawn_run|task)$/.test(n)?'에이전트에 맡김':/^(thinking|dummy|summary)$/.test(n)?null:/___|^@|^API/.test(n)?'외부 서비스 연결':'기타';
const kiroTool=(id,n,t,i,s,x)=>{const k=kiroKind(n||'',i||{});if(k&&!T.has(id))T.set(id,[t,k,x,s])},kiroSay=(t,len,cwd,id)=>{const k='kiro/'+Math.round(t/1e3)+'/'+len;if(!Q.has(k))Q.set(k,[t,slug(cwd||''),id,'kiro'])};
function kiro(f){
 let j;try{j=JSON.parse(fs.readFileSync(f.slice(0,-1),'utf8'))}catch{return}
 // 하위 에이전트의 대화는 직접 보낸 메시지가 아니다. 되감기로 갈라진 대화는 센다
 const own=!j.parent_session_id||j.session_created_reason==='rewind';let t=Date.parse(j.created_at);
 each(f,l=>{const k=l.slice(0,60);if(!/"(Prompt|AssistantMessage)"/.test(k))return;let d;try{d=JSON.parse(l)}catch{return}
  const c=d.data&&d.data.content;if(!Array.isArray(c))return;
  if(d.kind==='Prompt'){const m=d.data.meta&&d.data.meta.timestamp;if(m)t=m<1e11?m*1e3:m;const s=c.map(b=>b&&b.kind==='text'&&typeof b.data==='string'?b.data:'').join(' ').trim();if(own&&s&&!s.startsWith('/'))kiroSay(t,s.length,j.cwd,j.session_id)}
  else for(const b of c)if(b&&b.kind==='toolUse'&&b.data)kiroTool(b.data.toolUseId,b.data.name,t,b.data.input,j.session_id,1)})}
function kiroDb(f){
 // 대화 내용은 꺼내지 않고 시각, 길이, 도구 이름, 실행한 명령의 앞부분과 파일 경로만 뽑는다
 const sql=(tb,id,at)=>`select json_array(${id},c.key,${at},json_extract(e.value,'$.user.timestamp'),json_extract(e.value,'$.request_metadata.request_start_timestamp_ms'),length(trim(json_extract(e.value,'$.user.content.Prompt.prompt'))),substr(trim(json_extract(e.value,'$.user.content.Prompt.prompt')),1,1)='/',json_extract(e.value,'$.request_metadata.tool_use_ids_and_names'),(select json_group_object(json_extract(u.value,'$.id'),coalesce(json_extract(u.value,'$.args.path'),substr(json_extract(u.value,'$.args.command'),1,300))) from json_each(e.value,'$.assistant.ToolUse.tool_uses') u where json_extract(u.value,'$.name') in ('execute_bash','execute_cmd','shell','fs_write','write'))) from ${tb} c,json_each(c.value,'$.history') e`;
 const py="import sqlite3,sys\nfor r in sqlite3.connect('file:'+sys.argv[1]+'?mode=ro',uri=True).execute(sys.stdin.read()):print(r[0])";
 const w=f.match(/^\\\\wsl\.localhost\\([^\\]+)(.*)/),p=w?w[2].replace(/\\/g,'/'):f,u=encodeURI(p.replace(/\\/g,'/')).replace(/[?#]/g,encodeURIComponent);
 const run=(c,a,q)=>cp.execFileSync(w?'wsl.exe':c,w?['-d',w[1],'--',c,...a]:a,{input:q,maxBuffer:1<<30,windowsHide:true,stdio:['pipe','pipe','ignore']}).toString().split('\n').filter(Boolean);
 const rows=q=>{let n=0;for(const go of[()=>{if(w)throw 0;const{DatabaseSync}=require('node:sqlite'),d=new DatabaseSync(f,{readOnly:true});try{return d.prepare(q).all().map(r=>Object.values(r)[0])}finally{d.close()}},()=>run('sqlite3',['-readonly',p],q+';'),()=>run('python3',['-c',py,u],q)])try{return go()}catch{n++}return null};
 const a=rows(sql('conversations_v2','c.conversation_id','c.created_at')),b=rows(sql('conversations',"json_extract(c.value,'$.conversation_id')",'null'));
 if(!a&&!b)console.log(L('Kiro의 예전 대화(DB)는 읽지 못해서 빠졌어요. Node.js 22.13 이상으로 돌리면 들어가요.','Could not read the older Kiro conversations (database), so they are not included. Node.js 22.13 or later can read them.'));
 for(const l of[...a||[],...b||[]]){let r;try{r=JSON.parse(l)}catch{continue}
  const[id,cwd,at,ts,ms,len,cmd,tl,ar]=r,t=Date.parse(ts)||ms||at;if(!t)continue;
  if(len&&!cmd)kiroSay(t,len,cwd,id);for(const x of Array.isArray(tl)?tl:[]){const a=ar&&ar[x[0]]||'';kiroTool(x[0],x[1],t,{command:a,path:a},id)}}}

// 대화 파일이 없어도 남는 흔적: 터미널 입력 기록, 사용 통계, 함께 만든 커밋. Claude Code는 30일이 지난 대화를 지운다
const key=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},X=new Map,K=new Map,used=new Set;
function traces({tool,base}){
 if(tool==='kiro')return;
 const rd=p=>{try{return fs.readFileSync(p,'utf8')}catch{return''}},see=t=>X.set(key(t),tool);
 const had=tool==='codex'?live:new Set([...Q.values()].map(x=>x[2]));
 rd(path.join(base,'history.jsonl')).split('\n').forEach((l,i)=>{let h;try{h=JSON.parse(l)}catch{return}
  const x=tool==='codex',t=x?h.ts*1e3:h.timestamp,s=((x?h.text:h.display)||'').trim(),id=x?h.session_id:h.sessionId;if(!t||!s)return;see(t);
  if(!s.startsWith('/')&&!had.has(id))Q.set(base+i,[t,slug(h.project||''),id,tool,1])});
 if(tool==='codex'){for(const m of rd(path.join(base,'config.toml')).matchAll(/^\[projects\.(?:"([^"\n]+)"|'([^'\n]+)')\]/gm))dirs.add(m[2]||m[1].replace(/\\\\/g,'\\'))}
 else{try{for(const a of JSON.parse(rd(path.join(base,'stats-cache.json'))).dailyActivity)if(a.messageCount)X.set(a.date,tool)}catch{}
  for(const p of [path.join(base,'..','.claude.json'),path.join(base,'.claude.json')])try{Object.keys(JSON.parse(rd(p)).projects).forEach(x=>dirs.add(x))}catch{}}
 return (base.match(/^\\\\wsl\.localhost\\([^\\]+)/)||[])[1]}
function commits(distro){
 // 맥에서 개발 도구가 없으면 git 이 설치 창을 띄우므로 먼저 확인한다
 if(process.platform==='darwin')try{cp.execFileSync('xcode-select',['-p'],{stdio:'ignore'})}catch{return}
 const win=process.platform==='win32',git=(dir,a)=>{const w=win&&dir.startsWith('/');if(w&&!distro)return'';
  try{return cp.execFileSync(w?'wsl.exe':'git',[...(w?['-d',distro,'--','git']:[]),'-C',dir,...a],{timeout:20000,windowsHide:true,maxBuffer:1<<28,stdio:['ignore','pipe','ignore']}).toString().trim()}catch{return''}};
 const tops=new Set,mail=new Set;
 for(const d of dirs){if([...tops].some(x=>d.replace(/\\/g,'/').toLowerCase().startsWith(x.toLowerCase()+'/')&&!/worktree/.test(d)))continue;const x=git(d,['rev-parse','--show-toplevel']);if(x)tops.add(x)}
 for(const x of tops){const m=git(x,['config','user.email']);if(m)mail.add(m)}
 if(!mail.size)return;
 for(const x of tops)for(const l of git(x,['log','--all','--no-merges','-i','-F','--since='+year+'-01-01',...[...mail].map(m=>'--author='+m),...[...used].map(u=>'--grep=Co-Authored-By: '+u),'--format=%H %at']).split('\n')){const[h,a]=l.split(' ');if(a&&new Date(a*1e3).getFullYear()===year)K.set(h,key(a*1e3))}
}
function total(){
 const model=m=>{const s=m.replace(/^.*?claude-/,'claude-').match(/^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/);return s?s[1][0].toUpperCase()+s[1].slice(1)+' '+s[2]+(s[3]?'.'+s[3]:''):/^(gpt-|o\d|codex-)/.test(m)?m.replace(/^gpt-/,'GPT-').replace(/-(?=[a-z])/g,' ').replace(/ [a-z]/g,x=>x.toUpperCase()).replace(/^c/,'C'):'기타'};
 const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]),p2=n=>String(n).padStart(2,'0'),Y=t=>new Date(t).getFullYear()===year;
 const r={year,days:{},hours:Array(24).fill(0),dow:Array(7).fill(0),prompts:0,responses:0,out:0,cache:0,by:{},old:0,clock:0,away:0,check:0,doc:0},pr={},ss=new Set,mo={},tl={};
 for(const u of used)r.by[u]=0;
 for(const[t,pj,s,u='claude',old]of Q.values()){if(!Y(t))continue;r.by[u]++;if(old)r.old++; // 지워진 대화의 메시지. 도구와 토큰이 남아 있지 않다
  const d=new Date(t),k=d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
  r.prompts++;r.days[k]=(r.days[k]||0)+1;r.hours[d.getHours()]++;r.dow[(d.getDay()+6)%7]++;pr[pj]=(pr[pj]||0)+1;ss.add(s)}
 for(const[t,m,o,c]of M.values()){if(!Y(t))continue;r.responses++;r.out+=o;r.cache+=c;const n=model(m);mo[n]=(mo[n]||0)+o}
 // 사람이 30분 넘게 말이 없는 동안 돌아간 도구도 센다
 const at=[...Q.values()].map(x=>x[0]).sort((a,b)=>a-b);let i=0;
 for(const[t,k0,x]of[...T.values()].sort((a,b)=>a[0]-b[0])){if(!Y(t))continue;const k=k0.replace('+','');tl[k]=(tl[k]||0)+1;if(k!==k0)r[k==='명령 실행'?'check':'doc']++;
  if(x)continue;while(i<at.length&&at[i]<=t)i++;r.clock++;if(i&&t-at[i-1]>18e5)r.away++}
 // 메시지 하나를 보내면 다음 메시지까지 도구가 몇 번 돌아가는지. 몇 번에 몰아 쓴 것에 흔들리지 않게 가운데 값을 쓴다
 const by=new Map,turn=[];for(const[t,,s,,old]of Q.values())if(!old)by.has(s)?by.get(s).push([t,0]):by.set(s,[[t,0]]);for(const l of by.values())l.sort((a,b)=>a[0]-b[0]);
 for(const[t,,,s]of T.values()){const l=by.get(s);if(!l)continue;let a=0,b=l.length;while(a<b){const m=a+b>>1;l[m][0]<=t?a=m+1:b=m}if(a)l[a-1][1]++}
 for(const l of by.values())for(const[t,n]of l)if(Y(t))turn.push(n);turn.sort((a,b)=>a-b);r.turn=turn.length<50?0:turn[turn.length>>1];
 const pv=Object.values(pr);r.sessions=ss.size;r.busy=pv.filter(x=>x>=20).length;r.top=Math.max(0,...pv);r.models=top(mo);r.tools=top(tl);
 r.commits={};for(const k of K.values())r.commits[k]=(r.commits[k]||0)+1;r.seen=[...X.keys()].filter(k=>k.startsWith(year+'-'));return r}

// 3. 결과 만들고 열기
const rs=roots(),NAME={claude:'Claude Code',codex:'Codex',kiro:'Kiro'};if(!rs.length){console.log(L('이 PC에서 Claude Code, Codex, Kiro 기록을 찾지 못했어요.','No Claude Code, Codex or Kiro history found on this computer.'));process.exit(1)}
for(const r of rs){
 if(r.tool==='kiro'){const fl=r.dirs.flatMap(d=>fs.readdirSync(d).filter(f=>f.endsWith('.jsonl')).map(f=>path.join(d,f)));
  console.log(L(`Kiro ${r.base} : 기록 파일 ${fl.length}개${r.db.length?'와 DB':''} 읽는 중 (많으면 몇 분 걸려요)`,`Kiro ${r.base}: reading ${fl.length} files${r.db.length?' and a database':''} (can take a few minutes)`));fl.forEach(kiro);r.db.forEach(kiroDb);continue}
 let fl=r.dirs.flatMap(d=>files(d).filter(f=>r.tool==='codex'?/^rollout-/.test(path.basename(f)):f.endsWith('.jsonl')).map(f=>[f,d]));
 console.log(L(`${NAME[r.tool]} ${r.base} : 기록 파일 ${fl.length}개 읽는 중`,`${NAME[r.tool]} ${r.base}: reading ${fl.length} files`));
 if(r.tool==='claude')for(const[f,d]of fl){const pj=path.relative(d,f).split(path.sep)[0].toLowerCase().split('--claude-worktrees-')[0],side=/[\\/]subagents[\\/]/.test(f);each(f,l=>line(l,pj,side))}
 else{const bn=f=>path.basename(f).replace(/\.zst$/,''),one=new Map;for(const[f]of fl)if(!one.has(bn(f))||!f.endsWith('.zst'))one.set(bn(f),f);
  for(const k of [...one.keys()].sort())codex(one.get(k))}}
if(packed)console.log(L(`압축된 Codex 기록 ${packed}개는 풀지 못해서 빠졌어요. Node.js 22.15 이상이나 VS Code에 들어 있는 것으로 돌리면 들어가요.`,`Could not unpack ${packed} compressed Codex files, so they are not included. Node.js 22.15 or later, or the one inside VS Code, can read them.`));
let distro;for(const r of rs)distro=traces(r)||distro;
const Y0=t=>new Date(t).getFullYear()===year;for(const q of Q.values())if(Y0(q[0]))used.add(q[3]||'claude');for(const[k,u]of X)if(k.startsWith(year+'-'))used.add(u);
console.log(L('대화 기록 밖의 흔적 찾는 중 (터미널 기록, 사용 통계, 커밋 날짜)','Looking for other traces (terminal history, usage stats, commit dates)'));commits(distro);
const d=total();if(!d.prompts){console.log(L(year+'년에 보낸 메시지가 없어요.','No messages found for '+year+'.'));process.exit(1)}
const put=(h,id,v)=>h.replace(`"${id}">null<`,()=>`"${id}">`+JSON.stringify(v).replace(/</g,'\\u003c')+'<');
let html=put(put(put(TEMPLATE,'gal',GAL),'en',EN),'data',{name:(process.argv[2]||'').slice(0,10),d,id:require('crypto').randomBytes(16).toString('hex')}); // id: 결산이 몇 번 만들어졌는지 세는 무작위 번호
if(GAL&&(GAL.api||GAL.url))html=html.replace("connect-src 'none'",()=>'connect-src '+(GAL.api||GAL.url+'c/'+(GAL.free?' '+GAL.free:'')));
// Codex처럼 작업 폴더 밖에 쓰지 못하게 막힌 곳에서는 지금 폴더에 저장한다
let out;for(const dir of [path.join(os.homedir(),'Downloads'),os.homedir(),process.cwd()]){if(!fs.existsSync(dir))continue;
 const f=path.join(dir,`${used.size>1?Object.keys(NAME).filter(u=>used.has(u)).join('-'):used.has('claude')?'claude-code':[...used][0]}-${year}-${L('결산','review')}.html`);try{fs.writeFileSync(f,html);out=f;break}catch{}}
if(!out){console.log(L('결과 파일을 저장할 곳이 없어요. 파일 쓰기 권한을 허용하고 다시 실행해주세요.','There is nowhere to save the result. Allow writing files and run it again.'));process.exit(1)}
const days=new Set([...Object.keys(d.days),...Object.keys(d.commits),...d.seen]).size;console.log(L(`메시지 ${d.prompts}개, ${days}일 집계 완료\n결과: ${out}`,`Counted ${d.prompts} messages over ${days} days\nResult: ${out}`));
if(!process.env.NO_OPEN)try{const w=process.platform==='win32',m=process.platform==='darwin';cp.spawn(w?'explorer.exe':m?'open':'xdg-open',[out],{detached:true,stdio:'ignore'}).on('error',()=>{}).unref()}catch{}
