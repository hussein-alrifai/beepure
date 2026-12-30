(()=>{
 const tr=(e,a)=>lang==='ar'?a:e;
 function read(key){try{const x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?x.filter(v=>typeof v==='string').slice(0,200):[]}catch{return []}}
 let favorites=read('bp-favorites-v16'),recent=read('bp-recent-v16'),mode='all';
 const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
 const normalize=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').replace(/[أإآ]/g,'ا').replace(/ـ/g,'').toLowerCase().trim();
 const price=p=>{const all=window.bpStock?.get(p[0]);return all?.length?Math.min(...all.map(v=>v.price_cents/100)):Infinity;};
 const stock=p=>window.bpStock?.get(p[0])?.reduce((n,v)=>n+Math.max(0,Number(v.stock)||0),0)??0;
 window.bpShopSelect=ps=>{
  const q=normalize($('shopSearch').value);let result=ps.filter(p=>(filter==='all'||p[3]===filter)&&(!q||normalize([p[1],p[2],p[6],p[7]].join(' ')).includes(q))&&(mode==='all'||(mode==='favorites'?favorites:recent).includes(p[0])));
  const sort=$('shopSort').value;if(sort==='priceUp')result.sort((a,b)=>price(a)-price(b));if(sort==='priceDown')result.sort((a,b)=>price(b)-price(a));if(sort==='name')result.sort((a,b)=>pname(a).localeCompare(pname(b),lang));if(sort==='stock'&&window.bpStock)result.sort((a,b)=>stock(b)-stock(a));if(mode==='recent'&&(!sort||sort==='featured'))result.sort((a,b)=>recent.indexOf(a[0])-recent.indexOf(b[0]));return result;
 };
 // Only replace the catalogue, never the checkout form, on search keystrokes.
 const originalRender=render;
 function enhance(){
  $('searchLabel').textContent=tr('Search products','ابحث عن المنتجات');$('shopSearch').placeholder=tr('Honey, pollen, propolis…','عسل، لقاح، عكبر…');$('sortLabel').textContent=tr('Sort by','الترتيب حسب');
  const sort=$('shopSort'),selected=sort.value||'featured';sort.replaceChildren(...[['featured',tr('Featured','المميزة')],['priceUp',tr('Price: low to high','السعر: من الأقل إلى الأعلى')],['priceDown',tr('Price: high to low','السعر: من الأعلى إلى الأقل')],['name',tr('Name','الاسم')],...(window.bpStock?[['stock',tr('Most stock available','الأكثر توفراً')]]:[])].map(([v,n])=>new Option(n,v)));sort.value=[...sort.options].some(o=>o.value===selected)?selected:'featured';
  for(const [id,m,text] of [['onlyFavorites','favorites',tr('Favourites','المفضلة')],['onlyRecent','recent',tr('Recently viewed','شوهدت مؤخراً')]]){const b=$(id);b.textContent=text;b.setAttribute('aria-pressed',String(mode===m));}
  const cards=[...$('products').querySelectorAll('.product')];$('shopCount').textContent=tr(`${cards.length} products`,`${cards.length} منتجات`);
  if(!cards.length){const p=document.createElement('p');p.className='shop-empty';p.textContent=tr('No matching products. Try another search or filter.','لا توجد منتجات مطابقة. جرّب بحثاً أو تصفية أخرى.');$('products').append(p);}
  for(const c of cards){const id=c.querySelector('[data-add]')?.dataset.add;if(!id)continue;const b=document.createElement('button');b.type='button';b.className='shop-favorite';b.dataset.favorite=id;b.textContent=favorites.includes(id)?'♥':'♡';b.setAttribute('aria-pressed',String(favorites.includes(id)));b.setAttribute('aria-label',tr('Toggle favourite','تغيير المفضلة'));c.append(b);const s=c.querySelector('select');const p=document.createElement('p');p.className='shop-availability';p.setAttribute('aria-live','polite');s.after(p);const update=()=>{const product=products.find(x=>x[0]===id),v=product&&sizes(product)[Number(s.value)],record=window.bpStock?.get(id)?.find(x=>x.size===v?.[0]);p.textContent=window.bpStock&&!sizes(product).length?tr('Out of stock','نفد المخزون'):record?record.stock<=5?tr('Limited stock','كمية محدودة'):tr('In stock','متوفر'):tr('Preview only','معاينة فقط');};s.addEventListener('change',update);update();}
 }
 render=()=>{originalRender();enhance()};
 // Preserve selections and checkout details when changing catalogue filters.
 function refresh(){const old=[...$('products').querySelectorAll('select')].map(e=>[e.id,e.value]);renderProducts();for(const [id,value] of old){const e=$(id);if(e&&[...e.options].some(o=>o.value===value))e.value=value;}enhance();}
 $('shopSearch').addEventListener('input',refresh);$('shopSort').addEventListener('change',refresh);
 for(const [id,m] of [['onlyFavorites','favorites'],['onlyRecent','recent']])$(id).onclick=()=>{mode=mode===m?'all':m;refresh()};
 $('products').addEventListener('click',e=>{const b=e.target.closest('[data-favorite]');if(b){const id=b.dataset.favorite;favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[id,...favorites].slice(0,200);store('bp-favorites-v16',favorites);refresh();return}const id=e.target.closest('[data-detail]')?.dataset.detail;if(id){recent=[id,...recent.filter(x=>x!==id)].slice(0,20);store('bp-recent-v16',recent);}});
 // Rebuild a requested repeat order only after the live catalogue has loaded.
 let repeated=false;
 function repeat(){if(repeated||!window.bpStock)return;repeated=true;let items;try{items=JSON.parse(sessionStorage.getItem('bp-repeat-v16')||'null');sessionStorage.removeItem('bp-repeat-v16')}catch{return}if(!Array.isArray(items))return;let skipped=0,added=0;for(const x of items){const p=products.find(p=>p[0]===x.id),v=window.bpStock.get(x.id)?.find(v=>v.size===x.size&&v.stock>0);const nuts=Array.isArray(x.nuts)?[...new Set(x.nuts)]:[];if(!p||!v||!Number.isInteger(x.qty)||x.qty<1||(x.custom&&(p[3]!=='pure'||!nuts.length||nuts.some(n=>!Number.isInteger(n)||!(window.bpAllowedNuts||[0,1,2,3]).includes(n))))){skipped++;continue}const custom=!!x.custom,message=custom?String(x.message||'').slice(0,80):'',key=custom?JSON.stringify([x.id,x.size,nuts,message]):x.id+x.size;const old=cart.find(i=>i.key===key),used=cart.filter(i=>i.id===x.id&&i.size===x.size).reduce((a,i)=>a+i.qty,0),qty=Math.min(x.qty,20-(old?.qty||0),v.stock-used);if(qty<1){skipped++;continue}if(qty<x.qty)skipped++;const price=(v.price_cents+(custom?(v.custom_extra_cents??300):0))/100;if(old){old.qty+=qty;old.price=price}else cart.push({id:x.id,size:x.size,key,custom,nuts:custom?nuts:[],message,price,qty});added+=qty;}save();const message=tr(`Added ${added} units at current prices. ${skipped} lines unavailable or reduced. Review before ordering.`,`أضيفت ${added} وحدات بالأسعار الحالية. ${skipped} بنود غير متاحة أو خُفّضت كميتها. راجع السلة قبل الطلب.`);$('repeatNotice').textContent=message;if(added&&!$('cart').open)$('cart').showModal();}
 window.bpRepeatOrder=repeat;
 // The connected renderer may wrap render after the asynchronous database load.
 render();
})();
