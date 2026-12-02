/* บล็อกหน้าจอของทีม 2026-12-01 (ทดลอง) — ย้ายจากท้าย frontend/index.html (frontend/CHANGES.md 187)
 ===================================================================================================
     SUBTABS v1 — แท็บย่อยภายในหน้า (ทดลองที่ 07 สต๊อกอะไหล่ › ทะเบียนอะไหล่ และ 03 ใบเสนอราคา) · 2026-12-01
     เป้าหมาย: ลดการเลื่อนหน้าขึ้นลง โดยแบ่งเนื้อหาในหน้าเดียวเป็นแท็บ
     ไม่แก้โค้ดเดิม — บล็อกนี้ต่อท้ายไฟล์ ลบทั้งบล็อก (style + script) = กลับเป็นหน้าเดิมทันที
     ใช้ซ้ำกับหน้าอื่นได้ด้วย DGTabs.make({...}) ดูตัวอย่างท้ายบล็อก
     =================================================================================================== 
*/
(()=>{
 /* DGTabs.make({host, key, def, tabs:[{id,label,short,cls,pick}]})
    host  = กล่องที่จะแบ่งแท็บ (ลูกชั้นแรกของกล่องนี้คือ "ส่วน" ที่ถูกจัดเข้าแท็บ)
    key   = ชื่อสำหรับจำแท็บล่าสุด     def = แท็บเริ่มต้น และแท็บรับส่วนที่ไม่เข้าเงื่อนไขใด
    pick  = el => true ถ้าส่วนนี้อยู่ในแท็บนี้     cls = คลาสสิทธิ์เดิมของระบบ (เช่น sc-edit) ซ่อนแท็บตามสิทธิ์ */
 const made={};
 function make(o){
  const host=typeof o.host==='string'?document.querySelector(o.host):o.host; if(!host||made[o.key]) return made[o.key];
  const bar=document.createElement('div'); bar.className='dgtabs'+(o.level===2?' l2':''); bar.setAttribute('role','tablist');
  bar.innerHTML=o.tabs.map(t=>`<button type="button" role="tab" data-tab="${t.id}" class="${t.cls||''}"><span class="l">${t.label}</span><span class="s">${t.short||t.label}</span></button>`).join('');
  host.prepend(bar);
  let cur=o.tabs[0].id;   /* เปิดหน้าเมนู = แท็บแรกเสมอ (ไม่จำแท็บล่าสุด) */
  const usable=id=>{const b=bar.querySelector(`[data-tab="${id}"]`);return b&&getComputedStyle(b).display!=='none'};
  const first=()=>(o.tabs.find(t=>usable(t.id))||o.tabs[0]).id;
  const tabsOf=el=>{const m=o.tabs.filter(t=>t.pick&&t.pick(el)).map(t=>t.id);return m.length?m:[o.def]};
  function paint(){
   if(!usable(cur)) cur=first();
   host.dataset.dgtab=cur;
   [...host.children].forEach(el=>{ if(el!==bar) el.classList.toggle('dgtab-off',!tabsOf(el).includes(cur)); });
   bar.querySelectorAll('button').forEach(b=>{const on=b.dataset.tab===cur;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
  }
  function show(id,keepScroll){
   if(!o.tabs.some(t=>t.id===id)) return; cur=id;
   paint();
   const on=bar.querySelector('button.on'); if(on&&on.scrollIntoView&&bar.scrollWidth>bar.clientWidth) on.scrollIntoView({block:'nearest',inline:'center'});
   if(!keepScroll){const top=host.getBoundingClientRect().top; if(top<0) window.scrollBy(0,top-8);}
  }
  bar.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]'); if(b) show(b.dataset.tab);});
  /* สคริปต์อื่นของระบบอาจเพิ่ม/ย้ายส่วนใน host ภายหลัง — จัดเข้าแท็บใหม่ทุกครั้ง */
  new MutationObserver(()=>paint()).observe(host,{childList:true});
  paint();
  return made[o.key]={show,paint,reset:()=>show(first(),true),host,get current(){return cur},bar};
 }
 window.DGTabs={make,get:k=>made[k],all:()=>Object.values(made)};

 /* ---------------- เมนูย่อยทุกเมนู (เดิมอยู่ใต้เมนูซ้าย) → แถบแท็บบนสุดของหน้า ----------------
    แท็บเป็น "เงา" ของปุ่มเมนูย่อยเดิม: กดแท็บ = กดปุ่มเดิม · สิทธิ์/แพ็กเกจที่ซ่อนปุ่มเดิม แท็บก็ไม่แสดง */
 const NAVSEG={};
 function navTabs(){
  document.querySelectorAll('#tabs .navitem').forEach(item=>{
   const p=item.querySelector('.navparent'),seg=item.querySelector('.navchildren .seg'),v=p&&p.dataset.v,view=v&&document.getElementById('v-'+v);
   if(!seg||!view||NAVSEG[v])return;
   const bar=document.createElement('div');bar.className='dgtabs l1';bar.setAttribute('role','tablist');view.prepend(bar);
   const vis=b=>!b.hidden&&getComputedStyle(b).display!=='none';
   /* แก้ 2026-12-02: แท็บได้ data-a ของปุ่มเมนูย่อยเดิมด้วย (ระบุรายการได้เหมือนปุ่มเดิม เช่น ledger / opening ของ 08) */
   const sync=()=>{const h=[...seg.children].map((b,i)=>vis(b)?`<button type="button" role="tab" data-k="${i}"${b.dataset.a?` data-a="${b.dataset.a}"`:''} class="${b.classList.contains('on')?'on':''}" aria-selected="${b.classList.contains('on')}">${b.innerHTML}</button>`:'').join('');
    if(h!==bar._h){bar._h=h;bar.innerHTML=h;const on=bar.querySelector('.on');if(on&&bar.scrollWidth>bar.clientWidth)on.scrollIntoView({block:'nearest',inline:'center'});}
    bar.style.display=bar.children.length>1?'':'none';};
   bar.addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(b)seg.children[+b.dataset.k].click();});
   new MutationObserver(sync).observe(seg,{attributes:true,childList:true,subtree:true,characterData:true});
   NAVSEG[v]={seg,sync,first:()=>[...seg.children].find(vis)};sync();
  });
  /* เปิดหน้าเมนู (เปลี่ยนมาจากเมนูอื่น) = เมนูย่อยแรก + แท็บแรกเสมอ */
  if(typeof go==='function'){const g=go;let busy=false;go=window.go=function(v){
   const was=(document.querySelector('section.view.on')||{}).id,r=g.apply(this,arguments);
   if(!busy&&was!=='v-'+v&&(document.querySelector('section.view.on')||{}).id==='v-'+v){
    busy=true;try{const n=NAVSEG[v],f=n&&n.first();if(f&&!f.classList.contains('on'))f.click();
     if(Date.now()-(window.DGTabs.jump||0)>600)window.DGTabs.all().forEach(t=>{if(t.host.closest('section.view')===document.getElementById('v-'+v))t.reset();});
    }finally{busy=false;}}
   Object.values(NAVSEG).forEach(n=>n.sync());
   return r;};}
 }

 /* ---------------- 07 สต๊อกอะไหล่ › ทะเบียนอะไหล่ ---------------- */
 function init(){
  const host=document.getElementById('s-stock'); if(!host||document.getElementById('stkAddPane')) return;
  /* เนื้อหาแท็บ "+ เพิ่มสินค้า" — เรียกฟังก์ชันเดิมของระบบทั้งหมด ไม่มีตรรกะใหม่ */
  const add=document.createElement('div'); add.id='stkAddPane'; add.className='dgadd';
  add.innerHTML=`
   <div class="sc-edit"><h3>เพิ่มทีละรายการ</h3><p>กรอกรหัส ชื่อ หมวด ราคา 3 ระดับ Min/Max และตำแหน่งจัดเก็บ ของอะไหล่ 1 รายการ</p>
     <button type="button" class="btn pri" data-do="one">+ เพิ่มอะไหล่</button></div>
   <div class="sc-edit pc-export"><h3>นำเข้าหลายรายการจากไฟล์</h3><p>ดาวน์โหลดแบบฟอร์ม กรอกใน Excel แล้วบันทึกเป็น <b>CSV UTF-8 (Comma delimited)</b> ก่อนนำเข้า ไม่งั้นภาษาไทยจะเพี้ยน</p>
     <div class="acts"><button type="button" class="btn gh" data-do="form">⬇ ดาวน์โหลดแบบฟอร์ม</button><button type="button" class="btn gh" data-do="csv">⬆ นำเข้า CSV</button></div></div>
   <div><h3>รับเข้าจากใบซื้อสินค้า</h3><p>ซื้อของเข้าร้าน ให้บันทึกที่เมนู 06 · สินค้าใหม่จะถูกสร้างในทะเบียนและเข้าสต๊อกเมื่ออนุมัติใบรับ</p>
     <button type="button" class="btn gh" data-do="buy">ไปเมนู 06 ซื้อสินค้า</button></div>
   <div class="sc-edit"><h3>หมวดอะไหล่</h3><p>เพิ่มหรือลบหมวดที่ใช้ทั้งระบบ ก่อนเพิ่มสินค้าในหมวดใหม่</p>
     <button type="button" class="btn gh" data-do="cat">⚙ ตั้งค่าหมวดอะไหล่</button></div>`;
  add.addEventListener('click',e=>{const b=e.target.closest('[data-do]'); if(!b) return;
   ({one:()=>openStock(),form:()=>impStockForm(),csv:()=>impPick('stock'),cat:()=>openCatMgr(),buy:()=>go('buy')})[b.dataset.do]();});
  host.append(add);
  const gridPane=document.createElement('div');gridPane.id='stkGridPane';host.append(gridPane);   /* เนื้อหามาจากบล็อก GRID v1 */
  const sumRow=host.querySelector('#invSum')?.closest('#s-stock > *');
  /* แท็บ "รายการสินค้าและรายงาน" = กล่องทะเบียนเดิมทั้งกล่อง (ตัวกรอง + ผลการค้นหา + ตาราง) */
  const regPanel=document.getElementById('stockTbl')?.closest('#s-stock > *'); regPanel?.classList.add('dg-regpanel');
  const inReg=el=>el===regPanel||el.classList.contains('pkg-page-head');
  const T=make({host,key:'stk',def:'reg',level:2,tabs:[
   {id:'add',label:'+ เพิ่มสินค้า',short:'+ เพิ่ม',cls:'sc-edit',pick:el=>el===add},
   {id:'reg',label:'รายการสินค้าและรายงาน',short:'รายการ',pick:inReg},
   {id:'sum',label:'สรุปจำนวนและมูลค่า',short:'สรุป',cls:'sc-summary',pick:el=>el===sumRow||el.id==='catSumPanel'},
   {id:'grid',label:'แก้ไขแบบตาราง',short:'ตาราง',cls:'sc-edit',pick:el=>el===gridPane}
  ]});
  /* กดหมวดในตารางสรุป / กดจากหน้าแรก = กรองทะเบียน → พาไปแท็บรายการสินค้าและรายงานให้เห็นผลทันที */
  if(typeof setCat==='function'){const f=setCat; window.setCat=function(){const r=f.apply(this,arguments); window.DGTabs.jump=Date.now(); T.show('reg',true); return r;};}
  kwSearch(regPanel);
  /* สิทธิ์เปลี่ยน (สลับบัญชี) → ตรวจว่าแท็บปัจจุบันยังเห็นได้ */
  if(typeof applyPerms==='function'){const ap=applyPerms; applyPerms=window.applyPerms=function(){const r=ap.apply(this,arguments); setTimeout(T.paint,50); return r;};}
 }
 /* 07: ค้นหาสินค้าด้วย keyword — ย้ายช่องค้นหาเดิม (#stockSearchBottom) ไปมุมบนซ้ายของการ์ดตัวกรอง แล้วเพิ่ม dropdown แนะนำ
    ค้นจาก รหัสอู่ / OEM / ชื่อ / แบรนด์ (ชุดเดียวกับตาราง) · เลือกรายการ = ใส่รหัสลงช่องค้นหา ตารางเหลือสินค้านั้น · Enter = ค้นตามคำที่พิมพ์ */
 function kwSearch(regPanel){
  const inp=document.getElementById('stockSearchBottom'), top=regPanel&&regPanel.querySelector('.pkg-rh-top'); if(inp&&inp.dataset.dgkw) return;
  /* แก้ 2026-12-02: ระบบใหม่วาดหัวทะเบียน (.pkg-rh-top) หลังข้อมูลร้านมาจาก server — ยังไม่มีตอนบล็อกเริ่ม: รอจนมีแล้วจึงทำ */
  if(!inp||!top){ if(regPanel&&!regPanel.dataset.dgkwWait){ regPanel.dataset.dgkwWait='1';
    const mo=new MutationObserver(()=>{ if(document.getElementById('stockSearchBottom')&&regPanel.querySelector('.pkg-rh-top')){ mo.disconnect(); kwSearch(regPanel); } });
    mo.observe(regPanel,{childList:true,subtree:true}); } return; }
  inp.dataset.dgkw='1';
  const box=inp.closest('.pkg-rh-q')||inp.parentElement; box.classList.add('dg-kw');
  const place=()=>{ if(box.parentElement!==top) top.prepend(box); }; place();
  new MutationObserver(place).observe(regPanel,{childList:true,subtree:true});
  inp.placeholder='พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์'; inp.autocomplete='off';
  const dd=document.createElement('div'); dd.className='dg-kwdd'; dd.hidden=true; dd.setAttribute('role','listbox'); box.append(dd);
  const E=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const hl=(v,q)=>{v=String(v||'');const i=v.toLowerCase().indexOf(q);return i<0?E(v):E(v.slice(0,i))+'<mark>'+E(v.slice(i,i+q.length))+'</mark>'+E(v.slice(i+q.length));};
  let list=[],act=-1;
  const close=()=>{dd.hidden=true;act=-1;};
  function open(){
   const q=inp.value.toLowerCase().trim(); if(!q) return close();
   const low=v=>String(v||'').toLowerCase();
   list=(DB.stock||[]).map(it=>{const c=low(it.code),n=low(it.name);
     const r=c.startsWith(q)?0:c.includes(q)?1:n.startsWith(q)?2:n.includes(q)?3:(low(it.oem).includes(q)||low(it.brand).includes(q))?4:9;return{it,r};})
    .filter(x=>x.r<9).sort((a,b)=>a.r-b.r||String(a.it.code).localeCompare(String(b.it.code))).slice(0,50).map(x=>x.it);
   act=-1;
   dd.innerHTML=list.length?list.map((it,i)=>`<div role="option" data-i="${i}"><span class="c">${hl(it.code,q)}</span>
     <span class="n">${hl(it.name,q)}<small>${[it.oem&&'OEM '+hl(it.oem,q),it.brand&&hl(it.brand,q),E(it.cat||'อื่น ๆ')].filter(Boolean).join(' · ')}</small></span>
     <span class="q sc-qty">คงเหลือ <b>${typeof qf==='function'?qf(it.qty):E(it.qty)}</b> ${E(it.unit||'')}</span></div>`).join('')
    :'<p>ไม่พบสินค้าที่ตรงกับคำค้นนี้</p>';
   dd.hidden=false; dd.scrollTop=0;
  }
  function pick(i){const it=list[i]; if(!it) return; inp.value=it.code; close();
   inp.dispatchEvent(new Event('input',{bubbles:true})); if(typeof renderStock==='function') renderStock();
   const sum=regPanel.querySelector('.pkg-rh-sum'); if(sum){const t=sum.getBoundingClientRect().top; if(t>innerHeight-220) window.scrollBy({top:t-70,behavior:'smooth'});} }
  const mark=()=>{[...dd.children].forEach((d,i)=>d.classList.toggle('act',i===act)); const a=dd.children[act]; if(a&&a.scrollIntoView) a.scrollIntoView({block:'nearest'});};
  inp.addEventListener('input',e=>{ if(e.isTrusted) open(); });
  inp.addEventListener('focus',()=>{ if(inp.value.trim()) open(); });
  inp.addEventListener('keydown',e=>{
   if(dd.hidden||!list.length){ if(e.key==='ArrowDown'&&inp.value.trim()) open(); return; }
   if(e.key==='ArrowDown'){e.preventDefault();act=Math.min(act+1,list.length-1);mark();}
   else if(e.key==='ArrowUp'){e.preventDefault();act=Math.max(act-1,0);mark();}
   else if(e.key==='Enter'){ if(act>=0){e.preventDefault();e.stopPropagation();pick(act);} else close(); }
   else if(e.key==='Escape') close();
  },true);
  dd.addEventListener('mousedown',e=>e.preventDefault());   /* กดในรายการแล้วช่องค้นหาไม่เสียโฟกัส */
  dd.addEventListener('click',e=>{const d=e.target.closest('[data-i]'); if(d) pick(+d.dataset.i);});
  document.addEventListener('click',e=>{ if(!box.contains(e.target)) close(); });
 }

 /* ---------------- 03 ใบเสนอราคา / อนุมัติซ่อม ---------------- */
 function initQuote(){
  const host=document.getElementById('v-quote'); if(!host||document.getElementById('qAddPane')) return;
  const add=document.createElement('div'); add.id='qAddPane'; add.className='dgadd';
  add.innerHTML=`
   <div><h3>สร้างใบเสนอราคาใหม่</h3><p>เปิดใบเปล่า เลือกลูกค้าและรถ ใส่รายการอะไหล่และค่าแรง ใบใหม่เริ่มที่สถานะร่าง ยังไม่ตัดสต๊อก</p>
     <button type="button" class="btn pri" data-do="new">+ สร้างใบเสนอราคาใหม่</button></div>`;
  host.append(add);
  const T=make({host,key:'quote',def:'find',tabs:[
   {id:'add',label:'+ สร้างใบเสนอราคาใหม่',short:'+ สร้างใหม่',pick:el=>el===add},
   {id:'find',label:'ค้นหาข้อมูล',short:'ค้นหา'}
  ]});
  /* กดสร้าง → เปิดหน้าต่างใบเสนอราคาเดิมของระบบ และสลับไปแท็บค้นหาไว้ข้างหลัง ปิดหน้าต่างแล้วเห็นใบใหม่ในรายการทันที */
  add.addEventListener('click',e=>{const b=e.target.closest('[data-do]'); if(!b) return;
   if(b.dataset.do==='new'){newQuote(); T.show('find',true);} else openForms('quote');});
 }
 /* แก้ 2026-12-02: มือถือ — ระบบเดิมไม่ปิดแถบเมนูเมื่อกดหัวข้อที่มีเมนูย่อย (รอให้เลือกเมนูย่อยต่อ) แต่บล็อกนี้ซ่อนเมนูย่อย
    (เป็นแท็บบนหน้าแทน) แถบจึงค้างทับหน้า → กดหัวข้อที่มีเมนูย่อยแล้วปิดแถบทันที */
 function mobNavClose(){
  const tabs=document.getElementById('tabs'); if(!tabs||tabs.dataset.dgmob) return; tabs.dataset.dgmob='1';
  tabs.addEventListener('click',e=>{
   if(typeof isMobUI!=='function'||!isMobUI()) return;
   const b=e.target.closest('button.navparent'); if(!b) return;
   const item=b.closest('.navitem'); if(!item||!item.querySelector('.navchildren')) return;
   /* ปิดทันที (ไม่หน่วง 120 ms แบบหัวข้อเดี่ยวของระบบเดิม): ถ้าหน่วง แล้วผู้ใช้กด ☰ ระหว่างนั้น ☰ จะปิดแถบที่ยังเปิดอยู่
      แล้วตัวหน่วงปิดซ้ำ แถบหายทั้งที่ผู้ใช้ตั้งใจเปิด (เจอใน CI 2026-12-02, S494 มือถือ) */
   document.body.classList.remove('mnav');
  });
  /* แก้ 2026-12-02 (S494 มือถือ ล้มใน CI): ระบบเดิมปิดแถบ 120 ms หลังกดปุ่มเมนูย่อยใน #tabs ทุกครั้ง (03.js) แต่บล็อกนี้กดปุ่มเมนูย่อยเอง
     (แท็บบนหน้า และเมนูย่อยแรกตอนเปิดเมนู) ถ้ากด ☰ ภายใน 120 ms นั้น แถบเปิดแล้วถูกตัวหน่วงปิดทันที → แถบที่เพิ่งเปิดด้วย ☰
     และยังไม่มีการกดอะไรเลย ถูกปิดภายใน 300 ms = ตัวหน่วงค้าง ให้เปิดคืน (กดพื้นมืด / ☰ / เมนู ยังปิดได้ตามปกติ) */
  let openAt=0,touched=true;
  const burger=document.getElementById('mburger');
  if(burger)burger.addEventListener('click',()=>{if(document.body.classList.contains('mnav')){openAt=Date.now();touched=false;}});
  document.addEventListener('click',()=>{touched=true;},true);   /* ก่อนตัวของ ☰: กด ☰ ซ้ำเพื่อปิดยังปิดได้ */
  new MutationObserver(()=>{
   if(document.body.classList.contains('mnav')||touched)return;
   touched=true;if(Date.now()-openAt<300)document.body.classList.add('mnav');
  }).observe(document.body,{attributes:true,attributeFilter:['class']});
 }
 const boot=()=>{init();initQuote();navTabs();mobNavClose();};
 if(document.readyState==='complete') setTimeout(boot,0); else window.addEventListener('load',()=>setTimeout(boot,0));
})();
