(async()=>{
const root=document.getElementById('app')
root.innerHTML=`<section style="min-height:100dvh;display:grid;place-items:center;padding:20px">
<div class="card" style="width:min(100%,410px);padding:30px">
<div class="mark">✿</div><h1 style="margin:16px 0 6px;font-size:34px">My Journal <small style="font-size:14px">v2</small></h1>
<p class="sub" id="hint">Welcome back. Sign in with your password.</p>
<form style="display:grid;gap:12px;margin-top:20px">
<label>Email address<input id="address" type="email" required autocomplete="username"></label>
<label id="passlabel">Password<input id="password" type="password" required autocomplete="current-password"></label>
<label id="repeatLabel" style="display:none">Confirm password<input type="password" id="repeatPassword" autocomplete="new-password"></label>
<label style="display:flex;gap:9px;align-items:center"><input type="checkbox" style="width:auto;margin:0" id="remember">Keep me signed in on this private device</label>
<button class="primary" id="submitCode">Sign in</button>
<button type="button" id="signup">Create account</button>
<button type="button" id="recover">Set or reset password</button>
</form><p role="status" style="margin:14px 0;line-height:1.5" id="notice"></p>
<button id="guest" style="width:100%">Continue as guest</button>
<p class="sub" style="margin-top:10px">Guest entries disappear on refresh or exit.</p></div></section>`
const el=id=>document.getElementById(id),form=root.querySelector('form'),address=el('address'),password=el('password'),notice=el('notice')
let client,mode='login',busy=false,entered=false
function choose(m){
 el('repeatLabel').style.display=m==='signup'?'block':'none'
 el('repeatPassword').value=''
 el('repeatPassword').required=m==='signup'
 mode=m;notice.textContent='';password.value=''
 el('passlabel').style.display=m==='recover'?'none':'block';password.required=m!=='recover'
 password.autocomplete=m==='signup'?'new-password':'current-password'
 el('hint').textContent={login:'Welcome back. Sign in with your password.',signup:'Check your email address carefully. Choose a password with at least 10 characters.',recover:'Already used an email link? Request one last link to set your password.'}[m]
 el('submitCode').textContent={login:'Sign in',signup:'Create account',recover:'Email a setup link'}[m]
 el('signup').textContent=m==='login'?'Create account':'Back to sign in'
 el('recover').hidden=m==='recover'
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
async function openJournal(user){
 const uid=user.id
 const table=()=>client.from('journal_2027')
 const row=checked(await table().select('state,rev,saved_at').eq('owner',uid).maybeSingle())
 const session=async()=>{
  if(checked(await client.auth.getSession()).session?.user.id!==uid)throw Error('Sign in again to sync.')
 }
 window.journalRequest=async(action,p)=>{
  if(action==='logout'){checked(await client.auth.signOut({scope:'local'}));localStorage.removeItem(pref);return}
  await session()
  if(action==='poll')return checked(await table().select('rev').eq('owner',uid).maybeSingle())?.rev
  const query=p.rev?table().update({state:p.state}).eq('owner',uid).eq('rev',p.rev):table().insert({state:p.state})
  const result=await query.select('rev,saved_at').maybeSingle()
  if(result.error?.code==='23505'||(!result.error&&!result.data))throw Error('Newer journal on another device. Export your edits before reloading.')
  return checked(result)
 }
 window.changeJournalPassword=()=>{
  if(document.querySelector('dialog#changePass'))return
  const d=document.createElement('dialog')
  d.id='changePass';d.style.cssText='margin:auto;padding:24px;border:0;border-radius:18px;width:min(90vw,380px)'
  d.innerHTML=`<form style="display:grid;gap:14px"><h2>Set password</h2><label>New password (10+ characters)<input type="password" autocomplete="new-password" required minlength="10"></label><label>Repeat password<input type="password" autocomplete="new-password" required></label><p role="status"></p><button class="primary">Save password</button><button type="button">Close</button></form>`
  document.body.append(d);d.onclose=()=>d.remove()
  const f=d.querySelector('form'),msg=f.querySelector('p'),[a,b]=f.querySelectorAll('input'),[save,close]=f.querySelectorAll('button')
  close.onclick=()=>d.close()
  f.onsubmit=async e=>{
   e.preventDefault()
   if(a.value!==b.value){msg.textContent='Passwords do not match.';return}
   save.disabled=true
   try{await session();checked(await client.auth.updateUser({password:a.value}));f.reset();msg.textContent='Password saved. Use it next time you sign in.'}
   catch(err){msg.textContent=err.message;save.disabled=false}
  }
  d.showModal()
 }
 mount({token:'cloud',name:user.user_metadata?.full_name||user.email?.split('@')[0]||'My journal',...row})
}
el('signup').onclick=()=>choose(mode==='login'?'signup':'login')
el('recover').onclick=()=>choose('recover')
const redirect=new URL('./',location.href).href
form.onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
  const email=address.value.trim(),pass=password.value
  if(mode==='signup'&&pass.length<10)throw Error('Choose at least 10 characters.')
  if(mode==='signup'&&pass!==el('repeatPassword').value)throw Error('Passwords do not match. Please re-enter them.')
  localStorage.setItem(pref,el('remember').checked?'yes':'no')
  if(mode==='recover'){
   checked(await client.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:redirect}}))
   choose('login');notice.textContent='Open the email link in this browser, then select Set password in the journal.';return
  }
  const data=checked(await (mode==='signup'?client.auth.signUp({email,password:pass}):client.auth.signInWithPassword({email,password:pass})))
  password.value='';el('repeatPassword').value=''
  if(data.session)await openJournal(data.user)
  else{choose('login');notice.textContent='Could not start a session. Sign in with your email and password.'}
 })
}
await run(async()=>{
 const {session}=checked(await client.auth.getSession())
 if(session)await openJournal(session.user)
 else notice.textContent=new URLSearchParams(location.search).get('error_description')||''
})
})()
