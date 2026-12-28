import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
const db=new DatabaseSync(':memory:'),files=new Map()
db.exec(fs.readFileSync('drizzle/0000_collaboration.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0001_member_requests.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0002_journal_versions.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0003_membership_desk.sql','utf8'))
const env={DB:{prepare(sql){let s=db.prepare(sql),v=[];return {bind(...a){v=a;return this},run:()=>({meta:s.run(...v)}),first:()=>s.get(...v),all:()=>({results:s.all(...v)})}},batch:arr=>arr.map(x=>x.run())},BUCKET:{delete:async k=>files.delete(k),put:async(k,b)=>files.set(k,await new Response(b).text()),get:k=>({body:files.get(k)})}}
const a='owner@test.co',b='member@test.co',c='guest@test.co'
let room=''
async function call(email,op,args={},status=200){
 let body={op,room,...args}
 if(args.file){const f=new FormData();for(let [k,v] of Object.entries(body))f.set(k,v);body=f}else body=JSON.stringify(body)
 const r=await worker.fetch(new Request('https://test.local/api/shared',{method:'POST',headers:{origin:'https://test.local','x-journal':'7','oai-authenticated-user-id':email,'oai-authenticated-user-email':email},body}),env)
 const t=await r.text();assert.equal(r.status,status,op+' '+t.slice(0,120));if(status===200)return op==='download'?t:JSON.parse(t)
}
const grant=(e,t)=>db.prepare('INSERT OR REPLACE INTO plans VALUES (?,?,?)').run(e,'Monthly',t)
grant(a,Date.now()+86400000)
await call(c,'plans',{},403)
await call(c,'create',{kind:'Trip',name:'No'},403)
for(const kind of ['Trip','Project','Study','Couple']){
 room=(await call(a,'create',{kind,name:'Sample'})).id
 const guest=['Trip','Project'].includes(kind)
 const {token}=await call(a,'invite',{email:b,role:'Guest'})
 await call(c,'accept',{token},403)
 await call(c,'read',{},403)
 grant(b,0)
 if(!guest){await call(b,'accept',{token},403);grant(b,Date.now()+86400000)}
 await call(b,'accept',{token})
 await call(b,'accept',{token},403)
 await call(b,'invite',{email:c},403)
 await call(b,'remove',{email:a},403)
 await call(b,'grant',{email:b,plan:'Lifetime'},403)
 if(kind==='Couple'){await call(b,'request',{email:c},403)}
 else{
 const output=await call(b,'request',{email:c,role:'Owner'})
 assert.deepEqual(output,{})
 await call(c,'read',{},403)
 const req=(await call(a,'read')).requests[0]
 assert.equal(req.requester,b)
 await call(b,'approve',{request:req.id},403)
 await call(b,'reject',{request:req.id},403)
 await call(a,'reject',{request:req.id})
 await call(a,'approve',{request:req.id},409)
 await call(b,'request',{email:c})
 const second=(await call(a,'read')).requests[0]
 const approval=await call(a,'approve',{request:second.id,role:'Guest',email:a})
 assert.equal(approval.email,c)
 await call(a,'approve',{request:second.id},409)
 await call(c,'read',{},403)
 await call(b,'accept',{token:approval.token},403)
 if(!guest){await call(c,'accept',{token:approval.token},403);grant(c,Date.now()+86400000)}
 await call(c,'accept',{token:approval.token})
 assert.equal((await call(c,'list')).rooms[0].role,guest?'Guest':'Member')
 await call(a,'remove',{email:c});grant(c,0)
 }
 await call(b,'post',{kind:'Task',body:'Task',assigned:a})
 await call(b,'post',{kind:'Event',body:'Event',due:'2030-01-01'})
 await call(b,'post',{kind:'Expense',body:'Fare',amount:'42.30'})
 await call(b,'post',{kind:'File',body:'file',file:new File(['hello'],'test.txt')})
 if(kind==='Couple'){
 await call(b,'post',{kind:'Gift',body:'surprise'})
 await call(b,'post',{kind:'Capsule',body:'hidden',due:'2099-01-01'})
 assert(!(await call(a,'read')).posts.some(p=>p.kind==='Gift'||p.body==='hidden'))
 }
 const rows=(await call(a,'read')).posts,file=rows.find(p=>p.kind==='File')
 await call(a,'toggle',{id:rows.find(p=>p.kind==='Task').id,done:true})
 assert.equal(await call(a,'download',{id:file.id}),'hello')
 if(guest){grant(a,0);await call(b,'read',{},403);grant(a,Date.now()+86400000)}
 else {grant(b,0);await call(b,'download',{id:file.id},403);await call(b,'read',{},403);assert.equal(await call(a,'download',{id:file.id}),'hello')}
 await call(a,'remove',{email:b})
 await call(b,'read',{},403)
 console.log(kind,'passed')
}

const source=fs.readFileSync('dist/server/index.js','utf8').replace(/^const adminEmail=.*$/m,'const adminEmail="creator@example.test"')
const built=(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default
const page=(path,email)=>built.fetch(new Request('https://test.local'+path,{headers:{'oai-authenticated-user-id':email,'oai-authenticated-user-email':email}}),env)
for(const path of ['/','/#admin','/shared','/shared?plans','/shared#invite']){
 const result=await page(path,b)
 assert.equal(result.status,200)
 assert.doesNotMatch(await result.text(),/Admin portal|id=portal|Preview plans|href="\/"|#admin|Daily thoughts|id=plan>|id=hero/)
}
assert.equal((await page('/manage',b)).status,403)
assert.equal((await page('/','')).status,401)
const creator=await (await page('/','creator@example.test')).text()
assert.match(creator,/Admin portal/)
assert.doesNotMatch(creator,/privateGate/)
assert.match(await (await page('/manage','creator@example.test')).text(),/Membership desk/)
assert.doesNotMatch(await (await page('/shared','creator@example.test')).text(),/Admin portal|href="\/"|Preview plans/)
console.log('Private routes passed')

const personal=(op,body,email='creator@example.test')=>built.fetch(new Request('https://test.local/api/personal?op='+op,{method:'POST',body,headers:{origin:'https://test.local','x-journal':'7','oai-authenticated-user-id':email,'oai-authenticated-user-email':email}}),env)
const snapshot=n=>JSON.stringify({format:'my-journal-v4',version:1,profiles:{0:{entries:{1:{note:'private '+n}}}}})
for(const op of ['save&rev=0','read','status','history','verify'])assert.equal((await personal(op,snapshot(1),b)).status,403)
assert.equal((await personal('save&rev=0','{}')).status,400)
const results=await Promise.all([personal('save&rev=0',snapshot(1)),personal('save&rev=0',snapshot(2))])
assert.deepEqual(results.map(r=>r.status).sort(),[200,409])
const first=await personal('read')
const digest=first.headers.get('x-digest')
assert.equal((await first.json()).format,'my-journal-v4')
for(let n=1;n<17;n++)assert.equal((await personal('save&rev='+n,snapshot(5+n))).status,200)
assert.equal((await (await personal('history')).json()).length,15)
assert.equal((await personal('read&rev=2')).status,404)
assert.equal(await (await personal('read&rev=3')).text(),snapshot(7))
assert((await (await personal('verify&digest='+digest)).json()).valid)
assert(!(await (await personal('verify&digest=invalid')).json()).valid)
console.log('Private sync, retention, conflict and backup verification passed')

const html=fs.readFileSync('index.html','utf8')
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)))
const functions9=[...html.matchAll(/^(?:function dateAt|function dateKey|const pad2=|const now=new Date\(\),todayIndex=).*$/gm)].map(x=>x[0]).join('\n')+'\n'+section('function empty9','function photoFile')+section('function dayIndex','const calendarState')+section('const library5=','const other5=')+section('function parse9','function apply9')+section('function migrate9','function say9')
const convert=new Function('a','baseline9','const escapeCal=String;'+functions9+';return migrate9(a)')
const legacy={state:{care:{days:{'2025-12-31':{bed:'23:00',wake:'07:00',mood:4}}},journal:{'2025-12-31':{note:'Year-end note',photo:'data:image/png;base64,AAAA'}},todos:[{date:'2025-12-31',text:'Call',done:true}],events:[{date:'2026-01-01',time:'08:00',title:'Walk'}],projects:[{title:'Art',tasks:[]}],plants:[{title:'Aloe'}],memories:[{caption:'Trip'}],books:[{title:'Sample',pages:50,read:25}]}}
const base=JSON.stringify({format:'my-journal-v4',version:1,profiles:{0:{entries:{}}}})
const migrated=convert(legacy,base),profile=JSON.parse(migrated.raw).profiles[0]
const key=String((Date.UTC(2025,11,31)-Date.UTC(2000,0,3))/86400000)
assert.equal(profile.entries[key].note,'Year-end note')
assert.equal(profile.entries[key].mood,3)
assert.equal(profile.entries[key].tasks[0][1],true)
assert.equal(profile.planner.events[0].d,+key+1)
assert.equal(profile.spaces[43].rows[0].b,25)
assert.equal(convert(legacy,migrated.raw).counts.notes,0)
assert.equal(convert(legacy,migrated.raw).counts.tasks,0)
console.log('V3 date, wellness, tasks, projects and repeat import passed')

const creator10='creator@example.test',member10='paid@example.test',trial10='new@example.test'
async function send(who,op,body={},status=200){
 const req=new Request('https://test.local/api/shared',{method:'POST',headers:{origin:'https://test.local','x-journal':'7','oai-authenticated-user-id':who,'oai-authenticated-user-email':who},body:JSON.stringify({op,...body})})
 const resp=await built.fetch(req,env)
 const txt=await resp.text()
 assert.equal(resp.status,status,op+' '+txt.slice(0,60))
 if(resp.ok)return JSON.parse(txt)
}
await send(member10,'desk',{},403)
await send(member10,'submit',{email:a,plan:'Monthly',reference:'TEST000001'})
const req10=(await send(creator10,'desk')).queue[0]
assert.equal(req10.email,member10)
await send(member10,'review',{id:req10.id,verified:true,decision:'Approve'},403)
await send(creator10,'review',{id:req10.id,decision:'Approve'},400)
await send(creator10,'review',{id:req10.id,decision:'Approve',verified:true})
await send(creator10,'review',{id:req10.id,decision:'Approve',verified:true},409)
await send(trial10,'submit',{plan:'Monthly',reference:'TEST000001'},400)
const acc=await send(member10,'account')
assert(acc.paid)
const memberPage=await (await page('/journal',member10)).text()
assert.match(memberPage,/Daily thoughts/)
assert.doesNotMatch(memberPage,/id=portal|Admin portal|id=admin>|href="\/manage"|OWNER_SCOPE_9/)
assert.equal((await personal('status',null,member10)).status,200)
assert.equal((await (await personal('status',null,member10)).json()).rev,0)
assert.equal((await personal('save&rev=0',snapshot(73),member10)).status,200)
assert.notEqual(await (await personal('read')).text(),snapshot(73))
await send(creator10,'grant',{email:member10,plan:'Yearly'})
assert((await send(member10,'account')).until>acc.until+360*86400000)
await send(creator10,'grant',{email:trial10,plan:'Trial'})
await send(creator10,'grant',{email:trial10,plan:'Trial'},409)
assert(!(await send(trial10,'account')).paid)
await send(trial10,'create',{name:'Study',kind:'Study'},403)
await send(creator10,'grant',{email:member10,plan:'Lifetime'})
await send(member10,'message',{body:'A private question'})
const msg=(await send(creator10,'desk')).messages[0]
await send(creator10,'reply',{id:msg.id,reply:'A private answer'})
assert.equal((await send(member10,'account')).messages[0].reply,'A private answer')
assert.equal((await send(trial10,'account')).messages.length,0)
await send(creator10,'grant',{email:member10,plan:'Revoke'})
assert.equal((await personal('read',null,member10)).status,403)
assert.equal((await page('/journal',member10)).status,403)
assert.equal((await page('/manage',member10)).status,403)
await send(creator10,'grant',{email:member10,plan:'Monthly'})
assert.equal(await (await personal('read',null,member10)).text(),snapshot(73))
const dateFn=new Function('check',source.slice(source.indexOf('const paidTypes='),source.indexOf('async function lookup10'))+';return expiry10')((x)=>assert(x))
assert.equal(new Date(dateFn('Monthly',Date.UTC(2028,0,31))).toISOString().slice(0,10),'2028-02-29')
assert.equal(new Date(dateFn('Yearly',Date.UTC(2028,1,29))).toISOString().slice(0,10),'2029-02-28')
console.log('Phase 10 payment review, isolated journals, trial, renewal, feedback and revocation passed')

const mockLookup=new Function('fetch','fail',source.slice(source.indexOf('async function lookup10'),source.indexOf('async function handle'))+';return lookup10')
let response10={}
const lookup=mockLookup(async()=>Response.json(response10),msg=>{throw Error(msg)})
const cfg={V3_LOOKUP_TOKEN:'fixture',V3_PUBLISHABLE_KEY:'test'}
await assert.rejects(lookup({},member10))
response10={plan:'paid',revoked:false,ends:null}
assert.equal((await lookup(cfg,member10)).plan,'Lifetime')
response10.revoked=true
assert.equal(await lookup(cfg,member10),null)
response10={plan:'monthly',revoked:false,ends:'2024-01-01T00:00:00Z'}
assert((await lookup(cfg,member10)).until_ms<Date.now())
console.log('Disabled V3 adapter passed simulated lookups')
