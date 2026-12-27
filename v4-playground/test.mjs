import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
const db=new DatabaseSync(':memory:'),files=new Map()
db.exec(fs.readFileSync('drizzle/0000_collaboration.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0001_member_requests.sql','utf8'))
const env={DB:{prepare(sql){let s=db.prepare(sql),v=[];return {bind(...a){v=a;return this},run:()=>({meta:s.run(...v)}),first:()=>s.get(...v),all:()=>({results:s.all(...v)})}},batch:arr=>arr.map(x=>x.run())},BUCKET:{put:async(k,b)=>files.set(k,await new Response(b).text()),get:k=>({body:files.get(k)})}}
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
assert.match(await (await page('/manage','creator@example.test')).text(),/Preview plans/)
assert.doesNotMatch(await (await page('/shared','creator@example.test')).text(),/Admin portal|href="\/"|Preview plans/)
console.log('Private routes passed')
