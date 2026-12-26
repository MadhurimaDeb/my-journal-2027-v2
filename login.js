(async()=>{
const root=document.getElementById('app')
root.innerHTML=`<section class="launch">
<div class="welcomeCard">
<div class="mini">A PERSONAL TOUR · 26 SEC</div>
<h2>Know “My Journal”</h2>
<video playsinline controls preload="none" aria-label="Animated tour of My Journal" poster="intro.jpg" src="intro.webm"></video>
<p>Plan your days, track habits and money, split trips, save recipes and memories, build custom trackers and explore your year in colour.</p>
</div>
<div class="card signCard">
<div class="mark">✿</div><h1>My Journal</h1>
<p>Already approved? Open your journal with Google.</p>
<form style="display:grid;gap:12px;margin-top:18px">
<button class="primary" type="submit">Sign in with Google</button>
<label style="display:flex;gap:9px;align-items:center"><input type="checkbox" style="width:auto;margin:0" id="remember">Keep me signed in on this private device</label>
</form><p role="status" id="notice"></p>
<button id="guest" style="width:100%">Continue as guest</button>
<p class="sub">Guest entries disappear on refresh or exit.</p>
</div>
<section class="card plans">
<h2>Choose your access</h2>
<label for="applicant">Gmail address for approval</label>
<input id="applicant" type="email" placeholder="you@gmail.com" pattern="[a-zA-Z0-9._+\\-]+@[gG][mM][aA][iI][lL][.][cC][oO][mM]" required>
<div class="planGrid"><div><h3>7 days free</h3>
<p>One trial per Gmail account. The countdown starts when Maddy approves access. Export your JSON before expiry. A later purchase starts a fresh journal. You can import a backup.</p>
<button id="trialRequest">Request trial by email</button>
</div><div><h3 id="price">One-time access</h3>
<p id="payTo"></p><img hidden id="qr" width="184" alt="Payment UPI QR code">
<p hidden id="paymentNote">Verify the payee, pay once and take a screenshot. Attach it to your email before sending. Your email app cannot attach it automatically.</p>
<button hidden class="primary" id="paidRequest">Request paid access by email</button></div></div>
<p class="tiny">Both plans require approval. We retain a protected account identifier after deletion to prevent repeated trials. Email drafts must be sent from your email app.</p>
</section></section>
`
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
let offer={}
const ownerEmail='mayurakshideb32@gmail.com'
function showOffer(o){
 if(entered)return
 offer=o||{}
 const ready=offer.price&&offer.upi&&offer.qr
 el('price').textContent=offer.price?'₹'+Number(offer.price).toLocaleString('en-IN')+' · one-time payment':'One-time price coming soon'
 el('payTo').textContent=ready?'UPI ID · '+offer.upi:'Payments will open when the creator adds the price, UPI ID and QR. Please wait before paying.'
 if(ready){el('qr').src=offer.qr;el('qr').hidden=false}
 el('paidRequest').hidden=!ready
 el('paymentNote').hidden=!ready
}
function requestMail(paid){
 let input=el('applicant'),email=input.value.trim().toLowerCase()
 if(!input.reportValidity())return
 let message=paid?'Hi Maddy,\n\nI have completed the one-time payment of ₹'+offer.price+' to the UPI ID '+offer.upi+'. Please approve full access to My Journal for my Gmail address, '+email+'.\n\nI am attaching a screenshot of my completed payment.\n\nThank you!':'Hi Maddy,\n\nPlease approve a seven-day free trial of My Journal for '+email+'.\n\nThank you!'
 location.href='mailto:'+ownerEmail+'?subject='+encodeURIComponent(paid?'My Journal · Payment completed':'My Journal · 7-day free trial')+'&body='+encodeURIComponent(message)
}
el('trialRequest').onclick=()=>requestMail(false)
el('paidRequest').onclick=()=>requestMail(true)
showOffer()
client.rpc('journal_offer').then(r=>showOffer(r.data))
let gmailToken='',offset=0
const sender='mayurakshideb32@gmail.com',site='https://madhurimadeb.github.io/my-journal-2027-v2/'
async function clock(){
 let data=checked(await client.rpc('journal_clock'));offset=Date.parse(data.now)-Date.now()
 return data
}
function connectMail(){
 sessionStorage.setItem('journal-mail-connect','yes')
 return run(async()=>checked(await client.auth.signInWithOAuth({provider:'google',options:{scopes:'https://www.googleapis.com/auth/gmail.send',redirectTo:site,queryParams:{login_hint:sender,prompt:'consent',include_granted_scopes:'false'}}})))
}
async function mailTo(member,warn){
 if(!gmailToken)throw Error('Connect Gmail first.')
 if(!/^[a-z0-9._+-]+@gmail[.]com$/.test(member.email))throw Error('Invalid recipient')
 let deadline=member.ends?new Date(member.ends).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST':''
 let subject=warn?'Your My Journal trial ends soon':'Your My Journal access is enabled'
 let body=(warn?'Your seven-day trial ends on '+deadline+'. Purchase full access and get approval before then to keep your current journal.':member.ends?'Your seven-day trial is enabled now. Access ends automatically on '+deadline+'.':'Your full My Journal access is enabled now.')+(deadline?' Export your journal JSON before your trial ends. Approval after expiry starts a fresh journal. You can import your backup.':'')+'\n\nOpen My Journal: '+site+'\n\nMaddy'
 let raw=btoa(Array.from(new TextEncoder().encode('To: '+member.email+'\r\nFrom: '+sender+'\r\nSubject: '+subject+'\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n'+body),x=>String.fromCharCode(x)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 const result=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{Authorization:'Bearer '+gmailToken,'Content-Type':'application/json'},body:JSON.stringify({raw})})
 if(!result.ok){gmailToken='';throw Error('Gmail did not send. Reconnect Gmail and retry.')}
}
async function erase(uid,phrase){
 if(checked(await client.auth.getUser()).user.id!==uid)throw Error('Sign in again.')
 if(!checked(await client.rpc('journal_delete_self',{confirmation:phrase})))throw Error('Could not delete account.')
 try{localStorage.removeItem('journal-bed-'+uid);localStorage.removeItem(pref);await client.auth.signOut({scope:'local'})}finally{authStore.removeItem('sb-'+new URL(url).hostname.split('.')[0]+'-auth-token');location.replace(location.pathname)}
}
async function openJournal(user,access){
 const uid=user.id
 const status=await clock()
 if(status.role!==access)throw Error('Access changed. Refresh to continue.')
 const table=()=>client.from(status.fresh?'journal_paid_2027':'journal_2027')
 const row=checked(await table().select('state,rev,saved_at').eq('owner',uid).maybeSingle())
 const session=async()=>{
  if(checked(await client.auth.getSession()).session?.user.id!==uid)throw Error('Sign in again to sync.')
 }
 window.journalRequest=async(action,p)=>{
  if(action==='logout'){checked(await client.auth.signOut({scope:'local'}));localStorage.removeItem(pref);return}
  await session()
  if(action==='portal')return checked(await client.rpc('journal_portal',p))
  if(action==='clock')return clock()
  if(action==='connect'&&access==='creator')return connectMail()
  if(action==='sendNotice'&&access==='creator'){try{return await mailTo(p.m,p.warn)}finally{window.__JOURNAL_BOOTSTRAP__.mailReady=!!gmailToken}}
  if(action==='oldTrial'&&status.fresh)return checked(await client.from('journal_2027').select('state').eq('owner',uid).maybeSingle())
  if(action==='erase')return erase(uid,p)
  if(action==='poll'&&!['creator','member'].includes(checked(await client.rpc('journal_access')))){location.reload();return}
  if(action==='poll')return checked(await table().select('rev').eq('owner',uid).maybeSingle())?.rev
  const query=p.rev?table().update({state:p.state}).eq('owner',uid).eq('rev',p.rev):table().insert({state:p.state})
  const result=await query.select('rev,saved_at').maybeSingle()
  if(result.error?.code==='23505'||(!result.error&&!result.data))throw Error('Newer journal on another device. Export your edits before reloading.')
  return checked(result)
 }
 let afterMail=sessionStorage.getItem('journal-mail-connect')==='yes'
 sessionStorage.removeItem('journal-mail-connect')
 if(access==='creator'&&user.email===sender&&afterMail)gmailToken=checked(await client.auth.getSession()).session?.provider_token||''
 mount({afterMail,mailReady:!!gmailToken,clock:status,creator:access==='creator',owner:uid,token:'cloud',name:user.user_metadata?.full_name||user.email?.split('@')[0]||'My journal',...row})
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
  if(access==='pending'){
   notice.textContent='No active access. If your trial expired, request paid approval. You can also continue as a guest.'
   let remove=document.createElement('button');remove.textContent='Delete my existing profile'
   remove.onclick=()=>{let phrase=prompt('Permanently remove your account, email, journal and photos? This cannot be undone. Type DELETE MY JOURNAL to confirm.');if(phrase==='DELETE MY JOURNAL')run(()=>erase(session.user.id,phrase))}
   notice.after(remove)
   return
  }
  if(['member','creator'].includes(access))await openJournal(session.user,access);else throw Error('Verify your Google account.')
 }
 else if(/[?#&]error/.test(location.href))notice.textContent='Sign-in failed. Check approval for this Gmail address or try again.'
})
})()
