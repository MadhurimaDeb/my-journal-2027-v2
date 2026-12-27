const adminEmail='OWNER_EMAIL'
const fail=(msg='Access denied',status=403)=>{throw new Response(msg,{status})}
const check=(ok,msg)=>{if(!ok)fail(msg,400)}
const id=()=>crypto.randomUUID()
const norm=v=>String(v||'').trim().toLowerCase()
const emailOf=v=>{let e=norm(v);check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)&&e.length<255,'Enter a valid email');return e}
const str=(v,n)=>{check(typeof v==='string'&&v.trim()&&v.length<=n,'Check the text length');return v.trim()}
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
async function handle(req,env){
 const url=new URL(req.url),uid=req.headers.get('oai-authenticated-user-id'),email=norm(req.headers.get('oai-authenticated-user-email'))
 if(!uid||!email)fail('Sign in to the private preview first',401)
 const admin=email===adminEmail,now=Date.now()
 if(req.method==='GET'&&['/','/shared','/shared/','/manage'].includes(url.pathname)){
 if(url.pathname==='/manage'&&!admin)fail()
 
 return new Response(url.pathname==='/manage'?management:admin&&url.pathname==='/'?journal.replace('OWNER_SCOPE_9',encodeURIComponent(uid)):shared,{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}})
 }
 if(!['/api/shared','/api/personal'].includes(url.pathname)||req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('x-journal')!=='7')fail()
 const db=env.DB,stmt=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql)
 const one=(...a)=>stmt(...a).first(),all=async(...a)=>(await stmt(...a).all()).results,run=(...a)=>stmt(...a).run()
 if(url.pathname==='/api/personal'){
 if(!admin)fail()
 const latest=await one('SELECT rev,saved,digest FROM journal_versions WHERE uid=? ORDER BY rev DESC LIMIT 1',uid)
 const rev=latest?.rev||0
 const op=url.searchParams.get('op')
 if(op==='status')return {rev,at:latest?.saved,digest:latest?.digest}
 if(op==='history')return all('SELECT rev,saved FROM journal_versions WHERE uid=? ORDER BY rev DESC LIMIT 15',uid)
 if(op==='verify'){
 const match=await one('SELECT rev FROM journal_versions WHERE uid=? AND digest=? LIMIT 1',uid,url.searchParams.get('digest')||'')
 return {valid:!!match}
 }
 if(op==='read'){
 const n=Number(url.searchParams.get('rev')||rev)
 if(!n&&!rev)return {rev:0}
 const row=await one('SELECT * FROM journal_versions WHERE uid=? AND rev=? AND rev>?',uid,n,rev-15)
 if(!row)fail('Version no longer available',404)
 const file=await env.BUCKET.get(row.object_key)
 if(!file)fail('Saved data unavailable. Try again.',503)
 return new Response(file.body,{headers:{...headers,'Content-Type':'application/json','x-revision':String(n),'x-digest':row.digest}})
 }
 if(op!=='save')fail()
 const base=url.searchParams.get('rev')
 if(base!==String(rev))fail('A newer journal exists',409)
 const limit=12*1024*1024
 if(+req.headers.get('content-length')>limit)fail('Journal exceeds 12 MB',413)
 const bytes=await req.arrayBuffer()
 if(bytes.byteLength>limit)fail('Journal exceeds 12 MB',413)
 let snapshot
 try{snapshot=JSON.parse(new TextDecoder().decode(bytes))}catch{fail('Invalid snapshot',400)}
 check(snapshot?.format==='my-journal-v4'&&snapshot.version===1&&snapshot.profiles?.[0]?.entries,'Invalid snapshot')
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 if(latest?.digest===digest)return {rev,digest}
 const key='personal/'+id()
 await env.BUCKET.put(key,bytes)
 const result=await run('INSERT OR IGNORE INTO journal_versions VALUES (?,?,?,?,?)',uid,rev+1,key,now,digest)
 if(!result.meta.changes){await env.BUCKET.delete(key);fail('A newer journal exists',409)}
 if(rev>=15){
 const old=await one('SELECT object_key FROM journal_versions WHERE uid=? AND rev=?',uid,rev-14)
 if(old)await env.BUCKET.delete(old.object_key).catch(()=>{})
 }
 return {rev:rev+1,digest}
 }
 const multipart=req.headers.get('content-type')?.includes('multipart/form-data')
 if(+req.headers.get('content-length')>5500000)fail('Maximum file size is 5 MB',413)
 const b=multipart?Object.fromEntries(await req.formData()):await req.json(),{op,room}=b
 const plan=await one('SELECT * FROM plans WHERE email=?',email)
 const paid=!!(plan&&plan.until_ms>now)
 if(op==='plans'||op==='grant'){
 if(!admin)fail()
 if(op==='grant'){
 const address=emailOf(b.email),days={Monthly:30,Yearly:365,Lifetime:99999,Revoke:0}[b.plan]
 check(Number.isInteger(days),'Choose a plan')
 await run('INSERT OR REPLACE INTO plans VALUES (?,?,?)',address,b.plan,now+days*86400000)
 }
 return all('SELECT * FROM plans ORDER BY email')
 }
 if(op==='identity')return {email}
 if(op==='list')return {email,paid,rooms:await all("SELECT r.*,s.role FROM rooms r JOIN seats s ON s.room=r.id LEFT JOIN plans p ON p.email=r.owner WHERE s.uid=? AND s.email=? AND (?=1 OR (s.role='Guest' AND r.kind IN ('Project','Trip') AND p.until_ms>?))",uid,email,+paid,now)}
 if(op==='create'){
 if(!paid)fail('An active preview plan is required')
 check(['Trip','Project','Study','Couple'].includes(b.kind),'Choose a space')
 const key=id()
 await db.batch([stmt('INSERT INTO rooms VALUES (?,?,?,?)',key,str(b.name,90),b.kind,email),stmt("INSERT INTO seats VALUES (?,?,?,'Owner',NULL,0)",key,email,uid)])
 return {id:key}
 }
 if(op==='accept'){
 const invite=await one('SELECT s.*,r.kind,p.until_ms FROM seats s JOIN rooms r ON r.id=s.room LEFT JOIN plans p ON p.email=r.owner WHERE token=? AND s.email=? AND s.uid IS NULL AND s.expires>?',str(b.token,64),email,now)
 if(!invite)fail('Invitation invalid, expired or addressed to another email')
 if(invite.role==='Guest'?!(invite.until_ms>now):!paid)fail('An active plan is required')
 const result=await run('UPDATE seats SET uid=?,token=NULL WHERE token=? AND email=? AND uid IS NULL',uid,b.token,email)
 if(!result.meta.changes)fail()
 return {id:invite.room}
 }
 const r=await one('SELECT r.*,s.role,p.until_ms FROM rooms r JOIN seats s ON s.room=r.id LEFT JOIN plans p ON p.email=r.owner WHERE r.id=? AND s.uid=? AND s.email=?',str(room,48),uid,email)
 if(!r||(!paid&&!(r.role==='Guest'&&['Trip','Project'].includes(r.kind)&&r.until_ms>now)))fail('This membership is inactive')
 const owner=r.role==='Owner'&&r.owner===email
 if(op==='request'){
 if(owner||r.kind==='Couple')fail()
 const target=emailOf(b.email)
 check(target!==email&&target!==r.owner,'Choose another email')
 await run('DELETE FROM member_requests WHERE room=? AND expires<=?',room,now)
 const result=await run("INSERT OR IGNORE INTO member_requests SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM seats WHERE room=? AND email=? AND (uid IS NOT NULL OR expires>?)) AND (SELECT COUNT(*) FROM member_requests WHERE room=? AND requester=?)<10",id(),room,email,target,now+604800000,room,target,now,room,email)
 check(result.meta.changes,'Already a member, invited, pending or request limit reached.')
 return {}
 }
 if(op==='reject'){
 if(!owner)fail()
 await run('DELETE FROM member_requests WHERE id=? AND room=?',str(b.request,48),room)
 return {}
 }
 if(op==='invite'||op==='remove'||op==='approve'){
 if(!owner)fail()
 const request=op==='approve'?await one('SELECT * FROM member_requests WHERE id=? AND room=? AND expires>?',str(b.request,48),room,now):null
 if(op==='approve'&&!request)fail('Request unavailable',409)
 const target=request?request.target:emailOf(b.email)
 check(target!==email,'Choose another email')
 if(op==='remove'){
 await db.batch([stmt("DELETE FROM seats WHERE room=? AND email=? AND role!='Owner'",room,target),stmt('DELETE FROM member_requests WHERE room=? AND (requester=? OR target=?)',room,target,target)])
 return {}
 }
 const guest=['Project','Trip'].includes(r.kind)&&b.role==='Guest'
 const token=id(),expires=now+7*86400000
 await run('DELETE FROM seats WHERE room=? AND uid IS NULL AND expires<=?',room,now)
 const [result]=await db.batch([
 stmt("INSERT OR IGNORE INTO seats SELECT ?,?,NULL,?,?,? WHERE (?='' OR EXISTS (SELECT 1 FROM member_requests WHERE id=? AND room=? AND target=? AND expires>?)) AND (SELECT COUNT(*) FROM seats WHERE room=?)<?",room,target,guest?'Guest':'Member',token,expires,request?.id||'',request?.id||'',room,target,now,room,r.kind==='Couple'?2:30),
 stmt('DELETE FROM member_requests WHERE room=? AND target=? AND EXISTS (SELECT 1 FROM seats WHERE room=? AND email=? AND token=?)',room,target,room,target,token)
 ])
 check(result.meta.changes,'Already invited or space full. Remove an invitation to replace it.')
 return {token,email:target}
 }
 const visible="room=? AND (kind!='Gift' OR author=?)"
 if(op==='read'){
 const members=await all("SELECT email,role,uid IS NOT NULL AS active FROM seats WHERE room=? AND (uid IS NOT NULL OR (?=1 AND expires>?))",room,+owner,now)
 const posts=await all("SELECT id,label,kind,CASE WHEN kind='Capsule' AND due>? THEN NULL ELSE body END AS body,due,assigned,amount,done,filename,created FROM posts WHERE "+visible+" ORDER BY created DESC",new Date(now).toISOString().slice(0,10),room,uid)
 const requests=await all('SELECT id,requester,target FROM member_requests WHERE room=? AND expires>? AND (?=1 OR requester=?)',room,now,+owner,email)
 return {members,posts,requests}
 }
 if(op==='toggle'||op==='download'){
 const item=await one('SELECT * FROM posts WHERE id=? AND '+visible,str(b.id,48),room,uid)
 if(!item)fail()
 if(op==='toggle'){
 check(item.kind==='Task','Select a task')
 await run('UPDATE posts SET done=? WHERE id=?',+!!b.done,item.id)
 return {}
 }
 if(!item.filename)fail()
 const file=await env.BUCKET.get(item.id)
 if(!file)fail('File unavailable',404)
 return new Response(file.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment'}})
 }
 if(op!=='post')fail()
 const {kind}=b,key=id(),due=b.due||'',assigned=b.assigned||''
 check(['Note','Event','Task','Expense','File',...(r.kind==='Couple'?['Thought','Gift','Capsule','Date']:[])].includes(kind),'Invalid type')
 if(due||['Capsule','Event','Date'].includes(kind))check(/^\d{4}-\d\d-\d\d$/.test(due)&&Number.isFinite(Date.parse(due))&&new Date(due).toISOString().startsWith(due),'Choose a date')
 if(kind==='Capsule')check(Date.parse(due)>now,'Choose a future date')
 if(assigned)check(kind==='Task'&&!!await one('SELECT email FROM seats WHERE room=? AND uid IS NOT NULL AND email=?',room,assigned),'Choose a member')
 const amount=kind==='Expense'?Math.round(Number(b.amount)*100):0
 if(kind==='Expense')check(Number.isSafeInteger(amount)&&amount>0&&amount<1e12,'Enter a positive amount')
 const body=str(b.body,4000),file=b.file
 if(kind==='File'){
 check(file?.size>0&&file.size<=5242880,'Choose a file up to 5 MB')
 await env.BUCKET.put(key,file.stream())
 }
 await run('INSERT INTO posts VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',key,room,uid,email,kind,body,due,amount,assigned,0,now,kind==='File'?file.type:'',kind==='File'?file.name.slice(0,160):'')
 return {}
}
export default {async fetch(req,env){
 try{const out=await handle(req,env);return out instanceof Response?out:Response.json(out,{headers})}
 catch(e){if(e instanceof Response)return new Response(e.body,{status:e.status,headers});return new Response('Unable to complete this request',{status:500,headers})}
}}
