// Preserve the offline prototype; use server prices and active inventory when connected.
(async()=>{
 if(!window.bp){$('region').required=false;$('region').disabled=true;return;}
 $('checkout').onsubmit=e=>{e.preventDefault();$('result').textContent='Connecting to database…';};
 const delivery=await bp.from('bp_delivery').select('*').eq('active',true).order('name_en');
 if(delivery.error){$('result').textContent=delivery.error.message;return;}
 const regions=delivery.data;
 function regionOptions(){const selected=$('region').value;$('region').replaceChildren(new Option(lang==='ar'?'اختر المنطقة':'Select region',''));for(const r of regions)$('region').add(new Option((lang==='ar'?r.name_ar:r.name_en)+' · '+money(r.fee_cents/100),r.id));$('region').value=selected;}
 function quote(){const r=regions.find(r=>r.id===$('region').value);$('deliveryQuote').textContent=r?(lang==='ar'?'المجموع مع التوصيل: ':'Total including delivery: ')+money(total()+r.fee_cents/100):'';}
 $('region').onchange=quote;regionOptions();
 const notice=$('products'); notice.setAttribute('aria-busy','true');
 const {data,error}=await bp.from('bp_products').select('*,bp_variants(*)').eq('active',true);
 notice.removeAttribute('aria-busy');
 if(error){$('checkout').onsubmit=e=>{e.preventDefault();$('result').textContent='Database unavailable. No order submitted.'};document.querySelector('[data-t=demo]').textContent='Database unavailable — offline preview only.';return;}
 const variants=new Map(data.map(p=>[p.id,p.bp_variants.filter(v=>v.stock>0).sort((a,b)=>(a.size==='1 kg'?1000:parseInt(a.size,10))-(b.size==='1 kg'?1000:parseInt(b.size,10)))]));
 products.splice(0,products.length,...data.filter(p=>variants.get(p.id).length).map(p=>[p.id,p.name_en,p.name_ar,p.category,'',1,p.description_en,p.description_ar,p.photo_path&&/^[a-z0-9-]+\/(?:[a-f0-9-]+)\.(jpg|png|webp)$/.test(p.photo_path)?bp.storage.from('bp-catalogue').getPublicUrl(p.photo_path).data.publicUrl:null]));
 const original=sizes; sizes=p=>variants.has(p[0])?variants.get(p[0]).map(v=>[v.size,v.price_cents/100]):original(p);
 // Escape administrator-entered catalogue text before legacy HTML rendering.
 
 en.demo='Preview catalogue — checkout restricted to staff testing.';ar.demo='كتالوج تجريبي متصل — لا دفع أو توصيل.';
 en.previewOrder='Submit test order';ar.previewOrder='إرسال طلب تجريبي';
 en.paymentNotice='Staff test orders only. Use fictional details. Whish Money is not connected.';ar.paymentNotice='طلبات تجريبية فقط. استخدم بيانات وهمية. الدفع غير متصل.';
 en.subtotal='Test subtotal (delivery not included)';ar.subtotal='المجموع التجريبي دون التوصيل';
 cart=cart.filter(x=>variants.get(x.id)?.some(v=>v.size===x.size)).map(x=>({...x,price:(variants.get(x.id).find(v=>v.size===x.size).price_cents+(x.custom?(variants.get(x.id).find(v=>v.size===x.size).custom_extra_cents??300):0))/100}));save();render();
 function updateSizes(){const p=products.find(p=>p[0]===$('base').value);$('customSize').innerHTML=p?sizes(p).map(([s])=>`<option>${safe(s)}</option>`).join(''):'';}
 const oldRender=render;render=()=>{oldRender();regionOptions();quote();if(!$('base').value&&$('base').options.length)$('base').selectedIndex=0;updateSizes()};$('base').onchange=updateSizes;render();
 $('builder').onsubmit=e=>{e.preventDefault();const id=$('base').value,size=$('customSize').value,nuts=[...document.querySelectorAll('#nuts input:checked')].map(x=>+x.value),message=$('message').value.trim(),v=variants.get(id)?.find(v=>v.size===size);if(!v||!nuts.length)return alert(t('selectNuts'));const extra=v.custom_extra_cents??300;add({id,custom:true,size,nuts,message,key:JSON.stringify([id,size,nuts,message]),price:(v.price_cents+extra)/100})};
 $('checkout').onsubmit=async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;try{const {data:{session}}=await bp.auth.getSession();if(!session){$('result').textContent='Sign in with a test account to submit sandbox orders.';return;}const staff=await bp.rpc('bp_is_admin');if(staff.error||staff.data!==true){$('result').textContent='Checkout is currently restricted to staff testing.';return;}const {data,error}=await bp.rpc('bp_staff_test_order',{p_code:$('promo').value,p_region:$('region').value,p_customer:$('customer').value,p_phone:$('phone').value,p_address:$('address').value,p_items:cart.map(({id,size,qty,custom,nuts,message})=>({id,size,qty,custom:!!custom,nuts:nuts||[],message:message||''}))});if(error)throw error;cart=[];save();render();$('cart').close();alert('Test order saved: '+data);$('result').textContent='TEST ORDER SAVED: '+data+' — no payment or delivery.'; location.href='account.html';}catch(e){$('result').textContent=e.message||'Test submission failed';}finally{btn.disabled=false;}};
 const settings=await bp.from('bp_payment_settings').select('enabled').eq('id',true).single();
 if(!settings.error&&settings.data.enabled){
  const requestButton=document.createElement('button');requestButton.type='button';requestButton.className='btn';requestButton.textContent='Submit sandbox Whish request / طلب دفع تجريبي';$('checkout').append(requestButton);
  requestButton.onclick=async()=>{if(!$('checkout').reportValidity())return;requestButton.disabled=true;try{const {data:{session}}=await bp.auth.getSession();if(!session)throw Error('Sign in first');const {data,error}=await bp.rpc('bp_request_v9',{p_code:$('promo').value,p_region:$('region').value,p_customer:$('customer').value,p_phone:$('phone').value,p_address:$('address').value,p_items:cart.map(({id,size,qty,custom,nuts,message})=>({id,size,qty,custom:!!custom,nuts:nuts||[],message:message||''}))});if(error)throw error;cart=[];save();render();location.href='payments.html';}catch(e){$('result').textContent=e.message;}finally{requestButton.disabled=false;}};
 }
 const priorCart=renderCart;renderCart=()=>{priorCart();quote()};quote();
 const link=document.createElement('a');link.href='account.html';link.textContent='Customer account / sign in';link.style.textDecoration='underline';$('checkout').prepend(link);
})().catch(console.error);
