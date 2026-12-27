/* My Journal 3.0: additive, client-side foundation. No cloud schema changes. */
const journalV3 = (() => {
  'use strict';
  const week = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const roles = ['Working professional','Student','Business owner','Other / prefer not to say'];
  const coreViews = ['tasks','calendar','finance'];
  const roleViews = {
    'Working professional':['wellness','care'],
    'Student':['learning','wellness'],
    'Business owner':['assistant','wellness'],
    'Other / prefer not to say':[]
  };
  const defaultWidgets = ['sleep','food','medicine','ritual','note','water'];
  const clone = v => structuredClone(v);
  const record = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const dayKey = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const timeKey = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  const collections = ['routines','todos','events','projects','plants','wardrobe','inventory','products','hobbies','learning','achievements','bucket','creator','memories','vision','goals','custom','health','periods','weight','habits'];
  const maps = ['logs','work','meals','journal','reviews','monthThemes','privateSettings','settings'];
  const optionalCollections = ['books','medicines','resets','banks','assets','ledger','loans','trips','recipes','palettes','workHistory','focusSessions'];
  const optionalMaps = ['care','historyChart','layout','focus'];
  const validRoles = values => roles.filter(x => (values || []).includes(x));
  function suggestedViews(values) {
    const v=validRoles(values);
    return [...new Set([...coreViews,...v.flatMap(x=>roleViews[x])])];
  }
  function blank(base) {
    const next=clone(base);
    for(const k of collections)next[k]=[];
    for(const k of maps)next[k]={};
    next.settings={notification:false};
    next.workDays=[];next.workStart='';next.workEnd='';
    next.finance={...next.finance,settings:{...next.finance.settings,cushion:''},revisions:[],months:{},daily:[],cards:[],snapshots:[]};
    next.layout={views:[...coreViews],daily:[...coreViews],widgets:[...defaultWidgets]};
    return next;
  }
  function fresh(base, current, restart=false) {
    const next=blank(base);
    // Keep preferences, never retain any entries, photos, medication schedules or history.
    for(const k of ['name','title','theme','monthThemes','palettes','appearance','pinHash']){
      if(Object.hasOwn(current,k))next[k]=clone(current[k]);
    }
    if(current.settings?.currency)next.settings.currency=current.settings.currency;
    if(current.focus?.settings)next.focus={settings:clone(current.focus.settings)};
    if(!restart) {
      if(current.layout)next.layout=clone(current.layout);else delete next.layout;
      if(current.lifeRoles)next.lifeRoles=validRoles(current.lifeRoles);
      next.workDays=clone(current.workDays||[]);next.workStart=current.workStart||'';next.workEnd=current.workEnd||'';
    } else next.setupPending=true;
    return next;
  }
  function parseMedicineRows(rows, date, makeId) {
    if(!Array.isArray(rows)||rows.length>30)throw Error('Add up to 30 medicines during setup. More can be added later.');
    return rows.filter(r=>[r.name,r.slots,r.note].some(x=>String(x||'').trim())).map(r=>{
      const name=String(r.name||'').trim(),note=String(r.note||'').trim();
      const slots=String(r.slots||'').trim()?String(r.slots).split(',').map(t=>t.trim()).sort():[''];
      if(!name||name.length>70||note.length>150||slots.length>24||new Set(slots).size!==slots.length||slots.some(t=>t!==''&&!timeKey(t))||(slots.length>1&&slots.includes('')))throw Error('Enter a name for every medicine and unique times as HH:MM (or leave times blank).');
      return {id:makeId(),name,note,meal:['No meal timing','Before food','With food','After food','Empty stomach'].includes(r.meal)?r.meal:'No meal timing',freq:'Daily',from:date,until:'',days:[...week],slots};
    });
  }
  function examples(state,date,makeId) {
    const add=(title,group)=>({id:makeId(),title,group,freq:'daily',start:date,active:true});
    if(state.layout?.views.includes('wellness')) state.routines.push(add('Take a short break','Morning'),add('Reflect on the day','Night'));
    if(state.layout?.views.includes('tasks'))state.todos.push({id:makeId(),text:'Review your weekly plans',date,created:date,done:false});
    if(state.layout?.views.includes('calendar'))state.events.push({id:makeId(),title:'Personal planning time',date,time:'17:00'});
    return state;
  }
  function demo(base,date,makeId) {
    const d=blank(base);
    delete d.layout;d.name='Alex';d.lifeRoles=['Other / prefer not to say'];
    d.routines=[{id:makeId(),title:'Take a short break',group:'Morning',freq:'daily',start:date,active:true},{id:makeId(),title:'Evening reflection',group:'Night',freq:'daily',start:date,active:true}];
    d.todos=[{id:makeId(),text:'Plan a weekend outing',date,created:date,done:false},{id:makeId(),text:'Organise a bookshelf',date:'',created:date,done:false}];
    d.events=[{id:makeId(),title:'Personal planning time',date,time:'17:00'}];
    d.goals=[{id:makeId(),title:'Emergency fund',target:10000,saved:3500}];
    d.banks=[{id:makeId(),title:'Sample bank',amount:5000,date}];
    d.workStart='09:00';d.workEnd='17:00';
    d.projects=[{id:makeId(),title:'Reading corner',desc:'Make a peaceful space',emoji:'✿',tasks:[],budget:0,spent:0,photos:[]}];
    d.meals[date]={lunch:'Vegetable rice',dinner:'Soup',ingredients:'rice, vegetables'};
    d.learning=[{id:makeId(),title:'A new skill',desc:'One small milestone at a time',status:'In progress',link:'',steps:[]}];
    d.medicines=parseMedicineRows([{name:'Example medicine A',slots:'08:00'},{name:'Example medicine B',slots:'20:00'}],date,makeId);
    d.care={days:{[date]:{water:2}},profile:{},custom:[]};
    return d;
  }
  // Only records, not an account credential, can go in an archive.
  function exportState(state) {const v=clone(state);delete v.pinHash;return v;}
  function validateState(v) {
    if(!record(v)||v.version!==1||typeof v.title!=='string'||typeof v.name!=='string'||!dayKey(v.start))throw Error('Unsupported journal format.');
    let count=0;const visit=(o,depth=0)=>{
      if(++count>650000||depth>40)throw Error('Archive is too complex.');
      if(o===null||typeof o==='string'||typeof o==='boolean')return;
      if(typeof o==='number'){if(!Number.isFinite(o))throw Error('Invalid number.');return}
      if(typeof o!=='object')throw Error('Invalid archive value.');
      for(const k of Object.keys(o)){
        if(['__proto__','prototype','constructor'].includes(k))throw Error('Unsafe archive field.');
        if(k==='id' && typeof o[k]==='string' && !/^[A-Za-z0-9_-]{1,120}$/.test(o[k]))throw Error('Invalid record identifier.');
        visit(o[k],depth+1);
      }
    };visit(v);
    const objects=a=>Array.isArray(a)&&a.every(record);
    for(const k of collections)if(!objects(v[k]))throw Error('Invalid collection: '+k);
    for(const k of maps)if(!record(v[k]))throw Error('Invalid section: '+k);
    for(const k of optionalCollections)if(k in v&&!objects(v[k]))throw Error('Invalid collection: '+k);
    for(const book of v.books||[]){
      if(typeof book.title!=='string'||!book.id||!Number.isSafeInteger(book.pages)||!Number.isSafeInteger(book.read)||book.read<0||book.pages<book.read||!record(book.history))throw Error('Invalid reading progress.');
    }
    for(const k of optionalMaps)if(k in v&&!record(v[k]))throw Error('Invalid section: '+k);
    const f=v.finance;
    if(!record(f)||!record(f.settings)||!record(f.months)||!['cards','revisions','daily','snapshots'].every(k=>objects(f[k])))throw Error('Invalid finance records.');
    if(!Array.isArray(v.workDays)||!v.workDays.every(x=>week.includes(x))||typeof v.workStart!=='string'||typeof v.workEnd!=='string')throw Error('Invalid work schedule.');
    if(v.layout&&!['views','daily','widgets'].every(k=>Array.isArray(v.layout[k])&&v.layout[k].every(x=>typeof x==='string')))throw Error('Invalid view preferences.');
    for(const x of v.medicines||[])if(!Array.isArray(x.days)||!Array.isArray(x.slots)||!x.slots.every(t=>t===''||timeKey(t)))throw Error('Invalid medicine schedule.');
    for(const x of v.projects)if(!objects(x.tasks)||!objects(x.photos))throw Error('Invalid project records.');
    for(const x of v.custom)if(!objects(x.fields)||!objects(x.records))throw Error('Invalid custom tracker.');
    return v;
  }
  async function createArchive(state,owner,rev,digest) {
    const data=exportState(state), serialized=JSON.stringify(data);
    return {format:'my-journal-backup',archiveVersion:1,owner,revision:rev,createdAt:new Date().toISOString(),checksum:await digest(serialized),state:data};
  }
  async function inspectArchive(a,owner,digest) {
    if(!record(a)||a.format!=='my-journal-backup'||a.archiveVersion!==1||a.owner!==owner||!Number.isInteger(a.revision)||a.revision<0)throw Error('Choose a My Journal backup from this same profile.');
    validateState(a.state);
    if(await digest(JSON.stringify(a.state))!==a.checksum)throw Error('This backup is damaged or was edited.');
    return a;
  }
  async function commitReplacement({candidate,expectedRevision,verifiedChecksum,current,digest,poll,write}) {
    if(Number(await poll()||0)!==expectedRevision)throw Error('A newer journal is available. Refresh before trying again.');
    if(await digest(JSON.stringify(exportState(current())))!==verifiedChecksum)throw Error('The journal changed. Download a new backup and verify it.');
    // Server-side compare-and-set must still succeed; caller adopts only its successful result.
    const result=await write(clone(candidate),expectedRevision);
    if(!result||!Number.isInteger(Number(result.rev))||Number(result.rev)<=expectedRevision)throw Error('Replacement was not confirmed. Refresh to check before retrying.');
    return result;
  }
  const logged=v=>v!==undefined&&v!==null&&v!=='';
  function missing({date,isToday,enabled,widgets,care,medicines,tasks,events,routines,financial,hasAccounts,sleepStarted,waterGoal,note}) {
    const rows=[];
    if(enabled('tasks'))tasks.forEach(t=>rows.push({kind:'task',label:t.text,detail:t.date<date?'Overdue':'Task',id:t.id}));
    if(enabled('calendar'))events.forEach(e=>rows.push({kind:'event',label:e.title,detail:e.date<date?'Overdue plan':'Calendar',id:e.id}));
    if(enabled('wellness'))routines.forEach(r=>rows.push({kind:'routine',label:r.title,detail:'Routine',id:r.id}));
    if(enabled('care')) {
      if(widgets('sleep')&&!(logged(care.bed)&&logged(care.wake))&&!care.wakeAt)rows.push({kind:'log',label:isToday&&sleepStarted?'Wake-up time':'Sleep',detail:'Not logged',id:'sleep'});
      if(widgets('food')&&!logged(care.food))rows.push({kind:'log',label:'Meals',detail:'Not logged',id:'food'});
      if(widgets('medicine'))medicines.filter(m=>!m.result||m.result.state==='Unlogged').forEach(m=>rows.push({kind:'dose',label:m.name,detail:m.t||'Medicine',id:m.key}));
      if(widgets('water')&&waterGoal>0&&Number(care.water||0)<waterGoal)rows.push({kind:'log',label:'Water',detail:logged(care.water)?care.water+' / '+waterGoal+' glasses':'Not logged',id:'water'});
      if(widgets('note')&&!String(note||'').trim())rows.push({kind:'log',label:'Journal note',detail:'Not logged',id:'note'});
    }
    if(enabled('finance')&&hasAccounts&&!financial)rows.push({kind:'money',label:'Bank & card balances',detail:'Not checked in',id:'money'});
    return rows;
  }
  return {week,roles,coreViews,defaultWidgets,validRoles,suggestedViews,blank,fresh,parseMedicineRows,examples,demo,exportState,validateState,createArchive,inspectArchive,commitReplacement,missing,logged};
})();
