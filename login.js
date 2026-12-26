(async()=>{
const root=document.getElementById('app')
root.innerHTML=`<section style="min-height:100dvh;display:grid;place-items:center;padding:20px">
<div class="card" style="width:min(100%,410px);padding:30px">
<div class="mark">✿</div><h1 style="margin:16px 0 6px;font-size:34px">My Journal</h1>
<p class="sub">Cloud journals require an approved Gmail address. If Google sign-in fails, request approval first.</p>
<form style="display:grid;gap:12px;margin-top:20px">
<button class="primary" type="submit">Sign in with Google</button>
<label style="display:flex;gap:9px;align-items:center"><input type="checkbox" style="width:auto;margin:0" id="remember">Keep me signed in on this private device</label>
</form><p role="status" style="margin:14px 0;line-height:1.5" id="notice"></p>
<p><a href="mailto:mayurakshideb32@gmail.com?subject=My%20Journal%20access%20request&amp;body=Please%20approve%20my%20Google%20account%20for%20My%20Journal.%20My%20Gmail%20address%20is%20">Request access by email</a></p>
<button id="guest"  style="width:100%">Continue as guest</button>
<p class="sub" style="margin-top:10px">Guest entries disappear on refresh or exit.</p></div></section>`
const el=id=>document.getElementById(id),form=root.querySelector('form'),notice=el('notice')
let client,busy=false,entered=false
function mount(info){
 if(entered)return
 entered=true;form.reset()
 window.__JOURNAL_BOOTSTRAP__=info
 const script=document.createElement('script')
 script.textContent=el('main').textContent
 document.body.append(script)
}
function checked(r){if(r.error)throw r.error;return r.data}
async function run(fn){
 if(busy)return
 busy=true;notice.textContent='Please wait…'
 const controls=[...root.querySelectorAll('button,input')]
 const disabled=controls.map(b=>b.disabled);controls.forEach(b=>b.disabled=true)
 try{await fn()}catch(e){notice.textContent=(e.code==='over_email_send_rate_limit'||/email rate limit/i.test(e.message))?'The journal has reached its email limit. Wait up to an hour before requesting one new link. Keep any signed-in tab open.':e.message||'Unable to connect. Try again.'}
 finally{busy=false;controls.forEach((b,i)=>b.disabled=disabled[i])}
}
el('guest').onclick=()=>mount({guest:true,token:'guest',name:'Guest'})
const {url,publishableKey}=window.journalConfig
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!publishableKey.startsWith('sb_publishable_')||!window.supabase){
 form.hidden=true;form.style.display='none'
 notice.textContent='Cloud login unavailable. Check the connection and project configuration.'
 return
}
const pref='journal-v2-remember'
const authStore={
 getItem(key){
  if(key.endsWith('-code-verifier'))return localStorage.getItem(key)
  return sessionStorage.getItem(key)??localStorage.getItem(key)
 },
 setItem(key,value){
  if(key.endsWith('-code-verifier'))return localStorage.setItem(key,value)
  const persistent=localStorage.getItem(key)!==null||(!sessionStorage.getItem(key)&&localStorage.getItem(pref)==='yes')
  ;(persistent?localStorage:sessionStorage).setItem(key,value)
 },
 removeItem(key){
  localStorage.removeItem(key);sessionStorage.removeItem(key)
 }
}
client=window.supabase.createClient(url,publishableKey,{auth:{flowType:'pkce',storage:authStore,autoRefreshToken:true,persistSession:true}})
async function erase(uid,phrase){
 if(checked(await client.auth.getUser()).user.id!==uid)throw Error('Sign in again.')
 if(!checked(await client.rpc('journal_delete_self',{confirmation:phrase})))throw Error('Could not delete account.')
 try{localStorage.removeItem('journal-bed-'+uid);localStorage.removeItem(pref);await client.auth.signOut({scope:'local'})}finally{authStore.removeItem('sb-'+new URL(url).hostname.split('.')[0]+'-auth-token');location.replace(location.pathname)}
}
async function openJournal(user,access){
 const uid=user.id
 const table=()=>client.from('journal_2027')
 const row=checked(await table().select('state,rev,saved_at').eq('owner',uid).maybeSingle())
 const session=async()=>{
  if(checked(await client.auth.getSession()).session?.user.id!==uid)throw Error('Sign in again to sync.')
 }
 window.journalRequest=async(action,p)=>{
  if(action==='logout'){checked(await client.auth.signOut({scope:'local'}));localStorage.removeItem(pref);return}
  await session()
  if(action==='members')return checked(await client.rpc('journal_members',p))
  if(action==='erase')return erase(uid,p)
  if(action==='poll'&&!['creator','member'].includes(checked(await client.rpc('journal_access')))){location.reload();return}
  if(action==='poll')return checked(await table().select('rev').eq('owner',uid).maybeSingle())?.rev
  const query=p.rev?table().update({state:p.state}).eq('owner',uid).eq('rev',p.rev):table().insert({state:p.state})
  const result=await query.select('rev,saved_at').maybeSingle()
  if(result.error?.code==='23505'||(!result.error&&!result.data))throw Error('Newer journal on another device. Export your edits before reloading.')
  return checked(result)
 }
 mount({creator:access==='creator',owner:uid,token:'cloud',name:user.user_metadata?.full_name||user.email?.split('@')[0]||'My journal',...row})
}
form.onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
  localStorage.setItem(pref,el('remember').checked?'yes':'no')
  checked(await client.auth.signInWithOAuth({provider:'google',options:{
   redirectTo:new URL('./',location.href).href,queryParams:{prompt:'select_account'}
  }}))
 })
}
await run(async()=>{
 const {session}=checked(await client.auth.getSession())
 if(session){
  if(!checked(await client.rpc('journal_gmail_allowed'))){
   checked(await client.auth.signOut({scope:'local'}))
   throw Error('Please sign in through Google with a verified @gmail.com address.')
  }
  const access=checked(await client.rpc('journal_access'))
  if(!['creator','member'].includes(access)){
   notice.textContent='This account needs approval. Request access by email or use guest mode.'
   let remove=document.createElement('button');remove.textContent='Delete my existing profile'
   remove.onclick=()=>{let phrase=prompt('Permanently remove your account, email, journal and photos? This cannot be undone. Type DELETE MY JOURNAL to confirm.');if(phrase==='DELETE MY JOURNAL')run(()=>erase(session.user.id,phrase))}
   notice.after(remove)
   return
  }
  await openJournal(session.user,access)
 }
 else if(/[?#&]error/.test(location.href))notice.textContent='Sign-in failed. Check approval for this Gmail address or try again.'
})
})()
