self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
 const open=list.find(c=>c.url.startsWith(self.registration.scope))
 return open?open.focus():clients.openWindow(self.registration.scope)
 }))
})

// No journal state is cached. The push payload contains no personal details.
self.addEventListener('push',event=>{
 let type;try{type=event.data?.json()?.type}catch{return}
 if(!['journal-summary','journal-work'].includes(type))return
 const work=type==='journal-work';
 event.waitUntil(self.registration.showNotification('My Journal',{body:work?'Your work timer is complete.':'Take a moment to check what is still open today.',tag:work?'journal-shift':'journal-summary',icon:'icon-192.png',badge:'icon-192.png'}))
})
