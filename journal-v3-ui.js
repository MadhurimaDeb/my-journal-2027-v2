/* Loaded before the journal bootstrap; functions run only after the existing app mounts. */
const v3ui=(()=>{
  let demoPrevious=null,guideStep=-1,archiveBusy=false,undoEntry=null,undoTimer;
  const steps=[
    ['today','Today','Check off a task, add water or log a habit. The Still open today list changes as you go.'],
    ['overview','Dashboard','Switch between Year in pixels and Daily mosaic. Review trends, active savings jars and milestones.'],
    ['tasks','To-dos','Add a task. Set a due date to bring it into Today, or leave it undated for later.'],
    ['calendar','Calendar','Select a day and add a plan outside your daily routine.'],
    ['finance','Money','Try the sample savings goal, or add a bank nickname. Never enter real account numbers in the demo.'],
    ['atlas','Portfolio & ledger','Explore principal-only holdings, monthly flow, loans and contributions.'],
    ['care','Body & habits','Try logging a sample medicine dose or a daily habit. The demo does not provide medical advice.'],
    ['wellness','Wellness & care','Manage daily or weekly routines, and choose what is shown on Today.'],
    ['kitchen','Kitchen & meals','Plan meals and build a grocery list.'],
    ['recipes','Recipe book','Save ingredients, method and an optional photograph.'],
    ['trips','Travel diary','Create an itinerary and divide costs only among the people sharing them.'],
    ['learning','Learning','Create your own milestone and mark subtopics complete.'],
    ['home','Home projects','Break one project into small steps and watch progress build.'],
    ['garden','Garden','Keep a plant list and record care dates.'],
    ['creative','Creative studio','Organise creative hobbies and write notes.'],
    ['wardrobe','Wardrobe','Catalogue items and track their fit.'],
    ['creator','Creator studio','Collect ideas and plan creative posts.'],
    ['bucket','Wishlist','Collect wishes and milestones.'],
    ['memories','Memories','Group photographs by caption and year. Only use sample or non-private photos here.'],
    ['vision','Vision board','Collect inspiration for a chosen year.'],
    ['reviews','Look back','Review your past progress and write a reflection.'],
    ['assistant','Custom trackers','Build a dashboard with fields you choose; no paid AI API is used.'],
    ['settings','Settings','Adjust your palette and views. Demo changes are temporary.']
  ];
  function guide(){
    return header('Explore My Journal','Learn by doing, at your own pace.')+
      card('Start here',BOOT.guest?'<p>Try the real controls with a fictional journal. Your current guest entries are kept separate; the guide never connects to the cloud.</p><div class="row wrap">'+btn('Start guided demo','v3:guideStart','primary')+btn('Start with a blank guest journal','v3:guideBlank')+'</div>':'<p>Explore each view in your own journal. Changes you make here save normally. For a private practice journal, sign out and choose guest mode.</p>')+
      '<div class="v3-guide-grid">'+steps.map(([k,title,desc],i)=>'<div class="guideChapter" data-collection="'+esc(k)+'">'+card(title,'<p class="sub">'+esc(desc)+'</p>',BOOT.guest?btn('Try','v3:guideStep:'+i,'small'):goBtn('Open',k))+'</div>').join('')+'</div>';
  }
  function startGuide(i=0){
    if(!BOOT.guest)return;
    if(!demoPrevious)demoPrevious={state:S,route,chosen,calMonth,financeMonth,subtabs,selectedProject,scenery:scenery.capture()};
    else clearDemoDrafts();
    S=journalV3.demo(defaults(),today(),uid);chosen=today();calMonth=month(chosen);financeMonth=nextMonth(month(chosen));subtabs={};selectedProject=null;
    guideStep=i;route=steps[i][0];render();window.scrollTo(0,0);
  }
  function leaveGuide(){
    if(!demoPrevious)return;
    const prev=demoPrevious;demoPrevious=null;guideStep=-1;
    clearDemoDrafts();S=prev.state;chosen=prev.chosen;calMonth=prev.calMonth;financeMonth=prev.financeMonth;subtabs=prev.subtabs;selectedProject=prev.selectedProject;scenery.restore(prev.scenery);route='guide';render();
  }
  function clearDemoDrafts(){dash.clearDrafts?.();bloom.clearDrafts?.();clearUndo()}
  function guideBanner(){
    if(!demoPrevious)return '';
    const current=steps.findIndex(x=>x[0]===route);
    if(current>=0)guideStep=current;
    const [,name,desc]=steps[guideStep];
    return '<div class="v3-guide-banner" role="region" aria-label="Guided demo"><div><div class="mini">PRACTICE JOURNAL · '+(guideStep+1)+' / '+steps.length+'</div><strong>'+esc(name)+'</strong><p>'+esc(desc)+'</p></div><div class="row wrap">'+(guideStep>0?btn('Back','v3:guideMove:-1','small'):'')+btn(guideStep===steps.length-1?'Finish':'Next','v3:guideMove:1','primary small')+btn('Restart demo','v3:guideStart','small')+btn('Exit demo','v3:guideExit','small')+'</div></div>';
  }
  const medRow=(i)=>'<div class="v3-med-row" data-med-row><div class="row"><strong>Medicine '+(i+1)+'</strong><button type="button" data-med-remove aria-label="Remove medicine '+(i+1)+'" class="small ghost">Remove</button></div><div class="formgrid">'+field('Name','v3medName'+i,'text','','maxlength="70"')+field('Times (HH:MM, comma-separated)','v3medSlots'+i,'text','','placeholder="08:00, 20:00"')+field('Dose or label (optional)','v3medNote'+i,'text','','maxlength="150"')+selectField('Meal timing','v3medMeal'+i,['No meal timing','Before food','With food','After food','Empty stomach'],'No meal timing')+'</div></div>';
  function medicineFields(){
    return '<div class="wide v3-med-setup"><h3>Medicines (optional)</h3><p class="sub">Add any number of separate daily schedules. Leave a time blank for an anytime check. You can set other frequencies later.</p><div id="v3MedicineRows"></div><button type="button" id="v3AddMedicine">+ Add medicine</button><p id="v3MedError" role="alert" class="sub"></p></div>';
  }
  function bindMedicineFields(){
    const box=$('v3MedicineRows'),add=$('v3AddMedicine');if(!box||!add)return;
    let serial=0;add.onclick=()=>{if(box.children.length>=30)return toast('Add further schedules after setup.');box.insertAdjacentHTML('beforeend',medRow(serial++));box.lastElementChild.querySelector('input')?.focus()};
    box.onclick=e=>{const b=e.target.closest('[data-med-remove]');if(b)b.closest('[data-med-row]').remove()};
  }
  function readMedicineFields(){
    const rows=[...document.querySelectorAll('[data-med-row]')].map(el=>Object.fromEntries(['Name','Slots','Note','Meal'].map(s=>[s.toLowerCase(),el.querySelector('[name^="v3med'+s+'"]').value])));
    return journalV3.parseMedicineRows(rows,today(),uid);
  }
  function roleFields(values){
    return '<div class="wide"><h3>What best describes your days?</h3><p class="sub">Choose any that fit. We suggest views, but you decide what stays.</p><div class="pickgrid">'+journalV3.roles.map((r,i)=>'<label class="pick"><input type="checkbox" name="v3role'+i+'" '+(values.includes(r)?'checked':'')+'>'+esc(r)+'</label>').join('')+'</div></div>';
  }
  function readRoles(f){return journalV3.roles.filter((r,i)=>f.elements['v3role'+i]?.checked)}
  const widgets=k=>!S.layout||S.layout.widgets.includes(k);
  function openItems(d){
    if(d!==today())return '';
    const x=S.care?.days?.[d]||{};
    const rows=journalV3.missing({date:d,isToday:true,enabled:dash.daily,widgets,care:x,medicines:overview.doses(d),tasks:overview.openDue(S.todos,d),events:overview.openDue(S.events,d),routines:S.routines.filter(r=>activeOn(r,d)&&status(r,d)==='pending'),financial:financialEntries().some(f=>f.date===d),hasAccounts:!!((S.banks||[]).length||S.finance.cards.some(c=>!c.archived)),sleepStarted:!!S.sleepStart,waterGoal:waterTarget(),note:S.journal[d]?.note});
    const show=rows.filter(r=>r.kind!=='log'||r.id!=='sleep'||!S.sleepStart||!x.wakeAt);
    const pictures={task:S.todos,event:S.events,routine:S.routines};
    const controls=r=>r.kind==='task'?btn('Done','todoToggle:'+r.id,'small')+btn('Edit','todoEdit:'+r.id,'small ghost'):r.kind==='event'?btn('Done','bloom:event:'+r.id,'small')+btn('Edit','eventEdit:'+r.id,'small ghost'):r.kind==='routine'?btn('Done','routine:'+r.id+':done','small')+btn('Skip','routine:'+r.id+':skipped','small ghost'):r.kind==='dose'?btn('Taken','yr:dose:'+d+':'+r.id+':Taken','small')+btn('Skip','yr:dose:'+d+':'+r.id+':Missed','small ghost'):btn('Open','v3:scroll:'+r.id,'small');
    return card('Still open today',show.length?'<div class="v3-open-list">'+show.map(r=>'<div class="arow"><div>'+itemPhoto(pictures[r.kind]?.find(x=>x.id===r.id))+'<strong>'+esc(r.label)+'</strong><div class="tiny">'+esc(r.detail)+'</div></div><div class="v3-open-actions">'+controls(r)+'</div></div>').join('')+'</div>':empty('You’re all caught up for today.'),'<span class="v3-count">'+show.length+' open</span>','v3-open-card');
  }
  function waterTarget(){return Math.max(1,Math.min(30,Number(S.care?.profile?.waterGoal)||8))}
  function water(d){
    const x=S.care?.days?.[d]||{},v=Number(x.water)||0,g=waterTarget();
    return '<div class="quickGroup v3-water" id="v3-water"><div class="row"><b>Water · glasses</b>'+btn('Goal','v3:waterGoal','small ghost')+'</div><div class="row wrap">'+btn('−','v3:water:'+d+':-1','small')+'<strong>'+v+' / '+g+'</strong>'+btn('+','v3:water:'+d+':1','primary small')+btn('Clear log','v3:water:'+d+':clear','small ghost')+'</div>'+progress(v,g)+'</div>';
  }
  function scrollLog(id){
    let target=id==='money'?$('bCheck'):id==='water'?$('v3-water'):id==='sleep'?document.querySelector('[data-act="tap:sleep"]'):id==='food'?document.querySelector('[name="tap_food"]'):id==='note'?$('quickNote'):null;
    if(!target)return toast('Open the corresponding daily control.');
    target=(target.closest('.quickGroup')||target);target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});target.classList.add('v3-highlight');setTimeout(()=>target.classList.remove('v3-highlight'),1700);target.querySelector('input,button,textarea')?.focus({preventScroll:true});
  }
  function clearUndo(){undoEntry=null;clearTimeout(undoTimer);$('v3Undo')?.remove()}
  function showUndo(before){
    clearUndo();undoEntry={before,after:JSON.stringify(S)};
    const box=document.createElement('div');box.id='v3Undo';box.className='v3-undo';box.setAttribute('role','status');box.innerHTML='<span>Entry removed</span>'+btn('Undo','v3:undo','small primary')+btn('Dismiss','v3:undoDismiss','small ghost');document.body.append(box);
    undoTimer=setTimeout(clearUndo,15000);
  }
  function remove(fn,close=()=>{},message='Remove this item?'){
    // This confirmation is bound to the action and the currently open dialog.
    const before=structuredClone(S);
    fn();close();save();render();showUndo(before);
  }
  function confirmRemove(fn,message='Remove this item?'){
    modal(message,'<p class="wide">You can undo this deletion for 15 seconds, provided no other edits are made.</p>',()=>{
      $('modalroot').innerHTML='';remove(fn);return false;
    },'Remove');
  }
  function undo(){
    if(!undoEntry)return;
    if(JSON.stringify(S)!==undoEntry.after){clearUndo();return toast('Undo is unavailable after another edit.')}
    const previous=undoEntry.before;clearUndo();S=previous;route=route.startsWith('custom:')?'settings':route;save();render();toast('Entry restored.');
  }
  const owner=()=>BOOT.guest?null:BOOT.owner;
  const digest=v=>hash(v);
  async function download(){
    if(!owner())return toast('Guest entries are temporary. Sign in for backups.');
    const a=await journalV3.createArchive(S,owner(),dbRevision,digest);
    const blob=new Blob([JSON.stringify(a)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='My-Journal-backup-'+today()+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    return a;
  }
  function archiveCard(){
    return card('Your journal data','<p>Download a private, unencrypted copy of your journal, including photos and custom trackers. Device-only scenery preferences are not included. Keep it somewhere safe; it contains personal information. Account access and the PIN are not included.</p><div class="row wrap">'+(BOOT.guest?'<span class="sub">Backups are available for signed-in profiles.</span>':btn('Download backup','v3:export','small')+btn('Restore backup','v3:restore','small'))+'</div><hr class="v3-divider"><h3>Start fresh</h3><p>Clear journal entries from every section, keeping your account and its access. Choose whether to keep your view preferences or repeat setup.</p>'+btn('Reset journal…','v3:reset','danger'));
  }
  const readFile=async file=>{
    if(!file||file.size>100*1024*1024)throw Error('Choose a JSON backup smaller than 100 MB.');
    let a;try{a=JSON.parse(await file.text())}catch{throw Error('This is not a valid JSON backup.')}
    return journalV3.inspectArchive(a,owner(),digest);
  };
  const counts=s=>['todos','routines','events','projects','memories','vision','custom','medicines'].map(k=>(s[k]||[]).length+' '+k).join(' · ');
  async function replaceState(candidate,expectedRevision,verifiedChecksum){
    if(archiveBusy||saving||saveProblem||dbRevision!==expectedRevision)throw Error('Finish saving and refresh before trying again.');
    archiveBusy=true;
    try {
      if(!BOOT.guest && await digest(JSON.stringify(journalV3.exportState(S)))!==verifiedChecksum)throw Error('The journal changed. Download a new backup and verify it.');
      if(!BOOT.guest){
        const saved=await journalV3.commitReplacement({candidate,expectedRevision,verifiedChecksum,current:()=>S,digest,poll:()=>journalRequest('poll'),write:(state,rev)=>journalRequest('save',{state,rev,saved_at:new Date().toISOString()})});
        dbRevision=saved.rev;lastSaved=saved.saved_at;
      }
      // Never replace the in-memory state until the revision-checked write succeeded.
      clearDemoDrafts();dash.synced();S=candidate;
      chosen=today();calMonth=month(chosen);financeMonth=nextMonth(month(chosen));selectedProject=null;subtabs={};
      route='today';dash.resetSetup?.(!!candidate.setupPending);$('modalroot').innerHTML='';render();toast('Journal updated.');
    } finally{archiveBusy=false}
  }
  function backupPicker(id,title){
    // Let Files show all document types. readFile validates the actual archive.
    return '<div style="min-width:0"><label for="'+id+'">'+title+'</label>'+
      '<div style="position:relative;display:grid;place-items:center;min-height:50px;background:var(--paper,#fff);border:1px solid var(--line);border-radius:12px;margin:6px 0">'+
      '<strong aria-hidden="true">Choose backup file</strong>'+
      '<input id="'+id+'" type="file" required style="position:absolute;inset:0;width:100%;height:100%;opacity:0.01;margin:0;padding:0;cursor:pointer;pointer-events:auto;font-size:16px">'+
      '</div><p class="sub">On iPhone, tap Browse, then Downloads. Select your My-Journal-backup .json file.</p></div>';
  }
  function destructive(mode){
    if(archiveBusy||saving||saveProblem)return toast('Finish saving before replacing journal data.');
    if(demoPrevious)return toast('Exit or restart the guided demo instead.');
    if(mode==='restore'&&BOOT.guest)return;
    const rev=dbRevision;
    const title=mode==='restore'?'Restore your journal':'Reset your journal';
    const phrase=mode==='restore'?'RESTORE MY JOURNAL':'RESET MY JOURNAL';
    const root=$('modalroot');
    root.innerHTML='<div class="modal"><div class="modalpanel" role="dialog" aria-modal="true" aria-label="'+title+'"><div class="cardhead"><h2>'+title+'</h2><button id="v3Close" class="ghost" aria-label="Close">✕</button></div><p>'+esc(counts(S))+'</p><p class="sub">This replaces every journal entry, including photos and financial and health records. Your account approval and membership are unaffected.</p><form id="v3ArchiveForm">'+
      (mode==='restore'?backupPicker('v3RestoreFile','Backup to restore')+'<p id="v3RestoreInfo" role="status" class="sub"></p>':'<label class="pick"><input type="radio" name="resetMode" value="keep" checked>Keep name, appearance and view choices; clear all entries</label><label class="pick"><input type="radio" name="resetMode" value="restart">Clear all entries and repeat first-time setup</label>')+
      (!BOOT.guest?'<div class="v3-archive-warning"><strong>Required safety copy</strong><p>Download your current backup and select that file below to verify it before continuing. It is private and not encrypted.</p><button type="button" id="v3DownloadCurrent">Download current backup</button>'+backupPicker('v3CurrentFile','Verify current backup')+'<p id="v3CurrentInfo" role="status" class="sub"></p></div>':'<p class="sub">Guest entries are temporary. This cannot be undone.</p>')+
      '<label>Type '+phrase+'<input id="v3Phrase" required autocomplete="off" spellcheck="false"></label>'+(S.pinHash?'<label>Current PIN<input id="v3ResetPIN" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label>':'')+'<p id="v3ArchiveError" role="alert"></p><div class="row wrap"><button type="button" id="v3Cancel">Cancel</button><button type="submit" class="danger">'+(mode==='restore'?'Restore entries':'Clear entries')+'</button></div></form></div></div>';
    let target=null,current=null,checking=false;
    const form=$('v3ArchiveForm'),err=$('v3ArchiveError');
    form.querySelectorAll('input[type=file]').forEach(el=>{
      el.onfocus=()=>el.parentElement.style.outline='2px solid currentColor';
      el.onblur=()=>el.parentElement.style.outline='';
    });
    const close=()=>{if(!archiveBusy&&!checking)root.innerHTML=''};
    $('v3Close').onclick=close;$('v3Cancel').onclick=close;
    if(!BOOT.guest){
      $('v3DownloadCurrent').onclick=async()=>{try{await download();$('v3CurrentInfo').textContent='Backup created. Select your downloaded file to verify.'}catch(e){err.textContent=e.message}};
      const input=$('v3CurrentFile');input.onchange=async()=>{current=null;checking=true;input.disabled=true;$(input.id.replace('File','Info')).textContent='Checking backup…';try{const a=await readFile(input.files[0]);if(a.revision!==rev||a.checksum!==await digest(JSON.stringify(journalV3.exportState(S))))throw Error('That file does not match your current journal. Download a new copy.');current=a;$('v3CurrentInfo').textContent='Current backup verified.';err.textContent=''}catch(e){err.textContent=e.message;$('v3CurrentInfo').textContent='Not verified. '+e.message;input.value=''}finally{checking=false;input.disabled=false}};
    }
    if(mode==='restore'){
      const input=$('v3RestoreFile');input.onchange=async()=>{target=null;checking=true;input.disabled=true;$(input.id.replace('File','Info')).textContent='Checking backup…';try{target=await readFile(input.files[0]);$('v3RestoreInfo').textContent='Backup from '+savedTime(target.createdAt)+' · '+counts(target.state);err.textContent=''}catch(e){err.textContent=e.message;$('v3RestoreInfo').textContent='Not verified. '+e.message;input.value=''}finally{checking=false;input.disabled=false}};
    }
    form.onsubmit=async e=>{
      e.preventDefault();if(checking||archiveBusy)return;err.textContent='';
      if($('v3Phrase').value!==phrase)return err.textContent='Type the exact confirmation phrase.';
      if(!BOOT.guest&&!current)return err.textContent='Verify the current backup first.';
      if(mode==='restore'&&!target)return err.textContent='Verify the backup to restore first.';
      const submit=form.querySelector('[type=submit]');submit.disabled=true;
      try{
        if(S.pinHash&&await hash($('v3ResetPIN').value)!==S.pinHash)throw Error('Incorrect PIN.');
        let candidate=mode==='restore'?hydrate({...target.state,pinHash:S.pinHash}):journalV3.fresh(defaults(),S,form.elements.resetMode.value==='restart');
        if(!form.isConnected)return;
        await replaceState(candidate,rev,current?.checksum);
      }catch(e){err.textContent=e.message;submit.disabled=false}
    };
  }
  function handle(k,a,b){
    if(k==='guideStart')return startGuide();
    if(k==='guideStep')return startGuide(+a);
    if(k==='guideBlank'){if(demoPrevious)leaveGuide();route='today';render();return}
    if(k==='guideExit')return leaveGuide();
    if(k==='guideMove'){let n=guideStep+Number(a);if(n>=steps.length)return leaveGuide();guideStep=Math.max(0,n);route=steps[guideStep][0];selectedProject=null;render();window.scrollTo(0,0);return}
    if(k==='scroll')return scrollLog(a);
    if(k==='water')return update(()=>{S.care??={};S.care.days??={};let x=S.care.days[a]??={};if(b==='clear')delete x.water;else x.water=Math.max(0,Math.min(100,Number(x.water||0)+Number(b)))});
    if(k==='waterGoal')return modal('Water goal',field('Glasses per day (your own choice)','goal','number',waterTarget(),'min="1" max="30" step="1" required'),d=>{S.care??={};S.care.profile??={};S.care.profile.waterGoal=Number(d.goal)});
    if(k==='undo')return undo();
    if(k==='undoDismiss')return clearUndo();
    if(k==='export')return download().catch(e=>toast(e.message));
    if(k==='restore'||k==='reset')return destructive(k);
  }
  return {guide,guideBanner,medicineFields,bindMedicineFields,readMedicineFields,roleFields,readRoles,openItems,water,archiveCard,handle,confirmRemove,remove,clearUndo,archiveBusy:()=>archiveBusy,guideActive:()=>!!demoPrevious};
})();
