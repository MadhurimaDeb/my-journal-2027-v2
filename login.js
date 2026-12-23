(async()=>{
const root=document.getElementById('app')
root.innerHTML=`<section style="min-height:100dvh;display:grid;place-items:center;padding:20px">
<div class="card" style="width:min(100%,410px);padding:30px">
<div class="mark">✿</div><h1 style="margin:16px 0 6px;font-size:34px">My Journal <small style="font-size:14px">v2</small></h1>
<p class="sub">Sign in or create a journal. Use the same sign-in method on every device.</p>
<form style="display:grid;gap:12px;margin-top:22px">
<button type="button" id="google">Continue with Google</button>
<div style="display:flex;gap:8px"><button type="button" id="email" style="flex:1">Email</button><button type="button" id="phone" style="flex:1">Mobile</button></div>
<label id="destination">Email address</label><input id="address" type="email" required autocomplete="email" placeholder="you@example.com">
<div hidden id="challenge"><label>One-time code<input id="otp" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6,10}"></label></div>
<button class="primary" id="submitCode">Send email code</button>
<button hidden type="button" id="again">Change details or resend</button>
</form><p role="status" style="margin:14px 0;line-height:1.5" id="notice"></p>
<button id="guest" style="width:100%">Continue as guest</button>
<p class="sub" style="margin-top:10px">Guest entries disappear on refresh or exit.</p></div></section>`
const el=id=>document.getElementById(id),form=root.querySelector('form'),address=el('address'),otp=el('otp'),notice=el('notice')
let client,mode='email',target,busy=false,entered=false
function settingsSafe(){return window.journalConfig.emailLink===true}
function choose(m){
 el('submitCode').hidden=false;mode=m;target=null;otp.value='';otp.required=false;address.readOnly=false
 el('challenge').hidden=el('again').hidden=true
 const mobile=m==='phone'
 address.type=mobile?'tel':'email';address.autocomplete=address.type
 address.value='';address.placeholder=mobile?'+91 98765 43210':'you@example.com'
 el('destination').textContent=mobile?'Mobile number with country code':'Email address'
 el('submitCode').textContent=mobile?'Send SMS code':settingsSafe()?'Email me a sign-in link':'Send email code'
 for(const id of ['email','phone'])el(id).className=id===m?'primary':''
 notice.textContent=''
}
choose(mode)
const settings=window.journalConfig
for(const [id,label] of [['google','Google'],['phone','SMS']]){
 if(settings[id]===false){el(id).disabled=true;el(id).textContent=label+' · setup needed'}
}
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
 try{await fn()}catch(e){notice.textContent=e.message||'Unable to connect. Try again.'}
 finally{busy=false;controls.forEach((b,i)=>b.disabled=disabled[i])}
}
el('guest').onclick=()=>mount({guest:true,token:'guest',name:'Guest'})
const {url,publishableKey}=window.journalConfig
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!publishableKey.startsWith('sb_publishable_')||!window.supabase){
 form.hidden=true;form.style.display='none'
 notice.textContent='Cloud login unavailable. Check the connection and project configuration.'
 return
}
client=window.supabase.createClient(url,publishableKey,{auth:{flowType:'pkce',storage:{
 getItem:key=>(key.endsWith('-code-verifier')?localStorage:sessionStorage).getItem(key),
 setItem:(key,value)=>(key.endsWith('-code-verifier')?localStorage:sessionStorage).setItem(key,value),
 removeItem:key=>(key.endsWith('-code-verifier')?localStorage:sessionStorage).removeItem(key)
}}})
async function openJournal(user){
 const uid=user.id
 const table=()=>client.from('journal_2027')
 const row=checked(await table().select('state,rev,saved_at').eq('owner',uid).maybeSingle())
 const session=async()=>{
  if(checked(await client.auth.getSession()).session?.user.id!==uid)throw Error('Sign in again to sync.')
 }
 window.journalRequest=async(action,p)=>{
  if(action==='logout'){checked(await client.auth.signOut({scope:'local'}));return}
  await session()
  if(action==='poll')return checked(await table().select('rev').eq('owner',uid).maybeSingle())?.rev
  const query=p.rev?table().update({state:p.state}).eq('owner',uid).eq('rev',p.rev):table().insert({state:p.state})
  const result=await query.select('rev,saved_at').maybeSingle()
  if(result.error?.code==='23505'||(!result.error&&!result.data))throw Error('Newer journal on another device. Export your edits before reloading.')
  return checked(result)
 }
 mount({token:'cloud',name:user.user_metadata?.full_name||user.email?.split('@')[0]||'My journal',...row})
}
for(const m of ['email','phone'])el(m).onclick=()=>choose(m)
el('again').onclick=()=>{const value=address.value;choose(mode);address.value=value}
el('google').onclick=()=>run(async()=>{
 checked(await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:new URL('./',location.href).href}}))
})
form.onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
  if(!target){
   const value=mode==='phone'?address.value.replace(/[\s()-]/g,''):address.value.trim()
   if(mode==='phone'&&!/^\+[1-9]\d{7,14}$/.test(value))throw Error('Include the country code, for example +91.')
   const to={[mode]:value}
   checked(await client.auth.signInWithOtp({...to,options:{shouldCreateUser:true,emailRedirectTo:new URL('./',location.href).href}}))
   target=to;address.readOnly=true
   if(mode==='email'&&settingsSafe()){
    notice.textContent='Check your inbox. Open the link in the same browser and profile. Only project team email addresses can receive links until custom email delivery is set up.'
    el('again').hidden=false;el('submitCode').hidden=true;return
   }
   otp.required=true
   el('challenge').hidden=el('again').hidden=false
   el('submitCode').textContent='Verify and open journal'
   notice.textContent='Enter the code sent to '+value+'.'
  }else{
   const data=checked(await client.auth.verifyOtp({...target,token:otp.value.trim(),type:mode==='phone'?'sms':'email'}))
   await openJournal(data.user)
  }
 })
}
await run(async()=>{
 const {session}=checked(await client.auth.getSession())
 if(session)await openJournal(session.user)
 else notice.textContent=new URLSearchParams(location.search).get('error_description')||''
})
})()
