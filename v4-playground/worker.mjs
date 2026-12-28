const adminEmail='OWNER_EMAIL'
const fail=(msg='Access denied',status=403)=>{throw new Response(msg,{status})}
const check=(ok,msg)=>{if(!ok)fail(msg,400)}
const id=()=>crypto.randomUUID()
const norm=v=>String(v||'').trim().toLowerCase()
const emailOf=v=>{let e=norm(v);check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)&&e.length<255,'Enter a valid email');return e}
const str=(v,n)=>{check(typeof v==='string'&&v.trim()&&v.length<=n,'Check the text length');return v.trim()}
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const paidTypes=['Monthly','Yearly','Lifetime']
function expiry10(name,now,prior){
 if(name==='Revoke')return 0
 if(name==='Lifetime')return 253402300799000
 if(name==='Trial')return now+7*86400000
 check(paidTypes.includes(name),'Choose a plan')
 const date=new Date(Math.max(now,prior||0)),day=date.getUTCDate()
 date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+(name==='Monthly'?1:12))
 date.setUTCDate(Math.min(day,new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate()))
 return date.getTime()
}
async function lookup10(env,email){
 if(!env.V3_LOOKUP_TOKEN||!env.V3_PUBLISHABLE_KEY)fail('Membership verification unavailable',503)
 const res=await fetch('https://tiemibwzkdejzzijswgn.supabase.co/rest/v1/rpc/journal_v4_lookup',{method:'POST',redirect:'error',headers:{apikey:env.V3_PUBLISHABLE_KEY,'x-journal-lookup':env.V3_LOOKUP_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({address:email})})
 if(!res.ok)fail('Membership verification unavailable',503)
 const row=await res.json()
 const plan=({monthly:'Monthly',paid:'Lifetime',yearly:'Yearly',lifetime:'Lifetime',trial:'Trial'})[row.plan]
 if(!plan||row.revoked!==false)return null
 const until_ms=plan==='Lifetime'&&!row.ends?253402300799000:Date.parse(row.ends)
 return Number.isFinite(until_ms)?{plan,until_ms,email}:null
}
async function handle(req,env){
 const url=new URL(req.url),uid=req.headers.get('oai-authenticated-user-id'),email=norm(req.headers.get('oai-authenticated-user-email'))
 if(!uid||!email)fail('Sign in to the private preview first',401)
 const admin=email===adminEmail,now=Date.now()
 if(req.method==='GET'&&url.pathname==='/offline.html')return new Response(notebook,{headers:{...headers,'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",...(url.searchParams.has('open')?{}:{'Content-Disposition':'attachment; filename="Journal-offline.html"'})}})
 const db=env.DB,stmt=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql)
 const one=(...a)=>stmt(...a).first(),all=async(...a)=>(await stmt(...a).all()).results,run=(...a)=>stmt(...a).run()
 const linked=env.MEMBERSHIP_SOURCE==='v3'
 const membership=async address=>linked?lookup10(env,address):one('SELECT * FROM plans WHERE email=?',address)
 const plan=await membership(email),eligible=!!(plan&&plan.until_ms>now&&[...paidTypes,'Trial'].includes(plan.plan)),paid=eligible&&paidTypes.includes(plan.plan)
 const sponsor=async address=>{const p=await membership(address);return !!(p&&p.until_ms>now&&paidTypes.includes(p.plan))}
 if(req.method==='GET'&&['/','/shared','/shared/','/manage','/account','/journal'].includes(url.pathname)){
 if(url.pathname==='/manage'&&!admin)fail()
 if(url.pathname==='/journal'&&!eligible&&!admin)fail('Active membership required')
 const root=url.pathname==='/'||url.pathname==='/journal'
 const html=url.pathname==='/manage'?management:url.pathname==='/account'?accountPage:root&&admin?journal:root&&eligible?memberJournal:shared
 return new Response(html.replaceAll('OWNER_SCOPE_9',encodeURIComponent(uid)),{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}})
 }
 if(!['/api/shared','/api/personal'].includes(url.pathname)||req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('x-journal')!=='7')fail()
 if(url.pathname==='/api/personal'){
 if(!admin&&!eligible)fail()
 const latest=await one('SELECT rev,saved,digest FROM journal_versions WHERE uid=? ORDER BY rev DESC LIMIT 1',uid)
 const rev=latest?.rev||0,today=Math.floor(now/86400000)
 const kept="uid=? AND (rev>? OR rev IN (SELECT rev FROM journal_checkpoints WHERE uid=? AND day_number>?))"
 const values=[uid,rev-15,uid,today-30]
 const op=url.searchParams.get('op')
 if(op==='status')return {rev,at:latest?.saved,digest:latest?.digest}
 if(op==='history')return all('SELECT rev,saved FROM journal_versions WHERE '+kept+' ORDER BY rev DESC',...values)
 if(op==='verify'){
 const match=await one('SELECT rev FROM journal_versions WHERE uid=? AND digest=? LIMIT 1',uid,url.searchParams.get('digest')||'')
 return {valid:!!match}
 }
 if(op==='read'){
 const n=Number(url.searchParams.get('rev')||rev)
 if(!n&&!rev)return {rev:0}
 const row=await one('SELECT * FROM journal_versions WHERE rev=? AND '+kept,n,...values)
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
 const [result]=await db.batch([stmt('INSERT OR IGNORE INTO journal_versions VALUES (?,?,?,?,?)',uid,rev+1,key,now,digest),stmt('INSERT OR REPLACE INTO journal_checkpoints SELECT uid,?,rev FROM journal_versions WHERE uid=? AND rev=? AND object_key=?',today,uid,rev+1,key)])
 if(!result.meta.changes){await env.BUCKET.delete(key);fail('A newer journal exists',409)}
 if(rev>=15){
 const old=await one('SELECT object_key FROM journal_versions WHERE uid=? AND rev=?',uid,rev-14)
 if(old&&!await one('SELECT 1 FROM journal_checkpoints WHERE uid=? AND rev=?',uid,rev-14))await env.BUCKET.delete(old.object_key).catch(()=>{})
 const expired=await all('SELECT v.object_key,v.rev FROM journal_checkpoints c JOIN journal_versions v ON v.uid=c.uid AND v.rev=c.rev WHERE c.uid=? AND c.day_number<=? AND c.rev<=?',uid,today-30,rev-14)
 for(const old of expired){
 await env.BUCKET.delete(old.object_key)
 await run('DELETE FROM journal_checkpoints WHERE uid=? AND rev=?',uid,old.rev)
 }
 }
 return {rev:rev+1,digest}
 }
 const multipart=req.headers.get('content-type')?.includes('multipart/form-data')
 if(+req.headers.get('content-length')>5500000)fail('Maximum file size is 5 MB',413)
 const b=multipart?Object.fromEntries(await req.formData()):await req.json(),{op,room}=b
 if(op==='account'){
 return {email,journalAccess:admin||eligible,plan:plan?.plan||'No plan',until:plan?.until_ms||0,paid,eligible,linked,requests:await all('SELECT * FROM membership_requests WHERE email=? ORDER BY created DESC LIMIT 12',email),messages:await all('SELECT * FROM messages WHERE email=? ORDER BY created DESC LIMIT 30',email)}
 }
 if(op==='submit'){
 if(linked)fail('Use the live membership portal',409)
 check(paidTypes.includes(b.plan),'Choose a paid plan')
 const reference=str(b.reference,64).toUpperCase()
 check(/^[A-Z0-9-]{6,64}$/.test(reference),'Use a payment reference of 6–64 letters, digits or hyphens.')
 const result=await run("INSERT OR IGNORE INTO membership_requests VALUES(?,?,?,?,?,'Pending',NULL)",id(),email,b.plan,reference,now)
 check(result.meta.changes,'Check the reference or wait for your pending review.')
 return {}
 }
 if(op==='message'){
 const body=str(b.body,1800)
 const result=await run('INSERT INTO messages SELECT ?,?,?,?,NULL,NULL WHERE (SELECT count(*) FROM messages WHERE email=? AND created>?)<10',id(),email,body,now,email,now-86400000)
 check(result.meta.changes,'Daily feedback limit reached.')
 return {}
 }
 if(['plans','grant','review','desk','reply'].includes(op)){
 if(!admin)fail()
 if(op==='desk')return {linked,plans:await all('SELECT * FROM plans ORDER BY email'),queue:await all("SELECT * FROM membership_requests ORDER BY (status='Pending') DESC, created DESC LIMIT 300"),messages:await all('SELECT * FROM messages ORDER BY (reply IS NULL) DESC, created DESC LIMIT 300'),history:await all('SELECT * FROM membership_log ORDER BY created DESC LIMIT 100')}
 if(op==='reply'){
 const saved=await run('UPDATE messages SET reply=?,answered=? WHERE id=? AND reply IS NULL',str(b.reply,1800),now,str(b.id,64))
 check(saved.meta.changes,'This message has already been handled.')
 return {}
 }
 if(op==='grant'||op==='review'){
 if(linked)fail('Live mode is read-only',409)
 const review=op==='review'
 const ticket=review?await one("SELECT * FROM membership_requests WHERE id=? AND status='Pending'",str(b.id,64)):null
 if(review&&!ticket)fail('Request already reviewed',409)
 if(review&&b.decision==='Decline'){
 const result=await run("UPDATE membership_requests SET status='Declined',reviewed=? WHERE id=? AND status='Pending'",now,ticket.id)
 check(result.meta.changes,'Already decided');return {}
 }
 if(review)check(b.decision==='Approve'&&b.verified===true,'Verify the payment before approval.')
 const address=ticket?.email||emailOf(b.email),name=ticket?.plan||b.plan
 check([...paidTypes,'Trial','Revoke'].includes(name),'Invalid plan')
 const prior=await one('SELECT * FROM plans WHERE email=?',address)
 if(name==='Trial'&&prior)fail('Trials are only available on a first membership',409)
 if(name==='Revoke'&&!prior)fail('No membership to revoke',409)
 if(name!=='Revoke'&&prior?.plan==='Lifetime'&&prior.until_ms>now)fail('Lifetime access already active',409)
 const end=expiry10(name,now,prior?.plan==='Trial'?0:prior?.until_ms),logId=id()
 const batch=[
 stmt("INSERT OR IGNORE INTO membership_log SELECT ?,?,?,?,?,? WHERE COALESCE((SELECT until_ms FROM plans WHERE email=?),-1)=? AND (? IS NULL OR EXISTS(SELECT 1 FROM membership_requests WHERE id=? AND status='Pending'))",logId,address,name,now,end,ticket?.id||null,address,prior?.until_ms??-1,ticket?.id||null,ticket?.id||null),
 stmt('INSERT OR REPLACE INTO plans SELECT email,action,until_ms FROM membership_log WHERE id=?',logId)]
 if(ticket)batch.push(stmt("UPDATE membership_requests SET status='Approved',reviewed=? WHERE id=? AND EXISTS(SELECT 1 FROM membership_log WHERE id=?)",now,ticket.id,logId))
 const results=await db.batch(batch)
 if(!results[0].meta.changes)fail('Membership changed. Refresh and review again.',409)
 return {}
 }
 return all('SELECT * FROM plans ORDER BY email')
 }
 if(op==='identity')return {email}
 if(op==='list'){
 const joined=await all('SELECT r.*,s.role FROM rooms r JOIN seats s ON s.room=r.id WHERE s.uid=? AND s.email=?',uid,email)
 const rooms=[]
 for(const r of joined)if(paid||(r.role==='Guest'&&['Project','Trip'].includes(r.kind)&&await sponsor(r.owner)))rooms.push(r)
 const counts=await all("SELECT s.room,COUNT(*) AS n FROM seats s JOIN (SELECT room,created,label AS actor FROM posts WHERE kind!='Gift' UNION ALL SELECT room,created,actor FROM discussions) a ON a.room=s.room LEFT JOIN room_reads rr ON rr.uid=s.uid AND rr.room=s.room WHERE s.uid=? AND s.email=? AND a.actor!=? AND a.created>COALESCE(rr.seen,0) GROUP BY s.room",uid,email,email)
 for(const r of rooms)r.unread=counts.find(x=>x.room===r.id)?.n||0
 return {email,paid,eligible,rooms}
 }
 if(op==='create'){
 if(!paid)fail('An active preview plan is required')
 check(['Trip','Project','Study','Couple'].includes(b.kind),'Choose a space')
 const key=id()
 await db.batch([stmt('INSERT INTO rooms VALUES (?,?,?,?)',key,str(b.name,90),b.kind,email),stmt("INSERT INTO seats VALUES (?,?,?,'Owner',NULL,0)",key,email,uid)])
 return {id:key}
 }
 if(op==='accept'){
 const invite=await one('SELECT s.*,r.kind,r.owner FROM seats s JOIN rooms r ON r.id=s.room WHERE token=? AND s.email=? AND s.uid IS NULL AND s.expires>?',str(b.token,64),email,now)
 if(!invite)fail('Invitation invalid, expired or addressed to another email')
 if(invite.role==='Guest'?!(await sponsor(invite.owner)):!paid)fail('An active plan is required')
 const result=await run('UPDATE seats SET uid=?,token=NULL WHERE token=? AND email=? AND uid IS NULL',uid,b.token,email)
 if(!result.meta.changes)fail()
 return {id:invite.room}
 }
 const r=await one('SELECT r.*,s.role FROM rooms r JOIN seats s ON s.room=r.id WHERE r.id=? AND s.uid=? AND s.email=?',str(room,48),uid,email)
 if(!r||(!paid&&!(r.role==='Guest'&&['Trip','Project'].includes(r.kind)&&await sponsor(r.owner))))fail('This membership is inactive')
 const owner=r.role==='Owner'&&r.owner===email
 const pair=r.kind==='Couple'
 const closed=pair&&!!await one('SELECT 1 FROM closed_pairs WHERE room=?',room)
 const viewer=!!await one('SELECT 1 FROM room_rights WHERE room=? AND email=?',room,email)
 if(op==='rights'){
 if(!owner||pair)fail()
 const target=emailOf(b.email)
 check(target!==email&&!!await one('SELECT 1 FROM seats WHERE room=? AND email=?',room,target),'Choose a member')
 if(b.readOnly===true)await run('INSERT OR IGNORE INTO room_rights VALUES(?,?)',room,target)
 else await run('DELETE FROM room_rights WHERE room=? AND email=?',room,target)
 return {}
 }
 if(op==='leave'||op==='remove'){
 if(op==='leave'?owner:!owner)fail()
 const target=op==='leave'?email:emailOf(b.email)
 const seat=await one("SELECT uid FROM seats WHERE room=? AND email=? AND role!='Owner'",room,target)
 check(seat,'Choose a member')
 const commands=[stmt("DELETE FROM seats WHERE room=? AND email=? AND role!='Owner'",room,target),stmt('DELETE FROM room_rights WHERE room=? AND email=?',room,target),stmt('DELETE FROM member_requests WHERE room=? AND (requester=? OR target=?)',room,target,target)]
 if(pair&&seat.uid)commands.push(stmt('INSERT OR IGNORE INTO closed_pairs VALUES(?)',room))
 await db.batch(commands)
 return {}
 }
 if(closed&&['invite','approve'].includes(op))fail('Start a new space for another partner',409)
 if(viewer&&['post','toggle','comment','react'].includes(op))fail('Read-only membership',409)
 if(op==='comment'||op==='react'){
 const post=str(b.id,48)
 const item=await one("SELECT kind FROM posts WHERE id=? AND room=? AND kind!='Gift' AND (kind!='Capsule' OR due<=?)",post,room,new Date(now).toISOString().slice(0,10))
 if(!item)fail()
 if(op==='comment')await run('INSERT INTO discussions VALUES(?,?,?,?,?,?)',id(),room,post,email,str(b.body,900),now)
 else if(b.emoji==='')await run('DELETE FROM reactions WHERE room=? AND post=? AND actor=?',room,post,email)
 else{
 check(['❤️','👍','🎉'].includes(b.emoji),'Select a reaction')
 await run('INSERT OR REPLACE INTO reactions VALUES(?,?,?,?)',room,post,email,b.emoji)
 }
 return {}
 }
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
 if(op==='invite'||op==='approve'){
 if(!owner)fail()
 const request=op==='approve'?await one('SELECT * FROM member_requests WHERE id=? AND room=? AND expires>?',str(b.request,48),room,now):null
 if(op==='approve'&&!request)fail('Request unavailable',409)
 const target=request?request.target:emailOf(b.email)
 check(target!==email,'Choose another email')

 const guest=['Project','Trip'].includes(r.kind)&&b.role==='Guest'
 const token=id(),expires=now+7*86400000
 await db.batch([stmt('DELETE FROM room_rights WHERE room=? AND email IN (SELECT email FROM seats WHERE room=? AND uid IS NULL AND expires<=?)',room,room,now),stmt('DELETE FROM seats WHERE room=? AND uid IS NULL AND expires<=?',room,now)])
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
 const rights=await all('SELECT email FROM room_rights WHERE room=?',room)
 for(const m of members)m.viewer=rights.some(x=>x.email===m.email)
 const comments=await all('SELECT post,actor,created,body FROM discussions WHERE room=? ORDER BY created',room)
 const reactions=await all('SELECT post,actor,emoji FROM reactions WHERE room=?',room)
 const shares=await all('SELECT post,email,cents FROM shares WHERE room=?',room)
 const seen=await one('SELECT seen FROM room_reads WHERE room=? AND uid=?',room,uid)
 if(!seen||posts.some(x=>x.created>seen.seen)||comments.some(x=>x.created>seen.seen))await run('INSERT OR REPLACE INTO room_reads VALUES(?,?,?)',room,uid,now)
 return {members,posts,requests,comments,reactions,shares,viewer,closed}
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
 check(['Note','Event','Task','Expense','Settlement','File',...(r.kind==='Couple'?['Thought','Gift','Capsule','Date']:[])].includes(kind),'Invalid type')
 if(due||['Capsule','Event','Date'].includes(kind))check(/^\d{4}-\d\d-\d\d$/.test(due)&&Number.isFinite(Date.parse(due))&&new Date(due).toISOString().startsWith(due),'Choose a date')
 if(kind==='Capsule')check(Date.parse(due)>now,'Choose a future date')
 if(kind==='Settlement')check(assigned&&assigned!==email,'Choose the member you paid')
 if(assigned)check(['Task','Settlement'].includes(kind)&&!!await one('SELECT email FROM seats WHERE room=? AND uid IS NOT NULL AND email=?',room,assigned),'Choose a member')
 const amount=['Expense','Settlement'].includes(kind)?Math.round(Number(b.amount)*100):0
 if(['Expense','Settlement'].includes(kind))check(Number.isSafeInteger(amount)&&amount>0&&amount<1e12,'Enter a positive amount')
 const body=str(b.body,4000),file=b.file
 if(kind==='File'){
 check(file?.size>0&&file.size<=5242880,'Choose a file up to 5 MB')
 await env.BUCKET.put(key,file.stream())
 }
 const add=stmt('INSERT INTO posts VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',key,room,uid,email,kind,body,due,amount,assigned,0,now,kind==='File'?file.type:'',kind==='File'?file.name.slice(0,160):'')
 const batch=[add]
 if(kind==='Expense'&&b.split==='equal'){
 const people=await all('SELECT email FROM seats WHERE room=? AND uid IS NOT NULL ORDER BY email',room)
 check(people.length>1,'An equal split requires another joined member')
 people.forEach((m,i)=>batch.push(stmt('INSERT INTO shares VALUES(?,?,?,?)',room,key,m.email,Math.floor(amount/people.length)+(i<amount%people.length?1:0))))
 }
 await db.batch(batch)
 return {}
}
export default {async fetch(req,env){
 try{const out=await handle(req,env);return out instanceof Response?out:Response.json(out,{headers})}
 catch(e){if(e instanceof Response)return new Response(e.body,{status:e.status,headers});return new Response('Unable to complete this request',{status:500,headers})}
}}
