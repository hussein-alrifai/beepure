// Preserve the offline prototype; use server prices and active inventory when connected.
(async()=>{
 if(!window.bp){$('region').disabled=true;$('checkout').onsubmit=e=>{e.preventDefault();$('result').textContent='Ordering is currently unavailable.';};$('checkout').querySelector('button:not([type]),button[type=submit]').disabled=true;return;}
 $('checkout').onsubmit=e=>{e.preventDefault();$('result').textContent='Connecting to database…';};
 const delivery=await bp.from('bp_delivery').select('*').eq('active',true).order('name_en');
 if(delivery.error){$('result').textContent=delivery.error.message;return;}
 const regions=delivery.data;
 const siteResult=await bp.from('bp_website_settings').select('*').eq('id',true).single();
 const site=siteResult.error?null:siteResult.data;
 if(site){for(const [dict,suffix] of [[en,'en'],[ar,'ar']]){if(site['announcement_'+suffix])dict.announcement=site['announcement_'+suffix];if(site['story_'+suffix])dict.storyText=site['story_'+suffix];} window.bpAllowedNuts=site.allowed_nuts; const contact=document.getElementById('publicContact');if(contact)window.bpRenderContact(contact,site);}

 function regionOptions(){const selected=$('region').value;$('region').replaceChildren(new Option(lang==='ar'?'اختر المنطقة':'Select region',''));for(const r of regions)$('region').add(new Option((lang==='ar'?r.name_ar:r.name_en)+' · '+money(r.fee_cents/100),r.id));$('region').value=selected;}
 let quoteSeq=0,quoteTimer;
 function basketPayload(){return cart.map(({id,size,qty,custom,nuts,message,propolis_grams})=>({id,size,qty,custom:!!custom,nuts:nuts||[],message:message||'',...(propolis_grams!=null?{propolis_grams}:{})}));}
 function quote(){const seq=++quoteSeq;clearTimeout(quoteTimer);const r=regions.find(r=>r.id===$('region').value),now=Date.now(),threshold=site?.free_delivery_cents||0,active=threshold>0&&(!site.delivery_starts_at||Date.parse(site.delivery_starts_at)<=now)&&(!site.delivery_ends_at||Date.parse(site.delivery_ends_at)>now);$('deliveryCampaign').textContent=active?(lang==='ar'?'توصيل مجاني للطلبات بعد الخصم من ':'Free delivery on merchandise after discounts from ')+money(threshold/100):'';const out=$('deliveryQuote');out.textContent=r?(lang==='ar'?'تقدير قبل الخصومات: ':'Estimate before discounts: ')+money(total()+r.fee_cents/100):'';if(!r||!cart.length)return;quoteTimer=setTimeout(async()=>{try{const session=await bp.auth.getSession();if(seq!==quoteSeq||!session.data?.session)return;const {data,error}=await bp.rpc('bp_preview_v18',{p_items:basketPayload(),p_region:r.id,p_code:$('promo').value});if(seq!==quoteSeq)return;if(error){out.textContent=error.message;return;}out.textContent=(lang==='ar'?'المجموع: ':'Quoted total: ')+money(data.total_cents/100)+' · '+(lang==='ar'?'التوصيل: ':'Delivery: ')+money(data.delivery_cents/100)+' · '+(lang==='ar'?'الخصم: ':'Discount: ')+money(data.discount_cents/100);}catch(e){if(seq===quoteSeq)out.textContent='Quote unavailable / السعر غير متاح';}},300);}
 $('promo').addEventListener('input',quote);
 $('region').onchange=quote;regionOptions();
 const notice=$('products'); const variants=new Map();
 let catalogueSignature='', inventoryLoading=false;
 const original=sizes; sizes=p=>variants.has(p[0])?variants.get(p[0]).map(v=>[v.size,v.price_cents/100]):original(p);
 const inGrams=s=>s==='1 kg'?1000:parseInt(s,10);
 function reconcileCart(){
  const used=new Map(), propUsed=new Map(), before=JSON.stringify(cart);
  cart=cart.flatMap(x=>{
   const v=variants.get(x.id)?.find(v=>v.size===x.size);
   if(!v||!Number.isInteger(x.qty)||x.qty<1|| (x.custom&&(!Array.isArray(x.nuts)||!x.nuts.length||!x.nuts.every(n=>(window.bpAllowedNuts||[0,1,2,3]).includes(n)))))return [];
   const key=JSON.stringify([x.id,x.size]),remaining=Math.max(0,Math.min(v.stock,20)-(used.get(key)||0));let qty=Math.min(x.qty,remaining,20),line=x;
   const c=bpPropolis(x.id);
   if(c){const left=Number(c.stock_grams)-(propUsed.get(x.id)||0);line=bpPropolisInfo(x.id,v,x.propolis_grams,left);if(!line||x.custom)return [];qty=Math.min(qty,Math.floor(left/x.propolis_grams));if(qty>0)propUsed.set(x.id,(propUsed.get(x.id)||0)+qty*x.propolis_grams);}
   else if(x.propolis_grams!=null)return [];
   if(!qty)return [];used.set(key,(used.get(key)||0)+qty);
   return [{...line,qty,price:c?line.price:(v.price_cents+(x.custom?(v.custom_extra_cents??300):0))/100}];
  });
  const changed=before!==JSON.stringify(cart);
  save();
  if(changed&&before!=='[]')$('repeatNotice').textContent=lang==='ar'?'تم تحديث السلة حسب المخزون والأسعار الحالية. راجع الكميات قبل الطلب.':'Basket updated to current stock and prices. Review quantities before ordering.';
 }
 async function refreshCatalogue(initial=false){
  if(inventoryLoading)return false;inventoryLoading=true;
  notice.setAttribute('aria-busy','true');
  try{
   const {data,error}=await bp.from('bp_products').select('*,bp_variants(*),bp_propolis_settings(*)').eq('active',true);
   if(error||!Array.isArray(data))throw error||Error('Catalogue unavailable');
   data.sort((a,b)=>Number(b.id===site?.featured_id)-Number(a.id===site?.featured_id)||a.id.localeCompare(b.id));
   for(const p of data)p.bp_variants=(p.bp_variants||[]).sort((a,b)=>inGrams(a.size)-inGrams(b.size));
   const signature=JSON.stringify(data);if(signature===catalogueSignature)return true;catalogueSignature=signature;
   window.bpPropolisSettings=new Map(data.map(p=>[p.id,Array.isArray(p.bp_propolis_settings)?p.bp_propolis_settings[0]:p.bp_propolis_settings]));
   variants.clear();for(const p of data)variants.set(p.id,p.bp_variants.filter(v=>v.stock>0&&(!bpPropolis(p.id)||bpPropolisMax(p.id,v)>0)));
   window.bpStock=new Map(data.map(p=>[p.id,p.bp_variants]));
   products.splice(0,products.length,...data.map(p=>[p.id,p.name_en,p.name_ar,p.category,'',1,p.description_en,p.description_ar,p.photo_path&&/^[a-z0-9-]+\/(?:[a-f0-9-]+)\.(jpg|png|webp)$/.test(p.photo_path)?bp.storage.from('bp-catalogue').getPublicUrl(p.photo_path).data.publicUrl:(['oak','wild','orange','comb','propolis','pollen'].includes(p.id)?null:'product-placeholder.svg')]));
   if(!initial){reconcileCart();render();if($('productDetail').open)$('productDetail').close();}
   return true;
  }catch(e){if(initial){document.querySelector('[data-t=demo]').textContent='Database unavailable — catalogue preview only.';}else{const n=$('repeatNotice');n.textContent=lang==='ar'?'تعذّر تحديث المخزون، تحقق قبل الطلب.':'Could not refresh inventory. Availability will be checked when ordering.';}return false;}
  finally{inventoryLoading=false;notice.removeAttribute('aria-busy');}
 }
 if(!await refreshCatalogue(true)){$('checkout').onsubmit=e=>{e.preventDefault();$('result').textContent='Database unavailable. No order submitted.'};return;}
 // Escape administrator-entered catalogue text before legacy HTML rendering.
 
 en.demo='Preview catalogue — checkout restricted to staff testing.';ar.demo='كتالوج تجريبي متصل — لا دفع أو توصيل.';
 en.previewOrder='Submit test order';ar.previewOrder='إرسال طلب تجريبي';
 en.paymentNotice='Staff test orders only. Use fictional details. Whish Money is not connected.';ar.paymentNotice='طلبات تجريبية فقط. استخدم بيانات وهمية. الدفع غير متصل.';
 en.subtotal='Test subtotal (delivery not included)';ar.subtotal='المجموع التجريبي دون التوصيل';
 reconcileCart();render();
 function updateSizes(){const p=products.find(p=>p[0]===$('base').value);$('customSize').innerHTML=p?sizes(p).map(([s])=>`<option>${safe(s)}</option>`).join(''):'';$('builder').querySelector('button[type=submit],button:not([type])').disabled=!$('customSize').options.length;}
 const oldRender=render;render=()=>{oldRender();regionOptions();quote();if(!$('base').value&&$('base').options.length)$('base').selectedIndex=0;updateSizes()};$('base').onchange=updateSizes;render();
 $('builder').onsubmit=e=>{e.preventDefault();const id=$('base').value,size=$('customSize').value,nuts=[...document.querySelectorAll('#nuts input:checked')].map(x=>+x.value),message=$('message').value.trim(),v=variants.get(id)?.find(v=>v.size===size);if(!v||bpPropolis(id)||!nuts.length||nuts.some(n=>!(window.bpAllowedNuts||[0,1,2,3]).includes(n)))return alert(t('selectNuts'));const extra=v.custom_extra_cents??300;add({id,custom:true,size,nuts,message,key:JSON.stringify([id,size,nuts,message]),price:(v.price_cents+extra)/100})};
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
 const paymentHelp=document.createElement('p');paymentHelp.className='payment-choice-help';paymentHelp.setAttribute('aria-live','polite');$('checkout').insertBefore(paymentHelp,submit);
 const updatePaymentHelp=()=>{paymentHelp.textContent=method.value==='whish'?'Whish Pay Me: wait for confirmation, then use the exact USD amount and your order number. / انتظر التأكيد ثم حوّل المبلغ بالدولار مع رقم الطلب.':'Cash on delivery: pay the confirmed total when your order arrives. / ادفع المبلغ عند استلام الطلب.'};method.addEventListener('change',updatePaymentHelp);updatePaymentHelp();
 }
 en.footer='From Lebanon, with care. Manual Whish and cash on delivery when enabled.';ar.footer='من لبنان، بعناية. الدفع عبر Whish أو عند الاستلام عند تفعيلهما.';
 const commercial=!!(settings?.live&&settings.enabled&&method.options.length);
 const sandbox=!!(settings?.enabled&&!settings.live&&method.options.length);
 en.demo=commercial?'Order online — staff confirmation required.':sandbox?'Sandbox preview — do not send money.':'Ordering is currently unavailable.';
 ar.demo=commercial?'الطلب عبر الموقع بعد تأكيد الفريق.':sandbox?'نسخة تجريبية — لا ترسل الأموال.':'الطلب غير متاح حالياً.';
 en.preview=commercial?'Lebanon · Since 1995':sandbox?'Store preview':'Catalogue';ar.preview=commercial?'لبنان · منذ ١٩٩٥':sandbox?'نسخة تجريبية':'الكتالوج';
 en.previewOrder='Submit order request';ar.previewOrder='إرسال طلب';en.paymentNotice='Staff confirms availability before payment. Do not transfer until instructed.';ar.paymentNotice='انتظر تأكيد الطلب قبل التحويل.';en.subtotal='Subtotal (delivery not included)';ar.subtotal='المجموع دون التوصيل';render();
 if(!settings?.enabled||!method.options.length){if(submit)submit.disabled=true;$('result').textContent='Ordering is currently unavailable.';}
 function deliveryAddress(){const address=$('address').value.trim(),note=$('deliveryNote').value.trim();const combined=address+(note?'\nDelivery instructions / تعليمات التوصيل: '+note:'');if(combined.length>500)throw Error('Address and instructions must be at most 500 characters / الحد ٥٠٠ حرف');return combined;}
 $('checkout').onsubmit=async e=>{e.preventDefault();if(!settings?.enabled||!method.value||!cart.length)return;const requestedItems=basketPayload();const btn=e.submitter;if(btn)btn.disabled=true;try{const {data:{session}}=await bp.auth.getSession();if(!session)throw Error('Sign in first / سجل الدخول أولاً');const {data,error}=await bp.rpc('bp_manual_create',{p_method:method.value,p_code:$('promo').value,p_region:$('region').value,p_customer:$('customer').value,p_phone:$('phone').value,p_address:deliveryAddress(),p_items:requestedItems});if(error)throw error;cart=[];save();render();location.href='payments.html?order='+encodeURIComponent(data);}catch(e){$('result').textContent=e.message;}finally{if(btn)btn.disabled=false;}};
 const priorCart=renderCart;renderCart=()=>{priorCart();quote()};quote();
 window.bpRepeatOrder?.();
 const refresh=()=>{if(!document.hidden)refreshCatalogue();};window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);setInterval(refresh,60000);
 const link=document.createElement('a');link.href='account.html';link.textContent='Customer account / sign in';link.style.textDecoration='underline';$('checkout').prepend(link);
})().catch(console.error);
