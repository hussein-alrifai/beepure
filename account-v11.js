(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 let ar = false; try { ar = localStorage.getItem('bp-lang') === 'ar'; } catch {}
 const tr = (en, a) => ar ? a : en;
 const client = window.bp;
 let mode = 'login', recoverAction = 'reset', recovery = false, session = null, busy = false, viewSeq = 0, message = null;
 const redirect = () => new URL('account.html', location.href).href;
 const check = r => { if(r.error) throw r.error; return r.data; };
 const say = (en,a,kind='info') => { message = en ? {en,a,kind} : null; paintMessage(); };
 function paintMessage(){ const node=$('status'); node.hidden=!message; node.textContent=message?tr(message.en,message.a):''; node.dataset.kind=message?.kind||'info'; }
 function errorText(e){
  const c=e?.code||'', m=String(e?.message||'').toLowerCase();
  if(c==='over_email_send_rate_limit'||m.includes('email rate limit')||c==='over_request_rate_limit'||m.includes('rate limit'))return ['Too many requests. Wait before trying again. If this continues, contact BEEPURE.','طلبات كثيرة. انتظر قليلاً قبل المحاولة مجدداً. إذا استمرت المشكلة تواصل معنا.'];
  if(c==='invalid_credentials'||m.includes('invalid login credentials'))return ['Email or password is incorrect. Check your email, or reset your password.','البريد الإلكتروني أو كلمة المرور غير صحيحة. تحقّق من بريدك أو أعد تعيين كلمة المرور.'];
  if(c==='email_not_confirmed'||m.includes('email not confirmed'))return ['Verify your email first, or resend the verification email.','فعّل بريدك الإلكتروني أولاً أو أعد إرسال رسالة التفعيل.'];
  if(c==='signup_disabled'||m.includes('signups not allowed'))return ['Registration is currently unavailable. Please contact BEEPURE.','التسجيل غير متاح حالياً. يرجى التواصل معنا.'];
  if(c==='weak_password'||m.includes('password should'))return ['Use a stronger password with at least 10 characters.','استخدم كلمة مرور أقوى من ١٠ أحرف على الأقل.'];
  if(c==='user_already_exists'||m.includes('already registered'))return ['This email may already be registered. Try signing in or resetting your password.','قد يكون هذا البريد مسجلاً. جرّب تسجيل الدخول أو استعادة كلمة المرور.'];
  if(m.includes('sending')&&m.includes('email'))return ['Email delivery failed. Please try again later or contact BEEPURE.','تعذّر إرسال البريد. جرّب لاحقاً أو تواصل معنا.'];
  if(c==='otp_expired'||m.includes('expired'))return ['This link has expired. Request a new email.','انتهت صلاحية الرابط. اطلب رسالة جديدة.'];
  if(m.includes('fetch')||m.includes('network'))return ['Connection failed. Check your internet and try again.','تعذّر الاتصال. تحقّق من الإنترنت وحاول مجدداً.'];
  return ['Request failed. Please try again or contact BEEPURE.','تعذّر إتمام الطلب. حاول مجدداً أو تواصل معنا.'];
 }
 function showError(e){ console.warn('BEEPURE auth:',e?.code||e?.name||'error',e?.status||''); say(...errorText(e),'error'); }
 function translate(){ document.documentElement.lang=ar?'ar':'en'; document.documentElement.dir=ar?'rtl':'ltr'; document.querySelectorAll('[data-en][data-ar]').forEach(n=>n.textContent=ar?n.dataset.ar:n.dataset.en); $('language').textContent=ar?'English':'العربية'; document.querySelectorAll('[data-toggle]').forEach(b=>{b.textContent=$(b.dataset.toggle).type==='password'?tr('Show','إظهار'):tr('Hide','إخفاء');}); $('recoverTitle').textContent=recoverAction==='reset'?tr('Reset password','استعادة كلمة المرور'):tr('Resend verification email','إعادة إرسال رسالة التفعيل'); $('recoverSubmit').textContent=recoverAction==='reset'?tr('Send reset link','إرسال رابط الاستعادة'):tr('Send verification email','إرسال رسالة التفعيل'); paintMessage(); }
 function render(){
  const signed=!!session&&!recovery;
  $('authCard').hidden=signed; $('dashboard').hidden=!signed;
  $('authTabs').hidden=recovery;
  $('login').hidden=mode!=='login'||recovery;
  $('signup').hidden=mode!=='signup'||recovery;
  $('recover').hidden=mode!=='recover'||recovery;
  $('resetForm').hidden=!recovery;
  $('signTab').setAttribute('aria-pressed',String(mode==='login'));
  $('register').setAttribute('aria-pressed',String(mode==='signup'));
  translate();
 }
 function switchMode(next,clear=true){ if(busy||recovery||session)return; mode=next; if(clear)say(); render(); }
 function setBusy(v){ busy=v; document.querySelectorAll('form button[type=submit],#register,#signTab,#forgot,#resendLink,#recoverBack,#logout').forEach(b=>b.disabled=v); $('authCard').setAttribute('aria-busy',String(v)); }
 function run(fn){return async e=>{e?.preventDefault();if(busy)return;if(!client){say('Account service unavailable. Please reload or contact BEEPURE.','خدمة الحساب غير متاحة. حدّث الصفحة أو تواصل معنا.','error');return;}setBusy(true);say('Please wait…','يرجى الانتظار…');try{await fn();}catch(e){showError(e);}finally{setBusy(false);}};}
 function money(c){return Number.isFinite(Number(c))?'$'+(Number(c)/100).toFixed(2):'—';}
 function elt(tag,value){const n=document.createElement(tag);n.textContent=value;return n;}
 function clearPrivate(){ $('orders').replaceChildren();$('identity').textContent='';$('displayName').value='';$('newsletter').checked=false; }
 async function loadDashboard(s){
  const seq=++viewSeq; $('identity').textContent=s.user.email||'';
  const uid=s.user.id;
  const [p,o]=await Promise.all([
   client.from('bp_profiles').select('display_name,newsletter').eq('user_id',uid).maybeSingle(),
   client.from('bp_orders').select('id,created_at,items,total_cents,delivery_cents,discount_cents,status').eq('customer_id',uid).order('created_at',{ascending:false}).limit(100)
  ]);
  if(seq!==viewSeq||session?.user.id!==uid||recovery)return;
  if(!p.error){$('displayName').value=p.data?.display_name||s.user.user_metadata?.display_name||'';$('newsletter').checked=!!p.data?.newsletter;}
  const list=$('orders');list.replaceChildren();
  if(o.error){list.append(elt('p',tr('Order history is unavailable. Use Orders & payments or contact support.','سجل الطلبات غير متاح. راجع الطلبات والدفع أو تواصل مع الدعم.')));return;}
  const names={test_received:['Test — received','تجريبي — تم الاستلام'],test_preparing:['Test — preparing','تجريبي — قيد التحضير'],test_completed:['Test — completed','تجريبي — مكتمل'],test_cancelled:['Test — cancelled','تجريبي — ملغى'],pending:['Pending','بانتظار التأكيد'],confirmed:['Confirmed','تم التأكيد'],preparing:['Preparing','قيد التحضير'],ready:['Ready','جاهز'],dispatched:['Dispatched','تم الإرسال'],delivered:['Delivered','تم التسليم'],cancelled:['Cancelled','ملغى']};
  for(const order of o.data||[]){const card=elt('article','');card.className='panel';const status=names[order.status]||[String(order.status||'').replace(/_/g,' '),String(order.status||'').replace(/_/g,' ')];card.append(elt('strong',order.id),elt('p',new Date(order.created_at).toLocaleString(ar?'ar-LB':'en-GB')),elt('p',tr(...status)));for(const item of Array.isArray(order.items)?order.items:[]){card.append(elt('p',[item.name||item.product_name||item.product_id||'',item.size||'', '× '+(item.qty??item.quantity??1)].filter(Boolean).join(' · ')));}card.append(elt('p',tr('Delivery: ','التوصيل: ')+money(order.delivery_cents||0)),elt('p',tr('Discount: ','الخصم: ')+money(order.discount_cents||0)),elt('strong',tr('Total: ','المجموع: ')+money(order.total_cents)));list.append(card);}
  if(!(o.data||[]).length)list.append(elt('p',tr('No orders yet.','لا توجد طلبات بعد.')));
 }
 function applySession(s){ const old=session?.user.id;session=s||null;if(old!==session?.user.id){viewSeq++;clearPrivate();}render();if(session&&!recovery){loadDashboard(session).catch(()=>{ $('orders').textContent=tr('Could not load account details.','تعذّر تحميل تفاصيل الحساب.'); });} }
 $('language').onclick=()=>{ar=!ar;try{localStorage.setItem('bp-lang',ar?'ar':'en');}catch{}translate();if(session&&!recovery)loadDashboard(session).catch(()=>{});};
 $('signTab').onclick=()=>switchMode('login');
 $('register').onclick=()=>{if(!$('regEmail').value)$('regEmail').value=$('email').value;switchMode('signup');};
 function openRecover(action){recoverAction=action;$('recoverEmail').value=$('email').value||$('regEmail').value;switchMode('recover');}
 $('forgot').onclick=()=>openRecover('reset');$('resendLink').onclick=()=>openRecover('resend');$('recoverBack').onclick=()=>switchMode('login');
 document.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>{const f=$(b.dataset.toggle);f.type=f.type==='password'?'text':'password';translate();});
 $('login').onsubmit=run(async()=>{const d=check(await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value}));$('password').value='';say();applySession(d.session);});
 $('signup').onsubmit=run(async()=>{const name=$('name').value.trim(),email=$('regEmail').value.trim(),password=$('regPassword').value;if(!name){say('Enter your full name.','أدخل اسمك الكامل.','error');return;}if(password.length<10||password!==$('confirmPassword').value){say('Passwords must match and contain at least 10 characters.','يجب أن تتطابق كلمتا المرور وأن تحتوي على ١٠ أحرف على الأقل.','error');return;}const d=check(await client.auth.signUp({email,password,options:{emailRedirectTo:redirect(),data:{display_name:name}}}));$('regPassword').value=$('confirmPassword').value='';$('email').value=email;mode='login';applySession(d.session);if(d.session){say('Your account is ready.','حسابك جاهز.','success');}else{say('If registration is available for this address, check your inbox and spam folder for a verification email. Then sign in.','إذا كان التسجيل متاحاً لهذا البريد، تفقّد صندوق الوارد والبريد المزعج لتفعيل الحساب، ثم سجّل الدخول.','success');}});
 $('recover').onsubmit=run(async()=>{const email=$('recoverEmail').value.trim();if(recoverAction==='reset'){check(await client.auth.resetPasswordForEmail(email,{redirectTo:redirect()}));say('If an eligible account exists, check your email for a password reset link.','إذا كان الحساب موجوداً، تفقّد بريدك للحصول على رابط الاستعادة.','success');}else{check(await client.auth.resend({type:'signup',email,options:{emailRedirectTo:redirect()}}));say('If verification is needed, check your inbox and spam folder.','إذا كان التفعيل مطلوباً، تفقّد صندوق الوارد والبريد المزعج.','success');}});
 $('resetForm').onsubmit=run(async()=>{if(!recovery||!session){say('Open a valid recovery link first.','افتح رابط استعادة صالحاً أولاً.','error');return;}const p=$('newPassword').value;if(p.length<10||p!==$('newConfirm').value){say('Passwords must match and contain at least 10 characters.','يجب أن تتطابق كلمتا المرور وأن تحتوي على ١٠ أحرف على الأقل.','error');return;}check(await client.auth.updateUser({password:p}));$('newPassword').value=$('newConfirm').value='';check(await client.auth.signOut());recovery=false;mode='login';applySession(null);say('Password changed. Sign in with your new password.','تم تغيير كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.','success');});
 $('profile').onsubmit=run(async()=>{if(!session)return;const display_name=$('displayName').value.trim();if(!display_name){say('Enter your name.','أدخل اسمك.','error');return;}check(await client.from('bp_profiles').upsert({user_id:session.user.id,display_name,newsletter:$('newsletter').checked},{onConflict:'user_id'}));say('Profile saved.','تم حفظ الملف الشخصي.','success');});
 $('logout').onclick=run(async()=>{check(await client.auth.signOut());recovery=false;mode='login';applySession(null);say('Signed out.','تم تسجيل الخروج.','success');});
 render();
 if(!client){say('Account service unavailable. Please reload or contact BEEPURE.','خدمة الحساب غير متاحة. حدّث الصفحة أو تواصل معنا.','error');return;}
 const initialHash = new URLSearchParams(location.hash.slice(1)), initialQuery = new URLSearchParams(location.search);
 const linkError=initialHash.get('error_code')||initialQuery.get('error_code')||initialHash.get('error')||initialQuery.get('error');
 let eventSeen=false;
 client.auth.onAuthStateChange((event,s)=>{
  if(event==='PASSWORD_RECOVERY'){recovery=true;eventSeen=true;}
  if(event==='SIGNED_OUT'){recovery=false;mode='login';}
  setTimeout(()=>{if(event==='TOKEN_REFRESHED'&&session?.user.id===s?.user.id){session=s;return;}applySession(s);if(event==='PASSWORD_RECOVERY')say('Choose a new password below.','اختر كلمة مرور جديدة.');},0);
 });
 client.auth.getSession().then(r=>{const d=check(r);if(eventSeen)return;applySession(d.session);if(linkError)say('This email link is invalid or expired. Request a new email.','رابط البريد غير صالح أو منتهي الصلاحية. اطلب رسالة جديدة.','error');else if(!message)say();}).catch(showError);
 client.rpc('bp_manual_options').then(r=>{if(!r.error&&r.data?.enabled&&!r.data.live)$('modeNotice').hidden=false;}).catch(()=>{});
 say();
})();
