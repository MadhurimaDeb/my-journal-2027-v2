(async()=>{
const root=document.getElementById('app')
root.innerHTML=`<section class="launch">
<div class="welcomeCard">
<div class="mini">A PERSONAL TOUR · 26 SEC</div>
<h2>Know “My Journal”</h2>
<video playsinline controls preload="none" aria-label="Animated tour of My Journal" poster="intro.jpg" src="intro.webm"></video>
<details><summary>View the 3.0 design preview (MP4)</summary><video playsinline controls preload="none" aria-label="My Journal 3.0 design concept" src="assets/design-preview.mp4"></video><p class="sub">Design concept, not a live recording of every feature.</p></details>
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
<p>One trial per Gmail account. The countdown starts when Maddy approves access. Your entries stay saved when the trial ends. Once approved again, sign in with the same Gmail to continue.</p>
<button id="trialRequest">Request trial by email</button><p><a href="https://docs.google.com/forms/d/e/1FAIpQLSfzSC5KGuzPFpwSodB0w9dLpW2TdT65TNctuISmmCwaUdTEQQ/viewform" target="_blank" rel="noopener">Skipping the trial? Share feedback</a></p>
</div><div><h3 id="price">Full access</h3><select aria-label="Payment plan" id="paymentPlan" style="width:100%"><option value="monthly">₹199 per month</option><option value="paid">₹3,999 one time</option></select><p>Monthly access renews manually after payment approval. No automatic debit.</p>
<p id="payTo"></p><img hidden id="qr" width="184" alt="Payment UPI QR code">
<p hidden id="paymentNote">Verify the payee, pay the selected amount and take a screenshot. Attach it to your email before sending. Your email app cannot attach it automatically.</p>
<button hidden class="primary" id="paidRequest">Request paid access by email</button></div></div>
<p class="tiny">All plans require approval. We retain a protected account identifier after deletion to prevent repeated trials. Email drafts must be sent from your email app.</p>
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
 el('payTo').textContent=ready?'UPI ID · '+offer.upi:'Payments will open when the creator adds the UPI ID and QR. Please wait before paying.'
 if(ready){el('qr').src=offer.qr;el('qr').hidden=false}
 el('paidRequest').hidden=!ready
 el('paymentNote').hidden=!ready
}
function requestMail(paid){
 let input=el('applicant'),email=input.value.trim().toLowerCase()
 if(!input.reportValidity())return
 let message=paid?'Hi Maddy,\n\nI have completed the '+(el('paymentPlan').value==='monthly'?'monthly payment of ₹199':'one-time payment of ₹3,999')+' to the UPI ID '+offer.upi+'. Please approve full access to My Journal for my Gmail address, '+email+'.\n\nI am attaching a screenshot of my completed payment.\n\nThank you!':'Hi Maddy,\n\nPlease approve a seven-day free trial of My Journal for '+email+'.\n\nThank you!'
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
async function mailTo(member,warn,closed){
 if(!gmailToken)throw Error('Connect Gmail first.')
 if(!/^[a-z0-9._+-]+@gmail[.]com$/.test(member.email))throw Error('Invalid recipient')
 let deadline=member.ends?new Date(member.ends).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST':''
 let monthly=member.plan==='monthly'
 let subject=closed?'Your My Journal access is paused':warn?'Your My Journal access ends soon':'Your My Journal access is enabled'
 let body=(closed?'Hi,\n\nYour access to My Journal has ended. Thank you for giving me the opportunity to serve you. Your saved entries will remain in your profile. When we meet again, sign in with the same Gmail address once access is restored, and you can pick up right where you left off.':monthly?(warn?'Your monthly access ends on '+deadline+'. Renew for ₹199 to continue. Your entries stay saved.':'Your monthly access is enabled through '+deadline+'. Renew manually for ₹199 per month.'):warn?'Your seven-day trial ends on '+deadline+'. Request full access to continue without interruption. If your trial expires, your entries will stay saved until you return.':member.ends?'Your seven-day trial is enabled now. Access pauses automatically on '+deadline+'. Your entries will remain saved.':'Your full My Journal access is enabled. Sign in with this Gmail address to open your journal.')+'\n\nOpen My Journal: '+site+'\n\nWarmly,\nMaddy'
 return sendEmail(member,subject,body+(closed||warn?'\n\nOptional feedback: https://docs.google.com/forms/d/e/1FAIpQLSfzSC5KGuzPFpwSodB0w9dLpW2TdT65TNctuISmmCwaUdTEQQ/viewform':''))
}
async function sendEmail(member,subject,body){
 if(!gmailToken||!/^[a-z0-9._+-]+@gmail[.]com$/.test(member.email))throw Error('Check Gmail connection or recipient.')
 subject='=?UTF-8?B?'+btoa(Array.from(new TextEncoder().encode(subject),x=>String.fromCharCode(x)).join(''))+'?='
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
 const table=()=>client.from('journal_2027')
 const row=checked(await table().select('state,rev,saved_at').eq('owner',uid).maybeSingle())
 const session=async()=>{
  if(checked(await client.auth.getSession()).session?.user.id!==uid)throw Error('Sign in again to sync.')
 }
 window.journalRequest=async(action,p)=>{
  if(action==='logout'){checked(await client.auth.signOut({scope:'local'}));localStorage.removeItem(pref);return}
  await session()
  if(action==='v3-weather'||action==='v3-push')return checked(await client.functions.invoke(action==='v3-weather'?'journal-weather':'journal-reminders',{body:p}))
  if(action==='preference')return checked(await client.rpc('journal_preference',{action_name:p}))
  if(action==='campaign'&&access==='creator'){
   try{return await sendEmail(p,p.subject,p.body+'\n\nMy Journal: '+site+(p.service?'\nThis service notice is for active members.':'\nTo unsubscribe, sign in and choose Unsubscribe in Settings or on the paused access screen.'))}
   finally{window.__JOURNAL_BOOTSTRAP__.mailReady=!!gmailToken}
  }
  if(action==='portal')return checked(await client.rpc('journal_portal',p))
  if(action==='clock')return clock()
  if(action==='connect'&&access==='creator')return connectMail()
  if(action==='sendNotice'&&access==='creator'){try{return await mailTo(p.m,p.warn,p.closed)}finally{window.__JOURNAL_BOOTSTRAP__.mailReady=!!gmailToken}}
  if(action==='erase')return erase(uid,p)
  if(action==='poll'&&!['creator','member'].includes(checked(await client.rpc('journal_access')))){location.reload();return}
  if(action==='poll')return checked(await table().select('rev').eq('owner',uid).maybeSingle())?.rev
  const query=p.rev?table().update({state:p.state}).eq('owner',uid).eq('rev',p.rev):table().insert({state:p.state})
  const result=await query.select('rev,saved_at').maybeSingle()
  if(result.error?.code==='23505'||(!result.error&&!result.data))throw Error('Newer journal on another device. Check your unsaved edits before reloading.')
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
   notice.textContent='Your access is paused. Thank you for giving me the opportunity to serve you. Your entries are safe in your profile. Once access is restored, sign in with this same Gmail address to pick up where you left off. — Maddy'
   let remove=document.createElement('button');remove.textContent='Delete my existing profile'
   remove.onclick=()=>{let phrase=prompt('Permanently remove your account, email, journal and photos? This cannot be undone. Type DELETE MY JOURNAL to confirm.');if(phrase==='DELETE MY JOURNAL')run(()=>erase(session.user.id,phrase))}
   notice.after(remove)
   if(window.JOURNAL_V3_SERVICES?.pausedExport){
    const download=document.createElement('button');download.textContent='Download my saved journal';
    download.onclick=()=>run(async()=>{
     if(!confirm('Your JSON backup contains private information and is not encrypted. Keep it somewhere safe. Restore is available after access is renewed. Continue?'))return;
     const row=checked(await client.functions.invoke('journal-export',{body:{}}));
     const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(x=>x.toString(16).padStart(2,'0')).join('');
     const archive=await journalV3.createArchive(row.state,session.user.id,row.rev,digest);
     const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(archive)],{type:'application/json'}));a.download='My-Journal-backup.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });notice.after(download);
   }
   if((await clock()).news){
    let u=document.createElement('button');u.textContent='Unsubscribe from updates'
    u.onclick=()=>run(async()=>{checked(await client.rpc('journal_preference',{action_name:'unsubscribe'}));u.disabled=true;u.textContent='Unsubscribed'})
    notice.after(u)
   }
   return
  }
  if(['member','creator'].includes(access))await openJournal(session.user,access);else throw Error('Verify your Google account.')
 }
 else if(/[?#&]error/.test(location.href))notice.textContent='Sign-in failed. Check approval for this Gmail address or try again.'
})
})()
