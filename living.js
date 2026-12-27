'use strict';
const living=(()=>{
 const modes=['Illustrated','Analytics','Compact'];
 const key=k=>'journal.display.'+(BOOT.owner||'guest')+'.'+k;
 function read(k){try{return localStorage.getItem(key(k))||''}catch{return ''}}
 function write(k,value){try{localStorage.setItem(key(k),value)}catch{toast('Display preference only available until you leave this view.')}}
 const art=i=>'<span aria-hidden="true" class="lvArt" style="background-position:'+i%3*50+'% '+Math.floor(i/3)*50+'%"></span>';
 const scene=name=>'<div aria-hidden="true" class="v3-scene-image lvScene" data-scene="'+name+'"></div>';
 const sheet=(label,title,body,cls='')=>'<section class="lvSheet '+cls+'"><div class="mini">'+esc(label)+'</div><h2>'+esc(title)+'</h2>'+body+'</section>';
 const colors=['#769580','#ce906c','#8b91ac','#ccae6d','#b48189','#71a3a0'];
 function bars(rows){
  const max=rows.reduce((n,x)=>Math.max(n,Math.abs(x[1])),1);
  return rows.map(([label,n,value],i)=>'<div class="lvBar"><span>'+esc(label)+'</span><i><i style="width:'+Math.abs(n)*100/max+'%;background:'+colors[i%6]+'"></i></i><strong>'+esc(value??n)+'</strong></div>').join('')
 }
 function garden(date,mode){
  const days=Array.from({length:+date.slice(-2)},(_,i)=>journalLife.move(date,-i)).reverse().filter(d=>d<=today());
  const plants=S.routines.map((r,i)=>{
   const marks=days.map(d=>status(r,d)==='done'?2:activeOn(r,d)?1:0);
   return {name:r.title,marks,n:marks.filter(m=>m===2).length,i}
  }).filter(p=>p.marks.some(Boolean));
  if(!plants.length||mode==='Compact')return '';
  const body=mode==='Analytics'?bars(plants.map(p=>[p.name,p.n,p.n+' days'])):
   '<div class="lvPots">'+plants.map(({marks,name,n,i})=>'<div>'+(itemPhoto(S.routines[i],'plantPhoto')||art(n===0?0:n<4?1:2+i%4))+'<b>'+esc(name)+'</b><small>'+n+' '+(n===1?'day':'days')+' logged</small><div class="lvMarks" aria-hidden="true">'+marks.slice(-7).map(m=>'<i class="m'+m+'"></i>').join('')+'</div></div>').join('')+'</div>';
  return sheet(monthLabel(month(date))+' · routines',mode==='Analytics'?'Days completed':'My habit garden',body,'lvGarden')
 }
 function nights(date){
  const days=Array.from({length:7},(_,i)=>journalLife.move(date,i-6));
  const hours=days.map(d=>care.sleep(S.care?.days?.[d]||{}));
  if(hours.every(n=>n==null))return '';
  const logged=hours.filter(n=>n!=null),avg=(logged.reduce((a,b)=>a+b,0)/logged.length).toFixed(1);
  return sheet('Seven nights · '+logged.length+' logged',avg+' h average',scene('Moon')+'<div class="lvNights">'+hours.map((n,i)=>'<div title="'+days[i]+'"><b>'+(n??'–')+'</b><i style="height:'+(n||0)*108/Math.max(8,...hours)+'px"></i>'+weekDay(days[i])+'</div>').join('')+'</div>','lvSleep')
 }
 function flow(){
  const f=financeCompute(financeMonth);
  if(!f.ready)return '';
  const rows=[...f.plan.map(x=>[x.label,num(x.amount)]),['Card bill',f.bill],['Extra',f.extra],['Available',f.left]].filter(x=>x[1]>0);
  let pos=0,total=rows.reduce((s,x)=>s+x[1],0);
  const stops=rows.map(([,v],i)=>colors[i%6]+' '+pos+'% '+(pos+=v*100/total)+'%');
  return sheet(monthLabel(financeMonth)+' · allocation',rupee(f.income)+' income','<div class="lvSplit"><div class="lvRing" style="background:conic-gradient('+stops.join(',')+')"><div>'+esc(rupee(Math.abs(f.left)))+'<small>'+(f.left<0?'over budget':'available')+'</small></div></div><div>'+bars(rows.map(([k,v])=>[k,v,rupee(v)]))+'</div></div>')
 }
 function library(mode){
  const books=S.books||[];
  return sheet('Reading · '+books.filter(x=>x.status==='Finished').length+' finished','My bookshelf','<button class="small lvAdd" data-book="new">+ Book</button>'+
   (mode==='Analytics'?bars(books.map(x=>[x.title,x.pages?x.read/x.pages:0,x.read+' / '+(x.pages||'–')])):'')+
   '<div class="lvShelf">'+books.map((x,i)=>'<button data-book="'+i+'" style="--cloth:'+colors[i%6]+'">'+itemPhoto(x,'bookPhoto')+'<span>'+esc(x.title)+'<small>'+esc(x.author)+'</small></span><b>'+esc(x.status)+'</b><small>'+(x.pages?x.read+' / '+x.pages+' pages · '+Math.floor(100*x.read/x.pages)+'%':'Set page count')+'</small>'+progress(x.read,x.pages)+'</button>').join('')+(!books.length?art(6)+'<p>Add your first book, then tap its cover to record a page or a note.</p>':'')+'</div>','lvLibrary')
 }
 function editBook(index){
  const x=S.books?.[index]||{};
  photoModal(x,x.id?'Reading progress':'Add a book',field('Title','title','text',x.title,'required maxlength="120"')+field('Author','author','text',x.author)+selectField('Shelf','status',['To buy','Unread','Reading','Finished'],x.status||'Unread')+field('Total pages','pages','number',x.pages||'','min="1" step="1"')+field('Current page','read','number',x.read||0,'min="0" step="1"')+textField('Reading notes','notes',x.notes)+
   '<div class="wide tiny">'+Object.entries(x.history||{}).reverse().map(([d,n])=>esc(d)+' · page '+esc(n)).join('<br>')+'</div>',d=>{
    if(!d.title.trim()||+d.read>+d.pages||!Number.isSafeInteger(+d.read)||!Number.isSafeInteger(+d.pages)){toast('Enter a title and check the page count.');return false}
    const pages=+d.pages,read=d.status==='Finished'&&x.status!=='Finished'?pages:+d.read;
    const status=pages&&read===pages?'Finished':read?'Reading':d.status==='Finished'&&pages?'Unread':d.status;
    const history={...x.history};if(read!==num(x.read))history[today()]=read;
    const book={...d,title:d.title.trim(),id:x.id||uid(),pages,read,status,history};
    if(x.id)S.books[index]=book;else (S.books??=[]).push(book)
   },'Save',x.id?()=>S.books.splice(index,1):undefined)
 }
 function extras(mode){
  if(route==='learning')return library(mode)+(mode==='Compact'?'':milestones(S.learning,'steps','Learning path'));
  if(mode==='Compact')return '';
  if(route==='wellness')return garden(today(),mode);
  if(route==='care')return nights(today());
  if(route==='finance')return flow();
  if(route==='home')return milestones(S.projects,'tasks','Around the house');
  if(route==='atlas'){
   const assets=S.assets||[],loans=S.debts||[];
   return (assets.length?sheet('Invested principal','Where it’s growing',bars(assets.map(x=>[x.title,num(x.amount),rupee(x.amount)]))):'')+
   (loans.length?sheet('Repayments','Loan calendar',loans.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).map(x=>'<div class="lvLoan"><time>'+esc(x.date)+'</time><div><b>'+esc(x.title)+'</b> · '+esc(rupee(x.amount))+'<small>'+esc(planner.loan(x)[0])+'</small></div></div>').join('')):'')
  }
  if(route==='calendar'&&mode==='Illustrated'&&plannerMode.calendar==='Month'){
   const events=S.events.filter(x=>x.date?.startsWith(calMonth)).sort((a,b)=>a.date.localeCompare(b.date));
   return events.length?'<details class="lvSheet"><summary>Dates to remember · '+esc(monthLabel(calMonth))+'</summary><div class="lvDates">'+events.map(x=>'<div><b>'+esc(x.date.slice(-2))+'</b>'+esc(x.title)+(x.done?' ✓':'')+'</div>').join('')+'</div></details>':''
  }
  if(route==='reviews'){
   const year=reviewMonth.slice(0,4);
   return sheet('Yearbook · '+year,'Days with a journal entry','<div class="lvDates">'+Array.from({length:12},(_,i)=>{
    const m=year+'-'+String(i+1).padStart(2,'0'),n=Object.keys(S.journal).filter(d=>d.startsWith(m)&&S.journal[d]).length;
    return '<div><b>'+n+'</b>'+monthLabel(m).slice(0,3)+'</div>'
   }).join('')+'</div>')
  }
  if(route==='garden'&&S.plants.length){
   const plants=S.plants.filter(x=>x.kind!=='Artificial');
   return plants.length?sheet('Greenhouse','Next watering checks','<div class="lvPots">'+plants.slice().sort((a,b)=>(a.next||'z').localeCompare(b.next||'z')).map((p,i)=>'<div>'+(itemPhoto(p,'plantPhoto')||art(2+i%4))+'<b>'+esc(p.title)+'</b><small>'+esc(p.next||'Not scheduled')+'</small></div>').join('')+'</div>'):''
  }
  if(route==='wardrobe'||route==='kitchen'&&subtabs.kitchen==='Inventory'||route==='recipes'){
   const wardrobe=route==='wardrobe',pantry=route==='kitchen';
   const list=wardrobe?S.wardrobe:pantry?S.inventory:S.recipes||[];
   const counts=new Map();
   for(const x of list){const k=(wardrobe?x.category:pantry?x.status:x.category||x.type)||'Other';counts.set(k,1+(counts.get(k)||0))}
   if(!counts.size)return '';
   const rack=wardrobe&&mode==='Illustrated'?'<div class="lvRack">'+[...counts].map(([k,n],i)=>'<div>'+(itemPhoto(list.find(x=>(x.category||'Other')===k&&x.photo),'plantPhoto')||'<svg aria-hidden="true" viewBox="0 0 100 110"><path d="M44 13a6 6 0 1 1 6 6v6L15 42h70L50 25" stroke="currentColor" stroke-width="2" fill="none"/><path d="M34 30q16 21 32 0L94 44l-9 21-13-6 3 43H25l3-43-13 6-9-21Z" fill="'+colors[i%6]+'"/><path d="M35 31q15 23 30 0M26 96h48" stroke="#fff9" fill="none" stroke-width="2"/></svg>')+esc(k)+' · '+n+'</div>').join('')+'</div>':bars([...counts]);
   return sheet(list.length+' items',wardrobe?'On the rail':pantry?'Pantry shelf':'Recipe collection',rack)
  }

  if(route==='kitchen'&&(subtabs.kitchen||'Meals')==='Meals'){
   let first=today();while(weekDay(first)!=='Mon')first=journalLife.move(first,-1);
   const meals=journalLife.mealCounts(S.meals,Array.from({length:7},(_,i)=>journalLife.move(first,i)));
   return sheet('Weekly menu','Around the table',art(8)+bars([...new Set(meals.map(x=>x.k))].map(k=>{const n=meals.filter(x=>x.k===k&&x.done).length;return [k,n,n+' / 7']})),'lvTea')
  }
  if(route==='trips'&&S.trips?.length)return '<div class="lvTrips">'+S.trips.map((t,i)=>'<button data-post="'+i+'">'+(itemPhoto(t,'bannerPhoto')||scene(['Sail','Travel','Village'][i%3]))+'<small>'+esc(t.date)+' · '+t.people.length+' travelling</small><b>'+esc(t.title)+'</b>'+esc(rupee(t.amount))+' budget · '+(t.plans||[]).length+' plans</button>').join('')+'</div>';
  if(route.startsWith('custom:')){
   const c=S.custom.find(x=>'custom:'+x.id===route);
   if(c?.records.length)return c.fields.filter(f=>['number','status'].includes(f.type)).map(f=>{
    const rows=c.records.map((x,i)=>[x[c.fields[0].key]||i+1,x[f.key]]).filter(x=>x[1]!=null&&x[1]!=='');
    const totals=new Map();rows.forEach(([,v])=>totals.set(v,(totals.get(v)||0)+1));
    const series=f.type==='number'?rows.slice(-8).map(([k,n])=>[k,num(n)]):[...totals];
    if(!series.length)return '';
    const name=route+'.widget.'+f.key,style=read(name)||'Bars';
    const control='<div class="lvNav"><div>'+['Bars','Tiles','List'].map(v=>'<button data-widget="'+esc(name)+'" aria-pressed="'+(style===v)+'">'+v+'</button>').join('')+'</div></div>';
    const graphic=style==='Bars'?bars(series):'<div class="'+(style==='Tiles'?'lvDates':'lvNumbers')+'">'+series.map(([k,n])=>'<div><b>'+esc(n)+'</b> '+esc(k)+'</div>').join('')+'</div>';
    return sheet(f.type==='number'?'Latest values · up to eight':'Records by status',f.label,control+graphic)
   }).join('')
  }
  if(mode==='Analytics'){
   const sets={tasks:S.todos,calendar:S.events.filter(x=>month(x.date||today())===calMonth),bucket:S.bucket};
   const list=sets[route];
   if(list)return sheet('Progress',list.length+' items',bars([['Complete',list.filter(x=>x.done).length],['Open',list.filter(x=>!x.done).length]]))
  }
  return ''
 }
 function milestones(items,key,title){
  const rows=items.filter(x=>x[key]?.length);
  return rows.length?sheet('Milestones',title,rows.map(x=>{
   const done=x[key].filter(y=>y.done).length;
   return '<div class="lvBranch">'+art(!done?0:done===x[key].length?2:1)+'<div>'+esc(x.title)+' · '+done+' / '+x[key].length+progress(done,x[key].length)+'</div></div>'
  }).join('')):''
 }

 const plannerMode={today:'Day',calendar:'Week'};
 const tones=['#eea2b8','#f3c375','#80c9b9','#deb0d2','#f4bf8d','#93c9d9','#b7ace6','#b5cba2'];
 function plans(date){
  const calendar=route==='calendar';
  const events=(calendar||dash.daily('calendar'))?S.events.filter(e=>e.date===date).sort((a,b)=>(a.time||'').localeCompare(b.time||'')):[];
  const tasks=(!calendar&&dash.daily('tasks'))?S.todos.filter(t=>t.date===date):[];
  return [...events.map(e=>[e,'event']),...tasks.map(t=>[t,'task'])]
 }
 function weekBoard(date){
  const start=journalLife.move(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7));
  const days=Array.from({length:7},(_,i)=>journalLife.move(start,i));
  function page(d,i){
   const list=d?plans(d):S.todos.filter(t=>!t.date&&!t.done).map(t=>[t,'task']);
   const title=d?'<button data-open-day="'+d+'" aria-label="Open '+fmtDate(d)+'"><strong>'+Number(d.slice(-2))+'</strong> '+weekDay(d)+'</button>':'<strong>Inbox</strong>';
   const items=list.map(([item,type])=>{
    const task=type==='task',text=task?item.text:item.title;
    return '<div class="lvPlan"><button class="lvTick" aria-pressed="'+!!item.done+'" aria-label="'+esc((item.done?'Reopen ':'Complete ')+text)+'" data-act="'+(task?'todoToggle:':'bloom:event:')+esc(item.id)+'">'+(item.done?'✓':'')+'</button><button class="lvPlanText" data-act="'+(task?'todoEdit:':'eventEdit:')+esc(item.id)+'">'+itemPhoto(item)+esc(text)+(item.time?'<small>'+esc(item.time)+'</small>':'')+'</button></div>'
   }).join('');
   const add=d?((route==='calendar'||dash.daily('calendar')?btn('＋ Plan','eventAdd:'+d):'')+(route==='today'&&dash.daily('tasks')?btn('＋ Task','todoAdd:'+d):'')):btn('＋ Task','todoAdd:inbox');
   return '<article style="--tone:'+tones[i]+'" class="'+(d===date?'lvChosen':'')+'"><header>'+title+'<small>'+(d===today()?'Today':d?list.filter(([x])=>x.done).length+' / '+list.length:'No date')+'</small></header><div class="lvPlans">'+items+'</div><footer>'+add+'</footer></article>'
  }
  return '<div class="lvWeekBoard">'+days.map(page).join('')+(route==='today'&&dash.daily('tasks')?page('',7):'')+'</div>'
 }
 function plannerView(){
  const mode=plannerMode[route],week=mode==='Week',monthView=mode==='Month';
  const start=journalLife.move(chosen,-((new Date(chosen+'T00:00:00Z').getUTCDay()+6)%7));
  const label=week?fmtDate(start)+' – '+fmtDate(journalLife.move(start,6)):monthView?monthLabel(month(chosen)):fmtDate(chosen);
  const controls='<div class="lvPlannerNav"><div>'+['Day','Week','Month'].map(m=>'<button data-span="'+m+'" aria-pressed="'+(mode===m)+'">'+m+'</button>').join('')+'</div><div><button data-shift="-1" aria-label="Earlier '+mode+'">‹</button><b>'+esc(label)+'</b><button data-shift="1" aria-label="Later '+mode+'">›</button><button data-page-date="'+today()+'">Today</button></div></div>';
  if(!monthView)return controls+(week?weekBoard(chosen):spread(chosen));
  if(route==='calendar')return controls;
  const first=month(chosen)+'-01',offset=(new Date(first+'T00:00:00Z').getUTCDay()+6)%7;
  let cells='';
  for(let d=first;month(d)===month(first);d=journalLife.move(d,1)){
   const n=plans(d).filter(([x])=>!x.done).length;
   cells+='<button data-open-day="'+d+'" '+(d===first?'style="grid-column:'+(offset+1)+'"':'')+' aria-pressed="'+(chosen===d)+'">'+Number(d.slice(-2))+'<small>'+(n?n+' open':'')+'</small></button>'
  }
  return controls+'<div class="lvMonths">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(s=>'<b>'+s+'</b>').join('')+cells+'</div>'
 }
 function spread(d){
  const names=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const i=(new Date(d+'T00:00:00Z').getUTCDay()+6)%7;
  const days=names.map((_,j)=>journalLife.move(d,j-i));
  const jump=(date,label,body)=>'<button type="button" data-page-date="'+date+'" aria-label="'+label+'" aria-pressed="'+(date===d)+'">'+body+'</button>';
  const strip=days.map((date,j)=>jump(date,names[j]+' '+date,names[j].slice(0,3)+'<b>'+Number(date.slice(-2))+'</b>')).join('');
  const photo=S.journal[d]?.photo?{src:S.journal[d].photo}:dash.shown('memories')&&S.memories.find(x=>x.date===d&&x.src);
  const picture=photo?'<img alt="" src="'+esc(photo.src)+'">':scene(['Books','Garden','Home','Kitchen','Travel','Sail','Moon'][i]);
  const rows=[];
  const row=(tag,text,act,record)=>rows.push('<li>'+(act?'<button class="lvTick" data-act="'+esc(act)+'" aria-label="'+esc('Complete '+text)+'"></button>':'') +itemPhoto(record)+'<small>'+esc(tag)+'</small><span>'+esc(text)+'</span></li>');
  if(dash.daily('calendar')||route==='calendar')S.events.filter(x=>x.date===d&&!x.done).sort((a,b)=>(a.time||'').localeCompare(b.time||'')).forEach(x=>row(x.time||'Event',x.title,'bloom:event:'+x.id,x));
  if(route==='today'&&dash.daily('tasks'))S.todos.filter(x=>x.date===d&&!x.done).forEach(x=>row('To-do',x.text,'todoToggle:'+x.id,x));
  if(route==='today'&&dash.daily('wellness')){
   const habits=S.routines.filter(r=>activeOn(r,d)&&!['done','skipped'].includes(status(r,d)));
   if(habits.length)row('Rituals',habits.map(r=>r.title).join(' · '))
  }
  if(route==='today'&&dash.shown('kitchen'))for(const k of journalLife.mealKeys)if(S.meals[d]?.[k])row(k,S.meals[d][k]);
  const note=S.journal[d]?.note;
  return '<section class="lvDiary" aria-label="Daily scrapbook"><div class="lvWeek">'+jump(journalLife.move(d,-7),'Previous week','‹')+strip+jump(journalLife.move(d,7),'Next week','›')+'</div>'+
   '<div class="lvPaper"><figure>'+picture+'<figcaption>'+esc(photo?.caption||fmtDate(d))+'</figcaption>'+art([2,8,3,0,7,5,6][i])+'</figure>'+
   '<div class="lvInk"><h2>'+names[i]+'</h2><ul>'+(rows.slice(0,4).join('')||'<li>A little room for plans.</li>')+'</ul>'+
   (rows.length>4?'<details><summary>'+ (rows.length-4)+' more plans</summary><ul>'+rows.slice(4).join('')+'</ul></details>':'')+
   (note?'<blockquote>'+esc(note)+'</blockquote>':'')+btn(note||S.journal[d]?.photo?'Edit entry':'Write an entry','journalEdit','small')+
   (route==='today'&&dash.daily('tasks')?btn('＋ Task','todoAdd:'+d,'small'):'')+
   (route==='calendar'||dash.daily('calendar')?btn('＋ Plan','eventAdd:'+d,'small'):'')+
   (d===today()?'':jump(today(),'Return to today','Today'))+'</div></div></section>'
 }
 const fonts={Default:'',Book:'Georgia,serif',Classic:'Palatino,"Palatino Linotype",serif',Modern:'"Helvetica Neue",Arial,sans-serif',Rounded:'"Trebuchet MS",Verdana,sans-serif',Handwritten:'"Bradley Hand","Segoe Print","Chalkboard SE","Comic Sans MS",cursive',Typewriter:'"Courier New",monospace',Uploaded:'JournalLocal,serif'};
 let installed,loading;
 async function installFont(url){
  if(url===loading)return;
  loading=url;
  try{
   const font=await new FontFace('JournalLocal','url('+JSON.stringify(url)+')').load();
   if(loading!==url)return;
   if(installed)document.fonts.delete(installed);
   document.fonts.add(font);installed=font
  }finally{if(loading===url)loading=null}
 }
 function fontSettings(){
  return '<div class="lvFonts"><h3>Journal fonts</h3><p class="tiny">Saved in this browser. Built-in styles use the fonts available on your device.</p>'+
   ['Headings','Body'].map(k=>'<label>'+k+'<select data-typeface="'+k+'">'+Object.keys(fonts).filter(f=>f!=='Uploaded'||installed||read('fontFile')).map(f=>'<option '+(read(k)===f?'selected':'')+'>'+f+'</option>').join('')+'</select></label>').join('')+
   '<div><h2>Sunday morning</h2>A quiet moment before the day begins.</div><label>Use your own font · up to 1 MB<input type="file" accept=".woff2,.woff,.ttf,.otf" id="lvUpload"></label><button type="button" class="small" id="lvReset">Reset fonts</button><p role="status"></p></div>'
 }
 function applyFonts(shell){
  if(!shell||route==='admin')return;
  const box=shell.querySelector('.lvFonts');
  for(const k of ['Headings','Body']){
   const f=read(k);
   shell.classList.toggle('lv'+k,!!fonts[f]);
   shell.style.setProperty('--lv'+k,fonts[f]||'');
   if(f==='Uploaded'&&!installed&&read('fontFile'))installFont(read('fontFile')).catch(()=>toast('Please reload your font in Appearance.'))
  }
  if(!box)return;
  const report=t=>box.querySelector('[role=status]').textContent=t;
  box.querySelectorAll('select').forEach(s=>s.onchange=()=>{write(s.dataset.typeface,s.value);applyFonts(shell)});
  box.querySelector('#lvReset').onclick=()=>{
   for(const k of ['Headings','Body','fontFile'])write(k,'');
   if(installed)document.fonts.delete(installed);
   installed=loading=null;box.outerHTML=fontSettings();applyFonts(shell)
  };
  const input=box.querySelector('#lvUpload');
  input.onchange=async()=>{
   const file=input.files[0];if(!file)return;
   if(file.size>1048576||!/[.](woff2?|ttf|otf)$/i.test(file.name))return report('Choose a WOFF2, WOFF, TTF or OTF file up to 1 MB.');
   try{
    const reader=new FileReader();
    const data=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(new Blob([file]))});
    if(!box.isConnected)return;
    await installFont(data);
    if(!box.isConnected)return;
    localStorage.setItem(key('fontFile'),data);write('Headings','Uploaded');
    box.outerHTML=fontSettings();applyFonts(shell)
   }catch{report('Could not load this font. Check the file and available browser storage.')}
  }
 }
 let immersive=false;
 function bind(){
  const shell=document.querySelector('.shell'),main=shell?.querySelector('main');
  applyFonts(shell);
  const hero=main?.querySelector('.landscape,.hero,.yearHero');
  if(!hero||['admin','settings','assistant','guide'].includes(route))return;
  const board=main.querySelector('.lifeBoard');
  const nav=document.createElement('div'),panel=document.createElement('div');
  nav.className='lvNav';panel.className='lvPanel';
  nav.innerHTML='<div role="group" aria-label="Display style">'+modes.map(m=>'<button data-lens="'+m+'">'+m+'</button>').join('')+'</div>'+(board?'<details><summary>Arrange</summary><div class="lvOrder"></div></details>':'');
  hero.after(nav,panel);
  const focus=main.querySelector('#v3Focus');
  if(!focus)immersive=false;
  if(focus){
   const toggle=document.createElement('button');toggle.className='small';
   focus.querySelector('.focus-copy').append(toggle);
   function sync(){shell.classList.toggle('lvQuiet',immersive);toggle.textContent=immersive?'Exit focus view':'Expand timer'}
   toggle.onclick=()=>{immersive=!immersive;sync();toggle.scrollIntoView({block:'center'})};sync()
  }
  const water=main.querySelector('.v3-water .track>div');
  if(water)water.closest('.v3-water').style.setProperty('--water',water.style.width);
  const stored=read(route);let mode=modes.includes(stored)?stored:modes[0];
  if(board){
   const charts=board.querySelector('[data-module="Trends"]>.yearTiles');
   const blanks=[...charts?.querySelectorAll('.linePlot[data-empty]')||[]];
   if(blanks.length){
    const more=document.createElement('details');
    more.className='lvBlanks';more.innerHTML='<summary>Without entries ('+blanks.length+')</summary><div class="yearTiles"></div>';
    for(const p of blanks)more.lastElementChild.append(p.closest('.yearTile'));
    charts.after(more)
   }
  }
  if(route==='bucket')main.querySelectorAll('.task').forEach((el,i)=>{if(!el.querySelector('.itemPhoto'))el.insertAdjacentHTML('afterbegin',scene(['Travel','Moon','Garden','Camera'][i%4]))});
  if(route==='calendar'){
   const season=[0,1,11].includes(+calMonth.slice(-2)-1)?'Snow village':+calMonth.slice(-2)<6?'Garden':+calMonth.slice(-2)<9?'Sail':'Home';
   const sky=hero.querySelector('.v3-scene-image');
   if(sky&&shell.dataset.scenes==='Auto')sky.dataset.scene=season
  }
  function arrange(){
   const nodes=[...board.children],order=read('order').split(',');
   const rank=n=>order.includes(n.dataset.module)?order.indexOf(n.dataset.module):99;
   nodes.sort((a,b)=>rank(a)-rank(b));board.append(...nodes);
   const list=nav.querySelector('.lvOrder');
   list.innerHTML=nodes.map((n,i)=>'<div>'+esc(n.dataset.module)+[[-1,'up','↑'],[1,'down','↓']].map(([step,label,symbol])=>'<button class="small" aria-label="Move '+n.dataset.module+' '+label+'" data-index="'+i+'" data-step="'+step+'" '+(!nodes[i+step]?'disabled':'')+'>'+symbol+'</button>').join('')+'</div>').join('');
   list.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const i=+b.dataset.index,j=i+(+b.dataset.step);
    nodes.splice(j,0,...nodes.splice(i,1));board.append(...nodes);
    const names=nodes.map(n=>n.dataset.module);
    write('order',[...names,...order.filter(x=>x&&!names.includes(x))].join(','));arrange()
   }
  }
  main.querySelectorAll('.tapGrid[data-logday] .quickGroup,.v3-open-list>.arow').forEach((node,i)=>node.style.setProperty('--tone',tones[i%tones.length]));
  function draw(){
   shell.dataset.lens=mode;
   nav.querySelectorAll('button[data-lens]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lens===mode)));
   const planning=['today','calendar'].includes(route);
   shell.dataset.span=planning?plannerMode[route]:'';
   panel.innerHTML=(planning?plannerView():'')+extras(mode);
   if(board){
    board.querySelector('[data-module="Garden"]')?.remove();
    const html=dash.shown('wellness')?garden(board.dataset.day,mode):'';
    if(html)board.insertAdjacentHTML('afterbegin','<div data-module="Garden">'+html+'</div>');
    arrange()
   }
   if(route==='today'){
    main.querySelector('.lvEvening')?.remove();
    const html=(dash.daily('wellness')?garden(chosen,mode):'')+(dash.daily('care')&&mode!=='Compact'?nights(chosen):'');
    if(html)main.insertAdjacentHTML('beforeend','<div class="lvEvening">'+html+'</div>')
   }
  }
  nav.querySelectorAll('button[data-lens]').forEach(b=>b.onclick=()=>{mode=b.dataset.lens;write(route,mode);draw()});
  panel.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.span){plannerMode[route]=b.dataset.span;draw();return}
   if(b.dataset.pageDate||b.dataset.openDay||b.dataset.shift){
    const span=plannerMode[route],step=Number(b.dataset.shift);
    if(b.dataset.openDay)plannerMode[route]='Day';
    chosen=b.dataset.pageDate||b.dataset.openDay||(span==='Month'?nextMonth(month(chosen),step)+'-01':journalLife.move(chosen,step*(span==='Week'?7:1)));
    if(route==='calendar')calMonth=month(chosen);
    render();return
   }
   if(b.dataset.widget){write(b.dataset.widget,b.textContent);draw();return}
   if(b.dataset.book!=null)editBook(b.dataset.book);
   if(b.dataset.post!=null)main.querySelectorAll('.aglow')[+b.dataset.post]?.closest('section,article,.card')?.scrollIntoView({block:'start'})
  };
  draw()
 }
 return {bind,weekBoard,plannerView,fontSettings,spread,garden,library,flow,extras}
})();
