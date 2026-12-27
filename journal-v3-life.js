/* My Journal 3.0 — calendar math, recurring entries, money presentation and focus.
 * No migration of old date keys or timestamp strings. All new dates are device-local.
 */
const journalLife=(()=>{
 'use strict';
 const currencies=['INR','USD','EUR','GBP','CAD','AUD','SGD','AED','JPY','BDT','NPR','CHF','NZD','ZAR','CNY','HKD','KRW','SEK','NOK','DKK'];
 const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 const localDay=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
 const parts=d=>d.split('-').map(Number);
 const parse=d=>{const [y,m,n]=parts(d);return new Date(y,m-1,n,12,0,0)};
 const utcDay=d=>{const [y,m,n]=parts(d);return Date.UTC(y,m-1,n)};
 const distance=(a,b)=>Math.round((utcDay(b)-utcDay(a))/864e5);
 const move=(d,n)=>new Date(utcDay(d)+n*864e5).toISOString().slice(0,10);
 const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(utcDay(d))&&new Date(utcDay(d)).toISOString().slice(0,10)===d;
 const code=v=>currencies.includes(v)?v:'INR';
 const money=(v,c='INR',digits=0)=>new Intl.NumberFormat(c==='INR'?'en-IN':undefined,{style:'currency',currency:code(c),minimumFractionDigits:0,maximumFractionDigits:digits}).format(Number(v)||0);
 const formats=['Does not repeat','Daily','Weekly','Monthly','Yearly'];
 function repeatDates(start,until,frequency){
  if(!validDate(start))throw Error('Choose a valid starting date.');
  if(frequency===formats[0]||!frequency)return [start];
  if(!formats.includes(frequency)||!validDate(until)||until<start||distance(start,until)>366)throw Error('Choose a repeat end date within one year of the start.');
  let out=[start],d=start,[y,m,n]=parts(start);
  for(let i=1;i<=366;i++){
   if(frequency==='Daily'||frequency==='Weekly')d=move(start,i*(frequency==='Daily'?1:7));
   else {
    const a=new Date(Date.UTC(y,m-1+(frequency==='Monthly'?i:i*12),1));
    const max=new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth()+1,0)).getUTCDate();
    d=new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth(),Math.min(n,max))).toISOString().slice(0,10);
   }
   if(d>until)break;out.push(d)
  }
  return out;
 }
 const repeatFields=()=>selectField('Repeat','repeat',formats,formats[0])+field('Repeat until (if repeating)','until','date','')+'<p class="wide tiny">Makes individual dated entries for up to one year. You can edit or remove any occurrence separately.</p>';
 function makeOccurrences(data,kind,makeId,created){
  const {repeat,until,...rest}=data;
  const dates=repeat&&repeat!==formats[0]?repeatDates(rest.date,until,repeat):[rest.date];
  const series=dates.length>1?makeId():null;
  const {photo,...fields}=rest;
  return dates.map((date,i)=>({id:makeId(),...fields,...(!i&&photo?{photo}:{}),date,...(kind==='task'?{created,done:false}:{}),...(series?{repeatSeries:series,repeat}:{} )}));
 }
 const mealKeys=['breakfast','lunch','dinner','snack'];
 const slots=m=>mealKeys.filter(k=>k!=='snack'||String(m?.snack||'').trim());
 const mealCounts=(meals,dates)=>dates.flatMap(d=>slots(meals[d]).map(k=>({date:d,k,done:!!String(meals[d]?.[k]||'').trim()})));
 const remaining=(f,now=Date.now())=>f?.status==='running'?Math.max(0,Number(f.endAt)-now):f?.status==='paused'?Math.max(0,Number(f.remainingMs)||0):0;
 const focusNew=(settings={},now=Date.now(),kind='focus')=>{
  const min=(v,d)=>Math.max(1,Math.min(180,Math.round(Number(v)||d)));
  const focusMinutes=min(settings.focusMinutes,25),breakMinutes=min(settings.breakMinutes,5),duration=(kind==='break'?breakMinutes:focusMinutes)*60000;
  return {kind,status:'running',startedAt:now,endAt:now+duration,durationMs:duration,focusMinutes,breakMinutes,art:['Candle','Ice','Garden'].includes(settings.art)?settings.art:'Candle'};
 };
 const pause=(f,now)=>({...f,status:'paused',remainingMs:remaining(f,now),endAt:null});
 const resume=(f,now)=>({...f,status:'running',endAt:now+remaining(f,now),remainingMs:null});
 const quietWork=(work,now=Date.now())=>Object.values(work||{}).some(w=>w?.started&&!w.end&&Number(w.started)<=now);
 const quietFocus=(focus,now=Date.now())=>focus?.kind==='focus'&&focus.status==='running'&&remaining(focus,now)>0;
 const searchable=(state)=>[
  ...(state.todos||[]).map(x=>({kind:'Task',text:x.text,date:x.date,id:x.id,route:'tasks'})),
  ...(state.events||[]).map(x=>({kind:'Calendar',text:x.title,date:x.date,id:x.id,route:'calendar'})),
  ...Object.entries(state.journal||{}).filter(([,x])=>x?.note).map(([date,x])=>({kind:'Journal note',text:x.note,date,route:'today'}))
 ];
 return {currencies,zone,localDay,parse,distance,move,validDate,code,money,repeatDates,repeatFields,makeOccurrences,mealKeys,mealCounts,slots,remaining,focusNew,pause,resume,quietWork,quietFocus,searchable};
})();
const lifeUI=(()=>{
 let focusTickId,focusNotified='',searchResults=[],searchQuery='';
 const cfg=()=>S.focus?.settings||{focusMinutes:25,breakMinutes:5,art:'Candle'};
 const timer=()=>S.focus?.session;
 const quiet=()=>journalLife.quietWork(S.work)||journalLife.quietFocus(timer());
 const label=f=>f?.kind==='break'?'Break':'Focus';
 const minutes=ms=>{let sec=Math.ceil(ms/1000);return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')};
 function art(name){
  return '<div class="focus-art art-'+name.toLowerCase()+'" aria-hidden="true"><div class="focus-stage"><div class="focus-liquid"></div><div class="focus-object"></div><div class="focus-flame"></div><div class="focus-shine"></div><div class="focus-ground"></div></div></div>';
 }
 function panel(){
  let f=timer(),p=cfg(),ms=f?journalLife.remaining(f):p.focusMinutes*60000,active=f?.status==='running'||f?.status==='paused';
  return '<section id="v3Focus" class="card focus-card '+(quiet()?'quiet':'')+'"><div class="focus-copy"><div class="mini">FOCUS SPACE</div><h2>Make time for what matters.</h2><p class="sub">'+(journalLife.quietWork(S.work)?'Work mode is on · personal reminders paused.':f?.kind==='break'?'Take a quiet break.':f?.status==='paused'?'Your session is paused. Resume when ready.':active?'Personal reminders pause during your focus session.':'Choose a focus ritual and start when ready.')+'</p><div id="focusCountdown" class="focus-time" aria-live="off">'+minutes(ms)+'</div><div class="tiny" id="focusState">'+(active?label(f)+' · '+f.status:f?.status==='complete'?label(f)+' complete':'Ready')+'</div><div class="row wrap focus-controls">'+(active?btn(f.status==='paused'?'Resume':'Pause','life:focusToggle','primary')+btn('End','life:focusStop'):btn(f?.kind==='focus'&&f.status==='complete'?'Start break':'Start focus','life:focusStart:'+(f?.kind==='focus'&&f.status==='complete'?'break':'focus'),'primary')+(f?.kind==='focus'&&f.status==='complete'?btn('New focus','life:focusStart:focus'):'') )+btn('Settings','life:focusSettings','small ghost')+'</div></div><div class="focus-visual" style="--focus-left:'+(f?Math.max(0,ms/f.durationMs):1)+'">'+art(f?.art||p.art)+'<div class="tiny">'+esc(f?.art||p.art)+' · '+(f?Math.round(ms/f.durationMs*100):100)+'% remaining</div></div></section>';
 }
 function bind(){
  clearTimeout(focusTickId);tick();
  const search=$('v3SearchInput');if(search){search.oninput=()=>{searchQuery=search.value;drawSearch()};drawSearch()}
 }
 function tick(){
  clearTimeout(focusTickId);if(locked||dash.welcome())return;
  let f=timer();if(!f||f.status!=='running')return;
  let ms=journalLife.remaining(f),el=$('focusCountdown'),vis=document.querySelector('.focus-visual');
  if(el)el.textContent=minutes(ms);
  if(vis){vis.style.setProperty('--focus-left',Math.max(0,ms/f.durationMs));vis.querySelector('.tiny').textContent=f.art+' · '+Math.round(ms/f.durationMs*100)+'% remaining'}
  if(!ms){
   if(document.hidden||v3ui.archiveBusy()||$('modalroot')?.children.length||saving||saveProblem){focusTickId=setTimeout(tick,1000);return}
   if(focusNotified!==String(f.startedAt)){focusNotified=String(f.startedAt);f.status='complete';f.completedAt=f.endAt;(S.focusSessions??=[]).push({id:uid(),kind:f.kind,startedAt:f.startedAt,completedAt:f.completedAt,durationMs:f.durationMs});save();render();toast(label(f)+' complete.');}
   return
  }
  if(!document.hidden)focusTickId=setTimeout(tick,Math.min(1000,ms));
 }
 function focusSettings(){
  const p=cfg();
  modal('Focus ritual',field('Focus length · minutes','focusMinutes','number',p.focusMinutes,'required min="1" max="180"')+field('Break length · minutes','breakMinutes','number',p.breakMinutes,'required min="1" max="180"')+selectField('Visual','art',['Candle','Ice','Garden'],p.art),v=>{S.focus??={};S.focus.settings={focusMinutes:+v.focusMinutes,breakMinutes:+v.breakMinutes,art:v.art}},'Save preferences');
 }
 function moneySettings(){
  const current=journalLife.code(S.settings?.currency);
  modal('Journal currency','<p class="wide sub">Changes the unit shown on journal amounts; no conversion is performed. Membership prices stay in INR. Select the currency you actually record.</p>'+selectField('Currency','currency',journalLife.currencies,current),v=>{if(v.currency!==current&&!confirm('Use '+v.currency+' for all recorded amounts without converting their values?'))return false;S.settings.currency=v.currency},'Apply currency');
 }
 function search(){
  searchQuery='';searchResults=[];
  modal('Search your journal','<div class="wide"><label for="v3SearchInput">Tasks, calendar plans and journal notes</label><input id="v3SearchInput" type="search" autocomplete="off" placeholder="Type a word or phrase"><div id="v3SearchResults" class="search-results" aria-live="polite"></div></div>',()=>false,'Done');
  $('modalForm').querySelector('button[type="submit"]').hidden=true;bind();$('v3SearchInput').focus();
 }
 function drawSearch(){
  const el=$('v3SearchResults');if(!el)return;
  const q=searchQuery.trim().toLocaleLowerCase();
  searchResults=q?journalLife.searchable(S).filter(r=>(r.text||'').toLocaleLowerCase().includes(q)).slice(0,80):[];
  el.innerHTML=q?(searchResults.length?searchResults.map((r,i)=>'<button type="button" class="search-hit" data-act="life:searchOpen:'+i+'"><b>'+esc(r.kind+(r.date?' · '+fmtDate(r.date):''))+'</b><span>'+esc(String(r.text).slice(0,160))+'</span></button>').join(''):empty('No matching entries.')):empty('Search stays inside this journal.');
 }
 function handle(k,a){
  if(k==='search')return search();
  if(k==='searchOpen'){
   let r=searchResults[+a];if(!r)return;$('modalroot').innerHTML='';route=r.route;if(r.date){chosen=r.date;calMonth=month(r.date)}render();window.scrollTo(0,0);
   if(r.route==='tasks')handleAction('todoEdit:'+r.id);else if(r.route==='calendar')handleAction('eventEdit:'+r.id);return
  }
  if(k==='currency')return moneySettings();
  if(k==='focusGo'){route='today';chosen=today();render();$('v3Focus')?.scrollIntoView({behavior:'smooth',block:'center'});return}
  if(k==='focusSettings')return focusSettings();
  if(k==='focusStart'){update(()=>{S.focus??={};S.focus.session=journalLife.focusNew(cfg(),Date.now(),a==='break'?'break':'focus')});return}
  if(k==='focusToggle'){let f=timer();if(!f)return;update(()=>{S.focus.session=f.status==='running'?journalLife.pause(f,Date.now()):journalLife.resume(f,Date.now())});return}
  if(k==='focusStop'){update(()=>{if(S.focus)delete S.focus.session});return}
 }
 // Main handler is installed later; use its actual function only at click time.
 function handleAction(a){window.dispatchEvent(new CustomEvent('journal-life-action',{detail:a}))}
 if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();else clearTimeout(focusTickId)});
  document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!locked&&!dash.welcome()){e.preventDefault();search()}});
 }
 return {panel,bind,handle,quiet,moneySettings,tick};
})();
