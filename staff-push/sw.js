self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 let d={};try{d=e.data?.json()||{};}catch{}
 // For classic clients; Apple declarative payload fallback.
 const n=d.notification||d;let url='/staff-push/';
 try{const u=new URL(n.navigate||url,self.location.origin);if(u.origin===self.location.origin&&u.pathname==='/staff-push/')url=u.href;}catch{}
 e.waitUntil(self.registration.showNotification(n.title||'BEEPURE · Staff alert',{body:n.body||'Open BEEPURE Staff to review.',icon:'/android-chrome-192x192.png',silent:false,data:{url}}));
});
self.addEventListener('notificationclick',e=>{e.notification.close();let url=new URL('/staff-push/',self.location.origin);try{const u=new URL(e.notification.data?.url||url.href,self.location.origin);if(u.origin===url.origin&&u.pathname==='/staff-push/')url=u;}catch{}e.waitUntil((async()=>{const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const c of list){if(new URL(c.url).origin===url.origin&&new URL(c.url).pathname.startsWith('/staff-push/')){await c.navigate(url.href);return c.focus();}}return self.clients.openWindow(url.href);})());});
