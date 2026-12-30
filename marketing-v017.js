/* V0.17: marketing UI only; checkout and database prices remain authoritative. */
(()=>{
 'use strict';
 const tr=(e,a)=>lang==='ar'?a:e;
 const root=$('products'), detail=$('productDetail'), notice=$('shareNotice');
 const make=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
 const urlFor=id=>{const u=new URL('index.html',location.href);u.searchParams.set('product',id);u.hash='shop';return u.href;};
 const find=id=>products.find(p=>p[0]===id);
 const button=(txt,fn)=>{const b=make('button',txt);b.type='button';b.addEventListener('click',fn);return b;};
 function shareTools(p){
  const row=make('div',undefined,'bp-share-tools');
  const url=urlFor(p[0]);
  const wa=make('a',tr('Share on WhatsApp','مشاركة عبر واتساب'));
  wa.href='https://wa.me/?text='+encodeURIComponent(pname(p)+' · BEEPURE\n'+url);wa.target='_blank';wa.rel='noopener noreferrer';
  const status=make('span',undefined,'bp-share-status');status.setAttribute('role','status');
  const copy=button(tr('Copy link','نسخ الرابط'),async()=>{try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(url);status.textContent=tr('Link copied','تم نسخ الرابط');}catch{let field=row.querySelector('input');if(!field){field=make('input');field.readOnly=true;field.setAttribute('aria-label',tr('Product link','رابط المنتج'));field.value=url;row.append(field);}field.focus();field.select();status.textContent=tr('Select and copy the link','حدد الرابط وانسخه');}});
  row.append(wa,copy,status);return row;
 }
 function enhanceCards(){
  for(const card of root.querySelectorAll('.product')){
   if(card.querySelector('.bp-share-tools'))continue;
   const p=find(card.querySelector('[data-detail]')?.dataset.detail);if(!p)continue;
   // Only advertise live catalogue items, not the offline demo data.
   if(window.bpStock)card.querySelector('.details')?.append(shareTools(p));
  }
  $('letterTitle').textContent=tr('The Golden Letter','رسالة BEEPURE الذهبية');
  $('letterText').textContent=tr('Stay in touch with BEEPURE. Manage your optional newsletter subscription in your account for future harvest news and offers.','ابقَ على تواصل مع BEEPURE. يمكنك إدارة اشتراكك الاختياري في النشرة من حسابك لتلقي أخبار المواسم والعروض مستقبلاً.');
  $('letterLink').textContent=tr('Manage newsletter preferences','إدارة تفضيلات النشرة');
 }
 function related(p){return products.filter(x=>x[0]!==p[0]).sort((a,b)=>Number(b[3]===p[3])-Number(a[3]===p[3])).slice(0,3);}
 function renderDetail(id){
  const p=find(id),area=$('detailMarketing');area.replaceChildren();if(!p||!window.bpStock)return;
  area.append(shareTools(p));const list=related(p);if(!list.length)return;
  area.append(make('h3',tr('You may also like','قد يعجبك أيضاً')));
  const grid=make('div',undefined,'bp-related');
  for(const item of list){const a=make('a',undefined,'bp-related-card');a.href=urlFor(item[0]);const img=make('img');img.src=item[8]||item[0]+'.svg';img.alt='';img.loading='lazy';const prices=(window.bpStock?.get(item[0])||[]).map(v=>bpStartPrice(item[0],v));a.append(img,make('strong',pname(item)),make('small',sizes(item).length&&prices.length?tr('From ','ابتداءً من ')+money(Math.min(...prices)):tr('Out of stock','نفد المخزون')));grid.append(a);}
  area.append(grid);
 }
 root.addEventListener('click',e=>{const id=e.target.closest('[data-detail]')?.dataset.detail;if(id)renderDetail(id);});
 let requested=new URL(location.href).searchParams.get('product'),handled=false;
 function openRequested(){
  if(!requested||handled||!window.bpStock)return;
  handled=true;notice.hidden=false;
  const card=[...root.querySelectorAll('[data-detail]')].find(e=>e.dataset.detail===requested);
  if(!card){notice.textContent=tr('This product is currently unavailable. Explore the collection below.','هذا المنتج غير متاح حالياً. تصفّح المجموعة أدناه.');return;}
  notice.hidden=true;card.click();
 }
 const observer=new MutationObserver(()=>{enhanceCards();openRequested();});observer.observe(root,{childList:true});
 if(requested){notice.hidden=false;notice.textContent=tr('Loading the shared product…','جارٍ تحميل المنتج المشترك…');if(!window.bp)notice.textContent=tr('Live catalogue unavailable. Shared product cannot be verified.','الكتالوج غير متاح. لا يمكن التحقق من المنتج.');else setTimeout(()=>{if(!handled)notice.textContent=tr('The live catalogue has not loaded. Refresh to try again.','لم يتم تحميل الكتالوج. أعد تحميل الصفحة للمحاولة مجدداً.');},12000);}
 enhanceCards();openRequested();
})();
