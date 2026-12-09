/* บล็อกหน้าจอของทีม 2026-12-01 (ทดลอง) — ย้ายจากท้าย frontend/index.html (frontend/CHANGES.md 187)
 ===================================================================================================
     PAPER v1 — กรอกรายการสินค้าแบบพิมพ์บนกระดาษ A4 (03 ใบเสนอราคา · 04 ใบตัดสต็อกขายสินค้า) · 2026-12-01
     · ตารางรายการเดิมถูกจัดหน้าเป็นแผ่นกระดาษ ข้อมูลการขาย/ยอดรวม/ช่องค้นหาเดิมย้ายไปแถบขวา
     · บรรทัดว่างท้ายตาราง: พิมพ์แล้วมี dropdown สินค้าในสต๊อก หรือกด Tab/Enter เพื่อใช้เป็นรายการใหม่ที่ยังไม่มีในระบบ
     · รายการใหม่มีการ์ดถาม "บันทึกเข้าสต๊อก / ใช้เฉพาะใบนี้" (เก็บในบรรทัดเป็น dgSave)
     · สินค้าใหม่ถูกสร้างในทะเบียนตอนเอกสารถูกบันทึกจริงเท่านั้น (คงเหลือ 0 · ป้าย "รอเติมข้อมูล" = dgPending)
     ไม่แก้โค้ดเดิม — ลบบล็อกนี้ทั้งบล็อก = กลับเป็นหน้าเดิม
     =================================================================================================== 
*/
(()=>{
 const $id=id=>document.getElementById(id);
 const E=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const low=v=>String(v||'').toLowerCase();
 const PK=()=>window.PKG_PRODUCT_PICKER;
 const isFree=it=>it&&it.type==='part'&&!it.stockId;
 /* แก้ 2026-12-01: รายการใหม่ผูกกับสินค้าที่สร้างด้วย id ของบรรทัด (it.dgId ↔ สินค้า dgLine) ไม่ใช่ด้วยชื่อ
    ไม่เติม stockId/code ย้อนเข้าเอกสารที่บันทึกแล้ว · ใบขายตัดสต็อกรายการนี้ตามกติกาขายเกินของที่มี R9 (เจ้าของโปรเจกต์ 2026-12-02)
    โดยสร้างสินค้าและผูกกับบรรทัดของใบที่กำลังบันทึก ก่อนระบบคิดรายการตัดสต็อก (cutPrep ข้างล่าง) */
 const madeFor=it=>it&&it.dgId&&Array.isArray(DB.stock)?DB.stock.find(s=>s.dgLine===it.dgId):null;
 const mayAdd=()=>typeof can==='function'&&!!can('stock.edit');
 const noPrice=(key,s,d)=>(key==='quote'||key==='sale')&&s&&priceByTier(s,(d&&d.tier)||'B')<=0;
 const freeOf=(key,it)=>CF[key].free?CF[key].free(it):isFree(it);
 const CF={
  quote:{table:'qItems',modal:'mQuoteEdit',rail:'.pkg-entry3',title:'ใบเสนอราคา / ใบอนุมัติซ่อม',no:()=>(($id('qNo')||{}).textContent||'').replace(/^เลขที่\s*/,''),
   doc:()=>(typeof Q!=='undefined'?Q:null),render:()=>renderQItems(),blank:()=>blankQLine('part'),nameSel:'.qname',qtySel:'.qqty',priceSel:'.qprice',nameCol:3,cols:9,labor:true,
   locked(){const d=this.doc();return !d||!!d.cancelled||(typeof pkgQLock==='function'&&!!pkgQLock(d))||!can('doc.docQuote');}},
  sale:{table:'saItems',modal:'mSale',rail:'.pkg-sa-3',title:'ใบตัดสต็อกขายสินค้า',no:()=>($id('saNo')||{}).value||'',
   doc:()=>{const c=PK()&&PK().configs.sale;return c?c.get():null;},render:()=>pkgSaleRender(),
   blank:()=>({type:'part',stockId:'',code:'',oem:'',name:'',unit:'',qty:1,price:0,warr:''}),nameSel:'.dg-name',qtySel:'.saQty',priceSel:'.saPrice',nameCol:2,cols:9,labor:false,
   locked(){const c=PK()&&PK().configs.sale,d=c&&c.get();return !d||(c.locked&&c.locked())||!can(c.permission);}},
  /* 06 ใบรับสินค้า / บันทึกซื้อสินค้า — บรรทัดที่ยังไม่ผูกทะเบียน = สินค้าใหม่ (ระบบเดิมสร้างให้ตอนอนุมัติ · ที่นี่กดสร้างทันทีได้) */
  gr:{table:'grItems',modal:'mGREdit',title:'ใบรับสินค้า / บันทึกซื้อสินค้า',no:()=>(($id('grNo')||{}).textContent||'').replace(/^เลขที่\s*/,''),
   doc:()=>(typeof G!=='undefined'?G:null),render:()=>renderGRItems(),blank:()=>blankGRLine(),nameSel:'.gname',qtySel:'.gqty',nameCol:4,cols:9,labor:false,
   free:it=>!!it&&!it.stockId,add:s=>grAddStock(s),priceOf:s=>s.cost,priceCls:'sc-cost',find:()=>openGrFind(),
   line:(s,old)=>Object.assign({},old,{stockId:s.id,code:s.code,oem:s.oem||'',name:s.name,cat:s.cat||'อื่น ๆ',cost:Number(old.cost)||Number(s.cost)||0}),
   locked(){const d=this.doc();return !d||!!d.posted||!!d.cancelled;}}
 };

 /* ---------- dropdown ค้นหาสินค้า (ใช้ร่วมกันทุกช่อง) ---------- */
 const dd=document.createElement('div');dd.className='dg-acdd';dd.hidden=true;dd.setAttribute('role','listbox');
 let AC=null;   /* {inp,key,row(-1 = บรรทัดว่างท้ายตาราง),list,act} */
 const acClose=()=>{dd.hidden=true;AC=null;};
 function acOpen(inp,key,row){
  const cf=CF[key],d=cf.doc(),q=inp.value.trim().toLowerCase();if(!q||!d||cf.locked())return acClose();
  const tk=q.split(/\s+/),tier=d.tier||'B';
  const list=(DB.stock||[]).filter(s=>{const h=low([s.code,s.name,s.oem,s.brand,s.barcode].join(' '));return tk.every(t=>h.includes(t));})
   .map(s=>{const c=low(s.code),n=low(s.name);return{s,r:c===q?0:c.startsWith(q)?1:n.startsWith(q)?2:3};}).sort((a,b)=>a.r-b.r||String(a.s.code).localeCompare(String(b.s.code))).slice(0,50).map(x=>x.s);
  /* new system 2026-12-09 (team check 7): a parts kit typed by name in the add row is added as a kit (12.js), not a new item */
  const KS=window.PKG_KIT_SALES,kits=row<0&&KS&&KS.has&&KS.has(key)?KS.search(key,inp.value):[];
  AC={inp,key,row,list,kits,act:-1};
  dd.innerHTML=list.map((s,i)=>`<div role="option" data-i="${i}"><span class="c">${E(s.code)}</span><span class="n">${E(s.name)}<small>${[s.oem&&'OEM '+E(s.oem),s.brand&&E(s.brand),E(s.cat||'อื่น ๆ')].filter(Boolean).join(' · ')}</small></span>
    <span class="q"><b class="${cf.priceCls||''}">${typeof money==='function'?money(cf.priceOf?cf.priceOf(s):priceByTier(s,tier)):''}</b>คงเหลือ ${typeof qf==='function'?qf(s.qty):E(s.qty)} ${E(s.unit||'')}</span></div>`).join('')
   +kits.map((k,i)=>`<div role="option" class="kit" data-k="${i}"><span class="c"><span class="chip a">ชุดอะไหล่</span></span><span class="n">${KS.label(k)}</span></div>`).join('')
   +`<div class="new" data-new="1"><span class="n">+ ใช้ “${E(inp.value.trim())}” เป็นรายการใหม่ <span style="color:#5b6873">(ยังไม่มีในระบบ)</span></span></div>`;
  const r=inp.getBoundingClientRect(),w=Math.min(Math.max(r.width,460),innerWidth-16),h=Math.min(282,(list.length+kits.length)*56+50);
  dd.style.width=w+'px';dd.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
  dd.style.top=(r.bottom+4+h>innerHeight&&r.top-h-4>0?r.top-h-4:r.bottom+4)+'px';dd.hidden=false;dd.scrollTop=0;
 }
 const acMark=()=>{[...dd.children].forEach((x,i)=>x.classList.toggle('act',i===AC.act));const a=dd.children[AC.act];if(a)a.scrollIntoView({block:'nearest'});};
 /* แก้ 2026-12-08 (S624, S526 ล้มเป็นครั้งคราวบน CI): โฟกัสช่องจำนวน/ราคา 40 ms หลังเลือกสินค้า — ถ้าระหว่างนั้นผู้ใช้กด/พิมพ์ต่อแล้ว
    (รวมย้ายโฟกัสไปช่องอื่น · เครื่องช้า ตัวตั้งเวลามาช้า) ไม่ย้ายโฟกัส · เดิมตัวเลขที่พิมพ์ในช่องราคาไปลงช่องจำนวน (ราคา 1,000,000 กลายเป็น 1,000,000 ชิ้น)
    และชื่อรายการใหม่ที่พิมพ์ต่อในช่องเพิ่มรายการหาย · ลบ touched = กลับแบบเดิม */
 function focusRow(key,i,sel){let touched=false;const mark=()=>{touched=true;},ev=['pointerdown','keydown','input','focusin'];ev.forEach(t=>document.addEventListener(t,mark,true));
  setTimeout(()=>{ev.forEach(t=>document.removeEventListener(t,mark,true));if(touched)return;
   const t=$id(CF[key].table),tr=t&&t.tBodies[0].rows[i],el=tr&&tr.querySelector(sel);if(el){el.focus();if(el.select)el.select();}},40);}
 function pickStock(key,row,s,quiet){
  const cf=CF[key],d=cf.doc();acClose();if(!d||cf.locked())return;
  if(row<0&&cf.add){cf.add(s);return;}
  const np=noPrice(key,s,d),sel=np&&cf.priceSel?cf.priceSel:cf.qtySel;
  if(row<0){ if(!PK().choose(key,s.id))return; let i=-1;d.items.forEach((x,k)=>{if(x.stockId===s.id)i=k;});if(!quiet)focusRow(key,i,sel); }
  else{const old=d.items[row]||{},ln=cf.line?cf.line(s,old):PK().configs[key].line(s);ln.qty=Number(old.qty)||1;d.items[row]=ln;cf.render();focusRow(key,row,sel);}
  /* แก้ 2026-12-01: สินค้าที่ยังไม่มีราคาขาย (เช่น สร้างจากใบรับสินค้า) เตือนและพาไปช่องราคา */
  if(np)setTimeout(()=>toast('สินค้า '+s.code+' ยังไม่มีราคาขาย — กรอกราคาในบรรทัดนี้ หรือเติมราคาขายในทะเบียนอะไหล่'),60);
 }
 function pickKit(kit){const a=AC;if(!a||!kit)return;const inp=a.inp;acClose();if(PKG_KIT_SALES.add(a.key,kit.id))inp.value='';}
 function commitNew(key,inp,focus){
  const cf=CF[key],d=cf.doc(),name=inp.value.trim();acClose();if(!name||!d||cf.locked())return;
  inp.value='';const it=cf.blank();it.name=name;if(key!=='gr')it.dgId=uid();d.items.push(it);cf.render();
  if(focus)focusRow(key,d.items.length-1,cf.qtySel);
 }
 /* EXACTCODE v1 (รอบ 29 · 2026-12-05 พบตอนตรวจปุ่ม Enter): พิมพ์รหัสสินค้าที่มีในทะเบียนครบทั้งรหัส แล้วกด Enter / Tab / คลิกออก โดยไม่ได้เลือกจากรายการ
    เดิม = กลายเป็นบรรทัด "ยังไม่มีในสต๊อก" ทั้งที่สินค้ามีอยู่ (เครื่องยิงบาร์โค้ดก็พิมพ์รหัสแล้วกด Enter แบบนี้) → ตอนนี้ = ดึงสินค้ารหัสนั้นเข้าบรรทัด
    ตรงเฉพาะรหัสเต็ม (ไม่สนตัวพิมพ์เล็ก-ใหญ่) และต้องมีรหัสนั้นรายการเดียว · อย่างอื่นเหมือนเดิม · ลบท่อนนี้ + ที่เรียก exactCode 2 จุด = กลับแบบเดิม */
 const exactCode=inp=>{const q=low(inp.value.trim());if(!q)return null;if(window.DG_BARCODE){const r=DG_BARCODE.find(q);inp._dgBy=r?r.by:'';return r?r.s:null;}const m=(DB.stock||[]).filter(s=>low(s.code)===q);return m.length===1?m[0]:null;};
 /* BARCODE v1 (รอบ 31 · เจ้าของงานสั่ง 2026-12-05): ยิงบาร์โค้ดในช่องเพิ่มรายการ = เพิ่มสินค้า · ยิงซ้ำตัวเดิม = จำนวน +1 · เคอร์เซอร์อยู่ช่องเดิมรอยิงตัวถัดไป
    นับเป็นการยิง: ค่าที่ตรงช่อง "บาร์โค้ด" ของสินค้า หรือพิมพ์เร็วระดับเครื่องยิง (เฉลี่ย < 40 ms ต่อตัวอักษร) · พิมพ์รหัสด้วยมือ = เหมือนรอบ 29 (ไปช่องจำนวน) */
 const isScan=inp=>{const k=inp._dgKeys||[];return inp._dgBy==='barcode'||(k.length>=4&&(k[k.length-1]-k[0])/(k.length-1)<40);};
 function scanPick(key,s){
  const cf=CF[key],d=cf.doc();acClose();if(!d||cf.locked())return;
  const i=d.items.findIndex(x=>x&&x.stockId===s.id&&x.type!=='labor');let msg;
  if(i>=0){d.items[i].qty=(Number(d.items[i].qty)||0)+1;cf.render();msg=s.code+' มีในใบแล้ว — เพิ่มจำนวนเป็น '+d.items[i].qty;}
  else{ if(cf.add)cf.add(s);else if(!PK().choose(key,s.id))return; msg='เพิ่ม '+s.code+' · '+s.name+(noPrice(key,s,d)?' — ยังไม่มีราคาขาย กรอกราคาในบรรทัดนี้':''); }
  if(typeof toast==='function')setTimeout(()=>toast(msg),70);
  [60,200].forEach(ms=>setTimeout(()=>{const t=$id(cf.table),g=t&&t.querySelector('.dg-ghost input');if(g){g.value='';g._dgKeys=[];g.focus();}},ms));
 }
 function bindAC(inp,key,row){
  if(inp.dataset.dgac)return;inp.dataset.dgac='1';inp.autocomplete='off';inp.removeAttribute('list');
  inp.addEventListener('input',()=>acOpen(inp,key,row));
  inp.addEventListener('keydown',e=>{if(e.key&&e.key.length===1){if(!inp.value)inp._dgKeys=[];(inp._dgKeys=inp._dgKeys||[]).push(performance.now());}});
  inp.addEventListener('keydown',e=>{
   const open=AC&&AC.inp===inp&&!dd.hidden;
   if(open&&e.key==='ArrowDown'){e.preventDefault();AC.act=Math.min(AC.act+1,dd.children.length-1);acMark();}
   else if(open&&e.key==='ArrowUp'){e.preventDefault();AC.act=Math.max(AC.act-1,0);acMark();}
   else if(e.key==='Escape'){acClose();}
   else if(e.key==='Enter'||e.key==='Tab'){
    if(open&&AC.act>=0&&AC.act<AC.list.length){e.preventDefault();e.stopPropagation();pickStock(key,row,AC.list[AC.act]);}
    else if(open&&AC.act>=AC.list.length&&AC.act<AC.list.length+AC.kits.length){e.preventDefault();e.stopPropagation();pickKit(AC.kits[AC.act-AC.list.length]);}
    else if(open&&row<0&&!e.shiftKey&&!exactCode(inp)&&AC.kits.length===1&&low(AC.kits[0].name)===low(inp.value.trim())){e.preventDefault();e.stopPropagation();pickKit(AC.kits[0]);}   /* the kit's whole name, as a whole code picks the item */
    else if(row<0&&inp.value.trim()&&!e.shiftKey){e.preventDefault();e.stopPropagation();const x=exactCode(inp);if(x){if(isScan(inp)){inp.value='';scanPick(key,x);}else pickStock(key,row,x);}else if(isScan(inp)){const v=inp.value.trim();inp.value='';acClose();if(typeof toast==='function')toast('ไม่พบสินค้าที่มีบาร์โค้ดหรือรหัส "'+v+'" — กรอกช่องบาร์โค้ดในฟอร์มสินค้าก่อน หรือพิมพ์ชื่อสินค้าเอง');}else commitNew(key,inp,true);inp._dgKeys=[];}
    else acClose();
   }
  },true);
  inp.addEventListener('blur',()=>setTimeout(()=>{ if(AC&&AC.inp===inp)acClose(); if(row<0&&inp.isConnected&&inp.value.trim()){const x=exactCode(inp);if(x){inp.value='';pickStock(key,row,x,true);}else commitNew(key,inp,false);} },160));
 }
 /* SCANGUARD v1 (2026-12-07 · docs/TEAM-RETURN-2026-12-06.md ก21 / บั๊ก 11): ยิงบาร์โค้ดขณะเคอร์เซอร์ไม่ได้อยู่ที่ช่องเพิ่มรายการ
    เดิม = ตัวเลขของบาร์โค้ดลงช่องที่เคอร์เซอร์อยู่ (จำนวน / ราคา) และ Enter ท้ายบาร์โค้ดพาไปช่องถัดไปจนถึงปุ่มบันทึก หรือกดปุ่มที่โฟกัสอยู่
    ตอนนี้ = การยิง (ตั้งแต่ 4 ตัวอักษร เฉลี่ย < 40 ms ต่อตัว แล้ว Enter — เกณฑ์เดียวกับ isScan) ไม่เปลี่ยนค่าช่องที่เคอร์เซอร์อยู่และไม่กดปุ่มใด:
    · หน้าต่างใบเสนอราคา / ใบตัดสต็อกขาย / ใบรับสินค้า เปิดอยู่: ช่องที่ถูกพิมพ์ทับกลับเป็นค่าก่อนยิง แล้วเพิ่มบรรทัด / จำนวน +1 เหมือนยิงในช่องเพิ่มรายการ
    · ที่อื่น: ช่องตัวเลข / รายการเลือก กลับเป็นค่าก่อนยิง, ปุ่มไม่ถูกกด · ช่องข้อความ (ช่องค้นหา ช่องบาร์โค้ด รหัสสินค้า) รับค่าที่ยิงตามเดิม
    · Enter ที่ตามมาภายใน 250 ms หลังการยิง (เครื่องยิงที่ส่ง Enter ซ้ำ) ถูกทิ้ง
    ฟังที่ window ก่อนตัวรับอื่นทุกตัว · ลบท่อนนี้ = กลับเป็นแบบเดิม */
 (()=>{
  let buf=[],times=[],el=null,v0=null,lastScan=0;
  const reset=()=>{buf=[];times=[];el=null;v0=null;};
  const hasVal=x=>!!x&&/^(INPUT|TEXTAREA|SELECT)$/.test(x.tagName)&&!/^(checkbox|radio|file|button|submit)$/.test(x.type||'');
  const texty=x=>!!x&&((x.tagName==='INPUT'&&/^(text|search|tel|password|email|url|)$/.test(x.getAttribute('type')||'')&&!/numeric|decimal/.test(x.inputMode||''))||x.tagName==='TEXTAREA'||x.isContentEditable);
  const docKey=t=>{const top=[...document.querySelectorAll('.modal.on')].pop();if(!top)return null;
   const key=Object.keys(CF).find(k=>CF[k].modal===top.id);if(!key)return null;
   return (!t||t===document.body||top.contains(t))?key:null;};
  const putBack=()=>{if(!el||v0==null||!el.isConnected||el.value===v0)return;el.value=v0;
   el.dispatchEvent(new Event('input',{bubbles:true}));if(el.isConnected)el.dispatchEvent(new Event('change',{bubbles:true}));};
  window.addEventListener('keydown',e=>{
   if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return reset();
   const now=e.timeStamp,t=e.target;                              /* เวลาที่ปุ่มถูกกดจริง (ไม่รวมเวลาที่หน้าจอใช้คำนวณระหว่างตัวอักษร) */
   if(e.key&&e.key.length===1){
    if(e.repeat)return reset();                                     /* กดค้าง ไม่ใช่การยิง */
    if(!buf.length||now-times[times.length-1]>80||t!==el){reset();el=t;v0=hasVal(t)?t.value:null;}
    buf.push(e.key);times.push(now);return;
   }
   if(e.key!=='Enter'){if(e.key!=='Shift')reset();return;}
   const n=buf.length,scan=n>=4&&t===el&&(times[n-1]-times[0])/(n-1)<40&&now-times[n-1]<80;
   if(!scan){reset();if(now-lastScan<250){e.preventDefault();e.stopImmediatePropagation();}return;}
   const code=buf.join('').trim(),key=docKey(t);
   if(!key&&texty(t))return reset();                               /* ช่องข้อความนอกหน้าต่างเอกสาร: รับค่าที่ยิง */
   lastScan=now;
   if(t&&t.closest&&t.closest('.dg-ghost'))return reset();        /* ช่องเพิ่มรายการ: ท่อน BARCODE v1 ทำต่อ */
   e.preventDefault();e.stopImmediatePropagation();putBack();reset();
   if(!key)return;
   const r=window.DG_BARCODE?DG_BARCODE.find(code):null;
   if(r)scanPick(key,r.s);
   else if(typeof toast==='function')toast('ไม่พบสินค้าที่มีบาร์โค้ดหรือรหัส "'+code+'" — กรอกช่องบาร์โค้ดในฟอร์มสินค้าก่อน หรือพิมพ์ชื่อสินค้าเอง');
  },true);
 })();
 dd.addEventListener('mousedown',e=>e.preventDefault());
 dd.addEventListener('click',e=>{ if(!AC)return;const a=AC,o=e.target.closest('[data-i]');
  if(o)return pickStock(a.key,a.row,a.list[+o.dataset.i]);
  const k=e.target.closest('[data-k]');if(k)return pickKit(a.kits[+k.dataset.k]);
  if(e.target.closest('[data-new]')){ if(a.row<0)commitNew(a.key,a.inp,true); else acClose(); }});
 window.addEventListener('resize',acClose);

 /* ---------- การ์ดเล็ก / ป้าย ของรายการใหม่ ---------- */
 function createNow(key,it){
  const cf=CF[key];if(!it||it.stockId||cf.locked())return;
  if(!can('stock.edit'))return toast('บัญชีนี้ไม่มีสิทธิเพิ่มสินค้าใหม่');
  const name=String(it.name||'').trim();if(!name)return toast('พิมพ์ชื่อสินค้าก่อน');
  const s={id:uid(),code:newCode(it.code),oem:it.oem||'',name,cat:it.cat||'อื่น ๆ',brand:'',unit:it.unit||'ชิ้น',cost:Number(it.cost)||0,pa:0,pb:0,pc:0,
   qty:0,min:0,max:0,stale:0,lastMove:iso(),warr:'',warrNote:'',zone:'',shelf:'',loc:'',dgPending:true,dgFrom:cf.title};
  try{stampRec(s,null);}catch(e){} DB.stock.push(s);
  try{logAudit('stock',{id:s.id,no:s.code},'save','เพิ่มสินค้าใหม่จาก'+cf.title+' · '+s.name+' · รอเติมข้อมูล');}catch(e){}
  it.stockId=s.id;it.code=s.code;save();try{if(typeof renderStock==='function')renderStock();}catch(e){}
  cf.render();toast('สร้างสินค้า '+s.code+' · '+s.name+' ในทะเบียนอะไหล่แล้ว — คงเหลือ 0 · ติดป้าย “รอเติมข้อมูล”');
 }
 function newBox(cell,it,lock,key){
  const cf0=()=>CF[key];
  let b=cell.querySelector(':scope > .dg-new');
  if(!freeOf(key,it)||!String(it.name||'').trim()){ if(b)b.remove(); return; }
  if(!b){b=document.createElement('div');cell.append(b);
   b.addEventListener('click',e=>{const a=e.target.closest('[data-dg]');if(!a||!b._it)return;const v=a.dataset.dg;if(v==='now')return createNow(key,b._it);if(cf0().locked())return;
    if(v==='chg')delete b._it.dgSave;else if(v==='stock'&&!mayAdd())return;else{b._it.dgSave=v;if(v==='stock'&&!b._it.dgId)b._it.dgId=uid();}newBox(cell,b._it,false,key);});}
  b._it=it;
  if(key==='gr'){ if(lock){b.className='dg-new';b.innerHTML='<span class="dg-chip s">สินค้าใหม่ · ยังไม่มีในทะเบียน</span>';}
   else{b.className='dg-new card';b.title='สร้างด้วยชื่อ รหัส OEM และราคาทุนที่กรอกในบรรทัดนี้ · คงเหลือ 0 จนกว่าจะอนุมัติรับเข้า · เติมหมวด ราคาขาย Min/Max ทีหลังได้';
    b.innerHTML='<b>สินค้าใหม่ — ยังไม่มีในทะเบียนอะไหล่</b><div class="acts"><button type="button" class="y" data-dg="now">สร้างในทะเบียนทันที</button></div><p>ไม่กดก็ได้ · ระบบสร้างให้เองเมื่ออนุมัติรับเข้า</p>';}
   return; }
  const made=madeFor(it);
  if(made){b.className='dg-new';b.innerHTML=`<span class="dg-chip s">เข้าสต๊อกแล้ว · ${E(made.code)}</span>`;return;}
  /* แก้ 2026-12-01 (S905): บัญชีที่ไม่มีสิทธิ์เพิ่มสินค้า (stock.edit) ไม่มีปุ่ม "บันทึกเข้าสต๊อก" รายการใหม่ใช้เฉพาะใบนี้ */
  if(!lock&&it.dgSave!=='once'&&!mayAdd())it.dgSave='once';
  if(!it.dgSave&&!lock){b.className='dg-new card';b.title='ข้อมูลไม่ครบก็บันทึกได้ — ระบบสร้างรหัสให้ ตั้งคงเหลือเป็น 0 และติดป้าย “รอเติมข้อมูล” · สินค้าจะถูกสร้างเมื่อบันทึกเอกสารนี้';
    b.innerHTML=`<b>ยังไม่มีในสต๊อก — บันทึกเข้าสต๊อกด้วยไหม?</b>
    <div class="acts"><button type="button" class="y" data-dg="stock">บันทึกเข้าสต๊อก</button><button type="button" data-dg="once">${key==='quote'?'บันทึกในใบเสนอราคา':'เฉพาะใบนี้'}</button></div>
    <p>ข้อมูลไม่ครบก็บันทึกได้ · คงเหลือเริ่มที่ 0</p>`;}
  else{b.className='dg-new';b.innerHTML=(it.dgSave==='stock'?'<span class="dg-chip s">รายการใหม่ · จะบันทึกเข้าสต๊อกเมื่อบันทึกเอกสาร</span>':'<span class="dg-chip">รายการใหม่ · ใช้เฉพาะใบนี้ ไม่เข้าสต๊อก</span>')
    +(lock||!mayAdd()?'':'<button type="button" class="chg" data-dg="chg">เปลี่ยน</button>');}
 }

 /* ป้าย "เข้าสต๊อกแล้ว · รหัส" ของบรรทัดที่ผูกกับสินค้าที่สร้างจากบรรทัดนั้น (stockId ตรงกับสินค้าที่ dgLine = id ของบรรทัด) */
 const keptOf=it=>{const m=it&&it.dgSave==='stock'&&it.stockId?madeFor(it):null;return m&&m.id===it.stockId?m:null;};
 function keptChip(cell,it){
  const m=keptOf(it);let c=cell.querySelector(':scope > .dg-kept');
  if(!m){if(c)c.remove();return;}
  if(!c){c=document.createElement('div');c.className='dg-new dg-kept';cell.append(c);}
  const h=`<span class="dg-chip s">เข้าสต๊อกแล้ว · ${E(m.code)}</span>`;if(c.innerHTML!==h)c.innerHTML=h;
 }
 function savedChips(tb,cf){
  const W=window.PKG_STOCK_CUT&&PKG_STOCK_CUT.state,doc=W&&W.cur;if(!doc||!Array.isArray(doc.items))return;
  const kept=doc.items.map(keptOf).filter(Boolean);if(!kept.length)return;
  [...tb.rows].forEach(tr=>{const code=tr.cells[1]&&tr.cells[1].textContent.trim(),cell=tr.cells[cf.nameCol];if(!cell||!code)return;
   const it=doc.items.find(x=>keptOf(x)&&x.code===code);if(it)keptChip(cell,it);});
 }

 /* ---------- จัดหน้าเป็นกระดาษ + ตกแต่งทุกครั้งที่ตารางถูกวาดใหม่ ---------- */
 function setup(key){
  const cf=CF[key],table=$id(cf.table),modal=$id(cf.modal);if(!table||!modal||table.classList.contains('dg-tbl'))return;
  const tb=table.tBodies[0];let paper=table.closest('.pkg-product-selected');
  if(!paper){const sc=table.parentElement;paper=document.createElement('div');sc.before(paper);paper.append(sc);}
  table.classList.add('dg-tbl');paper.classList.add('dg-paper');
  const head=document.createElement('div');head.className='dg-phead';paper.prepend(head);
  const foot=document.createElement('div');foot.className='dg-pfoot';
  /* ตัดของซ้ำ (2026-12-01): ปุ่ม "+ บรรทัดสินค้า" และข้อความแนะนำ — บรรทัดว่างท้ายตารางทำหน้าที่นี้อยู่แล้ว */
  foot.innerHTML=`${cf.labor?'<button type="button" class="btn gh" data-f="labor">+ ค่าแรง / ค่าบริการ</button>':''}<button type="button" class="btn gh" data-f="find">ค้นหาสินค้าละเอียด</button>`;
  paper.append(foot);
  foot.addEventListener('click',e=>{const f=e.target.closest('[data-f]')?.dataset.f;if(!f||cf.locked())return;
   if(f==='line'){const g=tb.querySelector('.dg-ghost input');if(g)g.focus();}
   if(f==='labor'){addQLine('labor');focusRow(key,cf.doc().items.length-1,cf.nameSel);}
   if(f==='find'){cf.find?cf.find():PK().open(key);}});
  /* โต๊ะ: กระดาษซ้าย · แถบข้อมูลเดิมขวา */
  if(key==='gr'){   /* ช่องค้นหาเดิม + ปุ่ม "+ สินค้าใหม่" ซ้ำกับบรรทัดว่างบนกระดาษ → ซ่อน · แถวปุ่มติ๊ก/ปรับต้นทุนย้ายเข้ากระดาษ */
   const kw=$id('grKw'),r1=kw&&kw.closest('.row');if(r1){r1.classList.add('dg-hide');const r0=r1.previousElementSibling;if(r0&&r0.classList.contains('row'))r0.classList.add('dg-hide');}
   const ab=modal.querySelector('button[onclick="addGRLine()"]');if(ab){ab.classList.add('dg-hide');const tr=ab.closest('.row');if(tr){tr.classList.add('dg-ticks');foot.before(tr);}}
   /* ตัดของซ้ำ: ติ๊กทั้งหมด / ล้างที่ติ๊ก = ช่องติ๊กที่หัวตาราง */
   modal.querySelectorAll('button[onclick="grTickAll(true)"],button[onclick="grTickAll(false)"]').forEach(b=>b.classList.add('dg-hide'));
   const g1=$id('grDisc')&&$id('grDisc').closest('.grid'),tot=g1&&g1.parentElement&&g1.parentElement.closest('.grid');if(tot)tot.classList.add('dg-grtot');}
  const rail=key==='gr'?modal.querySelector('.dg-grtot'):modal.querySelector(cf.rail),box=key==='sale'?(table.closest('fieldset')||paper):paper;
  if(rail){const desk=document.createElement('div');desk.className='dg-desk';rail.before(desk);box.classList.add('dg-sheetbox');rail.classList.add('dg-rail');
   if(box===paper){const w=document.createElement('div');w.className='dg-sheetbox';paper.classList.remove('dg-sheetbox');desk.append(w);w.append(paper);}else desk.append(box);
   desk.append(rail);}
  /* PTOT v1 (2026-12-04 เจ้าของงานสั่ง): ส่วนลด · ภาษีมูลค่าเพิ่ม · รวมเป็นเงิน · หักส่วนลด · ยอดรวมสุทธิ ย้ายเข้ามาอยู่ท้ายกระดาษ (ขวาล่าง) เหมือนเอกสารจริง
     ย้ายกล่องเดิมทั้งก้อน (ช่องกรอกและ id เดิม) — การคำนวณ/การบันทึกไม่เปลี่ยน · ลบท่อนนี้ = ยอดรวมกลับไปอยู่ที่เดิมใต้กระดาษ */
  {const d0=$id(key==='quote'?'qDisc':key==='gr'?'grDisc':'saDisc'),tot=!d0?null:key==='sale'?d0.closest('.pkg-sa-sum'):(d0.closest('.grid')||{}).parentElement;
   if(tot&&modal.contains(tot)&&!paper.contains(tot)){const old=tot.parentElement,w=document.createElement('div');w.className='dg-ptot';paper.append(w);w.append(tot);tot.classList.add('dg-ptot-in');
    /* REM v1 (2026-12-04 เจ้าของงานสั่ง): การ์ด "หมายเหตุ" มีเส้นบรรทัด อยู่ซ้ายของยอดรวมท้ายกระดาษ ให้กรอกรายละเอียดอื่นได้เอง
       ใบตัดสต็อกขาย = ช่อง "หมายเหตุ" เดิม (saRemark) ย้ายมา · ใบรับสินค้า = ช่อง "หมายเหตุ" เดิม (grNote) เปลี่ยนเป็นหลายบรรทัดแล้วย้ายมา
       ใบเสนอราคา = ช่องใหม่ เก็บใน Q.dgRemark · พิมพ์ลงใบเสนอราคาเมื่อมีข้อความ (remPrint ด้านล่าง) · ลบท่อนนี้ = ไม่มีการ์ดหมายเหตุบนกระดาษ */
    {const rem=document.createElement('label');rem.className='dg-prem';rem.innerHTML='<span class="dg-prem-h">หมายเหตุ</span>';let ta=null;
     if(key==='sale'){ta=$id('saRemark');const lb=ta&&ta.closest('label');if(ta){rem.append(ta);if(lb)lb.classList.add('dg-hide');}}
     else if(key==='gr'){const o=$id('grNote');if(o&&o.tagName==='INPUT'){ta=document.createElement('textarea');ta.id='grNote';ta.value=o.value;ta.oninput=o.oninput;ta.disabled=o.disabled;
       const lb=o.closest('label');o.remove();if(lb)lb.classList.add('dg-hide');rem.append(ta);
       ['grBy','grCheck'].forEach(id=>{const l=$id(id)&&$id(id).closest('label');if(l)l.classList.add('dg-span2');});}}   /* แถวที่ 3 ของหัวใบรับสินค้าเหลือ 2 ช่อง → ขยายให้เต็มแถว */
     else{ta=document.createElement('textarea');ta.id='dgQRemark';rem.append(ta);let tm=0;
      ta.addEventListener('focus',()=>{ta.readOnly=cf.locked();});
      ta.addEventListener('input',()=>{const d=cf.doc();if(!d)return;if(cf.locked()){ta.value=d.dgRemark||'';return;}d.dgRemark=ta.value;
       clearTimeout(tm);tm=setTimeout(()=>{try{if(typeof renderQPrev==='function')renderQPrev();}catch(e){}},400);});}
     if(ta){ta.rows=4;ta.maxLength=400;ta.classList.add('dg-prem-ta');w.prepend(rem);}}
    /* การ์ด "ข้อมูลยอดเงินรวมทั้งหมด" ในช่องขวา (ใบเสนอราคา · ใบตัดสต็อกขาย) = ตัวเลขเดียวกับยอดรวมท้ายกระดาษ → ซ่อน (ค่ายังอัปเดตตามเดิม) */
    modal.querySelectorAll('.dg-rail .pkg-entry-tot,.dg-rail .pkg-sa-big').forEach(x=>{const fs=x.closest('fieldset');if(fs)fs.classList.add('dg-dupsum');});
    /* ที่เดิมหลังย้ายยอดรวมออก: ใบเสนอราคาเหลือเฉพาะช่องผู้เกี่ยวข้อง → เรียงแถวเดียวเต็มความกว้าง · ใบตัดสต็อกขายเหลือ "เอกสารอ้างอิง" → เต็มแถว */
    if(old&&key!=='gr'){old.classList.add('dg-left');
     /* หัวข้อส่วนที่ 5 ของใบเสนอราคา: ยอดรวมไม่อยู่ในส่วนนี้แล้ว → เหลือ "ผู้เกี่ยวข้อง" (เจ้าของงานอนุมัติ 2026-12-04 · คำแปลอยู่ใน 41.js · S362 ตรวจข้อความนี้) */
     if(key==='quote'){const ms=old.closest('.msec'),hb=ms&&ms.querySelector('.msec-h b');if(hb&&/สรุปยอด/.test(hb.textContent))hb.textContent='ผู้เกี่ยวข้อง';}}}}
  /* การ์ด "การนำเข้าสินค้า" เดิม → เหลือเฉพาะส่วนที่กระดาษยังไม่มี */
  const entry=key==='quote'?$id('pkg-quote-products'):modal.querySelector('.pkg-sa-entry');
  if(entry){entry.classList.add('dg-entry');const lg=entry.querySelector('legend');if(lg)lg.textContent=key==='quote'?'ชุดอะไหล่ซ่อมบำรุง':'ชุดอะไหล่ · ดึงจากใบเสนอราคา';
   entry.querySelectorAll('.pkg-line-title').forEach(t=>{const x=t.textContent.trim();if(x==='สินค้า'||(key==='quote'&&/^ชุดอะไหล่/.test(x)))t.classList.add('dg-dup');});}
  if(key==='quote'){const old=modal.querySelector('button[onclick="addQLine(\'labor\')"]');if(old&&!foot.contains(old))(old.closest('.row')||old).style.display='none';}
  /* หน้าต่างขายวาดตารางใหม่ทุกครั้งที่แก้จำนวน/ราคา ทำให้ Tab หลุด — จำช่องถัดไปไว้แล้วโฟกัสคืนหลังวาด */
  let want=null;
  tb.addEventListener('keydown',e=>{ if((e.key!=='Tab'&&e.key!=='Enter')||e.shiftKey)return;const t=e.target,i=+t.dataset.i;
   if(t.matches('.saQty'))want={i,sel:'.saPrice'};else if(t.matches('.saPrice'))want={i:-1};else return;setTimeout(()=>want=null,400);},true);
  if(cf.priceSel)tb.addEventListener('input',e=>{const t=e.target;if(t.matches&&t.matches(cf.priceSel)&&Number(t.value)>0)t.classList.remove('dg-noprice');});
  function decorate(){
   const d=cf.doc(),lock=cf.locked();paper.classList.toggle('dg-locked',lock);
   head.innerHTML=`<div><b>${E((DB.shop&&(DB.shop.name||DB.shop.company))||'')}</b><span>รายการสินค้า และค่าบริการ</span></div><div class="r"><b>${E(key==='quote'&&d&&d.dgSale?'ใบเสนอราคา':cf.title)}</b></div>`;   /* แก้ 2026-12-01: เลขที่อยู่ที่ป้ายเดิมแล้ว ไม่แสดงซ้ำ */
   const rows=[...tb.rows].filter(r=>!r.classList.contains('dg-ghost'));
   rows.forEach((tr,i)=>{const it=d&&d.items[i];if(!it)return;const cell=tr.cells[cf.nameCol];if(!cell)return;
    if(cf.priceSel){const pi=tr.querySelector(cf.priceSel),st=it.stockId&&DB.stock.find(x=>x.id===it.stockId);if(pi)pi.classList.toggle('dg-noprice',!!st&&Number(it.price)<=0&&noPrice(key,st,d));}
    if(!freeOf(key,it)){const b=cell.querySelector(':scope > .dg-new');if(b)b.remove();keptChip(cell,it);return;}
    if(key==='sale'&&!lock&&!cell.querySelector('.dg-name')){
     const t=cell.firstChild;if(t&&t.nodeType===3)t.remove();
     const inp=document.createElement('input');inp.type='text';inp.className='dg-name';inp.value=it.name||'';inp.setAttribute('aria-label','รายการ');cell.prepend(inp);
     inp.addEventListener('input',()=>{const x=cf.doc();if(x&&x.items[i])x.items[i].name=inp.value;});
     /* แก้ 2026-12-04 รอบ 9 (เจ้าของงานสั่ง): รหัสของรายการใหม่กรอกเองได้ — ช่องว่าง = ระบบออกรหัส NEW-#### ให้ตอนบันทึกเข้าสต๊อก (เดิมเป็นป้าย "ใหม่" กรอกไม่ได้)
        รหัสที่ซ้ำกับสินค้าในทะเบียน ระบบออก NEW-#### แทนเหมือนเดิม (newCode) */
     if(tr.cells[1]&&!tr.cells[1].querySelector('.dg-code')){const ci=document.createElement('input');ci.type='text';ci.className='dg-code mono';ci.value=it.code||'';ci.placeholder='ใหม่';ci.setAttribute('aria-label','รหัสสินค้า');
      tr.cells[1].textContent='';tr.cells[1].append(ci);
      ci.addEventListener('input',()=>{const x=cf.doc();if(x&&x.items[i])x.items[i].code=ci.value.trim();});}
    }
    const inp=cell.querySelector(cf.nameSel);
    if(inp&&!lock){bindAC(inp,key,i);if(!inp.dataset.dgchg){inp.dataset.dgchg='1';inp.addEventListener('change',()=>newBox(cell,it,cf.locked(),key));}}
    newBox(cell,it,lock,key);
   });
   const g=tb.querySelector('.dg-ghost');
   if(!d&&key==='sale')savedChips(tb,cf);   /* แก้ 2026-12-02: ใบขายที่บันทึกแล้วก็แสดงป้าย "เข้าสต๊อกแล้ว" */
   if(lock||!d){ if(g)g.remove(); return; }
   if(!g){const tr=document.createElement('tr');tr.className='dg-ghost';
    tr.innerHTML='<td class="ctr p">+</td>'+'<td></td>'.repeat(cf.nameCol-1)+`<td colspan="${cf.cols-cf.nameCol}"><input type="text" aria-label="เพิ่มรายการ" placeholder="พิมพ์ชื่อสินค้า รหัส หรือ OEM — ไม่มีในระบบก็พิมพ์ได้"></td>`;
    tb.append(tr);bindAC(tr.querySelector('input'),key,-1);}
   else if(g!==tb.lastElementChild)tb.append(g);
   if(want){const w=want;want=null;const el=w.i<0?tb.querySelector('.dg-ghost input'):(tb.rows[w.i]&&(tb.rows[w.i].querySelector(w.sel)||tb.querySelector('.dg-ghost input')));
    if(el&&!tb.contains(document.activeElement)){el.focus();if(el.select)el.select();}}
  }
  new MutationObserver(decorate).observe(tb,{childList:true});
  new MutationObserver(m=>{ if(modal.classList.contains('on'))decorate(); else acClose(); }).observe(modal,{attributes:true,attributeFilter:['class']});
  decorate();
 }

 /* ---------- สร้างสินค้าใหม่ในทะเบียน เมื่อเอกสารถูกบันทึกจริง (ทุกครั้งที่ระบบ save) ---------- */
 function newCode(want){
  const has=c=>DB.stock.some(s=>low(s.code)===low(c));
  if(want&&String(want).trim()&&!has(want))return String(want).trim();
  let i=DB.stock.filter(s=>/^NEW-\d+$/.test(s.code||'')).length+1,c;do{c='NEW-'+String(i++).padStart(4,'0');}while(has(c));return c;
 }
 function makeItem(it,from){
  const p=Number(it.price)||0;
  const s={id:uid(),code:newCode(it.code),oem:it.oem||'',name:String(it.name).trim(),cat:'อื่น ๆ',brand:'',unit:it.unit||'ชิ้น',cost:0,pa:p,pb:p,pc:p,
   qty:0,min:0,max:0,stale:0,lastMove:iso(),warr:'',warrNote:'',zone:'',shelf:'',loc:'',dgPending:true,dgFrom:from||'',dgLine:it.dgId};
  try{stampRec(s,null);}catch(e){} return s;
 }
 const audit=(s,label)=>{try{logAudit('stock',{id:s.id,no:s.code},'save','เพิ่มสินค้าใหม่จาก'+label+' · '+s.name+' · รอเติมข้อมูล');}catch(e){}};
 const wantsStock=it=>isFree(it)&&it.dgSave==='stock'&&!!String(it.name||'').trim();
 function flush(){
  /* แก้ 2026-12-01/02: ใบเสนอราคาที่บันทึกแล้ว — สร้างสินค้าของบรรทัด "บันทึกเข้าสต๊อก" (คงเหลือ 0) โดยไม่แตะบรรทัดของเอกสาร
     ความเชื่อมอยู่ที่สินค้า (dgLine = id ของบรรทัด) · เฉพาะบัญชีที่มีสิทธิ์เพิ่มสินค้า (stock.edit) · จับคู่ด้วย id ไม่ใช่ชื่อ
     ใบขายไม่สร้างที่นี่: cutPrep สร้างตอนตัดสต็อก */
  const made=[];if(typeof DB==='undefined'||!DB||!Array.isArray(DB.stock)||!mayAdd())return made;
  const have=new Set(DB.stock.map(x=>x.dgLine).filter(Boolean));
  (DB.quotes||[]).forEach(doc=>(doc.items||[]).forEach(it=>{
   if(!wantsStock(it)||!it.dgId||have.has(it.dgId)||doc.cancelled)return;
   const s=makeItem(it,doc.no);DB.stock.push(s);have.add(it.dgId);audit(s,'ใบเสนอราคา '+(doc.no||''));made.push(s);
  }));
  return made;
 }
 /* แก้ 2026-12-02 (เจ้าของโปรเจกต์): ใบขาย 04 และการตัดสต็อกใบเสนอราคาที่ 4.1 ผ่าน PKG_STOCK_CUT.createDoc
    ก่อนระบบคิดรายการตัดสต็อก: บรรทัด "บันทึกเข้าสต๊อก" ได้สินค้าในทะเบียน (สร้างใหม่ หรือที่ใบเสนอราคาสร้างไว้) และ stockId บนใบที่กำลังบันทึก
    การ์ด "สต๊อกไม่พอ … ตัดสต็อก (ยอมติดลบ)" และสิทธิ์ R9-ข ของระบบเดิมจึงทำงานตามปกติ ต้นทุนชั่วคราวแล้วแก้เมื่อของเข้า (R9-ก)
    บันทึกไม่สำเร็จ (ปฏิเสธ ยังไม่ตัด ผิดพลาด) = เอาสินค้าที่สร้างออก และคืนบรรทัดเป็นเหมือนเดิม */
 function cutPrep(S){
  const made=[],lines=[];
  if(!S||!Array.isArray(S.items)||!Array.isArray(DB.stock))return {made,lines};
  /* แก้ 2026-12-02 (เจ้าของโปรเจกต์): ผูกกับสินค้าที่มีอยู่แล้ว (ใบเสนอราคาสร้างไว้) ไม่ต้องใช้ stock.edit · ตรวจ stock.edit เฉพาะตอนสร้างใหม่
     ไม่มีสิทธิ์และยังไม่มีสินค้า = บรรทัดนี้ไม่ตัดสต็อก (แบบ "เฉพาะใบนี้") */
  S.items.forEach(it=>{
   if(!wantsStock(it))return;
   let s=madeFor(it);
   if(!s){if(!mayAdd())return;if(!it.dgId)it.dgId=uid();s=makeItem(it,'');DB.stock.push(s);made.push(s);}
   lines.push([it,{code:it.code,unit:it.unit}]);it.stockId=s.id;it.code=s.code;if(!it.unit)it.unit=s.unit;
  });
  return {made,lines};
 }
 function cutUndo(p){
  p.lines.forEach(([it,o])=>{delete it.stockId;it.code=o.code||'';if(o.unit===undefined)delete it.unit;else it.unit=o.unit;});
  if(p.made.length){const gone=new Set(p.made.map(s=>s.id));DB.stock=DB.stock.filter(s=>!gone.has(s.id));}
 }
 function wrapCut(){
  const SC=window.PKG_STOCK_CUT;if(!SC||typeof SC.createDoc!=='function'||SC.createDoc.dgWrapped)return;
  const orig=SC.createDoc;
  SC.createDoc=async function(S){
   let p={made:[],lines:[]};try{p=cutPrep(S);}catch(e){console.warn('dgpaper cutPrep',e);}
   if(!p.lines.length)return orig.apply(this,arguments);
   let c=null;
   try{c=await orig.apply(this,arguments);}finally{ if(!c)cutUndo(p); }
   p.made.forEach(s=>{s.dgFrom=c.no||'';audit(s,'ใบตัดสต็อก '+(c.no||''));});
   if(p.made.length)save();
   return c;
  };
  SC.createDoc.dgWrapped=true;
  /* ฉบับแก้ไขที่เพิ่มบรรทัด "บันทึกเข้าสต๊อก" ใหม่: แบบเดียวกัน (บรรทัดเดิมของใบที่ตัดแล้วมี stockId อยู่แล้ว ไม่ถูกแตะ) */
  const PS=window.PKG_SALE;
  if(PS&&typeof PS.revise==='function'&&!PS.revise.dgWrapped){const rev=PS.revise;
   PS.revise=async function(x,E){
    let p={made:[],lines:[]};try{p=cutPrep(E);}catch(e){console.warn('dgpaper cutPrep',e);}
    if(!p.lines.length)return rev.apply(this,arguments);
    let nw=null;
    try{nw=await rev.apply(this,arguments);}finally{ if(!nw)cutUndo(p); }
    p.made.forEach(s=>{s.dgFrom=nw.no||'';audit(s,'ใบตัดสต็อก '+(nw.no||''));});
    if(p.made.length)save();
    return nw;
   };
   PS.revise.dgWrapped=true;}
 }
 if(typeof save==='function'){const sv=save;save=window.save=function(){let made=[];try{made=flush();}catch(e){console.warn('dgpaper flush',e);}
  const r=sv.apply(this,arguments);
  if(made.length)setTimeout(()=>{try{if(typeof renderStock==='function')renderStock();const q=CF.quote.doc();if(q&&$id('mQuoteEdit').classList.contains('on'))renderQItems();if($id('mSale').classList.contains('on')&&typeof pkgSaleRender==='function')pkgSaleRender();
    toast('เพิ่มสินค้าใหม่เข้าทะเบียนอะไหล่ '+made.length+' รายการ ('+made.map(s=>s.code).join(', ')+') — ติดป้าย “รอเติมข้อมูล”');}catch(e){}},400);
  return r;};}

 /* ---------- ป้าย "รอเติมข้อมูล" ในทะเบียนอะไหล่ (หายเองเมื่อเปิดสินค้าแล้วกดบันทึก) ---------- */
 function pendBadges(){const t=$id('stockTbl');if(!t)return;[...t.tBodies[0].rows].forEach(tr=>{
   const m=(tr.innerHTML.match(/openStock\('([^']+)'\)/)||[])[1],s=m&&DB.stock.find(x=>x.id===m),cell=tr.querySelector('.sc-name');
   if(s&&s.dgPending&&cell&&!cell.querySelector('.dg-pend'))cell.insertAdjacentHTML('beforeend','<span class="dg-pend">รอเติมข้อมูล</span>');});}

 /* ---------- REM v1: หมายเหตุของใบเสนอราคา (Q.dgRemark) — เติมค่าตอนเปิดใบ + พิมพ์ลงกระดาษจริง ---------- */
 function remQuote(){
  const ta=$id('dgQRemark');if(!ta)return;
  const put=()=>{const d=CF.quote.doc();ta.value=(d&&d.dgRemark)||'';ta.readOnly=CF.quote.locked();};
  if(typeof fillQuoteForm==='function'){const f=fillQuoteForm;fillQuoteForm=window.fillQuoteForm=function(){const r=f.apply(this,arguments);try{put();}catch(e){}return r;};}
  /* ใบที่พิมพ์: มีหมายเหตุ → กล่อง "หมายเหตุ" อยู่ซ้ายของแถวยอดรวม (ตรงกับบนจอ) · ไม่มีหมายเหตุ → ใบพิมพ์เหมือนเดิมทุกจุด */
  if(typeof sheetQuote==='function'){const sq=sheetQuote;sheetQuote=window.sheetQuote=function(q){
   const h=sq.apply(this,arguments),r=q&&String(q.dgRemark||'').trim();if(!r)return h;
   try{const t=document.createElement('template');t.innerHTML=h;
    const rows=[...t.content.querySelectorAll('tr')].filter(tr=>tr.children.length===2&&tr.children[0].colSpan>=3&&/right/.test(tr.children[0].style.textAlign));
    if(rows.length<2)return h;const N=rows[0].children[0].colSpan;
    rows.forEach(tr=>{tr.children[0].colSpan=2;});
    const td=document.createElement('td');td.colSpan=N-2;td.rowSpan=rows.length;td.className='dg-remcell';td.style.cssText='vertical-align:top;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere';
    td.innerHTML='<span class="lbl">หมายเหตุ</span><br>'+esc(r);rows[0].prepend(td);return t.innerHTML;
   }catch(e){console.warn('dgpaper rem print',e);return h;}};}
  put();
 }
 function boot(){
  document.body.append(dd);
  try{wrapCut();}catch(e){console.warn('dgpaper wrapCut',e);}
  Object.keys(CF).forEach(k=>{try{setup(k);}catch(e){console.warn('dgpaper setup',k,e);}});
  try{remQuote();}catch(e){console.warn('dgpaper rem',e);}
  const st=$id('stockTbl');if(st){new MutationObserver(pendBadges).observe(st.tBodies[0],{childList:true});pendBadges();}
 }
 if(document.readyState==='complete')setTimeout(boot,0);else window.addEventListener('load',()=>setTimeout(boot,0));
})();
