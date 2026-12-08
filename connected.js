// Preserve the offline prototype; use server prices and active inventory when connected.
(async()=>{
 if(!window.bp){$('region').required=false;$('region').disabled=true;return;}
 $('checkout').onsubmit=e=>{e.preventDefault();$('result').textContent='Connecting to database…';};
 const delivery=await bp.from('bp_delivery').select('*').eq('active',true).order('name_en');
 if(delivery.error){$('result').textContent=delivery.error.message;return;}
 const regions=delivery.data;
 const siteResult=await bp.from('bp_website_settings').select('*').eq('id',true).single();
 const site=siteResult.error?null:siteResult.data;
 if(site){for(const [dict,suffix] of [[en,'en'],[ar,'ar']]){if(site['announcement_'+suffix])dict.announcement=site['announcement_'+suffix];if(site['story_'+suffix])dict.storyText=site['story_'+suffix];} window.bpAllowedNuts=site.allowed_nuts; const contact=document.getElementById('publicContact');if(contact)window.bpRenderContact(contact,site);}

 function regionOptions(){const selected=$('region').value;$('region').replaceChildren(new Option(lang==='ar'?'اختر المنطقة':'Select region',''));for(const r of regions)$('region').add(new Option((lang==='ar'?r.name_ar:r.name_en)+' · '+money(r.fee_cents/100),r.id));$('region').value=selected;}
 function quote(){const r=regions.find(r=>r.id===$('region').value);$('deliveryQuote').textContent=r?(lang==='ar'?'المجموع مع التوصيل: ':'Total including delivery: ')+money(total()+r.fee_cents/100):'';}
 $('region').onchange=quote;regionOptions();
 const notice=$('products'); notice.setAttribute('aria-busy','true');
 const {data,error}=await bp.from('bp_products').select('*,bp_variants(*)').eq('active',true);
 notice.removeAttribute('aria-busy');
 if(error){$('checkout').onsubmit=e=>{e.preventDefault();$('result').textContent='Database unavailable. No order submitted.'};document.querySelector('[data-t=demo]').textContent='Database unavailable — offline preview only.';return;}
 if(site?.featured_id)data.sort((a,b)=>Number(b.id===site.featured_id)-Number(a.id===site.featured_id));
 const variants=new Map(data.map(p=>[p.id,p.bp_variants.filter(v=>v.stock>0).sort((a,b)=>(a.size==='1 kg'?1000:parseInt(a.size,10))-(b.size==='1 kg'?1000:parseInt(b.size,10)))]));
 products.splice(0,products.length,...data.filter(p=>variants.get(p.id).length).map(p=>[p.id,p.name_en,p.name_ar,p.category,'',1,p.description_en,p.description_ar,p.photo_path&&/^[a-z0-9-]+\/(?:[a-f0-9-]+)\.(jpg|png|webp)$/.test(p.photo_path)?bp.storage.from('bp-catalogue').getPublicUrl(p.photo_path).data.publicUrl:(['oak','wild','orange','comb','propolis','pollen'].includes(p.id)?null:'product-placeholder.svg')]));
 window.bpStock=new Map(data.map(p=>[p.id,p.bp_variants]));
 const original=sizes; sizes=p=>variants.has(p[0])?variants.get(p[0]).map(v=>[v.size,v.price_cents/100]):original(p);
 // Escape administrator-entered catalogue text before legacy HTML rendering.
 
 en.demo='Preview catalogue — checkout restricted to staff testing.';ar.demo='كتالوج تجريبي متصل — لا دفع أو توصيل.';
 en.previewOrder='Submit test order';ar.previewOrder='إرسال طلب تجريبي';
 en.paymentNotice='Staff test orders only. Use fictional details. Whish Money is not connected.';ar.paymentNotice='طلبات تجريبية فقط. استخدم بيانات وهمية. الدفع غير متصل.';
 en.subtotal='Test subtotal (delivery not included)';ar.subtotal='المجموع التجريبي دون التوصيل';
 cart=cart.filter(x=>variants.get(x.id)?.some(v=>v.size===x.size)&&(!x.custom|| (Array.isArray(x.nuts)&&x.nuts.length&&x.nuts.every(n=>(window.bpAllowedNuts||[0,1,2,3]).includes(n))))).map(x=>({...x,price:(variants.get(x.id).find(v=>v.size===x.size).price_cents+(x.custom?(variants.get(x.id).find(v=>v.size===x.size).custom_extra_cents??300):0))/100}));save();render();
 function updateSizes(){const p=products.find(p=>p[0]===$('base').value);$('customSize').innerHTML=p?sizes(p).map(([s])=>`<option>${safe(s)}</option>`).join(''):'';}
 const oldRender=render;render=()=>{oldRender();regionOptions();quote();if(!$('base').value&&$('base').options.length)$('base').selectedIndex=0;updateSizes()};$('base').onchange=updateSizes;render();
 $('builder').onsubmit=e=>{e.preventDefault();const id=$('base').value,size=$('customSize').value,nuts=[...document.querySelectorAll('#nuts input:checked')].map(x=>+x.value),message=$('message').value.trim(),v=variants.get(id)?.find(v=>v.size===size);if(!v||!nuts.length||nuts.some(n=>!(window.bpAllowedNuts||[0,1,2,3]).includes(n)))return alert(t('selectNuts'));const extra=v.custom_extra_cents??300;add({id,custom:true,size,nuts,message,key:JSON.stringify([id,size,nuts,message]),price:(v.price_cents+extra)/100})};
 const paymentHeading=$('checkout').querySelector('.payment strong');if(paymentHeading)paymentHeading.textContent='Payment / الدفع';
 const options=await bp.rpc('bp_manual_options');
 const settings=options.error?null:options.data;
 const method=document.createElement('select');method.id='paymentMethod';method.required=true;
 const label=document.createElement('label');label.htmlFor=method.id;label.textContent='Payment method / طريقة الدفع';
 const submit=$('checkout').querySelector('button[type=submit],button:not([type])');
 if(settings?.enabled){
 if(settings.cod)method.add(new Option('Cash on delivery / الدفع عند الاستلام','cod'));
 if(settings.whish)method.add(new Option('Whish Money — manual transfer / تحويل يدوي','whish'));
 $('checkout').insertBefore(label,submit);$('checkout').insertBefore(method,submit);
 }
 en.footer='From Lebanon, with care. Manual Whish and cash on delivery when enabled.';ar.footer='من لبنان، بعناية. الدفع عبر Whish أو عند الاستلام عند تفعيلهما.';
 en.demo=settings?.live&&settings.enabled?'Order online — staff confirmation required.':'Sandbox preview — do not send money.';ar.demo=settings?.live&&settings.enabled?'الطلب عبر الموقع بعد تأكيد الفريق.':'نسخة تجريبية — لا ترسل الأموال.';
 en.previewOrder='Submit order request';ar.previewOrder='إرسال طلب';en.paymentNotice='Staff confirms availability before payment. Do not transfer until instructed.';ar.paymentNotice='انتظر تأكيد الطلب قبل التحويل.';en.subtotal='Subtotal (delivery not included)';ar.subtotal='المجموع دون التوصيل';render();
 if(!settings?.enabled||!method.options.length){if(submit)submit.disabled=true;$('result').textContent='Ordering is currently unavailable.';}
 $('checkout').onsubmit=async e=>{e.preventDefault();if(!settings?.enabled||!method.value)return;const btn=e.submitter;if(btn)btn.disabled=true;try{const {data:{session}}=await bp.auth.getSession();if(!session)throw Error('Sign in first / سجل الدخول أولاً');const {data,error}=await bp.rpc('bp_manual_create',{p_method:method.value,p_code:$('promo').value,p_region:$('region').value,p_customer:$('customer').value,p_phone:$('phone').value,p_address:$('address').value,p_items:cart.map(({id,size,qty,custom,nuts,message})=>({id,size,qty,custom:!!custom,nuts:nuts||[],message:message||''}))});if(error)throw error;cart=[];save();render();location.href='payments.html';}catch(e){$('result').textContent=e.message;}finally{if(btn)btn.disabled=false;}};
 const priorCart=renderCart;renderCart=()=>{priorCart();quote()};quote();
 window.bpRepeatOrder?.();
 const link=document.createElement('a');link.href='account.html';link.textContent='Customer account / sign in';link.style.textDecoration='underline';$('checkout').prepend(link);
})().catch(console.error);
