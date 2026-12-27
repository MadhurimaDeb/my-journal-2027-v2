/* Optional services. No location, notification permission, or network call before opt-in. */
const journalServices=(()=>{
 const cats=['Tasks','Routines','Calendar','Meals','Sleep','Medicine','Money','Work timer'];
 const cities=[['Delhi',28.6,77.2],['Mumbai',19.1,72.9],['Kolkata',22.6,88.4],['Bengaluru',13,77.6],['Chennai',13.1,80.3],['London',51.5,-0.1],['New York',40.7,-74],['Singapore',1.3,103.8],['Dubai',25.2,55.3],['Sydney',-33.9,151.2],['Toronto',43.7,-79.4],['Tokyo',35.7,139.7]];
 const flags=()=>window.JOURNAL_V3_SERVICES||{},preview=()=>!!BOOT.preview;
 const key=k=>'mj:v3:'+k+':'+(BOOT.preview?'preview:':'')+(BOOT.guest?'guest':BOOT.owner);
 const read=(k,f)=>{try{return {...f,...JSON.parse(localStorage.getItem(key(k)))}}catch{return f}};
 const write=(k,v)=>{try{localStorage.setItem(key(k),JSON.stringify(v))}catch{throw Error('This browser cannot remember settings.')}};
 const weatherPref=()=>read('weather',{enabled:false,terms:false,city:'Delhi',lat:null,lon:null,condition:'',expiresAt:0});
 const reminderPref=()=>read('reminders',{enabled:false,time:'20:00',extra:'',quietStart:'22:00',quietEnd:'07:00',categories:cats,device:''});
 const weather=()=>{const p=weatherPref();return p.enabled&&p.expiresAt>Date.now()&&['Sunny','Cloudy','Rain','Storm','Fog','Snow'].includes(p.condition)?p.condition:null};
 const allowed=kind=>preview()||(!BOOT.guest&&!!flags()[kind]);
 const st=(p,k)=>p.enabled?'On':!allowed(k)?'Not connected':'Off';
 let busy=false,weatherBusy=false,weatherAttempt=0; 
 function weatherSettings(){
  const p=weatherPref(),yes=p.terms?'checked':'';
  return '<div class="svc-weather"><h3>Local weather · '+st(p,'weather')+'</h3><p class="svc-note">Optional. Choose a city or share approximate location. Coordinates are rounded to 0.1°; the scene uses local time when weather is unavailable. Forecast by <a href="https://www.met.no/en" target="_blank" rel="noopener">MET Norway</a> · <a href="https://docs.api.met.no/doc/TermsOfService.html" target="_blank" rel="noopener">Terms</a>.</p>'+
   (!allowed('weather')?'<p class="sub">Weather service is not connected. Your time-based scenery still works.</p>':'<label class="pick"><input type="checkbox" id="svcWeatherTerms" '+yes+'>I accept the provider terms and approximate-location lookup.</label><div class="svc-grid"><label>City<select id="svcCity">'+cities.map(x=>'<option '+(p.city===x[0]?'selected':'')+'>'+x[0]+'</option>').join('')+'</select></label>'+(preview()?'<label>Preview weather<select id="svcDemoWeather">'+['Sunny','Cloudy','Rain','Storm','Fog','Snow'].map(x=>'<option '+(p.condition===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label>':'<label>Or latitude / longitude<input id="svcCoords" placeholder="28.6, 77.2" inputmode="decimal"></label>')+'</div><div class="row wrap">'+btn(preview()?'Apply sample weather':'Enable selected city','svc:weatherCity','small')+(!preview()?btn('Use approximate location','svc:weatherLocation','small'):'')+btn('Turn off','svc:weatherOff','small ghost')+'</div>')+'<p id="svcWeatherStatus" role="status" class="svc-note">'+(weather()?'Current scene: '+weather():'Time-based fallback')+(preview()?' · simulated, no location or network access.':'')+'</p></div>';
 }
 function settings(){
  const p=reminderPref(),input=(label,id,value)=>'<label>'+label+'<input type="time" id="'+id+'" value="'+esc(value)+'"></label>';
  return card('Lock-screen reminders · '+st(p,'push'),'<p class="sub">The Still open today card works without permission. Optional push sends a private summary, never amounts, medicine names or task titles. Work and focus sessions pause personal reminders. On iPhone/iPad, add to Home Screen first (16.4 or later).</p>'+(!allowed('push')?'<p class="svc-note">Push is not connected yet; no notification permission will be requested.</p>':'')+'<div class="svc-grid">'+input('Evening summary','svcTime',p.time)+input('Additional time (optional)','svcExtra',p.extra)+input('Quiet hours start','svcQuietStart',p.quietStart)+input('Quiet hours end','svcQuietEnd',p.quietEnd)+'</div><div class="svc-categories">'+cats.map(x=>'<label class="pick"><input type="checkbox" data-svc-cat="'+x+'" '+(p.categories?.includes(x)?'checked':'')+'>'+x+'</label>').join('')+'</div><div class="row wrap">'+btn(preview()?'Save sample reminder preferences':'Enable / update reminders','svc:pushOn','small primary')+btn('Turn off','svc:pushOff','small ghost')+'</div><p class="svc-note" id="svcPushStatus" role="status">'+(preview()?'Preview only — no notification will be sent.':'Your browser controls notification permission.')+'</p>');
 }
 const say=(id,m)=>{const el=$(id);if(el)el.textContent=m;else toast(m)};
 const round=n=>Math.round(+n*10)/10;
 const validCoords=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180;
 async function refresh(force=false){
  if(weatherBusy||!allowed('weather')||preview()||v3ui.guideActive())return;
  const p=weatherPref();if(!p.enabled||!p.terms||p.lat===null||p.lon===null||!validCoords(p.lat,p.lon)||(!force&&(p.expiresAt>Date.now()||Date.now()-weatherAttempt<3600000)))return;
  weatherAttempt=Date.now();weatherBusy=true;
  try{const w=await window.journalRequest('v3-weather',{lat:p.lat,lon:p.lon});const current=weatherPref();if(current.enabled&&current.lat===p.lat&&current.lon===p.lon){write('weather',{...current,condition:w.condition,expiresAt:Number(w.expiresAt)});scenery.paint();say('svcWeatherStatus','Current scene: '+w.condition)}}catch{say('svcWeatherStatus','Weather unavailable; using time-based scenery.')}finally{weatherBusy=false}
 }
 const token=()=>crypto.randomUUID?.()||uid();
 const b64=v=>Uint8Array.from(atob(v.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-v.length%4)%4)),c=>c.charCodeAt(0));
 async function push(on){
  if(!allowed('push'))throw Error('Push is not connected. Still open today is available without permission.');
  let p=reminderPref(); if(on){p={...p,time:$('svcTime').value,extra:$('svcExtra').value,quietStart:$('svcQuietStart').value,quietEnd:$('svcQuietEnd').value,categories:[...document.querySelectorAll('[data-svc-cat]:checked')].map(e=>e.dataset.svcCat),device:p.device||token(),zone:journalLife.zone()};if(!p.time||!p.quietStart||!p.quietEnd||!p.categories.length)throw Error('Choose a summary time, quiet hours and at least one category.')}
  if(preview()){write('reminders',{...p,enabled:on});render();return}
  if(!('Notification'in window)||!('serviceWorker'in navigator)||!('PushManager'in window))throw Error('This browser cannot receive push. On iPhone/iPad add My Journal to the Home Screen and reopen it.');
  if(!on){if(p.device)await window.journalRequest('v3-push',{op:'disable',device:p.device});const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager.getSubscription();if(sub)await sub.unsubscribe();write('reminders',{...p,enabled:false});render();return}
  const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Notifications are not allowed. You can keep using the in-app checklist or change browser permissions.');
  const publicKey=(await window.journalRequest('v3-push',{op:'key'})).publicKey;
  await navigator.serviceWorker.register('work-alert.js');const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(publicKey)});
  try{await window.journalRequest('v3-push',{op:'subscribe',device:p.device,subscription:sub.toJSON(),preferences:{time:p.time,extra:p.extra,quietStart:p.quietStart,quietEnd:p.quietEnd,categories:p.categories,zone:p.zone}})}catch(e){await sub.unsubscribe();throw e}
  write('reminders',{...p,enabled:true});render();
 }
 async function handle(k){
  if(busy)return;if(v3ui.guideActive())return toast('Finish the guided tour to change device preferences.');
  busy=true;
  try{
   if(k==='pushOn'||k==='pushOff')return await push(k==='pushOn');
   if(k==='weatherOff'){write('weather',{enabled:false,terms:false,lat:null,lon:null,condition:'',expiresAt:0});render();return}
   if(!allowed('weather')||!$('svcWeatherTerms')?.checked)throw Error('Accept the weather terms first.');
   let [city,lat,lon]=cities.find(x=>x[0]===$('svcCity').value)||cities[0];
   if(k==='weatherLocation'){if(!navigator.geolocation)throw Error('Location is unavailable. Choose a city instead.');const result=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:false,timeout:12000,maximumAge:3600000}));lat=round(result.coords.latitude);lon=round(result.coords.longitude);city='Approximate location'}
   else if($('svcCoords')?.value.trim()){const values=$('svcCoords').value.split(',');if(values.length!==2||values.some(v=>!v.trim()))throw Error('Enter latitude and longitude separated by a comma.');lat=round(values[0]);lon=round(values[1]);city='Custom coordinates'}
   if(!validCoords(lat,lon))throw Error('Enter a valid latitude and longitude.');
   write('weather',{enabled:true,terms:true,city,lat,lon,condition:preview()?$('svcDemoWeather').value:'',expiresAt:preview()?Date.now()+86400000:0});
   render();if(!preview())await refresh(true);
  }catch(e){say(k.startsWith('push')?'svcPushStatus':'svcWeatherStatus',e.message||'Unable to save preference. Please try again.')}finally{busy=false}
 }
 function bind(){if(document.hidden)return;refresh()}
 return {weather,weatherSettings,settings,handle,bind};
})();
