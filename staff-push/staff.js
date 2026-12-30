(()=>{
 const $=id=>document.getElementById(id),client=window.bp,publicKey=window.BP_PUSH_PUBLIC_KEY||'';
 let registration=null,session=null,authorized=false,busy=false,registered=false,current=null,revision=0;
 const capable='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
 const readyKey=/^[A-Za-z0-9_-]{87}$/.test(publicKey);
 const note=(s,err=false)=>{$('notice').textContent=s;$('notice').dataset.error=String(err);};
 const check=r=>{if(r.error)throw r.error;return r.data;};
 const standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 $('installHelp').hidden=standalone;
 const keyBytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
 const controls=()=>{ $('enable').disabled=busy||!authorized||!registration||!readyKey||registered||Notification.permission==='denied';$('test').disabled=busy||!authorized||!registered;$('disable').disabled=busy||!authorized||!current;$('logout').disabled=busy; };
 async function status(){if(!authorized||!registration)return;current=await registration.pushManager.getSubscription();registered=!!current&&!!check(await client.rpc('bp_push_status',{p_endpoint:current.endpoint}));$('deviceState').textContent=registered?'Notifications are enabled on this device.':Notification.permission==='denied'?'Notifications blocked in phone settings.':'Notifications are not enabled on this device.';controls();}
 async function refresh(s){const rev=++revision;session=s;authorized=false;registered=false;$('staff').hidden=true;$('links').hidden=true;$('loginPanel').hidden=!!s;
 if(!s){note('Sign in with your BEEPURE administrator account.');return;}
 try{const allowed=check(await client.rpc('bp_is_admin'));if(rev!==revision)return;if(!allowed){note('This account is not a BEEPURE administrator.',true);$('loginPanel').hidden=false;return;}authorized=true;$('staff').hidden=false;$('links').hidden=false;$('identity').textContent=s.user.email||'';
 if(!capable){note('Push is not supported here. On iPhone, install this page on the Home Screen, then reopen it.',true);return;}if(!readyKey){note('Push public key is not configured.',true);return;}registration=await navigator.serviceWorker.register('./sw.js',{scope:'./'});await navigator.serviceWorker.ready;await status();note('Ready. Enable alerts or send a test.');
 }catch{note('Could not load staff notifications. Check configuration and try again.',true);}finally{if(capable)controls();}}
 function run(fn){return async e=>{e?.preventDefault();if(busy)return;busy=true;if(capable)controls();try{await fn();}catch(e){note('Operation failed: '+(e?.message||'Please try again.'),true);}finally{busy=false;if(capable)controls();}};}
 $('login').onsubmit=run(async()=>{if(!client)throw Error('Database not configured');const d=check(await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value}));$('password').value='';await refresh(d.session);});
 $('enable').onclick=run(async()=>{if(!authorized||!registration||!readyKey)return;const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Notification permission not granted');let sub=await registration.pushManager.getSubscription();if(!sub)sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(publicKey)});current=sub;const data=sub.toJSON();check(await client.rpc('bp_push_register',{p_endpoint:data.endpoint,p_p256dh:data.keys.p256dh,p_auth:data.keys.auth}));await status();note('Phone alerts are enabled.');});
 $('disable').onclick=run(async()=>{if(!authorized||!current)return;check(await client.rpc('bp_push_unregister',{p_endpoint:current.endpoint}));await current.unsubscribe();await status();note('Notifications disabled on this phone.');});
 $('test').onclick=run(async()=>{if(!authorized||!current||!registered)return;check(await client.rpc('bp_push_test',{p_endpoint:current.endpoint}));note('Test queued. Close the app and wait about one minute.');});
 $('logout').onclick=run(async()=>{check(await client.auth.signOut());await refresh(null);note('Signed out. Phone notifications remain enabled until turned off.');});
 const selected=new URLSearchParams(location.search).get('view');const labels={orders:'New order — open Orders & payments.',enquiries:'New enquiry — open Customer enquiries.',support:'New support request — open Customer support.',test:'Test received successfully.'};
 if(Object.hasOwn(labels,selected)){$('incoming').hidden=false;$('incoming').textContent=labels[selected];}
 if(!client){note('Database not configured. Check config.js.',true);return;}
 client.auth.onAuthStateChange((event,s)=>{if(event==='TOKEN_REFRESHED')return;setTimeout(()=>refresh(s),0);});client.auth.getSession().then(r=>refresh(check(r).session)).catch(()=>note('Unable to connect.',true));
})();
