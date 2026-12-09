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
    pick  = el => true ถ้าส่วนนี้อยู่ในแท็บนี้     cls = คลาสสิทธิ์เดิมของระบบ (เช่น sc-edit) ซ่อนแท็บตามสิทธิ์
    on / act — แท็บแบบ "ปุ่มคำสั่ง" (2026-12-04 · 02 ข้อมูลลูกค้า): กดแล้วเปิดหน้าต่างเดิมของระบบ ไม่สลับเนื้อหา ไม่มีสถานะเลือกค้าง
            เป็น <button> ธรรมดา (ไม่ใช่ role=tab) หน้าตาเดียวกับแท็บ
            on  = ข้อความ onclick ชุดเดียวกับปุ่มเดิมของระบบ (เช่น "openCust()") — ใส่เป็น onclick ของแท็บตรง ๆ
                  เพื่อให้กติกาสิทธิ์เดิมที่หาปุ่มจากข้อความ onclick (13.js: บัญชีที่ไม่มีสิทธิ์ "เพิ่ม" ไม่เห็นปุ่มสร้าง) ซ่อนแท็บนี้ให้เองเหมือนปุ่มเดิม
            act = fn(T) ทำเพิ่มหลัง on (เช่น สลับไปแท็บรายชื่อ) · T = ตัวควบคุมแท็บชุดนี้ (T.show ฯลฯ) */
 const made={};
 function make(o){
  const host=typeof o.host==='string'?document.querySelector(o.host):o.host; if(!host||made[o.key]) return made[o.key];
  const bar=document.createElement('div'); bar.className='dgtabs'+(o.level===2?' l2':''); bar.setAttribute('role','tablist');
  bar.innerHTML=o.tabs.map(t=>(t.act||t.on)
   ?`<button type="button" data-act="${t.id}" aria-haspopup="dialog"${t.on?` onclick="${t.on}"`:''} class="dgtab-act ${t.cls||''}"><span class="l">${t.label}</span><span class="s">${t.short||t.label}</span></button>`
   :`<button type="button" role="tab" data-tab="${t.id}" class="${t.cls||''}"><span class="l">${t.label}</span><span class="s">${t.short||t.label}</span></button>`).join('');
  host.prepend(bar);
  let cur=o.tabs[0].id;   /* เปิดหน้าเมนู = แท็บแรกเสมอ (ไม่จำแท็บล่าสุด) */
  const usable=id=>{const b=bar.querySelector(`[data-tab="${id}"]`);return b&&getComputedStyle(b).display!=='none'};
  const first=()=>(o.tabs.find(t=>usable(t.id))||o.tabs[0]).id;
  const tabsOf=el=>{const m=o.tabs.filter(t=>t.pick&&t.pick(el)).map(t=>t.id);return m.length?m:[o.def]};
  function paint(){
   if(!usable(cur)) cur=first();
   host.dataset.dgtab=cur;
   [...host.children].forEach(el=>{ if(el!==bar) el.classList.toggle('dgtab-off',!tabsOf(el).includes(cur)); });
   bar.querySelectorAll('button[data-tab]').forEach(b=>{const on=b.dataset.tab===cur;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
  }
  function show(id,keepScroll){
   if(!o.tabs.some(t=>t.id===id&&!t.act&&!t.on)) return; cur=id;
   paint();
   const on=bar.querySelector('button.on'); if(on&&on.scrollIntoView&&bar.scrollWidth>bar.clientWidth) on.scrollIntoView({block:'nearest',inline:'center'});
   if(!keepScroll){const top=host.getBoundingClientRect().top; if(top<0) window.scrollBy(0,top-8);}
  }
  bar.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]'); if(b) return show(b.dataset.tab);
   const a=e.target.closest('button[data-act]'),t=a&&o.tabs.find(x=>x.id===a.dataset.act); if(t&&t.act) try{t.act(made[o.key]);}catch(x){console.warn('dgtabs',o.key,t.id,x);} });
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
  /* แก้ 2026-12-03 (คำสั่งเจ้าของงาน): เปิดเมนู 07 = แท็บ "รายการสินค้าและรายงาน" ก่อน · "+ เพิ่มสินค้า" ย้ายไปเป็นแท็บที่ 2 (เนื้อหาและการทำงานเดิม)
     + แท็บใหม่ "รายการสินค้าค้างทำ" = รายการที่พิมพ์ในใบเสนอราคาแต่ยังไม่มีในทะเบียน และสินค้าที่ "รอเติมข้อมูล" (อ่านอย่างเดียว ไม่มีตรรกะสต๊อกใหม่) */
  const todo=document.createElement('div');todo.id='stkTodoPane';todo.className='panel dgtodo';host.append(todo);
  const T=make({host,key:'stk',def:'reg',level:2,tabs:[
   {id:'reg',label:'รายการสินค้าและรายงาน',short:'รายการ',pick:inReg},
   {id:'add',label:'+ เพิ่มสินค้า',short:'+ เพิ่ม',cls:'sc-edit',pick:el=>el===add},
   {id:'sum',label:'สรุปจำนวนและมูลค่า',short:'สรุป',cls:'sc-summary',pick:el=>el===sumRow||el.id==='catSumPanel'},
   {id:'grid',label:'แก้ไขแบบตาราง',short:'ตาราง',cls:'sc-edit',pick:el=>el===gridPane},
   {id:'todo',label:'รายการสินค้าค้างทำ <b class="dgtodo-n" hidden></b>',short:'ค้างทำ <b class="dgtodo-n" hidden></b>',pick:el=>el===todo}
  ]});
  todoPane(todo,T);
  /* กดหมวดในตารางสรุป / กดจากหน้าแรก = กรองทะเบียน → พาไปแท็บรายการสินค้าและรายงานให้เห็นผลทันที */
  if(typeof setCat==='function'){const f=setCat; window.setCat=function(){const r=f.apply(this,arguments); window.DGTabs.jump=Date.now(); T.show('reg',true); return r;};}
  kwSearch(regPanel);
  /* สิทธิ์เปลี่ยน (สลับบัญชี) → ตรวจว่าแท็บปัจจุบันยังเห็นได้ */
  if(typeof applyPerms==='function'){const ap=applyPerms; applyPerms=window.applyPerms=function(){const r=ap.apply(this,arguments); setTimeout(T.paint,50); return r;};}
 }
 /* 07 › รายการสินค้าค้างทำ (2026-12-03) — รวม 2 อย่างให้กลับมาแก้:
    ก) บรรทัดอะไหล่ในใบเสนอราคาที่พิมพ์เอง ยังไม่ผูกกับสินค้าในทะเบียน   ข) สินค้าที่ระบบสร้างจากเอกสารและยัง "รอเติมข้อมูล"
    อ่านจาก DB เท่านั้น · ปุ่มเรียกฟังก์ชันเดิม (openQuoteById / openStock) */
 function todoPane(pane,T){
  const E=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const F=(fn,v)=>{try{return fn(v);}catch(e){return E(v);}};
  function rows(){
   const out=[];if(typeof DB==='undefined'||!DB)return out;
   const linked=new Set((DB.stock||[]).filter(s=>s.dgLine).map(s=>s.dgLine));
   (DB.quotes||[]).forEach(q=>{if(q.cancelled)return;const c=typeof findCust==='function'?findCust(q.custId):null;
    (q.items||[]).forEach(it=>{if(!it||it.type!=='part'||it.stockId||!String(it.name||'').trim())return;if(it.dgId&&linked.has(it.dgId))return;
     out.push({k:'q',id:q.id,date:q.date,no:q.no,cust:c&&typeof custName==='function'?custName(c):'',code:it.code,name:it.name,qty:it.qty,unit:it.unit,price:it.price});});});
   /* ค) รอบ 10 (เจ้าของงานสั่ง 2026-12-04): สินค้าที่สต๊อกติดลบ (ตัดขายตอนของไม่พอ) — อยู่ในรายการจนกว่าจะรับสินค้าเข้าจนยอดไม่ติดลบ */
   const lastOut=id=>{const m=(DB.moves||[]);for(let i=m.length-1;i>=0;i--)if(m[i]&&m[i].stockId===id&&(m[i].type==='out'||(m[i].type!=='in'&&+m[i].qty<0)))return m[i].refNo||'';   /* new system 2026-12-09 (team check 3): an issue or a vendor claim is stored as out with a plus sign */return '';};
   (DB.stock||[]).forEach(s=>{const neg=(+s.qty||0)<0;if(s.dgPending||neg)out.push({k:'s',pend:!!s.dgPending,neg,id:s.id,date:String(s.lastMove||'').slice(0,10),no:s.dgFrom||(neg?lastOut(s.id):''),cust:'',code:s.code,name:s.name,qty:neg?s.qty:'',unit:s.unit,price:s.pa});});
   return out.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  }
  function render(){
   const r=rows();
   T.bar.querySelectorAll('.dgtodo-n').forEach(b=>{b.textContent=r.length;b.hidden=!r.length;});
   if(pane.classList.contains('dgtab-off'))return;
   const h=`<header><h2>รายการสินค้าค้างทำ</h2><span class="chip ${r.length?'a':'g'}">${r.length} รายการ</span></header>
    <p class="dgtodo-hint">รายการที่พิมพ์ลงในใบเสนอราคาแต่ยังไม่มีในทะเบียนสินค้า สินค้าใหม่ที่ยังรอเติมข้อมูล และสินค้าที่สต๊อกติดลบ (รอรับเข้าสินค้า) — กลับมาแก้ให้ครบได้จากหน้านี้</p>
    ${r.length?`<div class="scroll"><table class="tbl"><thead><tr><th>วันที่</th><th>เอกสาร</th><th>ลูกค้า</th><th>รหัส</th><th>รายการ</th><th class="num">จำนวน</th><th class="num">ราคา/หน่วย</th><th>สถานะ</th><th></th></tr></thead><tbody>${
     r.map(x=>`<tr><td>${E(F(thDate,x.date))}</td><td>${E(x.no||'-')}</td><td>${E(x.cust||'-')}</td><td>${E(x.code||'-')}</td><td><b>${E(x.name)}</b></td>
      <td class="num">${x.qty===''?'-':E(x.qty)} ${x.qty===''?'':E(x.unit||'')}</td><td class="num">${E(F(money,x.price))}</td>
      <td>${x.k==='q'?'<span class="chip r">ยังไม่มีในทะเบียนสินค้า</span>':(x.neg?'<span class="chip r">สต๊อกติดลบ · รอรับเข้าสินค้า</span> ':'')+(x.pend?'<span class="chip a">รอเติมข้อมูล</span>':'')}</td>
      <td><button type="button" class="btn gh" data-k="${x.k}" data-id="${E(x.id)}">${x.k==='q'?'เปิดเอกสาร':x.pend?'เติมข้อมูลสินค้า':'เปิดข้อมูลสินค้า'}</button></td></tr>`).join('')
    }</tbody></table></div>`:'<p class="dgtodo-empty">ไม่มีรายการสินค้าค้างทำ</p>'}`;
   if(h!==pane._h){pane._h=h;pane.innerHTML=h;}
  }
  pane.addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;
   if(b.dataset.k==='q'){if(typeof openQuoteById==='function')openQuoteById(b.dataset.id);}else if(typeof openStock==='function')openStock(b.dataset.id);});
  let t=0;const later=()=>{clearTimeout(t);t=setTimeout(()=>{try{render();}catch(e){console.warn('dgtodo',e);}},250);};
  document.addEventListener('click',later,true);document.addEventListener('keyup',e=>{if(e.key==='Enter')later();},true);
  later();setTimeout(later,1500);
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
     <button type="button" class="btn pri" data-do="new">+ สร้างใบเสนอราคาใหม่</button></div>
   <div><h3>ใบเสนอราคาขายสินค้า</h3><p>สำหรับขายสินค้าอย่างเดียว ไม่มีงานซ่อม — ใช้ใบเสนอราคาเดิมและเลขที่ชุดเดียวกัน แต่ไม่มีส่วนปัญหาที่ลูกค้าแจ้งและปัญหาที่อู่ตรวจพบ</p>
     <button type="button" class="btn pri" data-do="sale">+ สร้างใบเสนอราคาขายสินค้า</button></div>`;
  host.append(add);
  /* 2026-12-03: แท็บ "รอออกเอกสารถัดไป" — ใบที่อนุมัติแล้วแต่ยังไม่ได้ทำเอกสารขั้นต่อไป (คู่กับการ์ด "ทำเอกสารถัดไป" ในบล็อก NEXT v1) */
  const nx=document.createElement('div'); nx.id='qNextPane'; nx.className='panel dgtodo'; host.append(nx);
  /* 2026-12-04 รอบ 9 (เจ้าของงานสั่ง): แท็บ "รายงานเอกสารระบบขาย" ต่อจาก "รอออกเอกสารถัดไป" — กล่องเปล่า เนื้อหาวาดโดยบล็อก SALESREP v1 ใน 94-dg-ux.js */
  const rp=document.createElement('div'); rp.id='qSalesRep'; rp.className='panel dg-rep'; host.append(rp);
  const T=make({host,key:'quote',def:'find',tabs:[
   {id:'add',label:'+ สร้างใบเสนอราคาใหม่',short:'+ สร้างใหม่',pick:el=>el===add},
   {id:'find',label:'ค้นหาข้อมูล',short:'ค้นหา'},
   {id:'next',label:'รอออกเอกสารถัดไป <b class="dgtodo-n" hidden></b>',short:'รอทำต่อ <b class="dgtodo-n" hidden></b>',pick:el=>el===nx},
   {id:'rep',label:'รายงานเอกสารระบบขาย',short:'รายงานขาย',pick:el=>el===rp}
  ]});
  nextPane(nx,T);
  /* กดสร้าง → เปิดหน้าต่างใบเสนอราคาเดิมของระบบ และสลับไปแท็บค้นหาไว้ข้างหลัง ปิดหน้าต่างแล้วเห็นใบใหม่ในรายการทันที */
  add.addEventListener('click',e=>{const b=e.target.closest('[data-do]'); if(!b) return;
   if(b.dataset.do==='new'){newQuote(); T.show('find',true);}
   else if(b.dataset.do==='sale'){newQuote(); Q.dgSale=true; fillQuoteForm(); T.show('find',true);}
   else openForms('quote');});
  saleQuote();
 }
 /* 03 › รอออกเอกสารถัดไป (2026-12-03) — อ่านจาก DB เท่านั้น · ปุ่มเรียกฟังก์ชันเดิม billFromQuote / markPaid (ด่านตรวจและสิทธิ์เดิมทั้งหมด) */
 function nextPane(pane,T){
  const E=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const F=(fn,v)=>{try{return fn(v);}catch(e){return E(v);}};
  const cn=id=>{try{return custName(findCust(id))||'-';}catch(e){return '-';}};
  function rows(){
   const out=[]; if(typeof DB==='undefined'||!DB||typeof isApproved!=='function') return out;
   const billed=new Set((DB.receipts||[]).filter(r=>!r.cancelled&&r.quoteId).map(r=>r.quoteId));
   (Array.isArray(DB.stockCuts)?DB.stockCuts:[]).forEach(c=>{ if(c&&!c.cancelled&&!c.superseded&&c.quoteId) billed.add(c.quoteId); });   /* ใบตัดสต็อกขายสินค้า (4.4) ที่ออกจากใบเสนอราคา */
   (DB.quotes||[]).forEach(q=>{ if(!q.cancelled&&q.no&&isApproved(q)&&!billed.has(q.id)) { let tot=''; try{tot=quoteTotals(q).total;}catch(e){}
     out.push({k:'q',id:q.id,date:q.date,no:q.no,cust:cn(q.custId),tot}); } });
   (DB.receipts||[]).forEach(r=>{ if(!r.cancelled&&r.no&&isApproved(r)&&!r.paid) { let tot=''; try{tot=receiptTotals(r).net;}catch(e){}
     out.push({k:'r',id:r.id,date:r.date,no:r.no,cust:cn(r.custId),tot}); } });
   return out.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  }
  function render(){
   const r=rows();
   T.bar.querySelectorAll('.dgtodo-n').forEach(b=>{ b.textContent=r.length; b.hidden=!r.length; });
   if(pane.classList.contains('dgtab-off')) return;
   const h=`<header><h2>รอออกเอกสารถัดไป</h2><span class="chip ${r.length?'a':'g'}">${r.length} รายการ</span></header>
    <p class="dgtodo-hint">เอกสารที่อนุมัติแล้วแต่ยังไม่ได้ทำเอกสารขั้นต่อไป — กดปุ่มท้ายแถวเพื่อทำต่อด้วยข้อมูลเดิม</p>
    ${r.length?`<div class="scroll"><table class="tbl"><thead><tr><th>วันที่</th><th>เลขที่</th><th>ลูกค้า</th><th class="num">ยอดรวม</th><th>ขั้นต่อไป</th><th></th></tr></thead><tbody>${
     r.map(x=>`<tr><td>${E(F(thDate,x.date))}</td><td><b>${E(x.no)}</b></td><td>${E(x.cust)}</td><td class="num">${x.tot===''?'-':E(F(money,x.tot))}</td>
      <td><span class="chip a">${x.k==='q'?'รอออกใบส่งมอบ / ใบแจ้งหนี้':'รอรับชำระ / ออกใบเสร็จรับเงิน'}</span></td>
      <td><button type="button" class="btn pri" data-k="${x.k}" data-id="${E(x.id)}">${x.k==='q'?'ออกใบส่งมอบ / ใบแจ้งหนี้':'รับชำระ / ออกใบเสร็จรับเงิน'}</button></td></tr>`).join('')
    }</tbody></table></div>`:'<p class="dgtodo-empty">ไม่มีเอกสารที่รอทำต่อ</p>'}`;
   if(h!==pane._h){ pane._h=h; pane.innerHTML=h; }
  }
  pane.addEventListener('click',e=>{ const b=e.target.closest('button[data-k]'); if(!b) return;
   if(b.dataset.k==='q'){ if(typeof billFromQuote==='function') billFromQuote(b.dataset.id); } else if(typeof markPaid==='function') markPaid(b.dataset.id); });
  let t=0; const later=()=>{ clearTimeout(t); t=setTimeout(()=>{ try{render();}catch(e){console.warn('dgnext',e);} },250); };
  document.addEventListener('click',later,true); document.addEventListener('keyup',e=>{ if(e.key==='Enter') later(); },true);
  later(); setTimeout(later,1500);
 }
 /* 03 › ใบเสนอราคาขายสินค้า (2026-12-03 คำสั่งเจ้าของงาน: ใช้ระบบเดิม + เลขที่ชุดเดิม ตัดส่วนปัญหาที่ลูกค้าแจ้ง / ปัญหาที่อู่ตรวจพบ)
    ใบชนิดนี้ = ใบเสนอราคาเดิมที่มีธง dgSale บนเอกสาร · หน้าต่าง: ซ่อน 2 ส่วนแล้วเรียงเลขหัวข้อใหม่ · กระดาษ: ตัด 2 กล่องและเปลี่ยนหัวเรื่อง
    ไม่แตะการคำนวณ เลขที่ การอนุมัติ การตัดสต็อก */
 function saleQuote(){
  const m=document.getElementById('mQuoteEdit'); if(!m||typeof fillQuoteForm!=='function'||m.dataset.dgsale) return; m.dataset.dgsale='1';
  const secs=[...m.querySelectorAll('.msec')];
  secs.forEach(s=>{ if(s.querySelector('.qprob,#qFindTbl')) s.classList.add('dg-reponly'); });
  /* SALEQ v2 (2026-12-04 เจ้าของงานสั่ง): ใบเสนอราคาขายสินค้าไม่มีข้อมูลรถและคำว่าซ่อม
     ซ่อน: วันที่รับรถเข้า · รถที่รับซ่อม · เลขไมล์ · บรรทัดรายละเอียดรถ · ผู้ประเมินอาการซ่อม · ตำแหน่งผู้เสนอ/ผู้อนุมัติ (เหลือผู้ลงนาม 2 ช่อง)
     เปลี่ยนคำ: "ลูกค้า & รถ" → "ลูกค้า" · "รายการอะไหล่ & ค่าแรง" → "รายการสินค้า" · "ชื่อผู้เสนอซ่อม" → "ผู้เสนอราคา" · "ชื่อผู้อนุมัติซ่อม" → "ผู้อนุมัติซื้อ"
     ซ่อนด้วย CSS และสลับข้อความเท่านั้น — ช่องเดิม id เดิมยังอยู่ ใบซ่อมปกติเห็นทุกอย่างเหมือนเดิม · ไม่แตะข้อมูลที่บันทึก (รถคันแรกของลูกค้ายังถูกผูกตามระบบเดิม) */
  const lab=id=>{ const e=document.getElementById(id); return e?e.closest('label'):null; };
  ['qJobIn','qVeh','qMile','qTech','qByPos','qApPos'].forEach(id=>{ const l=lab(id); if(l) l.classList.add('dg-reponly'); });
  { const vi=document.getElementById('qVehInfo'); if(vi) vi.classList.add('dg-reponly'); }
  const swaps=[], sw=(el,rep,sale)=>{ if(el) swaps.push([el,rep,sale]); };
  { const s1=document.getElementById('qHeadGrid'), s4=document.getElementById('qItems');
    sw(s1&&s1.closest('.msec')&&s1.closest('.msec').querySelector('.msec-h b'),'ลูกค้า & รถ','ลูกค้า');
    sw(s4&&s4.closest('.msec')&&s4.closest('.msec').querySelector('.msec-h b'),'รายการอะไหล่ & ค่าแรง','รายการสินค้า');
    sw(lab('qByName')&&lab('qByName').querySelector('span'),'ชื่อผู้เสนอซ่อม','ผู้เสนอราคา');
    sw(lab('qApName')&&lab('qApName').querySelector('span'),'ชื่อผู้อนุมัติซ่อม','ผู้อนุมัติซื้อ'); }
  let was=null;
  const h2=m.querySelector('.panel>header h2'), h0=h2?h2.textContent:'';
  const paint=()=>{ const on=!!(typeof Q!=='undefined'&&Q&&Q.dgSale); m.classList.toggle('dg-saleq',on);
   if(on!==was){ if(on||was!==null) swaps.forEach(([el,rep,sale])=>{ el.textContent=on?sale:rep; }); was=on; }
   if(on){ const o=m.querySelector('#qByName option[value=""]'); if(o&&/ซ่อม/.test(o.textContent)) o.textContent='— เลือกผู้เสนอราคา —'; }   /* ระบบเดิมสร้างตัวเลือกใหม่ทุกครั้งที่เปิดใบ ใบซ่อมจึงได้ข้อความเดิมคืนเอง */
   if(h2&&(on||h2.textContent==='ใบเสนอราคา (ขายสินค้า)')) h2.textContent=on?'ใบเสนอราคา (ขายสินค้า)':h0;
   let k=0; secs.forEach(s=>{ const ne=s.querySelector('.msec-num'); if(!ne) return; if(!ne.dataset.n0) ne.dataset.n0=ne.textContent;
    if(!(on&&s.classList.contains('dg-reponly'))) k++; const want=on?String(k):ne.dataset.n0; if(ne.textContent!==want) ne.textContent=want; }); };
  const f=fillQuoteForm; fillQuoteForm=window.fillQuoteForm=function(){ const r=f.apply(this,arguments); try{paint();}catch(e){console.warn('dgsaleq',e);} return r; };
  if(typeof sheetQuote==='function'){ const sq=sheetQuote; sheetQuote=window.sheetQuote=function(q){
   const h=sq.apply(this,arguments); if(!q||!q.dgSale) return h;
   try{ const t=document.createElement('template'); t.innerHTML=h; const c=t.content;
    c.querySelectorAll('.box').forEach(b=>{ const l=b.querySelector('.lbl'); if(l&&/^ปัญหา/.test(l.textContent.trim())) b.remove(); });
    const tx=(sel,a,b)=>c.querySelectorAll(sel).forEach(e=>{ [...e.childNodes].forEach(nd=>{ if(nd.nodeType===3&&nd.nodeValue.includes(a)) nd.nodeValue=nd.nodeValue.replace(a,b); }); });
    tx('.dtitle','ใบเสนอราคา / ใบอนุมัติซ่อม','ใบเสนอราคา'); tx('.den','QUOTATION / REPAIR ORDER','QUOTATION');
    tx('th','รายการอะไหล่ / ค่าแรง เสนอซ่อม','รายการสินค้า'); tx('td','— ยังไม่มีรายการเสนอซ่อม —','— ยังไม่มีรายการ —');
    /* SALEQ v2: ไม่มีข้อมูลรถ / คำว่าซ่อม บนกระดาษ — ตัดช่อง "วันที่รับรถเข้า" "ทะเบียนรถ" · กล่อง "รายละเอียดรถ" (กล่องลูกค้ากว้างเต็มแถว)
       · หมายเหตุท้ายใบที่เป็นเงื่อนไขงานซ่อม (เจ้าของรถ / ผู้อนุมัติซ่อม / การเสนอซ่อม) · ผู้ลงนามเหลือ "ผู้เสนอราคา" กับ "ผู้อนุมัติซื้อ"
       (ตำแหน่งพิมพ์ต่อท้ายเฉพาะใบเก่าที่เคยกรอกไว้) */
    c.querySelectorAll('table.dfields tr').forEach(tr=>{ const th=tr.querySelector('th'); if(th&&/^(วันที่รับรถเข้า|ทะเบียนรถ)$/.test(th.textContent.trim())) tr.remove(); });
    c.querySelectorAll('td').forEach(td=>{ const l=td.firstElementChild; if(l&&l.classList.contains('lbl')&&l.textContent.trim()==='รายละเอียดรถ'){ const p=td.previousElementSibling; td.remove(); if(p) p.style.width=''; } });
    tx('td','ผู้นำมาซ่อม: ','ผู้ติดต่อ: ');
    c.querySelectorAll('.note').forEach(nt=>{ if(/เจ้าของรถ|เสนอซ่อม/.test(nt.textContent)) nt.remove(); });
    c.querySelectorAll('.sign .lbl').forEach(l=>{ const t=l.textContent.trim(), mm=/^(ผู้เสนอซ่อม|ผู้อนุมัติซ่อม)\s*·\s*(.*)$/.exec(t); if(!mm) return;
     const pos=mm[1]==='ผู้เสนอซ่อม'?q.byPos:q.apPos; l.textContent=(mm[1]==='ผู้เสนอซ่อม'?'ผู้เสนอราคา':'ผู้อนุมัติซื้อ')+(pos?' · '+pos:''); });
    return t.innerHTML; }catch(e){ console.warn('dgsaleq',e); return h; } }; }
  paint();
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
