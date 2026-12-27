import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8')
const owner=process.env.JOURNAL_OWNER
if(!owner)throw Error('Set JOURNAL_OWNER to the preview administrator email')
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js',read('worker.mjs').replace("'OWNER_EMAIL'",JSON.stringify(owner.toLowerCase()))+'\nconst journal='+JSON.stringify(read('index.html').replace(/<p id="privateGate">.*?<template id="privateJournal">/,'').replace('</script></template>','</script>'))+',shared='+JSON.stringify(read('shared.html'))+',management='+JSON.stringify(read('management.html'))+';\n')
