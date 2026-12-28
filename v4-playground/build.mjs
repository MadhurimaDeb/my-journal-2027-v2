import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8')
const owner=process.env.JOURNAL_OWNER
if(!owner)throw Error('Set JOURNAL_OWNER to the preview administrator email')
const journal=read('index.html').replace(/<p id="privateGate">.*?<template id="privateJournal">/,'').replace('</script></template>','</script>')
const memberJournal=journal
 .replace(/<section id=portal hidden>.*?<\/section><\/section>/,'')
 .replace(/<label>Profile<select id=plan>.*?<\/label>/,'<select hidden id=plan><option>Personal</option></select>')
 .replace('<button id=admin>Admin</button>','')
 .replace(" $('admin').hidden=!admin()",'')
 .replace("$('admin').onclick=manage;",'')
 .replace("if(!$('portal').hidden)return",'')
 .replace(/let journalY=0[^]*?(?=function switchPlan)/,'function routeAdmin(){}\n')
 .replace("function admin(){return account===0}","function admin(){return false}")
 .replace(/\+\(admin\(\)\?'<button class=solid onclick="manage\(\)">Admin portal<\/button>':''\)/,'')
 .replace("plans=['Administrator'","plans=['Personal'")
 .replace("const member10=false","const member10=true")
 .replace("myjournal.playground.phase2.","myjournal.OWNER_SCOPE_9.")
if(/Admin portal|id=portal hidden|id=admin>|\/manage|#admin'/.test(memberJournal))throw Error('Creator controls found in member template')
const assets={journal,memberJournal,shared:read('shared.html'),management:read('management.html'),accountPage:read('account.html'),notebook:read('offline.html')}
for(const html of Object.values(assets))new Function(html.split('<script>')[1].split('</script>')[0])
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js',read('worker.mjs').replace("'OWNER_EMAIL'",JSON.stringify(owner.toLowerCase()))+'\n'+Object.entries(assets).map(([k,v])=>'const '+k+'='+JSON.stringify(v)+';').join('\n'))
