/* บล็อกหน้าจอของทีม 2026-12-01 (ทดลอง) — ย้ายจากท้าย frontend/index.html (frontend/CHANGES.md 187)
 ===================================================================================================
     UX v1 — ช่องค้นหากรอบกระพริบ + กด Enter ไปช่องกรอกถัดไป · 2026-12-01
     · ช่องค้นหาทุกช่อง (placeholder มีคำว่า "ค้นหา" / type=search / บรรทัดว่างบนกระดาษ A4) มีกรอบสีเหลืองกระพริบตลอด
     · ในฟอร์มกรอกข้อมูล กด Enter = ไปช่องถัดไป (เหมือน Tab) · Shift+Enter = ช่องก่อนหน้า · ช่องแบบ dropdown: Enter = เปิดรายการ, Enter อีกครั้ง = เลือกแล้วไปช่องถัดไป
       ไม่แตะ: ช่องค้นหา (Enter = ค้นหา) · กล่องตัวกรองของทะเบียน · ช่องข้อความหลายบรรทัด · ฟอร์มเข้าสู่ระบบ · ช่องที่ระบบเดิมใช้ Enter อยู่แล้ว
     ลบบล็อกนี้ = กลับเป็นแบบเดิม
     =================================================================================================== 
*/
(()=>{
 const FIELD='input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]):not([type=submit]),select,textarea';
 const isSearch=t=>t.type==='search'||/ค้นหา|พิมพ์คำค้น|Enter/.test(t.placeholder||'')||t.getAttribute('role')==='combobox'||!!t.closest('.dg-ghost,.dgg-tbl,.pkg-flt,.pkg-rh-card,.pkg-rh-ctl,.dgg-bar,.pkg-product-dialog');
 document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
  const t=e.target;/* dropdown ของระบบเดิม: Enter ครั้งแรก = เปิดรายการ · Enter อีกครั้ง = เลือกแล้วปิด → ตรงนี้พาไปช่องถัดไปต่อให้ */
  if(t&&t.tagName==='SELECT'){ if(document.querySelector('.dg-select')||!e.defaultPrevented)return; }
  else if(e.defaultPrevented)return;
  if(!t||!t.matches||!t.matches('input,select')||t.matches('[type=checkbox],[type=radio],[type=file],[type=button],[type=submit]'))return;
  if(isSearch(t)||t.closest('form'))return;                       /* Enter มีหน้าที่อื่นอยู่แล้ว */
  const box=t.closest('.modal.on,dialog[open],section.view.on')||document;
  const list=[...box.querySelectorAll(FIELD)].filter(x=>!x.disabled&&!x.readOnly&&x.offsetParent&&x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden'&&x.tabIndex!==-1&&!x.closest('.dgtab-off')&&(x===t||!/New$/.test(x.id||'')));   /* ข้ามช่อง "เพิ่มตัวเลือกใหม่" (fUnitNew, fCatNew …) ที่ Enter ของระบบเดิมเด้งกลับ */
  const i=list.indexOf(t),step=e.shiftKey?-1:1;if(i<0)return;
  /* บางช่องรับโฟกัสไม่ได้จริง (ถูกซ่อนด้วยวิธีอื่น) — ไล่หาช่องถัดไปที่โฟกัสได้ */
  const move=()=>{for(let k=i+step;k>=0&&k<list.length;k+=step){const nx=list[k];if(!nx.isConnected)continue;nx.focus();
    if(document.activeElement===nx){if(nx.select&&nx.tagName==='INPUT')try{nx.select();}catch(x){}return true;}}return false;};
  if(move())e.preventDefault();
 });
})();

/* ===================================================================================================
     FLOW v1 — ขั้นตอนของเอกสารเรียงเป็นเส้นตรงบนแถบปุ่มติดจอด้านขวา · 2026-12-03 (ต้นแบบ รออนุมัติ)
     · หน้าต่างเอกสารที่มีแถบ "สถานะการอนุมัติ": แถบปุ่มด้านขวาเรียงเป็น 1 บันทึก → 2 ส่งขออนุมัติ → 3 อนุมัติเอกสาร → 4 พิมพ์
       ขั้นที่ทำแล้วมีเครื่องหมาย ✓ · ขั้นถัดไปมีกรอบกระพริบ · ป้ายสถานะ (ร่าง / รออนุมัติ / อนุมัติแล้ว) อยู่บนสุดของแถบ
     · ทุกปุ่ม "กดปุ่มเดิมของหน้าต่าง" ให้ (ข้อความ สิทธิ์ การตรวจ และการบันทึกเป็นของปุ่มเดิมทั้งหมด) · ปุ่มที่หน้าต่างไม่ให้ = ไม่แสดง
     · ปุ่ม "ไม่อนุมัติ / ตีกลับ" ไม่อยู่บนแถบนี้ (อยู่ที่เดิมบนสุดของฟอร์ม) ตำแหน่งปุ่มบนแถบไม่สลับกันตามสถานะ
     · หน้าต่างที่ไม่มีขั้นอนุมัติแต่มีปุ่มพิมพ์หลังบันทึก: ได้ปุ่มพิมพ์บนแถบอย่างเดียว
     ลบบล็อกนี้ (และส่วน FLOW ใน css/94-dg-ux.css) = กลับเป็นแบบเดิม
     =================================================================================================== */
(()=>{
 const IC={send:'<path d="M4 12l16-8-6 16-3-7z"/>',apv:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  print:'<path d="M7 8V4h10v4"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>'};
 const T=e=>(e&&e.textContent||'').trim().replace(/\s+/g,' ');
 const shown=e=>!!e&&!e.hidden&&e.getClientRects().length>0;
 const mk=(cls,ic)=>{const b=document.createElement('button');b.type='button';b.className='pkg-side-btn dg-step '+cls;b.hidden=true;
  /* ปุ่มลัดสำหรับเมาส์/นิ้ว ซ้ำกับปุ่มเดิมของหน้าต่าง: โปรแกรมอ่านจอและแป้น Tab ใช้ปุ่มเดิม (ไม่ให้มีปุ่มชื่อเดียวกันสองปุ่ม) */
  b.setAttribute('aria-hidden','true');b.tabIndex=-1;
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+ic+'</svg><span class="pkg-rail-lbl"></span>';return b;};
 /* เขียนเฉพาะเมื่อค่าเปลี่ยน (ตัวเฝ้าการเปลี่ยนแปลงจะได้ไม่วนเรียกตัวเอง) */
 const put=(b,o)=>{const l=b.querySelector('.pkg-rail-lbl')||b;
  if('lbl' in o&&l.textContent!==o.lbl)l.textContent=o.lbl;
  if('hid' in o&&b.hidden!==o.hid)b.hidden=o.hid;
  if('dis' in o&&b.disabled!==o.dis)b.disabled=o.dis;
  if('tip' in o&&b.title!==o.tip)b.title=o.tip;};
 const cls=(b,c,on)=>{if(b&&b.classList.contains(c)!==!!on)b.classList.toggle(c,!!on);};
 function attach(m){
  const side=m.querySelector('.pkg-side-tools.pkg-rail');if(!side||side.querySelector('.dg-flow'))return;
  const g=document.createElement('div');g.className='pkg-side-group dg-flow';g.hidden=true;
  const st=document.createElement('div');st.className='dg-flow-st';st.hidden=true;st.dataset.noTranslate='';
  const bs=mk('s-send',IC.send),ba=mk('s-apv',IC.apv),bp=mk('s-print',IC.print);
  /* 2026-12-03: ตัวเลือกตอนสั่งพิมพ์ — ติ๊ก = พิมพ์สำเนาด้วย (ค่าเริ่มต้น = แบบเดิม ต้นฉบับ + สำเนา) · ดูบล็อก ORIG v1 ท้ายไฟล์ */
  const co=document.createElement('label');co.className='dg-copyopt';co.hidden=true;
  co.innerHTML='<input type="checkbox" class="dg-copychk"><span>พิมพ์สำเนาด้วย</span>';
  co.firstChild.onchange=e=>{if(window.DGPrint)DGPrint.set(e.target.checked);};
  g.append(bs,ba,bp,co);side.prepend(st);side.append(g);
  const bar=()=>{const b=m.querySelector('.apvbar');return shown(b)?b:null;};
  const oSend=()=>{const b=bar();return b&&b.querySelector('[onclick^="sendApv"]');};
  const oApv=()=>{const b=bar();return b&&b.querySelector('[onclick^="approveDoc"]');};
  const oPrint=()=>[...m.querySelectorAll('.pkg-print-main')].find(shown)||null;
  bs.onclick=()=>{const o=oSend();if(o&&!o.disabled)o.click();};
  ba.onclick=()=>{const o=oApv();if(o&&!o.disabled)o.click();};
  bp.onclick=()=>{const o=oPrint();if(!o||o.disabled)return;
   if(/▾/.test(o.textContent))o.scrollIntoView({block:'center'});   /* ปุ่มที่เปิดรายการให้เลือก: พาไปที่ปุ่มก่อน รายการจะได้อยู่ในจอ */
   o.click();};
  function sync(){
   if(!m.classList.contains('on'))return;
   const h0=side.offsetHeight,b=bar(),chip=b&&b.querySelector('.chip'),flow=!!chip;
   const os=oSend(),oa=oApv(),op=oPrint();
   const approved=flow&&!os,pending=flow&&!!os&&os.disabled,unsaved=flow&&!!os&&!os.disabled&&/^บันทึก/.test(T(os))&&!op;   /* ยังไม่เคยบันทึก: ปุ่มเดิมยังขึ้น "บันทึก & …" และยังไม่มีปุ่มพิมพ์ */
   cls(side,'dg-flow-on',flow);
   if(st.hidden!==!flow)st.hidden=!flow;
   if(flow){const t=T(chip);if(st.textContent!==t)st.textContent=t;cls(st,'ok',approved);cls(st,'wait',pending);cls(st,'rej',chip.classList.contains('r')&&!approved&&!pending);}
   /* team 2026-12-06 round 32: ป้ายหัวหน้าต่างใบเสนอราคา (#qNo "เลขที่ … · ร่าง") ค้างคำว่า ร่าง หลังส่งขออนุมัติ/อนุมัติ — ให้ตามป้ายสถานะการอนุมัติของหน้าต่างเสมอ
      (แตะเฉพาะส่วนท้ายที่เป็นสถานะการอนุมัติ · "ยังไม่บันทึก" "อนุมัติซ่อมแล้ว" "ยกเลิกแล้ว" ฯลฯ ของระบบเดิมไม่แตะ) */
   if(flow&&m.id==='mQuoteEdit'){const qn=m.querySelector('#qNo'),mm=qn&&qn.textContent.match(/^(เลขที่ \S+ · )(ร่าง|รออนุมัติ|อนุมัติแล้ว|ไม่อนุมัติ \/ ตีกลับ)$/),t=T(chip);
    if(mm&&t&&mm[2]!==t)qn.textContent=mm[1]+t;}
   /* 2 ส่งขออนุมัติ: ข้อความของปุ่มเดิม · อนุมัติแล้วปุ่มเดิมไม่มี จึงคงขั้นนี้ไว้เป็น "ทำแล้ว" ด้วยข้อความเดิมของระบบ */
   put(bs,flow?(os?{lbl:T(os),hid:false,dis:os.disabled,tip:os.title||''}:{lbl:'ส่งขออนุมัติแล้ว',hid:false,dis:true,tip:''}):{hid:true});
   /* 3 อนุมัติเอกสาร: เฉพาะคนที่หน้าต่างให้ปุ่มนี้ · อนุมัติแล้ว = ป้ายเดิม "อนุมัติแล้ว" */
   put(ba,flow&&oa?{lbl:T(oa),hid:false,dis:oa.disabled,tip:oa.title||''}:approved?{lbl:T(chip),hid:false,dis:true,tip:''}:{hid:true});
   /* 4 พิมพ์: เมื่อหน้าต่างมีปุ่มพิมพ์ของเอกสาร (หลังบันทึก) */
   put(bp,op?{lbl:(window.PKG_RAIL&&PKG_RAIL.LBL['s-print'])||'พิมพ์',hid:false,dis:!!op.disabled,tip:T(op)}:{hid:true});
   if(co.hidden!==bp.hidden)co.hidden=bp.hidden;{const w=!window.DGPrint||DGPrint.copy;if(co.firstChild.checked!==w)co.firstChild.checked=w;}
   const none=bs.hidden&&ba.hidden&&bp.hidden;if(g.hidden!==none)g.hidden=none;   /* ไม่มีปุ่มให้แสดง = ไม่กินที่ในแถบ (หน้าต่างที่ไม่มีขั้นอนุมัติหน้าตาเท่าเดิมทุกจุด) */
   const sv=side.querySelector('.pkg-side-btn.s-save');
   cls(sv,'dg-step',flow);cls(sv,'dg-done',flow&&!unsaved);cls(bs,'dg-done',pending||approved);cls(ba,'dg-done',approved);
   const next=!flow?null:unsaved?sv:!(pending||approved)?bs:!approved?(oa&&!oa.disabled?ba:null):(op?bp:null);
   [sv,bs,ba,bp].forEach(x=>cls(x,'dg-next',x&&x===next&&!x.hidden&&!x.disabled));
   if(side.offsetHeight!==h0)m.dispatchEvent(new Event('scroll'));   /* แถบสูงขึ้น/เตี้ยลง: ให้ระบบเดิมจัดตำแหน่งแถบใหม่ */
  }
  let t=0;const queue=()=>{clearTimeout(t);t=setTimeout(sync,60);};
  new MutationObserver(ms=>{if(ms.some(x=>!side.contains(x.target)))queue();})
   .observe(m,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled','class','style']});
  sync();
 }
 const scan=()=>document.querySelectorAll('.modal').forEach(m=>{try{attach(m);}catch(e){console.warn('dgflow',m.id,e);}});
 scan();setTimeout(scan,1000);
 document.addEventListener('click',()=>setTimeout(scan,0),true);   /* แถบของบางหน้าต่างถูกสร้างตอนเปิดครั้งแรก */
})();


/* ===================================================================================================
     ORIG v1 — ตัวอย่างเอกสารบนจอแสดงเฉพาะ "ต้นฉบับ" · สำเนาเป็นตัวเลือกตอนสั่งพิมพ์ · 2026-12-03 (คำสั่งเจ้าของงาน)
     · กล่องตัวอย่างเอกสาร (.preview) ซ่อนแผ่นที่กรอบมุมขวาขึ้นต้นด้วย "สำเนา" — ไม่แตะฟังก์ชันสร้างเอกสารเดิม
     · ตอนพิมพ์: ถ้าไม่ติ๊ก "พิมพ์สำเนาด้วย" บนแถบปุ่มด้านขวา จะตัดแผ่นสำเนาออกจากชุดที่ส่งเข้าเครื่องพิมพ์ (เหลือต้นฉบับ)
       ค่าเริ่มต้น = ติ๊ก (พิมพ์ต้นฉบับ + สำเนา เหมือนเดิม) · จำค่าไว้เฉพาะรอบที่เปิดโปรแกรม
     ลบบล็อกนี้ = กลับเป็นแบบเดิม
     =================================================================================================== 
*/
(()=>{
 const isCopy=p=>{const c=p.querySelector('.copybox');return !!c&&/^สำเนา/.test(c.textContent.trim());};
 const mark=box=>box.querySelectorAll('.sheetpage').forEach(p=>{const c=isCopy(p);if(p.classList.contains('dg-copy')!==c)p.classList.toggle('dg-copy',c);});
 document.querySelectorAll('.preview').forEach(b=>{new MutationObserver(()=>mark(b)).observe(b,{childList:true});mark(b);});
 window.DGPrint={copy:true,set(v){this.copy=!!v;document.querySelectorAll('.dg-copychk').forEach(c=>{c.checked=this.copy;});}};
 if(typeof printDocs==='function'){const f=printDocs;printDocs=window.printDocs=function(){
   const r=f.apply(this,arguments);
   try{if(!DGPrint.copy){const st=document.getElementById('printStage'),ps=st?[...st.querySelectorAll('.sheetpage')]:[];
     if(ps.some(p=>!isCopy(p)))ps.filter(isCopy).forEach(p=>p.remove());}}catch(e){console.warn('dgorig',e);}
   return r;};}
})();

/* ===================================================================================================
     ENTER v2 — เติมช่องว่างของ "กด Enter ไปช่องถัดไป" (UX v1) ในหน้าต่างเอกสารทุกใบ · 2026-12-03 (คำสั่งเจ้าของงาน)
     ตรวจทั้งระบบแล้ว: ช่องกรอกธรรมดา + บรรทัดสินค้า (สินค้า → จำนวน → ราคา → บรรทัดถัดไป) ไปต่อได้อยู่แล้ว เหลือ 3 จุดที่ Enter "ค้าง":
     1) ช่องค้นหาที่ Enter = เลือกรายการ (ลูกค้า / ผู้ขาย / เอกสารอ้างอิง) — เลือกเสร็จแล้วพาไปช่องถัดไปให้
     2) ช่องค้นหา/บรรทัดสินค้าที่ว่าง — Enter = ข้ามไปช่องถัดไปนอกตารางรายการ (กรอกรายการครบแล้วไปต่อได้เลย)
     3) ช่องสุดท้ายของหน้าต่าง — Enter = ไปที่ปุ่ม "บันทึก" บนแถบด้านขวา (กด Enter อีกครั้ง = บันทึก)
     ไม่แตะ: ตัวกรองของทะเบียน · ช่องข้อความหลายบรรทัด · ฟอร์มเข้าสู่ระบบ · ช่องที่กำลังมีรายการให้เลือกเปิดอยู่
             ช่องค้นหาแบบ "เพิ่มบรรทัดลงตาราง" (ใบตรวจนับ ใบเบิก …: เลือกแล้วระบบเดิมล้างช่องและเพิ่มแถว) — เคอร์เซอร์อยู่ที่ช่องเดิมตามระบบเดิม
             เพื่อพิมพ์รายการถัดไปต่อได้ทันที (S325 · พบตอนรันทั้งชุด 2026-12-04: ข้อ 1 เคยพาไปช่อง "นับได้จริง") · ช่องว่างแล้วกด Enter = ไปต่อตามข้อ 2
     ลบบล็อกนี้ = กลับเป็น UX v1
     =================================================================================================== 
*/
(()=>{
 const FIELD='input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]):not([type=submit]),select,textarea';
 const SKIP='.pkg-flt,.pkg-rh-card,.pkg-rh-ctl,.dgg-bar,.dgg-tbl,.pkg-product-dialog,form';
 const vis=x=>!!x&&x.getClientRects().length>0;
 const ok=x=>!x.disabled&&!x.readOnly&&x.offsetParent&&vis(x)&&getComputedStyle(x).visibility!=='hidden'&&x.tabIndex!==-1&&!x.closest('.dgtab-off')&&!/New$/.test(x.id||'');
 const isSearch=t=>t.type==='search'||/ค้นหา|พิมพ์คำค้น|พิมพ์ชื่อ|พิมพ์รหัส|Enter/.test(t.placeholder||'')||t.getAttribute('role')==='combobox'||!!t.closest('.dg-ghost');
 const ddOpen=()=>[...document.querySelectorAll('.dg-acdd,.dg-select,.dg-kwdd,[role=listbox]')].some(d=>!d.hidden&&vis(d));
 const lines=box=>box.querySelectorAll('tbody>tr:not(:has(>td[colspan]))').length;   /* แถวรายการจริงของหน้าต่าง (ไม่นับแถว "ยังไม่มีรายการ") */
 function next(t,box,outOfTable){
  const list=[...box.querySelectorAll(FIELD)].filter(x=>x===t||ok(x)),i=list.indexOf(t),tb=outOfTable&&t.closest('table');if(i<0)return false;
  for(let k=i+1;k<list.length;k++){const nx=list[k];if(tb&&tb.contains(nx))continue;nx.focus();
   if(document.activeElement===nx){if(nx.select&&nx.tagName==='INPUT')try{nx.select();}catch(x){}return true;}}
  const sv=[...box.querySelectorAll('.pkg-side-tools .pkg-side-btn.s-save')].find(b=>!b.disabled&&!b.hidden&&vis(b));
  if(sv){sv.focus();return document.activeElement===sv;}
  return false;
 }
 document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
  const t=e.target;if(!t||!t.matches||!t.matches('input,select')||t.matches('[type=checkbox],[type=radio],[type=file],[type=button],[type=submit]'))return;
  const box=t.closest('.modal.on');if(!box||t.closest(SKIP))return;
  const v0=t.value,open0=document.querySelectorAll('.modal.on').length,dd0=ddOpen(),rows0=lines(box);
  setTimeout(()=>{
   if(document.activeElement!==t||!t.isConnected||document.querySelectorAll('.modal.on').length!==open0||ddOpen())return;   /* ไปต่อแล้ว / เปิดหน้าต่างอื่น / ยังมีรายการให้เลือก */
   const v1=t.value;
   if(t.tagName==='SELECT'){ if(dd0)next(t,box,false); }   /* เลือกตัวเลือกเสร็จ (รายการปิดแล้ว) และเป็นช่องสุดท้าย */
   else if(isSearch(t)){ const adder=v1===''&&lines(box)>rows0;   /* ล้างช่อง + มีแถวเพิ่ม = ช่องเพิ่มบรรทัด → อยู่ที่เดิม */
     if((v0===''&&v1===''&&!dd0)||(v0!==''&&v1!==v0&&!adder))next(t,box,v0===''); }
   else if(!e.defaultPrevented)next(t,box,false);          /* ช่องสุดท้าย → ปุ่มบันทึก */
  },160);
 },true);
})();

/* ===================================================================================================
     NEXT v1 — อนุมัติเสร็จแล้วชวนทำเอกสารถัดไปด้วยข้อมูลเดิม · 2026-12-03 (เจ้าของงานเลือก "ป๊อปอัป + ป้ายค้างทำ")
     · ใบเสนอราคาอนุมัติแล้ว และยังไม่มีใบส่งมอบ/ใบแจ้งหนี้ → การ์ดชวน "ออกใบส่งมอบ / ใบแจ้งหนี้" (เรียก billFromQuote เดิม)
     · ใบส่งมอบ/ใบแจ้งหนี้อนุมัติแล้ว และยังไม่รับชำระ → การ์ดชวน "รับชำระ / ออกใบเสร็จรับเงิน" (เรียก markPaid เดิม แล้วเปิดใบเดิมให้พิมพ์)
     · กด "ไว้ทีหลัง" = ปิดการ์ด เอกสารไปอยู่ในแท็บ "รอออกเอกสารถัดไป" ของเมนู 03 (บล็อก SUBTABS)
     การ์ดลอยมุมล่าง ไม่บังหน้าต่างและไม่กันการกดปุ่มอื่น · ไม่แตะตรรกะอนุมัติ เลขที่ สต๊อก หรือสิทธิ์
     ลบบล็อกนี้ = กลับเป็นแบบเดิม
     =================================================================================================== 
*/
(()=>{
 if(typeof approveDoc!=='function'||typeof curDoc!=='function'||typeof isApproved!=='function')return;
 const card=document.createElement('div');card.className='dg-nextdoc';card.hidden=true;card.setAttribute('role','status');card.dataset.noTranslate='';
 document.body.append(card);
 let run=null,src=null,iv=0,mo=null;
 const hide=()=>{card.hidden=true;run=null;clearInterval(iv);if(mo){mo.disconnect();mo=null;}};
 function show(o){
  card.innerHTML='<b></b><p></p><div class="acts"><button type="button" class="btn pri" data-go></button><button type="button" class="btn gh" data-x>ไว้ทีหลัง</button></div>';
  card.querySelector('b').textContent=o.title;card.querySelector('p').textContent=o.text;card.querySelector('[data-go]').textContent=o.yes;
  run=o.go;src=document.getElementById(o.modal);card.hidden=false;
  clearInterval(iv);iv=setInterval(()=>{if(!src||!src.classList.contains('on'))hide();},400);   /* ปิดหน้าต่างเอกสาร = การ์ดหายตาม */
  /* NEXTNOW v1 · รอบ 30 (เจ้าของงานสั่ง 2026-12-06): เดิมการ์ดหายช้าได้ถึง 0.4 วินาทีหลังปิดหน้าต่าง (รอรอบตรวจ) จึงลอยทับแถบปุ่มล่างของหน้าถัดไป
     — เฝ้าคลาสของหน้าต่างเอกสารโดยตรง ปิดหน้าต่างเมื่อไรการ์ดหายทันที · รอบตรวจ 0.4 วินาทีเดิมยังอยู่เป็นตัวสำรอง · ลบ 2 บรรทัดนี้ = กลับเป็นแบบเดิม */
  if(mo){mo.disconnect();mo=null;}if(src&&typeof MutationObserver==='function'){mo=new MutationObserver(()=>{if(!src.classList.contains('on'))hide();});mo.observe(src,{attributes:true,attributeFilter:['class']});}
 }
 card.addEventListener('click',e=>{
  if(e.target.closest('[data-go]')){const f=run;hide();try{f&&f();}catch(x){console.warn('dgnext',x);}}
  else if(e.target.closest('[data-x]'))hide();
 });
 const a=approveDoc;
 approveDoc=window.approveDoc=async function(kind){
  let d=null,was=true;try{d=curDoc(kind);was=!d||isApproved(d);}catch(e){}
  const r=await a.apply(this,arguments);
  try{
   if(d&&!was&&isApproved(d)&&!d.cancelled&&d.no){
    const cut=(typeof DB!=='undefined'&&DB&&Array.isArray(DB.stockCuts)?DB.stockCuts:[]).some(c=>c&&!c.cancelled&&!c.superseded&&c.quoteId===d.id);
    if(kind==='quote'&&!cut&&typeof billFromQuote==='function'&&!(typeof activeReceiptOfQuote==='function'&&activeReceiptOfQuote(d.id))){
     const id=d.id;show({modal:'mQuoteEdit',title:'อนุมัติ '+d.no+' แล้ว',text:'ทำเอกสารถัดไปด้วยข้อมูลเดิมได้เลย หรือกลับมาทำทีหลังที่แท็บ "รอออกเอกสารถัดไป"',yes:'ออกใบส่งมอบ / ใบแจ้งหนี้',
      go:()=>{try{closeModal('mQuoteEdit');}catch(e){}billFromQuote(id);}});
    }else if(kind==='receipt'&&!d.paid&&typeof markPaid==='function'){
     const id=d.id;show({modal:'mReceiptEdit',title:'อนุมัติ '+d.no+' แล้ว',text:'ลูกค้าชำระเงินแล้ว บันทึกรับชำระและออกใบเสร็จรับเงินได้เลย หรือกลับมาทำทีหลังที่แท็บ "รอออกเอกสารถัดไป"',yes:'รับชำระ / ออกใบเสร็จรับเงิน',
      go:async()=>{await markPaid(id);const x=(DB.receipts||[]).find(v=>v.id===id);if(x&&x.paid&&typeof openReceiptById==='function')openReceiptById(id);}});
    }
   }
  }catch(e){console.warn('dgnext',e);}
  return r;
 };
})();

/* ===================================================================================================
     EXPCAT v1 — เมนู 06 แท็บที่ 6 ชื่อ "บันทึกรายจ่าย" + ผู้ใช้สร้างหมวดค่าใช้จ่ายเองได้ · 2026-12-03/04
     เจ้าของงานตัดสิน: หมวดที่สร้างเองต้อง "เลือกหมวดบัญชีหลักตอนสร้าง" — ระบบลงบัญชีตามรหัสบัญชีของหมวดหลัก (1 ใน 16 หมวดเดิม)
     · ผังบัญชีและการจับคู่รหัสบัญชีเดิมไม่ถูกแก้: expAcc(หมวดที่สร้างเอง) = expAcc(หมวดหลัก) เสมอ
     · เก็บที่ DB.map.dgExp = { ชื่อหมวดใหม่: ชื่อหมวดหลัก } · ชื่อหมวดใหม่ถูกต่อท้ายรายการหมวดเดิมให้เลือกได้ทุกที่ที่ใช้หมวดค่าใช้จ่าย
     ลบบล็อกนี้ = หมวดที่สร้างเองหายจากรายการ (รายจ่ายที่บันทึกไว้แล้วจะลงบัญชี "ค่าใช้จ่ายเบ็ดเตล็ด" ตามกติกาเดิมของ expAcc)
     =================================================================================================== 
*/
(()=>{
 const tb=document.querySelector('#buyTabs [data-b="other"]');if(tb&&tb.textContent.trim()==='6 · อื่น ๆ')tb.textContent='6 · บันทึกรายจ่าย';
 const h2=document.querySelector('#b-other .panel>header h2');if(h2&&h2.textContent.trim()==='รายจ่ายอื่น ๆ')h2.textContent='บันทึกรายจ่าย';
 if(typeof EXP_CATS==='undefined'||typeof expAcc!=='function')return;
 const BASE=EXP_CATS.slice();let mine=[];
 const store=()=>{try{return (DB&&DB.map&&DB.map.dgExp)||{};}catch(e){return {};}};
 function sync(){
  const s=store(),names=Object.keys(s).filter(k=>BASE.includes(s[k])&&!BASE.includes(k));
  if(names.join('|')===mine.join('|'))return;
  EXP_CATS.length=0;BASE.forEach(c=>EXP_CATS.push(c));names.forEach(c=>EXP_CATS.push(c));mine=names;
 }
 const ea=expAcc;expAcc=window.expAcc=function(cat){const p=store()[cat];return ea.call(this,p&&BASE.includes(p)?p:cat);};
 const E=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function ui(){
  const sel=document.getElementById('xCat'),lab=sel&&sel.closest('label');if(!lab||document.getElementById('dgExpBox'))return;
  const box=document.createElement('div');box.id='dgExpBox';box.className='dg-expnew';
  box.innerHTML='<button type="button" class="btn gh" data-open>+ สร้างหมวดค่าใช้จ่ายใหม่</button>'+
   '<div class="dg-expnew-f" hidden><label class="f"><span>ชื่อหมวดใหม่</span><input type="text" id="dgExpName" maxlength="60" autocomplete="off"></label>'+
   '<label class="f"><span>ลงบัญชีตามหมวดหลัก</span><select id="dgExpParent">'+BASE.map(c=>'<option>'+E(c)+'</option>').join('')+'</select></label>'+
   '<button type="button" class="btn pri" data-add>เพิ่มหมวด</button></div>';
  lab.after(box);
  const form=box.querySelector('.dg-expnew-f'),nm=box.querySelector('#dgExpName'),par=box.querySelector('#dgExpParent');
  box.addEventListener('click',e=>{
   if(e.target.closest('[data-open]')){form.hidden=!form.hidden;if(!form.hidden){par.value=BASE.includes(sel.value)?sel.value:(store()[sel.value]||BASE[BASE.length-1]);nm.focus();}return;}
   if(!e.target.closest('[data-add]'))return;
   const name=nm.value.trim().replace(/\s+/g,' ');
   if(!name)return toast('พิมพ์ชื่อหมวดใหม่ก่อน');
   if(EXP_CATS.some(c=>c.toLowerCase()===name.toLowerCase()))return toast('มีหมวดชื่อนี้อยู่แล้ว');
   if(typeof DB==='undefined'||!DB||!DB.map)return;
   DB.map.dgExp=Object.assign({},DB.map.dgExp,{[name]:par.value});
   try{logAudit('exp',{id:'',no:name},'save','เพิ่มหมวดค่าใช้จ่าย '+name+' · ลงบัญชีตามหมวด '+par.value);}catch(x){}
   try{save();}catch(x){}
   sync();sel.innerHTML=EXP_CATS.map(c=>'<option>'+E(c)+'</option>').join('');sel.value=name;sel.dispatchEvent(new Event('change',{bubbles:true}));
   nm.value='';form.hidden=true;toast('เพิ่มหมวด '+name+' แล้ว');
  });
 }
 if(typeof openExp==='function'){const oe=openExp;openExp=window.openExp=function(){try{sync();}catch(e){}const r=oe.apply(this,arguments);try{ui();}catch(e){console.warn('dgexp',e);}return r;};}
 try{sync();}catch(e){}setTimeout(()=>{try{sync();}catch(e){}},1500);
 document.addEventListener('click',()=>{try{sync();}catch(e){}},true);   /* ข้อมูลร้านมาจาก server ทีหลัง / สลับร้าน */
})();

/* ===================================================================================================
     LIST v1 — หน้ารายการสินค้า (07) อ่านง่ายขึ้น + กล่องติ๊กเลือกคอลัมน์ · 2026-12-04 (เจ้าของงานเลือก "ทางเลือก ก")
     · เลิกระบายสีทั้งช่องรหัส → แถบสีเล็กหน้าแถว + ป้ายคำใต้ชื่อสินค้า (คำเดิมของระบบ: ถึงจุดสั่งซื้อ / เกินระดับสูงสุด / ไม่เคลื่อนไหวเกิน N เดือน)
       อ่านสถานะจากสิ่งที่ renderStock เดิมวาดไว้ (title + จุดสี) ไม่คำนวณเอง · แถวเตี้ยลง สลับสีพื้นแถว
       คำบนป้ายไม่ได้เป็นข้อความในช่อง: เก็บใน data-label ของป้าย แล้ว CSS วาดให้ (::before attr) → ข้อความของช่องชื่อสินค้ายังเป็น "ชื่อสินค้า" ล้วนเหมือนระบบเดิม
         (พบ 2026-12-04: ถ้าใส่คำเป็นข้อความ ไฟล์ Excel/PDF ของทะเบียนได้ "ไดชาร์จ Toyota Revoเกินระดับสูงสุด" และการค้นหาชื่อสินค้าแบบตรงทั้งข้อความหาไม่เจอ — S286)
         data-label เป็นหนึ่งในแอตทริบิวต์ที่ตัวแปลภาษา (42.js) ดูแลอยู่แล้ว → สลับภาษาแล้วได้ผลเหมือนตอนเป็นข้อความ
     · แถบ "เลือกคอลัมน์ที่แสดง" เหนือตาราง (v2: เห็นกล่องติ๊กทันที): ติ๊ก = แสดง · จำค่าไว้ในเครื่องนี้ · รหัสสินค้าและชื่อสินค้าแสดงเสมอ · ไม่แตะสิทธิ์ (คอลัมน์ที่ระบบซ่อนเองไม่มีในแถบ)
     ลบบล็อกนี้ = กลับเป็นแบบเดิม
     =================================================================================================== 
*/
(()=>{
 const tbl=document.getElementById('stockTbl');if(!tbl||typeof renderStock!=='function')return;
 tbl.classList.add('dg-list');
 function deco(){
  tbl.querySelectorAll('tbody tr').forEach(tr=>{
   const cc=tr.querySelector('td.codecell'),nm=tr.querySelector('td.sc-name');if(!cc||tr.dataset.dgl)return;tr.dataset.dgl='1';
   const dots=[...cc.querySelectorAll('.flagdots i')].map(i=>i.style.background);
   const words=(cc.title||'').split(' · คลิก')[0].split(' · ').map(s=>s.trim()).filter(Boolean);
   if(dots.length){cc.style.setProperty('--dgl',dots[0]);tr.classList.add('dg-flag');}
   if(nm&&words.length&&dots.length){const box=document.createElement('div');box.className='dgl-tags';
    words.forEach((w,i)=>{const s=document.createElement('span');s.dataset.label=w;s.style.setProperty('--dgl',dots[i]||dots[0]);box.append(s);});nm.append(box);}
  });
 }
 const rs=renderStock;renderStock=window.renderStock=function(){const r=rs.apply(this,arguments);try{deco();}catch(e){console.warn('dglist',e);}return r;};
 new MutationObserver(()=>{try{deco();}catch(e){}}).observe(tbl.tBodies[0],{childList:true});
 deco();

 /* ---- กล่องติ๊กเลือกคอลัมน์ (v2 · 2026-12-04 เจ้าของงานแจ้งว่ามองไม่เห็นปุ่ม "คอลัมน์" เดิมที่อยู่มุมขวา) ----
      แถบเหนือตาราง เต็มความกว้าง: เห็นกล่องติ๊กของทุกคอลัมน์ทันทีไม่ต้องกดเปิด · ปุ่มหัวแถบ พับ/กาง แถบได้ (จำไว้ในเครื่องนี้)
      ติ๊ก = แสดง · ลำดับ รหัสสินค้า ชื่อสินค้า แสดงเสมอ (ไม่มีกล่องติ๊ก) · คอลัมน์ที่ระบบซ่อนเอง (สิทธิ์ / เมนู 11.1) ไม่มีในแถบ → ไม่แตะสิทธิ์
      จำคอลัมน์ที่ซ่อนด้วยชื่อหัวตารางภาษาไทย (data-lbl ของ 25.js) → สลับภาษาแล้วค่าที่เลือกไม่หาย · ซ่อน/แสดงแล้วให้ REG v1 จัดความกว้างใหม่ทันที */
 const KEY='dgStockCols',KEYO='dgStockColsOpen',LOCK=/^ลำดับ$|รหัสสินค้า|ชื่อสินค้า/;   /* แสดงเสมอ: ลำดับ (ช่องติ๊กเลือกแถว) รหัสสินค้า ชื่อสินค้า — ไม่มีกล่องติ๊กในแถบ */
 let hid=[];try{hid=JSON.parse(localStorage.getItem(KEY)||'[]')||[];}catch(e){}
 let open=true;try{open=localStorage.getItem(KEYO)!=='0';}catch(e){}
 const st=document.createElement('style');document.head.append(st);
 const clean=t=>(t||'').replace(/^\s*\d+\s*·\s*/,'').replace(/[▴▾]/g,'').replace(/\s+/g,' ').trim();
 const heads=()=>{const keep=st.textContent;st.textContent='';          /* อ่านว่าระบบซ่อนคอลัมน์ไหนเองอยู่แล้ว โดยไม่นับที่กล่องนี้ซ่อน */
  const r=[...tbl.querySelectorAll('thead tr:first-child th')].map((th,i)=>({i:i+1,k:clean(th.dataset.lbl||th.textContent),t:clean(th.textContent),off:getComputedStyle(th).display==='none'})).filter(h=>h.k);
  st.textContent=keep;return r;};
 const wrap=tbl.closest('.scroll')||tbl,bar=document.createElement('div');bar.className='dgl-bar';
 bar.innerHTML='<button type="button" class="dgl-btn"><i class="dgl-ic" aria-hidden="true"></i><span>เลือกคอลัมน์ที่แสดง</span><b class="dgl-n"></b><i class="dgl-car" aria-hidden="true"></i></button><div class="dgl-pop"></div>';
 wrap.before(bar);
 const btn=bar.firstChild,pop=bar.lastChild,cnt=btn.querySelector('.dgl-n');
 const apply=()=>{const hs=heads(),on=hs.filter(h=>!h.off),cut=on.filter(h=>hid.includes(h.k)&&!LOCK.test(h.k));
  st.textContent=cut.map(h=>'#stockTbl tr>*:nth-child('+h.i+'){display:none}').join('');
  cnt.textContent=(on.length-cut.length)+'/'+on.length;cnt.classList.toggle('is-cut',cut.length>0);
  try{if(window.DG_REG)DG_REG.run('stockTbl');}catch(e){}return on;};
 function paint(){const on=apply();pop.textContent='';
  on.forEach(h=>{if(LOCK.test(h.k))return;const l=document.createElement('label'),c=document.createElement('input'),sp=document.createElement('span');
   c.type='checkbox';c.dataset.t=h.k;c.checked=!hid.includes(h.k);sp.textContent=h.t||h.k;l.append(c,sp);pop.append(l);});
  const all=document.createElement('button');all.type='button';all.className='dgl-all';all.dataset.all='1';all.textContent='แสดงทุกคอลัมน์';pop.append(all);}
 const show=()=>{pop.hidden=!open;bar.classList.toggle('is-open',open);btn.setAttribute('aria-expanded',String(open));};
 btn.onclick=()=>{open=!open;try{localStorage.setItem(KEYO,open?'1':'0');}catch(x){}show();};
 pop.addEventListener('change',e=>{const c=e.target.closest('input[data-t]');if(!c)return;const t=c.dataset.t;hid=hid.filter(x=>x!==t);if(!c.checked)hid.push(t);
  try{localStorage.setItem(KEY,JSON.stringify(hid));}catch(x){}apply();});
 pop.addEventListener('click',e=>{if(!e.target.closest('[data-all]'))return;hid=[];try{localStorage.removeItem(KEY);}catch(x){}paint();});
 /* หัวตารางเปลี่ยน (ข้อมูลร้านโหลดเสร็จ / สลับภาษา / สิทธิ์) → วาดกล่องใหม่ */
  let tm=0;new MutationObserver(recs=>{
  if(recs.every(m=>{const n=[...m.addedNodes,...m.removedNodes];return n.length&&n.every(x=>x.nodeType===1&&x.classList.contains('pkg-measure'));}))return;   /* ตัววัดชั่วคราวของ 25.js ไม่นับ */
  clearTimeout(tm);tm=setTimeout(()=>{try{paint();}catch(e){console.warn('dglist',e);}},200);}).observe(tbl.tHead,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','class','style']});
 show();paint();setTimeout(paint,1500);
})();

/* ===================================================================================================
     SHARE v1 — ส่งเอกสารให้ลูกค้าเป็นลิงก์ (LINE) · 2026-12-04 (เจ้าของงานเลือก "ลิงก์สุ่มเดายาก หมดอายุ 30 วัน")
     · ปุ่ม "ส่งลิงก์" บนแถบด้านขวา ใต้ปุ่มพิมพ์ (มีเมื่อเอกสารพิมพ์ได้) — ใช้แผ่นเอกสารชุดเดียวกับที่ปุ่มพิมพ์เดิมสร้าง (เฉพาะต้นฉบับ)
       โดยกดปุ่มพิมพ์เดิมแบบไม่เปิดหน้าต่างเครื่องพิมพ์ แล้วส่งแผ่นนั้นให้ server เก็บ (POST /api/share · server/lib/share.ts)
     · ได้ลิงก์ /api/share/<รหัสร้าน>/<โทเคน> : หน้าแสดงชื่อเอกสาร เลขที่ ลูกค้า ชื่อร้าน + เอกสาร เปิดได้โดยไม่ต้องเข้าระบบ 30 วัน
     · การ์ดผลลัพธ์: คัดลอกลิงก์ · ส่งทาง LINE · ยกเลิกลิงก์ของเอกสารนี้
     ลบบล็อกนี้ = ไม่มีปุ่มส่งลิงก์ (ลิงก์ที่สร้างไว้แล้วยังใช้ได้จนหมดอายุ)
     =================================================================================================== 
*/
(()=>{
 const IC='<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>';
 const vis=e=>!!e&&!e.hidden&&e.getClientRects().length>0;
 const T=e=>(e&&e.textContent||'').replace(/\s+/g,' ').trim();
 const say=m=>{try{toast(m);}catch(e){}};
 const card=document.createElement('div');card.className='dg-nextdoc dg-share';card.hidden=true;card.dataset.noTranslate='';document.body.append(card);
 let cur=null;
 function showCard(d){
  cur=d;
  card.innerHTML='<b></b><p></p><input type="text" readonly class="dg-share-url"><div class="acts"><button type="button" class="btn pri" data-a="copy">คัดลอกลิงก์</button>'+
   '<button type="button" class="btn pri dg-line" data-a="line">ส่งทาง LINE</button><button type="button" class="btn gh" data-a="revoke">ยกเลิกลิงก์ของเอกสารนี้</button><button type="button" class="btn gh" data-a="close">ปิด</button></div>';
  card.querySelector('b').textContent='ลิงก์เอกสาร '+d.no;
  card.querySelector('p').textContent='ใช้ได้ถึง '+d.until+' · ผู้ที่มีลิงก์เปิดดูเอกสารนี้ได้โดยไม่ต้องเข้าระบบ';
  const u=card.querySelector('input');u.value=d.url;card.hidden=false;u.focus();u.select();
 }
 card.addEventListener('click',async e=>{
  const b=e.target.closest('[data-a]');if(!b||!cur)return;const a=b.dataset.a;
  if(a==='close'){card.hidden=true;return;}
  if(a==='copy'){const u=card.querySelector('input');u.select();
   try{await navigator.clipboard.writeText(cur.url);}catch(x){try{document.execCommand('copy');}catch(y){}}
   say('คัดลอกลิงก์แล้ว');return;}
  if(a==='line'){window.open('https://line.me/R/share?text='+encodeURIComponent(cur.title+' '+cur.no+'\n'+cur.url),'_blank','noopener');return;}
  if(a==='revoke'){
   try{const r=await fetch('/api/share?no='+encodeURIComponent(cur.no),{method:'DELETE',credentials:'same-origin'});
    if(!r.ok)throw 0;card.hidden=true;say('ยกเลิกลิงก์ของ '+cur.no+' แล้ว');}catch(x){say('ยกเลิกลิงก์ไม่สำเร็จ ลองใหม่อีกครั้ง');}
  }
 });
 /* แผ่นเอกสาร (ต้นฉบับ) จากปุ่มพิมพ์เดิม โดยไม่เปิดหน้าต่างเครื่องพิมพ์ */
 function capture(op){
  return new Promise(res=>{
   const real=window.print,copy0=window.DGPrint?DGPrint.copy:true;let done=false;
   /* แก้ 2026-12-07 (ก8 / บั๊ก 12): การส่งลิงก์ไม่ใช่การพิมพ์ — ระหว่างที่ปุ่มพิมพ์เดิมสร้างแผ่นเอกสารให้ ไม่ถามเหตุผลพิมพ์ซ้ำ ไม่นับครั้งที่พิมพ์ (DG_NOT_A_PRINT)
      ไม่ลงประวัติ 'print' (หน้าต่างใบตัดสต็อก 4.1 ไม่มีปุ่มส่งลิงก์ จึงไม่มีสถานะ "พิมพ์แล้ว" ให้ถอน) */
   const la=window.logAudit;
   window.DG_NOT_A_PRINT=true;
   if(typeof la==='function')window.logAudit=function(kind,doc,act){if(act==='print')return;return la.apply(this,arguments);};
   const undo=()=>{delete window.DG_NOT_A_PRINT;if(typeof la==='function')window.logAudit=la;};
   const end=v=>{if(done)return;done=true;undo();window.print=real;if(window.DGPrint)DGPrint.copy=copy0;clearTimeout(tm);
    try{window.dispatchEvent(new Event('afterprint'));}catch(e){}res(v);};
   const tm=setTimeout(()=>end(null),20000);
   if(window.DGPrint)DGPrint.copy=false;
   window.print=()=>{const st=document.getElementById('printStage'),name=document.title;
    const sheets=st?[...st.querySelectorAll('.sheetpage')].filter(p=>{const c=p.querySelector('.copybox');return !(c&&/^สำเนา/.test(c.textContent.trim()));}):[];
    end(sheets.length?{sheets,name}:null);};
   try{op.click();}catch(e){end(null);}
  });
 }
 async function share(m,btn){
  const op=[...m.querySelectorAll('.pkg-print-main')].find(vis);if(!op||btn.disabled)return;
  btn.disabled=true;
  try{
   if(/▾/.test(T(op)))say('เลือกแบบเอกสารจากเมนูพิมพ์ ระบบจะสร้างลิงก์จากแบบที่เลือก');
   const got=await capture(op);if(!got)return say('ยังสร้างลิงก์ไม่ได้ — บันทึกเอกสารให้พิมพ์ได้ก่อน');
   const s0=got.sheets[0],parts=String(got.name||'').replace(/\.pdf$/i,'').split('_');
   const title=T(s0.querySelector('.dtitle'))||parts[0]||'เอกสาร';
   const no=T(s0.querySelector('.dfields td'))||parts[1]||'';
   if(!no||/ยังไม่บันทึก/.test(no))return say('บันทึกเอกสารให้มีเลขที่ก่อนส่งลิงก์');
   const body={kind:m.id,no,title,cust:parts.length>2?parts.slice(2).join(' '):'',shopName:T(s0.querySelector('.bname')),html:got.sheets.map(p=>p.outerHTML).join('')};
   let r;try{r=await fetch('/api/share',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body)});}catch(x){r=null;}
   if(!r||!r.ok)return say(r&&r.status===413?'เอกสารใหญ่เกินกว่าจะส่งเป็นลิงก์ได้':r&&r.status===401?'เข้าสู่ระบบใหม่แล้วลองอีกครั้ง':r&&r.status===403&&(await r.clone().json().catch(()=>({}))).error==='forbidden'?'บัญชีนี้ไม่มีสิทธิ์พิมพ์เอกสารนี้':'สร้างลิงก์ไม่สำเร็จ ลองใหม่อีกครั้ง');   /* 2026-12-07: server ตรวจสิทธิ์พิมพ์ของเอกสารชนิดนั้น (server/lib/share.ts SHARE_ROWS) ข้อความเดิมของ 53.js */
   const j=await r.json();let until='';try{until=thDate(String(j.expires).slice(0,10));}catch(x){until=String(j.expires).slice(0,10);}
   showCard({no,title,url:location.origin+j.url,until});
  }finally{btn.disabled=false;}
 }
 function attach(m){
  const g=m.querySelector('.pkg-side-tools.pkg-rail .dg-flow');if(!g||g.querySelector('.s-share'))return;
  const bp=g.querySelector('.s-print');if(!bp)return;
  const b=document.createElement('button');b.type='button';b.className='pkg-side-btn s-share';b.hidden=true;
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+IC+'</svg><span class="pkg-rail-lbl">ส่งลิงก์</span>';
  b.title='สร้างลิงก์เอกสารนี้ส่งให้ลูกค้า (เช่น ทาง LINE)';
  g.append(b);b.onclick=()=>share(m,b);
  const sync=()=>{const h=bp.hidden;if(b.hidden!==h){b.hidden=h;m.dispatchEvent(new Event('scroll'));}};
  new MutationObserver(sync).observe(bp,{attributes:true,attributeFilter:['hidden']});sync();
 }
 const scan=()=>document.querySelectorAll('.modal').forEach(m=>{try{attach(m);}catch(e){console.warn('dgshare',m.id,e);}});
 scan();setTimeout(scan,1200);document.addEventListener('click',()=>setTimeout(scan,30),true);
})();

/* ===================================================================================================
     REG v1 — ตารางทะเบียนทุกหน้า: ความกว้างคอลัมน์ตามเนื้อหาจริง หน่วย rem · 2026-12-04 (เจ้าของงานสั่ง)
     ปัญหาเดิม: ความกว้างคิดจากตัวเลข px ที่เขียนไว้ที่หัวตาราง คอลัมน์ชื่อ (ลูกค้า / สินค้า) ได้แค่ที่ที่เหลือ บางหน้าเหลือ 130px
       ทะเบียนรถ รุ่นรถ ชื่อ ถูกตัดขึ้นบรรทัดใหม่กลางข้อความ ปุ่มจัดการซ้อน 3 ชั้น แถวสูง 120px
     ของใหม่ (เฉพาะจอคอมพิวเตอร์ ช่วงเดียวกับที่ระบบเดิมใช้ตารางแบบล็อกคอลัมน์ · มือถือ/แท็บเล็ตใช้การ์ดเดิม · การพิมพ์ไม่เกี่ยว: ระบบพิมพ์จาก #printStage):
       1. วัดความกว้างที่เนื้อหาแต่ละคอลัมน์ต้องใช้จริง — ให้เบราว์เซอร์จัดตารางแบบอัตโนมัติชั่วขณะแล้วอ่านค่า 2 รอบ
          (รอบแรกทั้งช่อง · รอบสองเฉพาะบรรทัดหลัก ไม่นับบรรทัดย่อยตัวเล็ก) สลับ class ในงานเดียวกัน ไม่มีการวาดจอคั่นกลาง ไม่เพิ่ม/ลบ node ในแถว
       2. แต่ละคอลัมน์มี 3 ค่า (rem ปัดทีละ 0.125): กว้างสุด mx = ทุกข้อความอยู่บรรทัดเดียว · แคบสุด mn · แคบสุดสำหรับจอเล็ก fl
            ลำดับ รูป ปุ่มจัดการ ตัวเลข วันที่ เลขที่ สถานะ : ไม่ขึ้นบรรทัดใหม่กลางข้อความ ลดได้เฉพาะบรรทัดย่อยตัวเล็ก (ย่อด้วย … ชี้เมาส์เห็นข้อความเต็ม)
            ข้อความธรรมดา (soft)                        : ขึ้นบรรทัดที่ 2 ตรงช่องว่างได้ ไม่แคบกว่าคำที่ยาวที่สุด
            ข้อความยาวเกิน 16rem (ที่อยู่ รายละเอียด)      : กว้าง 16–20rem ขึ้น 2 บรรทัดเสมอ · จอเล็กลดได้ถึง 9rem
            หัวตารางยาวกว่าข้อมูล → หัวตารางขึ้น 2 บรรทัดตรงรอยต่อคำ (Intl.Segmenter)
       3. คอลัมน์หลัก = คอลัมน์ข้อความแรกที่หัวมีคำว่า "ชื่อ" (ไม่มี = คอลัมน์ข้อความแรก: ลูกค้า / ผู้ขาย / รายการ) ตัวหนา
          ได้ที่ว่างก่อนคอลัมน์อื่น (ไม่เกิน 1.5 เท่าของที่ต้องใช้) ที่เหลือเบราว์เซอร์แบ่งให้ทุกคอลัมน์ตามสัดส่วน
       4. ที่ไม่พอ ลดตามลำดับ: ช่องไฟซ้ายขวาของช่องเหลือ 5px (dg-tight)
          → ขั้น 1: ข้อความธรรมดาขึ้น 2 บรรทัด คอลัมน์หลักเหลือ 14rem บรรทัดย่อยย่อด้วย … — ที่ที่มีให้คอลัมน์ที่ทำให้บรรทัดย่อยเห็นครบได้มากช่องที่สุดก่อน
          → ขั้น 2: ปุ่มจัดการเป็น 2 แถว (ตารางที่แถวสูง 2 บรรทัดอยู่แล้ว: ใช้ก่อนการย่อบรรทัดย่อย ถ้าทำให้เห็นครบเพิ่มชัดเจน)
          → ขั้น 3: mn→fl คอลัมน์หลักเหลือ 10rem
          ยังไม่พอ → ใช้ค่า mn (คอลัมน์หลักเต็มที่) แล้วเลื่อนตารางซ้ายขวา และตรึงคอลัมน์ปุ่มจัดการไว้ที่ขอบขวา (dg-pin) กดได้โดยไม่ต้องเลื่อน
          รหัส / เลขที่ (.mono) อยู่บรรทัดเดียวทุกขนาดจอ
          ทะเบียนรถ (รอบ 4 · เจ้าของงานสั่ง 2026-12-04 "การแสดงผลทะเบียนให้แก้ไขเป็น 2 บรรทัดได้ โดยให้จังหวัดมาเป็นบรรทัดที่สอง" — แทนคำสั่งรอบ 3 ที่ให้อยู่บรรทัดเดียว):
            ที่พอ = บรรทัดเดียวเหมือนเดิม · ที่ไม่พอ (หลัง dg-tight) และแถวของตารางสูง 2 บรรทัดอยู่แล้ว → จังหวัดลงบรรทัดที่ 2 ทั้งคอลัมน์พร้อมกัน (class dg-pl2)
            ทำก่อนขั้น 1 — คอลัมน์ทะเบียนแคบลงราว 5rem ที่ได้คืนไปให้คอลัมน์ชื่อและบรรทัดย่อย · แถวไม่สูงขึ้น (สูง 2 บรรทัดอยู่แล้ว)
            วิธี: ครอบชื่อจังหวัดท้ายข้อความด้วย <span class="dg-prov"> (ข้อความในช่องเท่าเดิมทุกตัวอักษร — ค้นหา / ส่งออก / พิมพ์ ไม่เปลี่ยน) แล้วให้ CSS จัดเป็นบรรทัดของตัวเอง
            ใช้กับคอลัมน์ที่หัวมีคำว่า "ทะเบียน" (ไม่ใช่เลขทะเบียนสินทรัพย์) ที่มีช่องเป็น "เลขทะเบียน จังหวัด" อย่างน้อย 1 ช่อง — ช่องที่ไม่ใช่รูปนี้ (รถที่ไม่ได้กรอกจังหวัด ฯลฯ) อยู่บรรทัดเดียวตามเดิม ความกว้างของช่องนั้นถูกนับตอนวัดจึงไม่ถูกตัด · PLATE2='always' = 2 บรรทัดเสมอ
       5. ค่าที่วัดได้ "โตได้อย่างเดียว" ในหนึ่งการเปิดหน้า → เรียงลำดับ/เปลี่ยนหน้าแล้วคอลัมน์ไม่กระโดด (กติกาเดิมของเจ้าของโปรเจกต์)
          เริ่มจำใหม่เมื่อ: ข้อความหัวตารางเปลี่ยน (สลับภาษา) · ฟอนต์โหลดเสร็จ
          จำเฉพาะค่าที่วัดตอนหน้าจอนิ่งแล้ว 0.3 วินาที — สภาพชั่วคราวระหว่างที่ระบบวาดแถวแล้วสคริปต์แพ็กเกจแต่งแถวตามหลัง ไม่ถูกจำ
          ตารางว่าง (ค้นหา / กรองแล้วไม่เหลือแถว): คงความกว้างคอลัมน์ของรอบล่าสุดที่มีแถวไว้ทั้งชุด ไม่วัดและไม่จำค่าจากตารางที่ไม่มีแถว (หัวตารางไม่ขยับ · ล้างตัวกรองแล้วได้ความกว้างเดิม)
       6. เขียนค่าเป็น rem ลงใน <colgroup class="dg-cols"> ของบล็อกนี้เอง · colgroup เดิม (25.js) ยังอยู่ครบ แต่ CSS ของบล็อกนี้พักไว้เฉพาะตารางที่บล็อกนี้ดูแล
     ไม่แตะ: ขนาดตัวอักษร ความสูงแถวของช่องข้อความ ขนาดปุ่ม (ค่าที่เจ้าของโปรเจกต์ตั้งไว้ใน 01.css) — ช่องปุ่มจัดการที่เป็น 2 แถวใช้ช่องไฟบนล่าง .25rem (ไม่งั้นแถวสูง 89px)
             ร้านที่ตั้งความกว้างเองในเมนู 11.1 (DB.regCols[ตาราง].w) → บล็อกนี้ปิดตัวเองสำหรับตารางนั้น ใช้ค่าของร้านตามเดิม
             คอลัมน์ที่ซ่อนจาก 11.1 / สิทธิ์ / กล่องเลือกคอลัมน์ ยังซ่อนตามเดิม (นับเฉพาะคอลัมน์ที่แสดงอยู่)
     ตรวจ: DG_REG.last.<ตาราง> = ผลคำนวณรอบล่าสุด (mx / mn / fl / ค่าที่ใช้) · DG_REG.run('<ตาราง>') = คำนวณใหม่ · DG_REG.reset('<ตาราง>') = ลืมค่าที่จำไว้แล้วคำนวณใหม่
     ลบบล็อกนี้ (และ REG v1 ใน 94-dg-ux.css) = ทุกตารางกลับไปใช้ความกว้างของ 25.js
     =================================================================================================== */
(()=>{
 const L=window.PKG_REG_LAYOUT;if(!L||!Array.isArray(L.ids))return;
 const MQ='(min-width:1401px),(min-width:1101px) and (pointer:fine)',DESK=matchMedia(MQ);
 const remPx=()=>parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
 const lbl=th=>((th.dataset.lbl||th.textContent||'').replace(/[▴▾]/g,'').replace(/\s+/g,' ').trim());
 /* ชนิดคอลัมน์: กติกาเดียวกับ 25.js (colKind) — "text" = คอลัมน์ชื่อ / คำอธิบาย ที่หัวตารางไม่ได้เขียนความกว้างไว้ */
 const kindOf=th=>{const t=lbl(th)||'ช่องปุ่มจัดการ';
  return th.classList.contains('pkg-seq')?'seq':th.hasAttribute('data-fixw')?'fix':/^(จัดการ|ช่องปุ่มจัดการ)$/.test(t)?'act':/^รูป/.test(t)?'img'
   :/^(เลขบัตร|เลขประจำตัว|เลขผู้เสียภาษี|เลขที่|เอกสารเลขที่)/.test(t)?'code':/^(เบอร์โทร|โทรศัพท์|มือถือ)/.test(t)?'tel':parseFloat(th.style.width)?'px'
   :th.classList.contains('num')?'num':th.classList.contains('ctr')?'ctr':/^(เลขที่|รหัส)/.test(t)?'code':'text';};
 const cv=document.createElement('canvas').getContext('2d');
 let seg=null;try{seg=new Intl.Segmenter('th',{granularity:'word'});}catch(e){}
 /* หัวตาราง: full = บรรทัดเดียว · two = แบ่ง 2 บรรทัดตรงรอยต่อคำที่ทำให้สองบรรทัดยาวใกล้กันที่สุด (หัวสั้นไม่แบ่ง) */
 function headNeed(th,r,seq){
  const cs=getComputedStyle(th),up=cs.textTransform==='uppercase',ls=cs.letterSpacing==='normal'?'0px':cs.letterSpacing;
  const m=(s,c)=>{cv.font=c.fontStyle+' '+c.fontWeight+' '+c.fontSize+' '+c.fontFamily;try{cv.letterSpacing=ls;}catch(e){}return cv.measureText(up?s.toUpperCase():s).width;};
  const clean=s=>s.replace(/[▴▾]/g,'').replace(/\s+/g,' ').trim(),lines=[];let cur='';
  /* หัว 2 ส่วน (คำบน / คำล่างตัวเล็ก หรือมี <br>): แต่ละส่วนคือหนึ่งบรรทัด ไม่แบ่งซ้ำ (กติกาเดิม 2026-10-08) */
  th.childNodes.forEach(n=>{
   if(n.nodeType===3){cur+=n.textContent;return;}
   if(n.nodeType!==1||n.classList.contains('pkg-measure')||n.classList.contains('sarr')||/^(INPUT|BUTTON|SELECT|IMG|SVG)$/i.test(n.tagName))return;
   if(n.tagName==='BR'){lines.push([clean(cur),cs]);cur='';return;}
   if(/^(DIV|P)$/.test(n.tagName)){if(clean(cur))lines.push([clean(cur),cs]);cur='';lines.push([clean(n.textContent),getComputedStyle(n)]);return;}
   cur+=n.textContent;});
  if(clean(cur))lines.push([clean(cur),cs]);
  const pad=(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0)+3,full=Math.max(0,...lines.map(([t,c])=>m(t,c)));
  const ctl=Math.max(0,...[...th.querySelectorAll('input,button,select,img,svg')].map(e=>e.getBoundingClientRect().width));
  if(seq)return{full:Math.max(full,ctl)+pad,two:Math.max(full,ctl)+pad};       /* ลำดับ: กล่องติ๊กอยู่ใต้คำ */
  let two=full;
  if(lines.length===1&&full>5.5*r){const t=lines[0][0],ps=seg?[...seg.segment(t)].map(x=>x.segment):t.split(/(?<= )/);
   for(let k=1;k<ps.length;k++){const a=ps.slice(0,k).join('').trim(),b=ps.slice(k).join('').trim();if(a.length<3||b.length<3)continue;two=Math.min(two,Math.max(m(a,cs),m(b,cs)));}}
  return{full:full+ctl+pad,two:two+ctl+pad};
 }
 /* ปุ่มหลายปุ่ม: ความกว้างน้อยสุดที่เรียงตามลำดับเดิมแล้วได้ไม่เกิน 2 แถว */
 function twoRows(ws,gap){
  const n=ws.length,s=(a,b)=>ws.slice(a,b).reduce((x,y)=>x+y,0)+gap*Math.max(0,b-a-1);if(n<2)return ws[0]||0;
  let best=Infinity;for(let k=1;k<n;k++)best=Math.min(best,Math.max(s(0,k),s(k,n)));return best;
 }
 const seen={},last={},pend={},plMem={},KEEP=300;                     /* seen: ตาราง → {คอลัมน์: px มากสุดที่เคยวัด} · last: ผลคำนวณรอบล่าสุด · pend: ค่าที่วัดแล้วรอจำ (ดู run) */
 const rules={},st=document.createElement('style');st.id='dg-regv1-css';document.head.append(st);
 const paintRules=()=>{const t='@media '+MQ+'{\n'+Object.keys(rules).sort().map(k=>rules[k]).join('\n')+'\n}';if(st.textContent!==t)st.textContent=t;};
 const stored=(id,n)=>{try{const s=DB.regCols&&DB.regCols[id];return !!(s&&s.w&&s.w.length===n);}catch(e){return false;}};
 /* ทะเบียนรถ 2 บรรทัด (รอบ 4): 'need' = เฉพาะตารางที่ที่ไม่พอและแถวสูง 2 บรรทัดอยู่แล้ว · 'always' = ทุกตารางที่มีคอลัมน์ทะเบียนรถ · 'off' = บรรทัดเดียวเสมอ (แบบรอบ 3) */
 const PLATE2='need';
 let PV=null;const provs=()=>{if(!PV){PV=new Set();try{PROVINCES.forEach(p=>PV.add(String(p)));}catch(e){}}return PV;};
 /* ช่องทะเบียนรถ "กข 1234 จังหวัด" → ครอบชื่อจังหวัดด้วย <span class="dg-prov"> (ครั้งเดียวต่อช่อง ข้อความเท่าเดิม) · คืน 1 = เป็นทะเบียน+จังหวัด · 0 = ช่องว่าง / "-" · -1 = ไม่ใช่ */
 function wrapPlate(td){
  if(td.querySelector('.dg-prov'))return 1;
  const t=td.textContent.replace(/\s+/g,' ').trim();if(!t||t==='-')return 0;
  const k=t.lastIndexOf(' ');if(k<1)return -1;const pv=t.slice(k+1);if(!provs().has(pv))return -1;
  const tw=document.createTreeWalker(td,NodeFilter.SHOW_TEXT);let n,ln=null;while((n=tw.nextNode()))if(n.nodeValue.trim())ln=n;
  if(!ln||ln.parentElement.closest('button,a,input,select,textarea'))return -1;
  const v=ln.nodeValue,j=v.lastIndexOf(pv);if(j<1||v.slice(j+pv.length).trim()||!/\s/.test(v[j-1]))return -1;
  const sp=document.createElement('span');sp.className='dg-prov';sp.textContent=pv;
  const tail=ln.splitText(j);tail.nodeValue=tail.nodeValue.slice(pv.length);ln.parentNode.insertBefore(sp,tail);if(!tail.nodeValue)tail.remove();
  return 1;
 }
 function off(tbl){
  if(!tbl.classList.contains('dg-regv1'))return;
  tbl.classList.remove('dg-regv1','dg-tight','dg-pin','dg-pl2');const cg=tbl.querySelector(':scope>colgroup.dg-cols');if(cg)cg.remove();tbl.querySelectorAll(':scope>tbody>tr>td.dg-stk').forEach(td=>td.classList.remove('dg-stk'));['--dg-minw','--dg-pinpad','--dg-pinbg'].forEach(k=>tbl.style.removeProperty(k));if(tbl.parentElement)tbl.parentElement.style.removeProperty('scroll-padding-right');
  if(rules[tbl.id]){delete rules[tbl.id];paintRules();}
 }
 function run(id){
  const tbl=document.getElementById(id);if(!tbl||!tbl.tHead||!tbl.tHead.rows[0]||!tbl.tBodies[0])return;
  const all=[...tbl.tHead.rows[0].cells];
  if(!DESK.matches||stored(id,all.length)){off(tbl);return;}
  const wrap=tbl.parentElement;if(!wrap)return;watch(wrap);if(!tbl.getClientRects().length)return;
  const wcs=getComputedStyle(wrap),W=wrap.clientWidth-(parseFloat(wcs.paddingLeft)||0)-(parseFloat(wcs.paddingRight)||0)-2;if(W<200)return;
  const r=remPx(),sx=wrap.scrollLeft,wx=window.scrollX,wy=window.scrollY;
  const kinds=all.map(kindOf),vis=all.map(th=>getComputedStyle(th).display!=='none');
  /* ตารางว่าง (ค้นหา / กรองแล้วไม่เหลือแถว): คงความกว้างคอลัมน์ของรอบล่าสุดที่มีแถวไว้ทั้งชุด — หัวตารางไม่ขยับ และไม่มีการวัด / จำค่าจากตารางที่ไม่มีแถว
     เงื่อนไข: หัวตารางและคอลัมน์ที่แสดงเหมือนรอบนั้น · กรอบตารางไม่แคบลง และไม่กว้างขึ้นเกิน 1.5rem (แถบเลื่อนของหน้าหายเมื่อหน้าสั้นลง) · ไม่เข้าเงื่อนไข = คำนวณตามปกติ */
  const hs=all.map((th,i)=>(vis[i]?'1':'0')+(th.textContent||'').replace(/\s+/g,' ').trim()).join('|'),W0=Math.floor(W/r*8)/8;
  if(![...tbl.tBodies[0].rows].some(tr=>!tr.querySelector(':scope>td[colspan]')&&tr.getClientRects().length)){const L0=last[id];
   if(L0&&L0.n>0&&L0.hs===hs&&W0>=L0.W-1e-6&&W0<=L0.W+1.5&&tbl.classList.contains('dg-regv1')&&tbl.querySelector(':scope>colgroup.dg-cols'))return;}
  /* คอลัมน์หลัก = คอลัมน์ข้อความแรกที่หัวมีคำว่า "ชื่อ" · ไม่มี → คอลัมน์ข้อความแรก (ลูกค้า / ผู้ขาย / รายการ / รายละเอียด) */
  /* หัวตาราง → ช่องในแถว: ปกติตำแหน่งเดียวกัน · บางตาราง (หน้าต่างเลือกเอกสาร) หัวที่ซ่อนไม่มีช่องคู่ในแถว → นับเฉพาะหัวที่แสดง · โครงสร้างอื่น = ไม่แตะ */
  const tr0=[...tbl.tBodies[0].rows].find(tr=>!tr.querySelector(':scope>td[colspan]')),nc=tr0?tr0.cells.length:all.length;
  const ci=nc===all.length?all.map((th,i)=>i):nc===vis.filter(Boolean).length?(k=>all.map((th,i)=>vis[i]?k++:-1))(0):null;
  if(!ci){off(tbl);return;}
  const texts=all.map((th,i)=>vis[i]&&kinds[i]==='text'?i:-1).filter(i=>i>=0);
  let P=texts.find(i=>/ชื่อ/.test(lbl(all[i])));if(P===undefined)P=texts[0];
  /* หน้าตาคอลัมน์หลักต้องมีก่อนวัด (ตัวหนากว้างกว่าตัวปกติ) */
  const cell=' #'+id.replace(/[^\w-]/g,'\\$&')+'.dg-regv1>tbody>tr>td:nth-child(',sel=n=>cell.replace('.dg-regv1>','.dg-regv1:not(.dg-reg-m)>')+n+')';
  /* ตัวหนา: ทะเบียนทุกตาราง · ตารางที่รับมาเพิ่ม (dg-list2) เฉพาะเมื่อคอลัมน์หลักเป็นคอลัมน์ชื่อ */
  const bold=P!==undefined&&(!tbl.classList.contains('dg-list2')||/ชื่อ/.test(lbl(all[P])));
  const pre=!bold?'':cell+(ci[P]+1)+'){font-weight:600;color:#101828}'+cell+(ci[P]+1)+') :is(.hint,.dgl-tags){font-weight:400}';
  if(!(rules[id]||'').startsWith(pre)||(!pre&&rules[id])){rules[id]=pre;paintRules();}
  /* คอลัมน์ทะเบียนรถที่แบ่ง 2 บรรทัดได้ (PL): หัวมีคำว่า "ทะเบียน" (ไม่ใช่ "เลขทะเบียน" / "เลขที่ทะเบียน" ของสินทรัพย์) และทุกช่องที่มีข้อความเป็น "เลขทะเบียน จังหวัด"
     การครอบ span เป็นการแก้ DOM ของบล็อกนี้เอง → ทิ้งรายการที่ตัวเฝ้าดู (mo) เพิ่งจดไว้ ไม่ให้เรียกวัดซ้ำอีกรอบ */
  const PL=[];
  if(PLATE2!=='off')all.forEach((th,i)=>{if(!vis[i]||i===P||ci[i]<0||/^(act|seq|img)$/.test(kinds[i])||!/ทะเบียน/.test(lbl(th))||/เลข(ที่)?ทะเบียน/.test(lbl(th)))return;
   let ok=0,bad=0;[...tbl.tBodies[0].rows].forEach(tr=>{if(tr.cells.length!==nc||tr.querySelector(':scope>td[colspan]'))return;const q=wrapPlate(tr.cells[ci[i]]);if(q>0)ok++;else if(q<0)bad++;});
   /* มีช่อง "เลขทะเบียน จังหวัด" อย่างน้อย 1 ช่อง = คอลัมน์ทะเบียนรถ · ช่องที่ไม่ใช่รูปนี้ (รถที่ไม่ได้กรอกจังหวัด ฯลฯ) ไม่ถูกแตะ อยู่บรรทัดเดียวตามเดิม — ความกว้างของช่องนั้นอยู่ในค่าที่วัดรอบสาม (pl2) จึงไม่ถูกตัด
      (เดิม: มีช่องที่ไม่ใช่รูปนี้ช่องเดียว ทั้งคอลัมน์ไม่แบ่ง → ข้อมูลจริงที่มีรถไม่ได้กรอกจังหวัด ทะเบียนจะสลับ 1 / 2 บรรทัดไปมาตามหน้า) · ตารางที่ไม่มีช่องให้ดู ใช้ผลของรอบล่าสุดที่มี */
   const pk=id+'|'+i+'|'+lbl(th);if(ok||bad)plMem[pk]=ok>0;if(plMem[pk])PL.push(i);});
  if(PL.length)mo.takeRecords();
  /* --- วัด: ตารางจัดแบบอัตโนมัติ กว้างเท่าเนื้อหา ทุกบรรทัดไม่ตัด --- */
  tbl.classList.remove('dg-tight','dg-pl2');tbl.classList.add('dg-regv1','dg-reg-m');      /* วัดที่ช่องไฟปกติและทะเบียนบรรทัดเดียวเสมอ (ค่าลดของ dg-tight หักทีหลังครั้งเดียว) */
  const rows=[...tbl.tBodies[0].rows].filter(tr=>tr.cells.length===nc&&!tr.querySelector(':scope>td[colspan]')&&tr.getClientRects().length).slice(0,60);
  const r0=rows[0],read=()=>all.map((th,i)=>vis[i]&&r0?r0.cells[ci[i]].getBoundingClientRect().width:0),data=read();
  const padX=all.map((th,i)=>{if(!vis[i]||!r0)return 18;const c=getComputedStyle(r0.cells[ci[i]]);return (parseFloat(c.paddingLeft)||0)+(parseFloat(c.paddingRight)||0)+2;});
  const btnW={},chipW=all.map(()=>0),isChip=c=>c.matches('.chip,.stbtn,.pill');
  all.forEach((th,i)=>{if(!vis[i]||i===P)return;
   if(kinds[i]==='act'){btnW[i]=rows.slice(0,40).map(tr=>[...tr.cells[ci[i]].querySelectorAll('button,a.btn')].filter(b=>b.getClientRects().length).map(b=>b.getBoundingClientRect().width)).filter(a=>a.length);return;}
   rows.slice(0,40).forEach(tr=>{const td=tr.cells[ci[i]],ch=[...td.children];   /* ช่องที่มีแต่ป้ายสถานะหลายป้าย: ขึ้นบรรทัดใหม่ระหว่างป้ายได้ */
    if(ch.length>1&&ch.every(isChip)&&![...td.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))chipW[i]=Math.max(chipW[i],...ch.map(c=>c.getBoundingClientRect().width));});});
  /* ทุกคอลัมน์: ความกว้างของบรรทัดย่อยที่รวมเป็นบรรทัดเดียว ("ก · ข") ของแต่ละช่อง — ใช้ตัดสินทีหลังว่าช่องไหนรวมแล้วยาวเกินคอลัมน์ (dg-stk) */
  const lastRect=e=>{const q=e.getClientRects();return q.length?q[q.length-1]:null;},colOf=[],merged=new Map();all.forEach((th,i)=>{if(vis[i]&&ci[i]>=0)colOf[ci[i]]=i;});
  tbl.querySelectorAll(':scope>tbody>tr>td>.hint:has(+.hint)').forEach(a=>{const p=a.previousElementSibling;if(p&&p.classList.contains('hint'))return;      /* เฉพาะตัวแรกของชุด */
   const td=a.parentElement,i=colOf[td.cellIndex];if(i===undefined||td.parentElement.cells.length!==nc)return;
   let b=a;while(b.nextElementSibling&&b.nextElementSibling.classList.contains('hint'))b=b.nextElementSibling;const A=lastRect(a),B=lastRect(b);if(!A||!B)return;
   const m=merged.get(td);merged.set(td,[i,Math.max(m?m[1]:0,B.right-A.left)]);});
  /* บรรทัดย่อยที่ย่อด้วย … ได้ (ชุดเดียวกับที่รอบสองซ่อน) วัดเป็นรายช่อง: [กว้างสุดของบรรทัดย่อยในช่อง, กว้างของคู่ที่รวมเป็นบรรทัดเดียว] px
     ใช้ตอนที่ไม่พอ: แบ่งที่ให้คอลัมน์ที่ทำให้บรรทัดย่อยเห็นครบได้มากช่องที่สุด (fit ข้างล่าง) · tallN = จำนวนแถวที่มีบรรทัดที่ 2 อยู่แล้ว */
  const hw=all.map(()=>[]),rg=document.createRange(),isH=e=>!!e&&e.classList.contains('hint');let tallN=0;
  rows.forEach(tr=>{let tl=false;all.forEach((th,i)=>{if(!vis[i]||ci[i]<0||kinds[i]==='act'||kinds[i]==='seq')return;const td=tr.cells[ci[i]];
   if(!tl&&td.querySelector('.hint,br,.pkg-time,.pkg-sa-sub'))tl=true;if(td.classList.contains('num'))return;   /* .pkg-time / .pkg-sa-sub = บรรทัดย่อยของทะเบียนเอกสาร (เวลาใต้วันที่ · เลขที่ใบถัดไป) — แถวสูง 2 บรรทัดเหมือนกัน (รอบ 4) */
   const hs=[...td.children].filter(isH),mg=merged.get(td);if(!hs.length&&!mg)return;
   const ctl=!!td.querySelector('button,input,select,textarea,a');let m=0;
   hs.forEach(e=>{if(ctl&&(!/^(DIV|P)$/.test(e.tagName)||isH(e.nextElementSibling)||isH(e.previousElementSibling)))return;rg.selectNodeContents(e);m=Math.max(m,rg.getBoundingClientRect().width);});
   if(m>0||mg)hw[i].push([m,mg?mg[1]:0]);});if(tl)tallN++;});
  tbl.classList.add('dg-reg-m2');const main=read();             /* รอบสอง: ไม่นับบรรทัดย่อย */
  let pl2=null;if(PL.length){tbl.classList.add('dg-pl2');pl2=read();tbl.classList.remove('dg-pl2');}   /* รอบสาม (เฉพาะตารางที่มีคอลัมน์ทะเบียนรถ): จังหวัดอยู่บรรทัดที่ 2 */
  tbl.classList.remove('dg-reg-m','dg-reg-m2');
  /* --- ความต้องการของแต่ละคอลัมน์ (px) จำค่ามากสุดไว้ --- */
  /* หัวตารางเปลี่ยนข้อความ (สลับภาษา) → เริ่มจำค่าใหม่ */
  const sig=all.map(th=>(th.textContent||'').replace(/\s+/g,' ').trim()).join('|');if(!seen[id]||seen[id]['#']!==sig)seen[id]={'#':sig};
  /* ค่าที่วัดรอบนี้ยังไม่จำถาวร: ระบบเดิมวาดแถวก่อน แล้วสคริปต์ของแพ็กเกจแก้ข้อความในช่องตามหลังทันที (ทะเบียนผู้ขาย: บรรทัดเลขบัญชีธนาคารกว้าง 645px ถูกเอาออกใน 7ms)
     ถ้าจำค่าของสภาพชั่วคราวไว้ คอลัมน์จะกว้างเกินจริงตลอดการเปิดหน้า → วัดลงสำเนา (S) · เป็นค่าที่จำจริงเมื่อไม่มีการวัดรอบใหม่ภายใน KEEP ms */
  clearTimeout(pend[id]);const S=Object.assign({},seen[id]),grow=(k,v)=>(S[k]=Math.max(S[k]||0,Math.ceil(v)));
  pend[id]=setTimeout(()=>{if(seen[id]&&seen[id]['#']===S['#'])seen[id]=S;},KEEP);
  /* ชุดบรรทัดย่อยที่ใช้แบ่งที่ = รอบที่มีแถวมากที่สุดในการเปิดหน้านี้ (ค้นหา / กรองจนเหลือไม่กี่แถว การแบ่งที่ไม่เปลี่ยนตาม) */
  if(!S.D||rows.length>=S.D.n)S.D={n:rows.length,hw,tall:rows.length>0&&tallN*2>=rows.length};
  const HW=S.D.hw,tall=S.D.tall;let clipN=0;
  const key=all.map((th,i)=>kinds[i]+'|'+(lbl(th)||i)),hn=all.map((th,i)=>vis[i]?headNeed(th,r,kinds[i]==='seq'):{full:0,two:0});
  const need=all.map((th,i)=>vis[i]?grow(key[i],Math.max(data[i],hn[i].two)):0);
  const low=all.map((th,i)=>vis[i]?Math.min(need[i],grow('m|'+key[i],Math.max(main[i],hn[i].two))):0);          /* ย่อบรรทัดย่อยด้วย … ได้ถึงค่านี้ */
  const needS=all.map((th,i)=>PL.includes(i)?Math.min(need[i],grow('p|'+key[i],Math.max(pl2[i],hn[i].two))):0);     /* คอลัมน์ทะเบียนรถเมื่อจังหวัดอยู่บรรทัดที่ 2 */
  const gap=.25*r,line=ws=>ws.reduce((a,b)=>a+b,0)+gap*(ws.length-1),mid=a=>{const b=a.slice().sort((x,y)=>x-y);return b.length?b[Math.floor((b.length-1)/2)]:0;};
  const need2=all.map((th,i)=>{if(!vis[i]||kinds[i]!=='act')return 0;const m=Math.max(0,...(btnW[i]||[]).map(ws=>twoRows(ws,gap)));          /* ปุ่ม 2 แถว */
   return Math.min(need[i],m?grow('2|'+key[i],Math.max(m+padX[i],hn[i].two)):(S['2|'+key[i]]||need[i]));});   /* รอบที่ไม่มีปุ่มให้วัด: ใช้ค่าที่จำไว้ — ไม่จำความกว้างเต็มทับค่าของปุ่ม 2 แถว (เดิม: ตารางว่างหนึ่งครั้ง ปุ่ม 2 แถวใช้ไม่ได้อีกตลอดการเปิดหน้า) */
  const need1=all.map((th,i)=>{if(!vis[i]||kinds[i]!=='act')return 0;const m=mid((btnW[i]||[]).map(line));                                      /* แถวทั่วไปเรียงแถวเดียว · แถวที่ปุ่มมากกว่าปกติเป็น 2 แถว */
   return Math.min(need[i],Math.max(need2[i],m?grow('1|'+key[i],Math.max(m+padX[i],hn[i].two)):(S['1|'+key[i]]||need[i])));});
  const chip=all.map((th,i)=>vis[i]&&chipW[i]?grow('c|'+key[i],chipW[i]+padX[i]):(S['c|'+key[i]]||0));
  /* ชนิดของช่อง ดูจากแถวตัวอย่าง (จำไว้ตลอดการเปิดหน้า):
     hard  = ตัวเลข / สถานะ / รหัส / ทะเบียน / ดาว / รูป — ห้ามขึ้นบรรทัดใหม่ ลดได้แค่บรรทัดย่อย (ย่อด้วย …)
     lined = ระบบจัดบรรทัดไว้เอง (<br> หรือมีบรรทัดย่อย) — เหมือน hard
     soft  = ข้อความธรรมดา (ชื่อ ที่อยู่ ป้ายหมวด) — ที่ไม่พอ ขึ้นบรรทัดที่ 2 ตรงรอยต่อคำได้ */
  const sample=rows.slice(0,40),flag=(k,i,q)=>!!S[k+key[i]]||(sample.some(tr=>tr.cells[ci[i]].querySelector(q))&&!!(S[k+key[i]]=1));
  const soft=all.map((th,i)=>vis[i]&&i!==P&&!!r0&&/^(text|px)$/.test(kinds[i])&&!r0.cells[ci[i]].matches('.num,.ctr,.mono')&&!flag('h|',i,'.stars,svg,img,input,select,button,a')&&!flag('s|',i,'br,div,p,li,table'));
  /* --- กว้างสุด (mx) / แคบสุด (mn) ของแต่ละคอลัมน์ หน่วย rem ปัดขึ้นทีละ 0.125 --- */
  const R=px=>Math.ceil(px/r*8-1e-6)/8,dn=x=>Math.floor(x*8+1e-6)/8,Wr=Math.floor(W/r*8)/8,sum=a=>a.reduce((x,y)=>x+y,0);
  const mx=all.map(()=>0),mn=all.map(()=>0),acts=[],longs=[],chips=[];
  all.forEach((th,i)=>{if(!vis[i]||i===P)return;const k=kinds[i],n=R(need[i]),h2=R(hn[i].two),inner=need[i]-padX[i];
   if(k==='seq')mx[i]=mn[i]=Math.max(n,3.5);
   else if(k==='act'){mx[i]=mn[i]=R(need1[i]);acts.push(i);}
   else if(k==='img')mx[i]=mn[i]=n;
   else if(k==='fix')mx[i]=mn[i]=R(Math.max(need[i],parseFloat(th.style.width)*(/rem/.test(th.style.width)?16:1)||0));
   else if(soft[i]&&need[i]>16*r){mx[i]=Math.min(Math.max(R(.575*inner+padX[i]),16),20);mn[i]=Math.max(12,Math.min(mx[i],h2));longs.push(i);}   /* ข้อความยาว: 2 บรรทัดเสมอ */
   else if(soft[i]){mx[i]=Math.max(n,3);mn[i]=Math.min(mx[i],Math.max(6,h2,R(.6*inner+padX[i])));}
   else if(chip[i]&&R(chip[i])<n){mx[i]=n;mn[i]=Math.min(n,Math.max(R(chip[i]),h2,3));chips.push(i);}
   else{mx[i]=Math.min(Math.max(n,3),22);mn[i]=Math.min(mx[i],Math.max(R(low[i]),h2,3));}});
  /* แคบสุดขั้นที่สอง (fl) สำหรับจอเล็ก: ข้อความธรรมดาขึ้นบรรทัดใหม่ตรงช่องว่างได้ แต่ไม่แคบกว่าคำที่ยาวที่สุด (ไม่ตัดกลางคำ / กลางเลข)
     รหัส / เลขที่ (.mono) ไม่ขึ้นบรรทัดใหม่ที่ขนาดจอใด · ทะเบียนรถ: ไม่ตัดกลางเลขทะเบียน — มีแบบเดียวคือจังหวัดลงบรรทัดที่ 2 ทั้งคอลัมน์ (split ข้างล่าง · รอบ 4) */
  const tok=all.map((th,i)=>{if(!soft[i])return 0;let m=0;
   sample.forEach(tr=>{const td=tr.cells[ci[i]],ch=[...td.children].filter(isChip);if(ch.length){m=Math.max(m,...ch.map(c=>c.getBoundingClientRect().width));return;}
    const el=td.children.length===1&&!td.firstElementChild.children.length?td.firstElementChild:td,c=getComputedStyle(el);cv.font=c.fontStyle+' '+c.fontWeight+' '+c.fontSize+' '+c.fontFamily;try{cv.letterSpacing='0px';}catch(e){}
    td.textContent.trim().split(/\s+/).forEach(t=>{if(t)m=Math.max(m,cv.measureText(t).width);});});
   return grow('t|'+key[i],m+padX[i]+3);});
  const fl=mn.map((x,i)=>{if(!vis[i]||i===P)return 0;const h2=R(hn[i].two),inner=need[i]-padX[i];
   if(longs.includes(i))return Math.min(x,Math.max(9,h2,R(tok[i]),R(.38*inner+padX[i])));   /* ไม่เกินราว 3 บรรทัด */
   if(soft[i])return Math.min(x,Math.max(5,h2,R(tok[i]),R(.38*inner+padX[i])));
   /* (รหัส / ทะเบียนรถ .mono: ไม่มีขั้นขึ้นบรรทัดใหม่ตรงนี้ — fl = mn) */
   return x;});
  let want=P===undefined?0:Math.min(Math.max(R(need[P]),14),24),tight=false;
  /* ไม่พอที่ความกว้างปกติ → ช่องไฟซ้ายขวาของทุกช่องเหลือ 5px (เดิม 8px): ได้คืนช่องละ 6px โดยไม่เสียข้อความ */
  if(sum(mx)+want>Wr){tight=true;const d=.375;all.forEach((th,i)=>{if(!vis[i]||i===P||kinds[i]==='seq')return;mx[i]-=d;mn[i]=Math.min(mx[i],Math.max(3,mn[i]-d));fl[i]=Math.min(mn[i],Math.max(3,fl[i]-d));});if(P!==undefined)want=Math.max(14,want-d);}
  /* ยังไม่พอ และแถวของตารางสูง 2 บรรทัดอยู่แล้ว → คอลัมน์ทะเบียนรถ: จังหวัดลงบรรทัดที่ 2 ทั้งคอลัมน์ (แถวไม่สูงขึ้น) — ทำก่อนลดคอลัมน์ชื่อ / ย่อบรรทัดย่อย (รอบ 4) */
  let split=false;
  if(PL.length&&(PLATE2==='always'||(tall&&sum(mx)+want>Wr))){PL.forEach(i=>{const v=Math.max(3,R(needS[i])-(tight?.375:0));if(mx[i]-v>=2-1e-6){mx[i]=mn[i]=fl[i]=v;split=true;}});}   /* ได้ที่คืนไม่ถึง 2rem (คอลัมน์มีข้อความยาวที่ไม่ใช่ "เลขทะเบียน จังหวัด") = ไม่แบ่ง ทะเบียนอยู่บรรทัดเดียวตามเดิม */
  const w=mx.slice(),O=()=>w.reduce((a,x,i)=>a+(vis[i]&&i!==P?x:0),0),PB=P===undefined?0:14,PC=P===undefined?0:10;
  let pr=want,scroll=false,two=false;
  if(O()+want<=Wr){   /* พอ: หัวตารางที่ยาวกว่าข้อมูลกลับเป็นบรรทัดเดียวเท่าที่ที่เหลือพอ → ชื่อได้ที่ว่างก่อน (ไม่เกิน 1.5 เท่า) → ที่เหลือเบราว์เซอร์แบ่งให้ทุกคอลัมน์ตามสัดส่วน */
   let slack=Wr-O()-want;all.forEach((th,i)=>{if(!vis[i]||i===P||kinds[i]==='seq')return;const d=R(hn[i].full)-(tight?.375:0)-w[i];if(d>0&&d<=slack){w[i]+=d;slack-=d;}});
   if(P!==undefined)pr=Math.min(Wr-O(),Math.max(want*1.5,want+6));}
  else{
   /* ไม่พอ ลดตามลำดับ:
      ขั้น 1  ข้อความธรรมดาขึ้น 2 บรรทัด · คอลัมน์ชื่อเหลือ 14rem · บรรทัดย่อยย่อด้วย …
              ที่ที่มี แบ่งให้คอลัมน์ที่ทำให้บรรทัดย่อยเห็นครบได้มากช่องที่สุดก่อน (fit) แล้วที่เหลือคืนให้ทุกคอลัมน์ในอัตราเดียวกัน
              (ตารางที่ไม่มีบรรทัดย่อย = ทุกคอลัมน์ลดในอัตราเดียวกันเหมือนเดิมทุกประการ)
      ขั้น 2  ปุ่มจัดการเป็น 2 แถว — ใช้เมื่อขั้น 1 ไม่พอ · และใช้ก่อนการย่อบรรทัดย่อย เมื่อแถวของตารางสูง 2 บรรทัดอยู่แล้ว (tall)
              และทำให้บรรทัดย่อยเห็นครบเพิ่มอย่างน้อย 3 ช่อง / 10% ของแถว (ช่องปุ่ม 2 แถวใช้ช่องไฟบนล่าง .25rem แถวจึงสูงขึ้นไม่กี่ px)
      ขั้น 3  จอเล็ก: ข้อความธรรมดาแคบสุดขั้นที่สอง · คอลัมน์ชื่อเหลือ 10rem (รหัส / เลขทะเบียน ไม่ถูกตัดกลาง)
      (ก่อนขั้น 1: ตารางที่แถวสูง 2 บรรทัดอยู่แล้ว คอลัมน์ทะเบียนรถให้จังหวัดลงบรรทัดที่ 2 — split ข้างบน)
      ยังไม่พอ → ใช้ความกว้างขั้น 1 (คอลัมน์ชื่อเต็ม ปุ่มแถวเดียว) แล้วเลื่อนตารางซ้ายขวา */
   const CB=sum(mx.map((x,i)=>x-mn[i]))+want-PB,CC=sum(mn.map((x,i)=>x-fl[i]))+PB-PC,ga=acts.map(i=>Math.max(0,mx[i]-(R(need2[i])-(tight?.375:0)))),GA=sum(ga);
   let lack=O()+want-Wr;const cols=fn=>all.forEach((th,i)=>{if(vis[i]&&i!==P&&kinds[i]!=='act')w[i]=dn(fn(i));});
   const F=all.map((th,i)=>i).filter(i=>vis[i]&&i!==P&&kinds[i]!=='act'&&mx[i]>mn[i]+1e-6),tdx=tight?.375:0;
   /* เกณฑ์ของแต่ละช่อง (rem): คอลัมน์กว้างถึงค่านี้ บรรทัดย่อยของช่องนั้นเห็นครบ / คู่ที่รวมเป็นบรรทัดเดียวไม่ต้องแยกบรรทัด */
   const TH=(i,hi)=>{const o=[];(HW[i]||[]).forEach(p=>p.forEach(v=>{if(v>0){const t=R(v+padX[i]-1)-tdx;o.push(t>hi&&t<=hi+.125+1e-6?hi:t);}}));return o.sort((a,b)=>a-b);};
   /* fit: D=[{lo,hi,th}] ที่ว่าง slack (rem) → ส่วนเพิ่มของแต่ละคอลัมน์ ที่ทำให้จำนวนช่องที่ถึงเกณฑ์มากที่สุด โดยใช้ที่น้อยที่สุด (หน่วย 0.125rem) */
   const fit=(D,slack)=>{const B=Math.max(0,Math.floor(slack*8+1e-6));
    const opt=D.map(c=>{const o=[[0,0]];let k=0;c.th.forEach(t=>{if(t>c.hi+1e-6)return;k++;const e=Math.max(0,Math.round((t-c.lo)*8));if(o[o.length-1][0]===e)o[o.length-1][1]=k;else o.push([e,k]);});return o;});
    let best=new Int32Array(B+1);const pick=[];
    opt.forEach(o=>{const nb=new Int32Array(B+1).fill(-1),pk=new Int16Array(B+1);
     for(let b=0;b<=B;b++)for(let k=0;k<o.length&&o[k][0]<=b;k++){const v=best[b-o[k][0]]+o[k][1];if(v>nb[b]){nb[b]=v;pk[b]=k;}}
     best=nb;pick.push(pk);});
    let b=B;while(b>0&&best[b-1]===best[b])b--;
    const e=D.map(()=>0);for(let k=D.length-1;k>=0;k--){const o=opt[k][pick[k][b]];e[k]=o[0]/8;b-=o[0];}
    return e;};
   /* แผนขั้น 1: ปุ่มแถวเดียว (tw=false) หรือ 2 แถว (tw=true) · null = ขั้น 1 ไม่พอ */
   const s1=tw=>{const x=mx.slice();if(tw)acts.forEach((i,k)=>{x[i]=mx[i]-ga[k];});F.forEach(i=>{x[i]=mn[i];});
    let slack=Wr-x.reduce((a,v,i)=>a+(vis[i]&&i!==P?v:0),0)-PB;if(slack<-1e-6)return null;
    const D=F.map(i=>({i,lo:mn[i],hi:mx[i],th:TH(i,mx[i])})).filter(c=>c.th.length);
    if(P!==undefined){const t=TH(P,want);if(t.length)D.push({i:P,lo:PB,hi:want,th:t});}
    let pw=PB;fit(D,slack).forEach((e,k)=>{if(D[k].i===P)pw+=e;else x[D[k].i]+=e;slack-=e;});
    const G=sum(F.map(i=>mx[i]-x[i]))+(P===undefined?0:want-pw),f=G>1e-6?Math.min(1,Math.max(0,slack)/G):0;
    F.forEach(i=>{x[i]=dn(x[i]+(mx[i]-x[i])*f);});pw+=(want-pw)*f;
    let clip=0;D.forEach(c=>{const v=c.i===P?pw:x[c.i];c.th.forEach(t=>{if(t>v+1e-6)clip++;});});
    return {tw,x,clip};};
   let pl=null;
   if(lack<=CB+1e-6){pl=s1(false);if(pl&&tall&&GA>0){const q=s1(true);if(q&&pl.clip-q.clip>=Math.max(3,Math.ceil(S.D.n*.1)))pl=q;}}
   else if(GA>0&&lack-GA<=CB+CC+1e-6){two=true;lack-=GA;acts.forEach((i,k)=>{w[i]=mx[i]-ga[k];});if(lack<=CB+1e-6)pl=s1(true);}
   if(pl){two=pl.tw;clipN=pl.clip;pl.x.forEach((v,i)=>{if(vis[i]&&i!==P)w[i]=v;});pr=P===undefined?0:Math.max(PB,dn(Wr-O()));}
   else if(lack<=CB+CC+1e-6){const u=CC?(lack-CB)/CC:0;cols(i=>mn[i]-(mn[i]-fl[i])*u);pr=P===undefined?0:Math.max(PC,dn(Wr-O()));}
   else{two=false;scroll=true;all.forEach((th,i)=>{if(vis[i]&&i!==P)w[i]=mn[i];});pr=want;
    /* ตารางที่ต้องเลื่อนอยู่แล้ว: บรรทัดย่อยที่ขาดอีกไม่เกิน 2rem ให้เห็นครบ (ตารางกว้างขึ้นเล็กน้อย ดีกว่าย่อข้อความ) */
    F.forEach(i=>{const t=TH(i,mx[i]).filter(v=>v<=mn[i]+2+1e-6&&v<=mx[i]+1e-6);if(t.length)w[i]=Math.max(mn[i],t[t.length-1]);});}
   if(!scroll&&O()+pr>Wr+1e-6)scroll=true;
  }
  /* คอลัมน์แคบกว่าที่บรรทัดย่อยรวม ("ก · ข") ของช่องนั้นต้องใช้ → ช่องนั้นแสดงบรรทัดย่อยแยกบรรทัดตามเดิม
     (ไม่ทำ: คอลัมน์ชื่อตัดขึ้นบรรทัดใหม่เหลือ "· ข" ค้างต้นบรรทัด · คอลัมน์อื่นย่อด้วย … จนเลขที่เอกสารในบรรทัดย่อยหาย เช่น ทะเบียนลูกหนี้ "ใบกำกับภาษี · MA-TX2610…") */
  merged.forEach(([i,wd],td)=>{const st=wd>(i===P?pr:w[i])*r-padX[i]+(tight?6:0)+1;if(td.classList.contains('dg-stk')!==st)td.classList.toggle('dg-stk',st);});
  tbl.querySelectorAll(':scope>tbody>tr>td.dg-stk').forEach(td=>{if(!merged.has(td)&&td.getClientRects().length)td.classList.remove('dg-stk');});
  const wraps=all.map((th,i)=>i).filter(i=>vis[i]&&i!==P&&(longs.includes(i)||((soft[i]||chips.includes(i))&&w[i]<mx[i]-1e-6)));
  tbl.classList.toggle('dg-tight',tight);tbl.classList.toggle('dg-pl2',split);
  /* ต้องเลื่อนซ้ายขวา → คอลัมน์ปุ่มจัดการ (คอลัมน์สุดท้าย) ตรึงที่ขอบขวา · แถบขอบในของกรอบ (padding) ทางขวาปิดด้วยสีพื้นของกรอบ ไม่ให้เห็นข้อมูลเลื่อนผ่าน */
  const pin=scroll&&vis[all.length-1]&&kinds[all.length-1]==='act';tbl.classList.toggle('dg-pin',pin);
  if(pin){const pp=(parseFloat(wcs.paddingRight)||0)+'px';let bg='#fff';
   for(let p=wrap;p&&p.nodeType===1;p=p.parentElement){const c=getComputedStyle(p).backgroundColor;if(c&&c!=='transparent'&&!/,\s*0\)$/.test(c)){bg=c;break;}}
   if(tbl.style.getPropertyValue('--dg-pinpad')!==pp)tbl.style.setProperty('--dg-pinpad',pp);if(tbl.style.getPropertyValue('--dg-pinbg')!==bg)tbl.style.setProperty('--dg-pinbg',bg);}
  /* เบราว์เซอร์เลื่อนของเข้าจอ (กด Tab ไปที่ปุ่ม / ลิงก์ / scrollIntoView) ให้เผื่อความกว้างของคอลัมน์ที่ตรึง — ของในคอลัมน์ก่อนหน้าจะไม่ไปหยุดอยู่ใต้คอลัมน์ที่ตรึง */
  const sp=pin?Math.ceil(w[all.length-1]*r+(parseFloat(wcs.paddingRight)||0))+'px':'';if(wrap.style.scrollPaddingRight!==sp)wrap.style.scrollPaddingRight=sp;
  last[id]={W:Wr,hs,n:rows.length,P,scroll,two,tight,tall,split,clip:clipN,cols:all.map((th,i)=>vis[i]?{h:lbl(th),k:kinds[i],t:i===P?'P':soft[i]?(longs.includes(i)?'long':'soft'):chips.includes(i)?'chips':'hard',mx:i===P?want:mx[i],mn:i===P?PB:mn[i],fl:i===P?PC:fl[i],w:i===P?pr:w[i]}:null).filter(Boolean)};   /* ไว้ตรวจ: DG_REG.last.<ตาราง> · clip = บรรทัดย่อยที่ยังถูกย่อ (ขั้น 1) */
  /* --- เขียนค่า --- */
  const shown=all.map((th,i)=>i).filter(i=>vis[i]);
  let cg=tbl.querySelector(':scope>colgroup.dg-cols');
  if(!cg){cg=document.createElement('colgroup');cg.className='dg-cols';tbl.prepend(cg);}
  if(cg.children.length!==shown.length)cg.innerHTML=shown.map(()=>'<col>').join('');
  shown.forEach((i,k)=>{const v=(i===P?pr:w[i])+'rem',c=cg.children[k];if(c.style.width!==v)c.style.width=v;});
  const mw=scroll?(O()+pr)+'rem':'0px';if(tbl.style.getPropertyValue('--dg-minw')!==mw)tbl.style.setProperty('--dg-minw',mw);
  /* --- หน้าตาเฉพาะคอลัมน์ ตามตำแหน่งคอลัมน์ของตารางนี้ --- */
  let css=pre;
  if(P!==undefined)css+=sel(ci[P]+1)+'{white-space:normal!important;overflow-wrap:break-word!important}';
  wraps.forEach(i=>{css+=sel(ci[i]+1)+'{white-space:normal!important;overflow-wrap:break-word!important}';});
  /* ปุ่ม 2 แถว: ช่องปุ่มใช้ช่องไฟบนล่าง .25rem (เท่าช่องไฟระหว่างปุ่ม) — แถวสูงเท่าที่ปุ่ม 2 แถวต้องใช้ (73px) ไม่บวกช่องไฟ 12px ของช่องข้อความอีก (เดิม 89px) */
  acts.forEach(i=>{css+=sel(ci[i]+1)+'>div{display:flex!important;flex-flow:row wrap!important;align-items:center!important;justify-content:center!important;gap:.25rem!important;width:auto!important}'+(two?sel(ci[i]+1)+'>div>:is(button,a.btn){flex:1 1 auto}'+sel(ci[i]+1)+'{padding-top:.25rem!important;padding-bottom:.25rem!important}':'');});
  if(rules[id]!==css){rules[id]=css;paintRules();}
  if(wrap.scrollLeft!==sx)wrap.scrollLeft=sx;if(window.scrollY!==wy||window.scrollX!==wx)window.scrollTo(wx,wy);
 }
 /* ผิดพลาดกลางทาง → คืนตารางนั้นให้ระบบเดิมทั้งหมด (ไม่ค้างอยู่ในสภาพขณะวัด) */
 const safe=id=>{try{run(id);}catch(e){clearTimeout(pend[id]);console.warn('dgreg',id,e);const t=document.getElementById(id);if(t){t.classList.remove('dg-reg-m','dg-reg-m2');try{off(t);}catch(x){}}}};
 /* ตัวกระตุ้น: แถวถูกวาดใหม่ · หัวตารางเปลี่ยน · 25.js เขียน colgroup ของตัวเอง (บันทึกค่าจาก 11.1 / ซ่อนคอลัมน์ / ข้อมูลร้านโหลดเสร็จ) · กรอบตารางกว้างเปลี่ยน */
 const mine=n=>n.nodeType===1&&(n.classList.contains('pkg-measure')||n.classList.contains('dg-cols'));
 const later={},soon=id=>{clearTimeout(later[id]);later[id]=setTimeout(()=>safe(id),80);};
 /* ข้อความในช่องถูกแก้ตามหลังการวาดแถว: 4 ชุดแรกในช่วง 200ms วัดทันที (จอไม่ทันวาดสภาพชั่วคราว) · ถี่กว่านั้น (เช่น สลับภาษาทั้งหน้า) รอให้นิ่ง 80ms แล้ววัดครั้งเดียว */
 const hot={},quick=id=>{const h=hot[id]||(hot[id]={n:0,t:0}),now=Date.now();if(now-h.t>200)h.n=0;h.t=now;return ++h.n<=4;};
 const mo=new MutationObserver(recs=>{const ids=new Set(),deep=new Set();
  recs.forEach(m=>{const el=m.target.nodeType===1?m.target:m.target.parentElement,t=el&&el.closest('table');if(!t||!t.id||el.closest('colgroup.dg-cols'))return;
   const nodes=[...m.addedNodes,...m.removedNodes];if(nodes.length&&nodes.every(mine))return;
   if(m.type==='childList'&&m.target===t)[...m.addedNodes].forEach(n=>{if(n.nodeType===1&&n.matches('colgroup.pkg-cols'))mo.observe(n,{attributes:true,childList:true,subtree:true});});
   /* วาดแถวใหม่ทั้งชุด → วัดทันที · ข้อความในช่องถูกแก้ทีหลัง (สคริปต์แพ็กเกจแต่งแถว / สลับภาษา / ระบบเติมข้อมูลในแถว) → วัดทันทีถ้าไม่ถี่ (quick) ไม่งั้นรอนิ่ง 80ms */
   (el.closest('tbody')&&m.target!==t.tBodies[0]?deep:ids).add(t.id);});
  ids.forEach(id=>{clearTimeout(later[id]);safe(id);});deep.forEach(id=>{if(ids.has(id))return;if(quick(id)){clearTimeout(later[id]);safe(id);}else soon(id);});});
 const lastW={},burst={};
 const watched=new WeakSet(),watch=el=>{if(ro&&el&&!watched.has(el)){watched.add(el);ro.observe(el);}};
 const extra=[],ids=()=>L.ids.concat(extra);                 /* extra: ตารางรายการแบบอื่นที่บล็อกนี้รับมาดูแลเพิ่ม (DG_REG.adopt) */
 const ro=window.ResizeObserver?new ResizeObserver(es=>es.forEach(e=>{ids().forEach(id=>{const t=document.getElementById(id);if(!t||t.parentElement!==e.target)return;
  const cw=Math.round(e.contentRect.width);if(lastW[id]===cw)return;lastW[id]=cw;
  const b=burst[id]||(burst[id]={n:0,t:0}),now=Date.now();if(now-b.t>800)b.n=0;b.t=now;if(++b.n>6)return;   /* กันแกว่งไปมา (แถบเลื่อนโผล่/หาย) */
  safe(id);});})):null;
 const hook=t=>{if(!t||!t.tHead||!t.tBodies[0])return;
  /* data-label: คำบนป้ายที่ CSS วาดจากแอตทริบิวต์ (LIST v1) — ตัวแปลภาษาเปลี่ยนค่าแล้วความกว้างเปลี่ยน ต้องวัดใหม่เหมือนข้อความ */
  mo.observe(t,{childList:true});mo.observe(t.tBodies[0],{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-label']});mo.observe(t.tHead,{childList:true,subtree:true,characterData:true});
  const pc=t.querySelector(':scope>colgroup.pkg-cols');if(pc)mo.observe(pc,{attributes:true,childList:true,subtree:true});
  watch(t.parentElement);safe(t.id);};
 L.ids.forEach(id=>hook(document.getElementById(id)));
 /* รับตารางรายการที่ไม่ใช่ทะเบียน (หน้าต่างเลือกเอกสาร ฯลฯ) มาใช้กติกาเดียวกัน · ตารางที่ไม่มี id ได้ id dgt<n> */
 let auto=0;const adopt=t=>{if(typeof t==='string')t=document.querySelector(t);if(!t||!t.tHead||!t.tHead.rows[0]||!t.tBodies[0])return null;
  if(!t.id)t.id='dgt'+(++auto);if(!ids().includes(t.id)){extra.push(t.id);t.classList.add('dg-list2');hook(t);}return t.id;};
 const all=()=>ids().forEach(safe);
 if(DESK.addEventListener)DESK.addEventListener('change',all);
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{Object.keys(pend).forEach(k=>clearTimeout(pend[k]));Object.keys(seen).forEach(k=>delete seen[k]);Object.keys(last).forEach(k=>delete last[k]);all();});   /* วัดซ้ำด้วยฟอนต์จริง */
 /* ช่องที่ข้อความถูกย่อด้วย … : ชี้เมาส์แล้วเห็นข้อความเต็ม */
 document.addEventListener('mouseover',e=>{const c=e.target&&e.target.closest&&e.target.closest('table.dg-regv1>tbody>tr>td,table.dg-fit>tbody>tr>td');
  if(!c||c.title||c.dataset.dgTip||c.querySelector('button,input,select,a'))return;c.dataset.dgTip='1';
  if(c.scrollWidth>c.clientWidth+1||[...c.children].some(x=>x.scrollWidth>x.clientWidth+1))c.title=[...c.childNodes].map(n=>(n.textContent||'').replace(/\s+/g,' ').trim()).filter(Boolean).join(' · ');},true);
 window.DG_REG={run:safe,all,adopt,seen,last,reset(id){clearTimeout(pend[id]);delete seen[id];delete last[id];safe(id);}};
 /* ตารางรายการในหน้าต่างเลือกเอกสาร: เดิมทุกคอลัมน์ล็อกความกว้างเป็น px ยกเว้นคอลัมน์ชื่อ → จอไม่กว้างพอ คอลัมน์ชื่อเหลือนิดเดียว (เจ้าของงานแจ้ง 2026-12-04: 4.1 เอกสารรอตัดสต๊อก) */
 ['#mCutPick table.pkg-ref-tbl','#pkTbl','#dlTbl'].forEach(adopt);        /* 4.1 เอกสารอ้างอิง (รอตัดสต๊อก) · 4.2–4.6 เลือกใบตัดสต็อก · ปุ่ม "ดูทั้งหมด" ของทุกหน้าเอกสาร */
})();

/* ===================================================================================================
     TIER-A v1 — เอกสารใหม่เริ่มที่ระดับราคา A · 2026-12-04 (เจ้าของงานสั่ง: "ระดับราคาเอให้เป็นเริ่ม ที่เอกสารใหม่ ข้อ ก")
     เดิม: ใบเสนอราคาใบใหม่ (blankQuote · 03.js) และใบตัดสต็อกขายสินค้าใบใหม่ (blank() · 15.js) เริ่มที่ระดับราคา B
     ใหม่: ทั้งสองเริ่มที่ A — เปลี่ยนเฉพาะค่าตั้งต้นของใบที่เพิ่งเปิดใหม่และยังว่าง
     ไม่เปลี่ยน (ข้อ ก): ใบเสนอราคา เลือกลูกค้าแล้วระดับราคาเปลี่ยนตามที่ตั้งให้ลูกค้าเหมือนเดิม (03.js fillVehSelect)
                         ใบตัดสต็อกขาย ไม่เปลี่ยนตามลูกค้า (เดิมก็ไม่เปลี่ยน) · ใบที่ดึงจากใบเสนอราคา / คัดลอก / เปิดใบเดิม ใช้ระดับราคาของใบนั้น
                         ผู้ใช้เลือกระดับราคาเองได้เหมือนเดิม · สูตรราคา (priceByTier) ไม่ถูกแตะ
     ไม่แตะ: ค่าเริ่มต้นของฟอร์มลูกค้าใหม่ (B) · หน้าสรุปสต๊อก (B)
     ใบเสร็จรับเงิน/ใบกำกับภาษีที่ออกตรง: เป็น A แล้วที่ต้นทาง (03.js rTier · 17.js) — frontend/CHANGES.md ข้อ 192 (2026-12-04 รอบ 5)
     ทำในบล็อกเพราะต้นทางอยู่นอกไฟล์บล็อก: ครอบ blankQuote · ใบตัดสต็อกขายใช้จังหวะที่หน้าต่างเปิด (openModal('mSale') ท้าย openNew ของ 15.js)
       แล้วเปลี่ยนช่อง "ประเภทราคา" ด้วย event change เหมือนผู้ใช้เลือกเอง (15.js คิดราคาอะไหล่ใหม่เองตามปกติ)
     ถ้าเจ้าของโปรเจกต์รับ: แก้ที่ต้นทาง 2 คำ (03.js blankQuote tier:'B' · 15.js blank() tier:'B' → 'A') แล้วลบบล็อกนี้
     ลบบล็อกนี้ = กลับไปเริ่มที่ B
     =================================================================================================== */
(()=>{
 const bq=window.blankQuote;
 if(typeof bq==='function')window.blankQuote=function(){const q=bq.apply(this,arguments);if(q&&q.tier==='B')q.tier='A';return q;};
 const om=window.openModal;
 if(typeof om==='function')window.openModal=function(id){const r=om.apply(this,arguments);
  if(id==='mSale')try{const t=document.getElementById('saTier'),ds=document.getElementById('saDocSearch');
   /* ใบใหม่ที่ยังว่าง: ช่องประเภทราคายังเลือกได้ (ไม่ใช่ใบที่บันทึกแล้ว / ใบที่ดึงจากใบเสนอราคา) และยังไม่มีรายการ (ช่องค้นหาเอกสารอ้างอิงยังใช้ได้) */
   if(t&&!t.disabled&&t.value==='B'&&ds&&!ds.disabled){t.value='A';t.dispatchEvent(new Event('change',{bubbles:true}));}}catch(e){}
  return r;};
})();

/* ===================================================================================================
     CUST v1 — 02 ข้อมูลลูกค้า: หน้ารายชื่อลูกค้า + ฟอร์มลูกค้า · 2026-12-04 (เจ้าของงานสั่ง)
     ก) หน้ารายชื่อลูกค้า
        · ปุ่ม "+ เพิ่มลูกค้า" และ "พิมพ์ฟอร์มเปล่ารับรถ" ย้ายไปเป็นแท็บ (93-dg-grid.js) → ปุ่มเดิมในการ์ดตัวกรองถูกซ่อนด้วย CSS
          แท็บ "+ เพิ่มลูกค้า" แสดง/ซ่อนตามสิทธิ์เหมือนปุ่มเดิม (ตามคลาส pkg-perm-hidden ของปุ่มเดิม · 13.js)
        · แถวบนของการ์ดจึงว่าง: ย้ายข้อความ "เรียงตาม…" (#custHint) ไปแถวปุ่ม Excel / PDF แล้วซ่อนแถวบน (class dg-cust-notop)
        · เกรดดาว / ระดับราคา / สถานะ / ประเภทลูกค้า อยู่บรรทัดเดียวกัน — CSS อย่างเดียว (94-dg-ux.css)
     ข) ฟอร์มลูกค้า (#mCust — เปิดจากหน้า 02 และจากปุ่ม "เพิ่มลูกค้าใหม่" ในหน้าต่างเอกสาร)
        · ชื่อช่อง "เบอร์โทรติดต่อสำรอง" → "เบอร์โทรผู้ประสานงาน/ฝ่ายจัดซื้อ/บัญชี-อื่นๆ" (ช่องเดิม ข้อมูลเดิม tel2 · เปลี่ยนแต่ชื่อ)
        · เลขประจำตัวผู้เสียภาษี = 13 ช่อง (กลุ่ม 1-4-5-2-1 แบบแบบฟอร์มราชการ) — ช่องกรอกเดิม (#cTax) ยังเป็นตัวรับการพิมพ์ วางโปร่งใสทับแถวช่อง
          รับเฉพาะตัวเลข (เลขไทย ๐-๙ และแป้นตัวเลขตอนแป้นพิมพ์เป็นภาษาไทย แปลงเป็นเลขอารบิกให้) วางเลขที่มีขีดได้ · กดช่องไหน = แก้หลักนั้น
          ช่องว่างที่เหลือขึ้นสีเตือนเมื่อกรอกไม่ครบ 13 หลักแล้วออกจากช่อง — เตือนด้วยสีเท่านั้น ไม่ห้ามบันทึก ไม่มีข้อความใหม่
          (กติกาเลขผู้เสียภาษีรอผู้ทำบัญชี รอบ 4 · 80-validate.js) · ค่าที่เคยบันทึกไว้แล้วไม่ถูกแตะถ้าไม่ได้แก้ (มีขีดก็คงขีดไว้)
          ค่าเดิมที่ไม่ใช่ตัวเลขล้วน (ตัวอักษร / เกิน 13 หลัก) → แสดงเป็นช่องกรอกแบบเดิม ไม่ตัดข้อมูลทิ้ง
        · รายละเอียดรถยนต์ แต่ละคัน: เพิ่ม "ผู้รับผิดชอบรถ · ชื่อ" และ "ผู้รับผิดชอบรถ · เบอร์ติดต่อ" (แถวที่ 3 ของการ์ดรถ ปุ่ม "ลบคันนี้" ย้ายไปท้ายแถว)
          เก็บในรถแต่ละคันเป็น dgResp / dgRespTel (เก็บเฉพาะเมื่อกรอก — ลูกค้าที่ไม่กรอก ข้อมูลเหมือนเดิมทุกไบต์)
          เบอร์ติดต่อใช้กติกาและข้อความเดิมของเบอร์โทร (PKG_VALID.tel · ตรวจเฉพาะค่าที่พิมพ์/แก้) · ยังไม่แสดงในตารางรายชื่อ / เอกสารที่พิมพ์
     ทำในบล็อกเพราะต้นทางอยู่นอกไฟล์บล็อก (index.html · 03.js): ครอบ addVeh / openCust / saveCust / stampRec / renderCustList
       saveCust เดิมสร้างรถทุกคันใหม่จากช่องในฟอร์ม (คีย์ตายตัว 10 ตัว) → ค่า 2 ช่องใหม่ถูกใส่กลับตอน stampRec (จังหวะเดียวกับที่ของเดิมประทับผู้บันทึก
       ก่อน save() ครั้งเดียวของเดิม — ไม่มีการบันทึกซ้อน) เฉพาะตอนฟอร์มลูกค้าเปิดอยู่ และแถวรถในฟอร์มตรงกับรถใน rec ทีละคัน
     ถ้าเจ้าของโปรเจกต์รับ: ย้ายเข้าต้นทาง (vehRow + saveCust ใน 03.js · ชื่อช่องใน index.html) แล้วลบบล็อกนี้
     ลบบล็อกนี้ (+ CUST v1 ใน 94-dg-ux.css + แท็บ 2 ตัวใน 93-dg-grid.js) = ฟอร์มและหน้ารายชื่อกลับเป็นแบบเดิม (ค่า dgResp / dgRespTel ที่บันทึกไว้จะหายเมื่อบันทึกลูกค้ารายนั้นซ้ำ)
     =================================================================================================== */
(()=>{
 const $i=id=>document.getElementById(id);
 const warn=(w,e)=>{try{console.warn('cust-v1',w,e);}catch(x){}};
 const wrap=(name,fn)=>{const o=window[name];if(typeof o!=='function')return false;window[name]=fn(o);return true;};
 const formOpen=()=>{const m=$i('mCust');return !!(m&&m.classList.contains('on'));};

 /* ---------- ก) หน้ารายชื่อลูกค้า: การ์ดตัวกรอง ---------- */
 let permMo=null;
 function card(){
  const cl=$i('c-list'),T=window.DGTabs&&DGTabs.get&&DGTabs.get('cust'),bar=T&&T.bar;if(!cl||!bar)return;
  const tAdd=bar.querySelector('button[data-act="add"]'),tForm=bar.querySelector('button[data-act="forms"]');if(!tAdd||!tForm)return;
  /* สิทธิ์: แท็บ "+ เพิ่มลูกค้า" ตามปุ่มเดิม (ปุ่มเดิมอาจอยู่ในการ์ด หรือยังอยู่ที่เดิมถ้าการ์ดยังไม่ถูกสร้าง) */
  const oAdd=[...cl.querySelectorAll('button[onclick="openCust()"]')].find(b=>b!==tAdd);
  if(oAdd){tAdd.classList.toggle('pkg-perm-hidden',oAdd.classList.contains('pkg-perm-hidden'));
   if(!permMo){permMo=new MutationObserver(()=>{try{card();}catch(e){warn('perm',e);}});permMo.observe(oAdd,{attributes:true,attributeFilter:['class','hidden']});}}
  const c=cl.querySelector('.pkg-rh-card'),top=c&&c.querySelector(':scope>.pkg-rh-top'),act=c&&c.querySelector('.pkg-rh-act'),hint=$i('custHint');
  if(!c||!top||!act)return;
  if(hint&&hint.parentElement===top){const x=act.querySelector(':scope>.pkg-xbar');if(x)x.after(hint);else act.prepend(hint);}
  /* แถวบนเหลือแต่ของที่ซ่อนอยู่ (ปุ่ม 2 ปุ่มที่เป็นแท็บแล้ว / ปุ่มที่ระบบย้ายไปที่อื่น) → ซ่อนทั้งแถว · มีของอื่นโผล่มาเมื่อไร แถวกลับมาเอง */
  const left=[...top.children].filter(e=>!e.classList.contains('pkg-rh-sp')&&!e.matches('button[onclick="openCust()"],button[onclick="openForms(\'intake\')"]')&&!e.hidden&&getComputedStyle(e).display!=='none');
  c.classList.toggle('dg-cust-notop',!left.length);
 }
 const cardSoon=()=>setTimeout(()=>{try{card();}catch(e){warn('card',e);}},0);
 wrap('renderCustList',o=>function(){const r=o.apply(this,arguments);cardSoon();return r;});
 wrap('custGo',o=>function(){const r=o.apply(this,arguments);cardSoon();return r;});
 const boot=()=>{[150,600,1500].forEach(ms=>setTimeout(()=>{try{card();}catch(e){warn('card',e);}},ms));};
 if(document.readyState==='complete')boot();else window.addEventListener('load',boot);

 /* ---------- ข-1) ชื่อช่องเบอร์โทรที่ 2 ---------- */
 const TEL2='เบอร์โทรผู้ประสานงาน/ฝ่ายจัดซื้อ/บัญชี-อื่นๆ',TEL2_OLD='เบอร์โทรติดต่อสำรอง';
 function tel2(){
  const e=$i('cTel2'),lab=e&&e.closest('label'),s=lab&&lab.querySelector(':scope>span');if(!s)return;
  const th=!(window.PKG_I18N&&PKG_I18N.language==='en');
  if(s.textContent.trim()===TEL2_OLD||(th&&s.textContent.trim()!==TEL2))s.textContent=TEL2;
  const g=lab.parentElement;if(g&&g.classList.contains('grid'))g.classList.add('dg-tel2row');   /* ชื่อช่องยาว: ถ้าจอแคบจนขึ้น 2 บรรทัด ช่องกรอกในแถวยังตรงแนวกัน (CSS) */
 }

 /* ---------- ข-2) เลขประจำตัวผู้เสียภาษี 13 ช่อง ---------- */
 const GROUPS=[1,4,5,2,1],TH='๐๑๒๓๔๕๖๗๘๙';
 const digits=s=>String(s==null?'':s).replace(/[๐-๙]/g,c=>TH.indexOf(c)).replace(/\D/g,'');
 const plain=s=>/^[0-9๐-๙\s-]*$/.test(s)&&digits(s).length<=13;   /* ตัวเลข (มีขีด / เว้นวรรคได้) ไม่เกิน 13 หลัก = ใช้ 13 ช่องได้โดยไม่เสียข้อมูล */
 const X={inp:null,wrap:null,box:null,cells:[],raw:null,on:false,ml:17,rep:false};
 function paint(){
  const inp=X.inp;if(!X.wrap||!inp)return;
  X.wrap.classList.toggle('off',!X.on);X.wrap.classList.toggle('dis',!!(inp.disabled||inp.readOnly));if(!X.on)return;
  const fs=getComputedStyle(inp).fontSize;if(X.box.style.fontSize!==fs)X.box.style.fontSize=fs;   /* ตัวเลขในช่อง = ขนาดอักษรของช่องกรอกที่ระบบกำหนด (จอเล็กระบบใช้ 16px) */
  const v=inp.value,n=v.length,foc=document.activeElement===inp;let s=-1,e=-1;if(foc)try{s=inp.selectionStart;e=inp.selectionEnd;}catch(x){}
  X.cells.forEach((c,i)=>{const ch=v[i]||'';if(c.textContent!==ch)c.textContent=ch;
   c.classList.toggle('sel',foc&&e>s&&i>=s&&i<e);c.classList.toggle('cur',foc&&e===s&&i===s);c.classList.toggle('miss',!foc&&n>0&&n<13&&i>=n);});
 }
 function caret(a,b){try{X.inp.setSelectionRange(a,b==null?a:b);}catch(e){}}
 function put(text,whole){                                   /* ใส่ตัวเลขที่ตำแหน่งที่เลือก (แป้นไทย / วาง) */
  const inp=X.inp,v=inp.value;let s=v.length,e=v.length;try{s=inp.selectionStart;e=inp.selectionEnd;}catch(x){}
  if(whole){inp.value=text.slice(0,13);caret(inp.value.length);}
  else{if(s===e&&v.length>=13)return;const nv=(v.slice(0,s)+text+v.slice(e)).slice(0,13),p=Math.min(s+text.length,13);inp.value=nv;X.rep=e-s===1&&text.length===1;caret(p);}
  inp.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function taxBuild(){
  const inp=$i('cTax');if(!inp||X.wrap)return;const lab=inp.closest('label');if(!lab)return;
  const w=document.createElement('span');w.className='dg-tax13';
  const box=document.createElement('span');box.className='dg-tax13-b';box.setAttribute('aria-hidden','true');
  GROUPS.forEach((g,gi)=>{if(gi)box.append(document.createElement('i'));for(let j=0;j<g;j++){const c=document.createElement('b');box.append(c);X.cells.push(c);}});
  inp.before(w);w.append(inp,box);
  Object.assign(X,{inp,wrap:w,box,ml:inp.maxLength>0?inp.maxLength:17});
  inp.setAttribute('autocomplete','off');
  inp.addEventListener('beforeinput',ev=>{if(!X.on)return;let s=0,e=0;try{s=inp.selectionStart;e=inp.selectionEnd;}catch(x){}
   /* อักขระที่ไม่มีตัวเลขเลย (แป้นมือถือ / พิมพ์ด้วยเสียง — ไม่ผ่าน keydown ข้างล่าง): ไม่รับตั้งแต่ต้น ไม่งั้นหลักที่เลือกอยู่ถูกแทนด้วยค่าว่าง = หลักนั้นหาย */
   if(ev.data!=null&&/^insert/.test(ev.inputType||'')&&ev.inputType!=='insertCompositionText'&&!digits(ev.data)){ev.preventDefault();X.rep=false;return;}
   X.rep=ev.inputType==='insertText'&&e-s===1&&!!ev.data&&ev.data.length===1;});
  inp.addEventListener('input',()=>{if(!X.on)return;
   let p=inp.value.length;try{p=inp.selectionStart;}catch(x){}
   const before=digits(inp.value.slice(0,p)).length,d=digits(inp.value).slice(0,13);
   if(inp.value!==d){inp.value=d;caret(Math.min(before,d.length));}
   /* พิมพ์ทับหลักที่เลือกอยู่ (กดที่ช่องแล้วพิมพ์) → เลื่อนไปเลือกหลักถัดไป พิมพ์ต่อ = แก้หลักถัดไป */
   if(X.rep){X.rep=false;let q=d.length;try{q=inp.selectionStart;}catch(x){}if(q<d.length)caret(q,q+1);}
   paint();});
  inp.addEventListener('keydown',ev=>{if(!X.on||ev.isComposing||ev.ctrlKey||ev.metaKey||ev.altKey)return;const k=ev.key||'';
   if(k.length!==1)return;                                   /* Enter Tab ลูกศร Backspace ฯลฯ — ทำงานตามเดิม */
   if(/[0-9๐-๙]/.test(k))return;                             /* ตัวเลข: เบราว์เซอร์ใส่เอง แล้ว input ข้างบนจัดเป็นเลขอารบิก */
   ev.preventDefault();                                      /* ตัวอักษร / เครื่องหมาย: ไม่รับ */
   const m=!ev.shiftKey&&/^(?:Digit|Numpad)(\d)$/.exec(ev.code||'');if(m)put(m[1]);});   /* แป้นแถวตัวเลขตอนแป้นพิมพ์เป็นภาษาไทย (ได้ ๅ / - ภ …) = เลขของแป้นนั้น */
  inp.addEventListener('paste',ev=>{if(!X.on)return;const cd=ev.clipboardData||window.clipboardData;if(!cd)return;ev.preventDefault();
   const t=digits(cd.getData('text'));if(t)put(t,t.length>=13);});   /* วางเลขครบ 13 หลัก (มีขีดก็ได้) = แทนทั้งช่อง */
  inp.addEventListener('click',ev=>{if(!X.on)return;const x=ev.clientX;if(!x&&!ev.clientY)return;   /* click จากแป้นพิมพ์/สคริปต์ ไม่มีพิกัด */
   let i=X.cells.findIndex(c=>x<c.getBoundingClientRect().right+1);if(i<0)i=12;const n=inp.value.length;
   if(i<n)caret(i,i+1);else caret(n);paint();});
  inp.addEventListener('dblclick',()=>{if(!X.on)return;try{inp.select();}catch(e){}paint();});
  ['focus','blur','keyup','select'].forEach(t=>inp.addEventListener(t,()=>{paint();setTimeout(paint,0);}));   /* วาดทันที + อีกครั้งหลังเบราว์เซอร์ตั้งตำแหน่งเคอร์เซอร์เสร็จ */
  document.addEventListener('selectionchange',()=>{if(X.on&&document.activeElement===inp)paint();});
 }
 function taxSync(){
  const inp=X.inp;if(!inp)return;const raw=inp.value;X.raw=raw;X.on=plain(raw);X.rep=false;
  if(X.on){const d=digits(raw);if(inp.value!==d)inp.value=d;inp.maxLength=13;inp.setAttribute('inputmode','numeric');}
  else{inp.maxLength=X.ml;inp.removeAttribute('inputmode');}
  paint();
 }

 /* ---------- ข-3) ผู้รับผิดชอบรถ ในการ์ดรถแต่ละคัน ---------- */
 const L_NAME='ผู้รับผิดชอบรถ · ชื่อ',L_TEL='ผู้รับผิดชอบรถ · เบอร์ติดต่อ';
 const fld=(label,cls,val,more)=>{const l=document.createElement('label');l.className='f dg-resp';const s=document.createElement('span');s.textContent=label;
  const i=document.createElement('input');i.type='text';i.className=cls;i.value=val==null?'':String(val);Object.assign(i,more||{});l.append(s,i);return l;};
 function dress(row,v){
  if(!row||!row.matches||!row.matches('div.grid')||row.querySelector('.dgResp'))return;
  const del=[...row.children].find(e=>e.tagName==='DIV'&&e.querySelector('button'));
  const a=fld(L_NAME,'dgResp',v&&v.dgResp,{maxLength:120}),b=fld(L_TEL,'dgRespTel',v&&v.dgRespTel,{maxLength:60});
  a.classList.add('dg-resp-n');b.querySelector('input').setAttribute('inputmode','tel');
  if(del){del.before(a,b);del.classList.add('dg-vdel');}else row.append(a,b);
  row.classList.add('dg-veh');
 }
 wrap('addVeh',o=>function(v){const w=$i('vehWrap'),n=w?w.children.length:0;const r=o.apply(this,arguments);
  try{if(w)[...w.children].slice(n).forEach(row=>dress(row,v&&typeof v==='object'?v:null));}catch(e){warn('veh',e);}return r;});
 const rowVals=r=>{const q=c=>{const e=r.querySelector(c);return e?String(e.value).trim():'';};
  return {model:q('.vModel'),plateL:q('.vPL'),plateN:q('.vPN'),resp:q('.dgResp'),tel:q('.dgRespTel'),telEl:r.querySelector('.dgRespTel')};};
 const vehRows=()=>[...document.querySelectorAll('#vehWrap > div.grid')].map(rowVals);

 /* บันทึก: ตรวจเบอร์ติดต่อก่อน (กติกา + ข้อความเดิมของเบอร์โทร · เฉพาะค่าที่พิมพ์/แก้ — ค่าที่บันทึกไว้แล้วผ่านตามเดิม) */
 wrap('saveCust',o=>function(){
  try{const V=window.PKG_VALID,nm=$i('cName');
   if(V&&typeof V.tel==='function'&&formOpen()&&(typeof can!=='function'||can('doc.custEdit'))&&nm&&nm.value.trim()){
    const id=typeof editCustId!=='undefined'?editCustId:null,old=id?(DB.cust||[]).find(x=>x.id===id):null,olds=(old&&old.vehicles)||[];
    for(const r of vehRows()){if(!r.telEl)continue;
     const was=olds.find(v=>String(v.plateL||'').trim()===r.plateL&&String(v.plateN||'').trim()===r.plateN&&(r.plateL||r.plateN));
     if(r.tel!==(was?String(was.dgRespTel||'').trim():null)&&!V.tel(r.tel)){toast(V.MSG.tel);try{r.telEl.focus();}catch(x){}return false;}}}
  }catch(e){warn('check',e);}
  return o.apply(this,arguments);});
 /* ของเดิมประกอบ rec ใหม่จากฟอร์มแล้วเรียก stampRec(rec, ของเดิม) ก่อน save() — ใส่ค่า 2 ช่องใหม่ของรถ และคืนรูปเลขภาษีเดิมถ้าไม่ได้แก้ ตรงนี้ */
 function keep(rec){
  if(!rec||typeof rec!=='object'||!Array.isArray(rec.vehicles)||!('tel2' in rec)||!formOpen())return;
  if(X.on&&X.raw!=null&&typeof rec.tax==='string'){const r=String(X.raw).trim();if(r!==rec.tax&&digits(r)===rec.tax)rec.tax=r;}
  const rows=vehRows().filter(r=>r.model||r.plateN||r.plateL);if(rows.length!==rec.vehicles.length)return;
  if(!rows.every((r,i)=>{const v=rec.vehicles[i];return v&&v.model===r.model&&v.plateL===r.plateL&&v.plateN===r.plateN;}))return;
  rows.forEach((r,i)=>{const v=rec.vehicles[i];if(r.resp)v.dgResp=r.resp;if(r.tel)v.dgRespTel=r.tel;});
 }
 wrap('stampRec',o=>function(rec){try{keep(rec);}catch(e){warn('keep',e);}return o.apply(this,arguments);});

 wrap('openCust',o=>function(){const r=o.apply(this,arguments);try{tel2();taxSync();}catch(e){warn('open',e);}return r;});
 try{tel2();taxBuild();taxSync();}catch(e){warn('init',e);}
 window.DG_CUST={card,paint,taxSync,state:X};
})();

/* ===================================================================================================
     FIND v1 — การ์ดค้นหาของทุกทะเบียน แบบเดียวกันทั้งระบบ · 2026-12-04 รอบ 7 (เจ้าของงานสั่ง)
     หลักการ: 1) เงื่อนไขการค้น  2) ช่องค้นหา  3) ผลการค้นหา
     เดิม (39.js): เงื่อนไข 3–4 แถว → ปุ่มเขียว "ค้นหาข้อมูล" → แถบผลการค้นหา → แสดง N รายการ + ช่องค้นหา (มุมขวา) → ตาราง
                   หน้า 07 ช่องค้นหาอยู่บนสุดของการ์ด (90-dg-subtabs.js) — แต่ละหน้าจึงไม่เหมือนกัน
     ใหม่ ทุกทะเบียนที่ใช้หัวทะเบียนชุดนี้ (PKG_REG_HEAD · 22 ทะเบียน):
       · เงื่อนไข: ช่องเลือกทั้งหมด (ช่วงวันที่ · ตัวกรอง) เรียงแถวเดียว + กล่องติ๊กอีกแถว = 2 บรรทัด (จอแคบพับลงเอง) — CSS หน่วย rem
       · แถวค้นหา (.dg-find) ท้ายการ์ด: ช่องค้นหากรอบเขียว ซ้าย · ล้างตัวกรอง + Excel / PDF ขวา
       · ปุ่มเขียว "ค้นหาข้อมูล" ซ่อน (ซ้ำกับช่องค้นหา) — ปุ่มยังอยู่ในหน้า: เปลี่ยนช่องเลือก/วันที่ในการ์ด = กดปุ่มนั้นให้เอง ผลจึงเท่ากับที่เคยต้องกดปุ่ม
       · ใต้การ์ด: แถบผลการค้นหา → แสดง N รายการ · พบ N รายการ → ตาราง (ของเดิม ไม่ได้ย้าย)
     ย้ายของเดิมเท่านั้น ไม่สร้างช่องใหม่: ช่องค้นหา id เดิม · ปุ่ม Excel / PDF เดิม · ปุ่มล้างตัวกรองเดิม — ตัวจัดการเดิมทั้งหมดยังทำงาน
     หน้า 07: 90-dg-subtabs.js ย้ายช่องค้นหาไปแถวบนของการ์ดและคอยย้ายกลับเสมอ → ใช้แถวบนนั้นเป็นแถวค้นหา แล้วให้ CSS วางไว้ท้ายการ์ด (order)
     ไม่มีข้อความใหม่ · ลบบล็อกนี้ (+ FIND v1 ใน 94-dg-ux.css) = การ์ดกลับเป็นแบบเดิม
     =================================================================================================== */
(()=>{
 const H=window.PKG_REG_HEAD;if(!H||!H.state)return;
 const warn=(w,e)=>{try{console.warn('find-v1',w,e);}catch(x){}};
 function fix(id){
  const s=H.state[id],card=document.querySelector('.pkg-rh-card[data-for="'+id+'"]');if(!s||!card)return;
  const top=card.querySelector(':scope>.pkg-rh-top'),act=s.act;
  let ctl=card.nextElementSibling;while(ctl&&!ctl.classList.contains('pkg-rh-ctl'))ctl=ctl.nextElementSibling;
  let row=card.querySelector(':scope>.dg-find');
  const kw=top&&top.querySelector(':scope>.pkg-rh-q.dg-kw');          /* 07: ช่องค้นหาอยู่แถวบน (90-dg-subtabs.js) */
  if(!row){
   if(kw||(id==='stockTbl'&&top)){row=top;row.classList.add('dg-find','dg-find-top');
    if(!row.querySelector(':scope>.dg-find-sp')){const sp=document.createElement('span');sp.className='pkg-rh-sp dg-find-sp';row.append(sp);}}
   else{row=document.createElement('div');row.className='dg-find';row.innerHTML='<span class="pkg-rh-sp dg-find-sp"></span>';card.append(row);}
  }
  const sp=row.querySelector(':scope>.dg-find-sp');
  if(!row.classList.contains('dg-find-top')){const q=ctl&&ctl.querySelector(':scope>.pkg-rh-q');if(q&&!q.hidden)row.prepend(q);}
  const hint=card.querySelector('.pkg-rh-act>#custHint');if(hint&&sp)sp.before(hint);          /* 02: ข้อความ "เรียงตาม…" (CUST v1 วางไว้ในแถวปุ่มเดิม) */
  if(s.clr&&s.clr.parentElement!==row)row.append(s.clr);
  const xbar=act&&act.querySelector(':scope>.pkg-xbar');if(xbar)row.append(xbar);
  const xb=row.querySelector(':scope>.pkg-xbar');if(xb&&s.clr&&s.clr.parentElement===row&&s.clr.nextElementSibling!==xb)xb.before(s.clr);
  card.classList.add('dg-find-on');
  /* เปลี่ยนเงื่อนไข = ค้นหาทันที (แทนการกดปุ่มเขียว) */
  if(!card.dataset.dgfind){card.dataset.dgfind='1';let t=0;
   card.addEventListener('change',e=>{const el=e.target;if(!el||!el.matches||!el.matches('select,input[type=date],input[type=month],input[type=checkbox],input[type=radio]'))return;
    clearTimeout(t);t=setTimeout(()=>{try{const go=card.querySelector('.pkg-rh-act .pkg-rh-go');if(go&&go.getAttribute('onclick'))go.click();}catch(x){warn('go',x);}},60);});}
 }
 const all=()=>Object.keys(H.state).forEach(id=>{try{fix(id);}catch(e){warn(id,e);}});
 const oa=H.arrange;H.arrange=function(id){const r=oa.apply(this,arguments);try{fix(id);}catch(e){warn(id,e);}return r;};
 const os=H.setup;H.setup=function(id){const r=os.apply(this,arguments);try{fix(id);}catch(e){warn(id,e);}return r;};
 [0,400,1500,4000].forEach(ms=>setTimeout(all,ms));
 window.DG_FIND={fix,all};
})();

/* ===================================================================================================
     CUSTTAB v2 — 02 ข้อมูลลูกค้า: แท็บทั้งหมดรวมเป็นแถบเดียวด้านบน · 2026-12-04 รอบ 7 (เจ้าของงานสั่ง)
     ลำดับ: รายชื่อลูกค้า · + เพิ่มลูกค้า · ★ สรุปชื่อลูกค้าตามเกรดดาว · แก้ไขแบบตาราง · พิมพ์ฟอร์มเปล่ารับรถ
     เดิม 2 ชั้น: แถบบน (เมนูย่อย: รายชื่อลูกค้า · ★ สรุป…) + แถบชั้นที่ 2 ในหน้ารายชื่อ (รายชื่อลูกค้า · + เพิ่มลูกค้า · แก้ไขแบบตาราง · พิมพ์ฟอร์มเปล่ารับรถ)
     แถบใหม่เป็น "เงา" ของของเดิม: กดแท็บ = กดปุ่มเมนูย่อยเดิม / แท็บชั้นที่ 2 เดิม / onclick ชุดเดิม (openCust() · openForms('intake'))
       → สิทธิ์ แพ็กเกจ และการทำงานเดิมทั้งหมด · แถบเดิม 2 แถบยังอยู่ในหน้า แต่ซ่อนด้วย CSS (CUSTTAB v2 ใน 94-dg-ux.css)
     ข้อความบนแท็บเป็นข้อความเดิมทุกคำ · ลบบล็อกนี้ (+ CSS) = กลับเป็น 2 ชั้น
     =================================================================================================== */
(()=>{
 const view=document.getElementById('v-cust'),cl=document.getElementById('c-list');if(!view||!cl)return;
 const warn=(w,e)=>{try{console.warn('custtab-v2',w,e);}catch(x){}};
 let bar=null,seg=null,T=null,busy=false;
 const vis=b=>!!b&&!b.hidden&&getComputedStyle(b).display!=='none';
 function build(){
  if(bar)return true;
  const p=document.querySelector('#tabs .navparent[data-v="cust"]'),item=p&&p.closest('.navitem');
  seg=item&&item.querySelector('.navchildren .seg');T=window.DGTabs&&DGTabs.get&&DGTabs.get('cust');
  if(!seg||!T||!seg.children.length||!view.querySelector(':scope>.dgtabs.l1'))return false;
  bar=document.createElement('div');bar.className='dgtabs l1 dg-custbar';bar.setAttribute('role','tablist');
  const l2=k=>T.bar.querySelector('button[data-tab="'+k+'"],button[data-act="'+k+'"]');
  const tab=(k,html)=>`<button type="button" role="tab" data-ct="${k}" aria-selected="false">${html}</button>`;
  const act=(k,src)=>src?`<button type="button" data-ct="${k}" class="dgtab-act" aria-haspopup="dialog" onclick="${src.getAttribute('onclick')||''}">${src.querySelector('.l')?src.querySelector('.l').innerHTML:src.innerHTML}</button>`:'';
  const lbl=k=>{const b=l2(k);return b?(b.querySelector('.l')?b.querySelector('.l').innerHTML:b.innerHTML):'';};
  let h=tab('seg0',seg.children[0].innerHTML)+act('add',l2('add'));
  for(let i=1;i<seg.children.length;i++)h+=tab('seg'+i,seg.children[i].innerHTML);
  if(l2('grid'))h+=tab('grid',lbl('grid'));
  h+=act('forms',l2('forms'));
  bar.innerHTML=h;view.prepend(bar);
  bar.addEventListener('click',e=>{const b=e.target.closest('button[data-ct]');if(!b)return;const k=b.dataset.ct;
   busy=true;try{
    if(/^seg\d+$/.test(k)){const i=+k.slice(3);seg.children[i].click();if(i===0)T.show('list',true);}
    else if(k==='grid'){if(!seg.children[0].classList.contains('on'))seg.children[0].click();T.show('grid',true);}
    else if(k==='add'){if(!seg.children[0].classList.contains('on'))seg.children[0].click();T.show('list',true);}
   }catch(x){warn('click',x);}finally{busy=false;}
   sync();});
  new MutationObserver(()=>{if(!busy)sync();}).observe(seg,{attributes:true,childList:true,subtree:true,characterData:true});
  new MutationObserver(()=>{if(!busy)sync();}).observe(cl,{attributes:true,attributeFilter:['data-dgtab']});
  new MutationObserver(()=>{if(!busy)sync();}).observe(T.bar,{attributes:true,subtree:true,attributeFilter:['class','hidden','style']});
  view.classList.add('dg-custtab');
  sync();return true;
 }
 function sync(){
  if(!bar)return;
  const on0=seg.children[0].classList.contains('on'),grid=on0&&T.current==='grid';
  bar.querySelectorAll('button[data-ct]').forEach(b=>{const k=b.dataset.ct;let on=false,show=true;
   if(/^seg\d+$/.test(k)){const i=+k.slice(3),sb=seg.children[i];show=vis(sb);on=!!sb&&sb.classList.contains('on')&&!(i===0&&grid);
    if(sb&&b.innerHTML!==sb.innerHTML)b.innerHTML=sb.innerHTML;}
   else{const src=T.bar.querySelector('button[data-tab="'+k+'"],button[data-act="'+k+'"]');
    show=!!src&&!src.hidden&&!src.classList.contains('pkg-perm-hidden')&&src.style.display!=='none';if(k==='grid')on=grid;
    if(show&&window.PKG_SUBRIGHTS&&!PKG_SUBRIGHTS.ok('cust','list'))show=false;}   /* SUBRIGHTS v1 (ท้ายไฟล์): แท็บของหน้ารายชื่อลูกค้า ตามสิทธิ์ custList */
   b.hidden=!show;if(b.getAttribute('role')==='tab'){b.classList.toggle('on',on);b.setAttribute('aria-selected',on?'true':'false');}});
 }
 let n=0;const tryBuild=()=>{try{if(build())return;}catch(e){warn('build',e);}if(++n<40)setTimeout(tryBuild,250);};
 tryBuild();
 window.DG_CUSTTAB={sync};
})();

/* ===================================================================================================
     STOCKCOLOR v1 — 07 รายการสินค้า: สีสถานะสดและต่างกันชัด · 2026-12-04 รอบ 7 (เจ้าของงานสั่ง)
     Min = เหลือง · Max = ส้ม · ติดลบ = แดง · ปกติ = เขียว · ไม่เคลื่อนไหวเกิน N เดือน = น้ำตาลสด (ค่าสีอยู่ใน 94-dg-ux.css)
     Min / Max / ไม่เคลื่อนไหว: สถานะเดิมของระบบ (flags ใน 03.js) เปลี่ยนเฉพาะค่าสี
     ติดลบ / ปกติ: สถานะใหม่ของการแสดงผลเท่านั้น — อ่านจำนวนคงเหลือของสินค้าในแถว (DB.stock) : คงเหลือ < 0 = ติดลบ · ไม่เข้าเงื่อนไขใดเลย = ปกติ
       ไม่แตะการคำนวณ ตัวกรอง "สัญญาณเตือน" และไฟล์ Excel / PDF · ป้ายคำวาดจาก data-label เหมือน LIST v1 (ข้อความของช่องชื่อสินค้าไม่เปลี่ยน)
     ข้อความใหม่ 2 คำ (เจ้าของงานกำหนดในคำสั่ง): "ติดลบ" · "ปกติ" — ใช้ในป้ายของแถวที่ติดลบ และในคำอธิบายสีเหนือตาราง
     ลบบล็อกนี้ (+ CSS) = สีและป้ายกลับเป็นแบบ LIST v1
     =================================================================================================== */
(()=>{
 const tbl=document.getElementById('stockTbl');if(!tbl||typeof renderStock!=='function')return;
 const num=v=>typeof n==='function'?n(v):(+v||0);
 function deco(){
  const list=(window.DB&&DB.stock)||[];
  tbl.querySelectorAll('tbody tr').forEach(tr=>{
   if(tr.dataset.dgst)return;
   const cc=tr.querySelector('td.codecell'),chip=cc&&cc.querySelector('.codechip'),m=chip&&/openStock\('([^']+)'\)/.exec(chip.getAttribute('onclick')||'');
   const it=m&&list.find(s=>s.id===m[1]);if(!it)return;
   const neg=num(it.qty)<0,flag=!!cc.querySelector('.flagdots i');
   tr.dataset.dgst=neg?'neg':flag?'flag':'ok';
   if(neg){cc.style.setProperty('--dgl','var(--dg-neg)');tr.classList.add('dg-flag');
    const nm=tr.querySelector('td.sc-name');
    if(nm){let box=nm.querySelector('.dgl-tags');if(!box){box=document.createElement('div');box.className='dgl-tags';nm.append(box);}
     const s=document.createElement('span');s.dataset.label='ติดลบ';s.className='dg-neg';s.style.setProperty('--dgl','var(--dg-neg)');box.prepend(s);}}
  });
 }
 const rs=renderStock;renderStock=window.renderStock=function(){const r=rs.apply(this,arguments);try{deco();}catch(e){}return r;};
 new MutationObserver(()=>{try{deco();}catch(e){}}).observe(tbl.tBodies[0],{childList:true});
 try{deco();}catch(e){}
 /* คำอธิบายสีเหนือตาราง: เพิ่ม ติดลบ / ปกติ ต่อจากของเดิม */
 const sw=document.querySelector('.legend .sw[style*="--c-min"]'),lg=sw&&sw.closest('.legend');
 if(lg&&!lg.querySelector('.dg-lg')){[['var(--dg-neg)','ติดลบ'],['var(--dg-ok)','ปกติ']].forEach(([c,t])=>{
  const s=document.createElement('span');s.className='dg-lg';const i=document.createElement('span');i.className='sw';i.style.background=c;s.append(i,document.createTextNode(t));lg.append(s);});}
 /* FLOW v1 (รอบ 7) — ทิศทางหน้าเหมือนทุกทะเบียน: เงื่อนไข → ช่องค้นหา → ผลการค้นหา → (คำอธิบายสี) → ตาราง
    เดิมคำอธิบายสีอยู่เหนือการ์ดเงื่อนไข (ที่เดียวในระบบที่มีของคั่นก่อนเงื่อนไข) — ย้ายกล่องเดิมทั้งกล่องลงไปอยู่ใต้แถว "แสดง N รายการ" */
 [0,400,1500,4000].forEach(t=>setTimeout(flow,t));
 function flow(){const box=lg&&lg.parentElement,card=document.querySelector('.pkg-rh-card[data-for="stockTbl"]');
  if(!box||!card||box.parentElement!==card.parentElement||box.children.length!==1)return;
  const ctl=card.parentElement.querySelector(':scope>.pkg-rh-ctl');if(!ctl||ctl.nextElementSibling===box)return;
  box.classList.add('dg-flow-leg');ctl.after(box);}
})();

/* ===================================================================================================
     PAGE10 v1 — ทุกทะเบียน / รายงาน แสดงหน้าละ 10 รายการ เลือกได้ 10 · 20 · 50 · 2026-12-04 รอบ 9 (เจ้าของงานสั่ง)
     ตัวเลือก "แสดง N รายการ" ของแต่ละทะเบียนเป็น <select id="…Limit"> แยกกัน (index.html + 11/15/20/21/52.js) ไม่มีจุดกลาง
     บล็อกนี้เปลี่ยนตัวเลือกของทุกตัวเป็น 10 / 20 / 50 ค่าเริ่มต้น 10 แล้วสั่งวาดใหม่ 1 ครั้ง — กลไกแบ่งหน้าและปุ่ม ‹ 1 2 › เป็นของเดิม (limitRows)
     ไม่แตะ: ตารางแก้ไขแบบตาราง (93) · ตัวนับของหน้าพิมพ์ · ตัวเลือกชั่วคราวตอนส่งออก Excel (31.js เพิ่ม/ลบของมันเอง)
     ลบบล็อกนี้ = ตัวเลือกและค่าเริ่มต้นกลับเป็นของเดิม
     =================================================================================================== */
(()=>{
 const OPTS=[10,20,50];
 function fix(sel,quiet){
  if(!sel||sel.dataset.dgPg)return;sel.dataset.dgPg='1';
  sel.innerHTML=OPTS.map(v=>`<option value="${v}"${v===10?' selected':''}>${v} รายการ</option>`).join('');sel.value='10';
  if(!quiet)try{sel.dispatchEvent(new Event('change',{bubbles:true}));}catch(e){}
 }
 const all=quiet=>document.querySelectorAll('select[id$="Limit"]').forEach(s=>fix(s,quiet===true));
 all(true);/* ตอนโหลด: ข้อมูลยังไม่มา — ตั้งค่าเฉย ๆ การวาดครั้งแรกของระบบเดิมอ่านค่า 10 เอง */[400,1500,4000].forEach(t=>setTimeout(all,t));
 /* ตัวเลือกที่สร้างทีหลัง (หน้าต่างเลือกเอกสาร ฯลฯ) */
 document.addEventListener('click',()=>setTimeout(all,150),true);
 window.DG_PAGE10={all};
})();

/* ===================================================================================================
     DOCLIST v1 — ตารางรายงานกลางของบล็อกทีม (ใช้โดย HISTORY v1 และ SALESREP v1) · 2026-12-04 รอบ 9 (เจ้าของงานสั่ง)
     ลำดับเดียวกับการ์ดค้นหาทั้งระบบ: 1) เงื่อนไข (ช่วงเวลา + ตัวกรอง) 2) ช่องค้นหา 3) ผลการค้นหา
     ช่วงเวลา: เดือนนี้ · เดือนที่แล้ว · ปีนี้ · ปีที่แล้ว · กำหนดช่วงเวลาเอง — หน้าละ 10 รายการ เลือก 10 / 20 / 50 · ปุ่ม ‹ เลขหน้า ›
     อ่านอย่างเดียว ไม่เขียน DB
     =================================================================================================== */
(()=>{
 const E=s=>typeof esc==='function'?esc(s):String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const pad=v=>String(v).padStart(2,'0'),ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 function range(p,d1,d2){const t=new Date(),y=t.getFullYear(),m=t.getMonth();
  if(p==='m0')return [ymd(new Date(y,m,1)),ymd(new Date(y,m+1,0))];
  if(p==='m1')return [ymd(new Date(y,m-1,1)),ymd(new Date(y,m,0))];
  if(p==='y0')return [y+'-01-01',y+'-12-31'];
  if(p==='y1')return [(y-1)+'-01-01',(y-1)+'-12-31'];
  return [d1||'0000-00-00',d2||'9999-12-31'];}
 const PER=[['m0','เดือนนี้'],['m1','เดือนที่แล้ว'],['y0','ปีนี้'],['y1','ปีที่แล้ว'],['c','กำหนดช่วงเวลาเอง']];
 /* cfg: {title, hint, qph, cols:[{h,cls,cell(row)}], rows():[{date:'YYYY-MM-DD', text, ...}], filter:{label,all,options():[[v,t]],test(row,v)}, open(dataset)} */
 function mount(host,cfg){
  if(!host||host.dataset.dgList)return null;host.dataset.dgList='1';
  const S={p:'m0',d1:'',d2:'',q:'',f:'',size:10,page:1};
  host.innerHTML=`<header class="dgr-head"><h2>${E(cfg.title)}</h2>${cfg.hint?`<span class="hint">${E(cfg.hint)}</span>`:''}</header>
   <div class="dgr-card">
    <div class="dgr-cond">
     <label><span>ช่วงเวลา</span><select data-k="p">${PER.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>
     <label data-c hidden><span>ตั้งแต่วันที่</span><input type="date" data-k="d1"></label>
     <label data-c hidden><span>ถึงวันที่</span><input type="date" data-k="d2"></label>
     ${cfg.filter?`<label><span>${E(cfg.filter.label)}</span><select data-k="f"></select></label>`:''}
    </div>
    <div class="dgr-find"><span>ค้นหาข้อมูล</span><input type="search" data-k="q" placeholder="${E(cfg.qph||'')}"></div>
   </div>
   <div class="dgr-ctl"><label>แสดง <select data-k="size"><option value="10">10 รายการ</option><option value="20">20 รายการ</option><option value="50">50 รายการ</option></select></label>
    <span class="dgr-info"></span><span class="dgr-sp"></span><nav class="dgr-pg" aria-label="เลือกหน้า"></nav></div>
   <div class="scroll"><table class="tbl dgr-tbl"><thead><tr>${cfg.cols.map(c=>`<th class="${c.cls||''}">${E(c.h)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>
   <div class="empty dgr-empty" hidden>ไม่พบรายการในช่วงเวลานี้</div>`;
  const $=s=>host.querySelector(s),tb=$('tbody');
  function draw(){
   if(cfg.filter){const fs=$('[data-k="f"]'),o=[['',cfg.filter.all]].concat(cfg.filter.options()),h=o.map(([v,t])=>`<option value="${E(v)}">${E(t)}</option>`).join('');
    if(fs.dataset.h!==h){fs.dataset.h=h;fs.innerHTML=h;fs.value=o.some(x=>x[0]===S.f)?S.f:'';S.f=fs.value;}}
   const [a,b]=range(S.p,S.d1,S.d2),q=S.q.trim().toLowerCase();
   let rows=[];try{rows=cfg.rows()||[];}catch(e){console.warn('dg-doclist',e);}
   rows=rows.filter(r=>r.date>=a&&r.date<=b&&(!S.f||cfg.filter.test(r,S.f))&&(!q||(String(r.text||'')+' '+plOf(r)).toLowerCase().includes(q)));
   const total=rows.length,pages=Math.max(1,Math.ceil(total/S.size));if(S.page>pages)S.page=pages;
   const from=(S.page-1)*S.size,cut=rows.slice(from,from+S.size);
   tb.innerHTML=cut.map(r=>`<tr>${cfg.cols.map(c=>`<td class="${c.cls||''}">${c.cell(r)}</td>`).join('')}</tr>`).join('');
   $('.dgr-empty').hidden=!!total;$('.scroll').hidden=!total;
   $('.dgr-info').textContent=total?`พบ ${total} รายการ · แสดง ${from+1}–${from+cut.length} · หน้า ${S.page}/${pages}`:'พบ 0 รายการ';
   const nums=[];for(let i=Math.max(1,S.page-2);i<=Math.min(pages,S.page+2);i++)nums.push(i);
   $('.dgr-pg').innerHTML=`<button type="button" data-pg="${S.page-1}" ${S.page<=1?'disabled':''} aria-label="หน้าก่อน">‹</button>`
    +nums.map(i=>`<button type="button" data-pg="${i}" class="${i===S.page?'on':''}">${i}</button>`).join('')
    +`<button type="button" data-pg="${S.page+1}" ${S.page>=pages?'disabled':''} aria-label="หน้าถัดไป">›</button>`;
  }
  host.addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.k;if(!k)return;
   S[k]=k==='size'?(+e.target.value||10):e.target.value;S.page=1;
   if(k==='p')host.querySelectorAll('[data-c]').forEach(x=>x.hidden=S.p!=='c');draw();});
  host.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.k==='q'){S.q=e.target.value;S.page=1;draw();}});
  host.addEventListener('click',e=>{const pg=e.target.closest('[data-pg]');if(pg&&!pg.disabled){S.page=+pg.dataset.pg;draw();return;}
   const o=e.target.closest('[data-open]');if(o&&cfg.open){e.preventDefault();try{cfg.open(o.dataset);}catch(x){console.warn('dg-doclist open',x);}}});
  draw();return {draw,state:S};
 }
 /* รอบ 13: ค้นด้วยทะเบียนรถได้ — หาเอกสารของแถวจากเลขที่ในข้อความ แล้วต่อทะเบียนรถของลูกค้า */
 const plOf=r=>{if(r._dgpl!==undefined)return r._dgpl;let s='';try{const ix=window.DG_PLATETAG&&window.DG_PLATETAG.index();(String(r.text||'').match(/[A-Z]{2,3}-[A-Z]{2}[0-9]{9}(?:-R[0-9]+)?/g)||[]).some(no=>{const h=ix&&ix.get(no);if(h&&h.d.custId&&typeof dgCustPlates==='function'){s=dgCustPlates(h.d.custId);return !!s;}return false;});}catch(e){}return r._dgpl=s;};
 window.DG_DOCLIST={mount,E};
})();

/* ===================================================================================================
     HISTORY v2 — แท็บ "ประวัติเอกสาร" = รายการเอกสารที่สร้างของเมนูนั้น · 2026-12-04 รอบ 10 (เจ้าของงานชี้แจง: "เอกสารที่สร้าง เช่น ใบเสนอราคา ใบแจ้งหนี้")
     v1 (รอบ 9) แสดงบันทึกการใช้งาน (ใครทำอะไร) — เปลี่ยนเป็นรายการเอกสาร 1 แถวต่อ 1 ใบ: วันที่ · ประเภทเอกสาร · เลขที่ (กดเปิด) · ลูกค้า/ผู้ขาย/ผู้เกี่ยวข้อง · ยอดเงิน · ผู้สร้าง · สถานะ
     เมนูที่มีแท็บ: 03 ใบเสนอราคา · 04 (ใบตัดสต็อก ใบแจ้งหนี้ ใบเสร็จรับเงิน ใบกำกับภาษี ใบวางบิล) · 06 (ใบรับสินค้า ค่าใช้จ่าย สินทรัพย์)
       · 07 (เคลมผู้ขาย เคลมลูกค้า เบิกใช้ภายใน ตรวจนับ โอนสินค้า) · 08 (ค่าใช้จ่าย สินทรัพย์ เงินลงทุน/เงินสด) · 09 (ใบเตือนพนักงาน บันทึกงานบุคคล)
       02 ข้อมูลลูกค้า และ 05 ข้อมูลผู้ขาย ไม่มีเอกสาร — ไม่มีแท็บ
     อ่านจากข้อมูลเอกสารจริง (ไม่ใช่ DB.audit) จึงไม่ถูกตัดของเก่า · กรองตามสาขาที่เลือกอยู่ (ช่อง br ของเอกสาร) · อ่านอย่างเดียว · เปิดเอกสารด้วยฟังก์ชันเดิม (สิทธิ์เดิม)
     ยอดเงิน: ใช้ตัวคำนวณเดิมของระบบ (quoteTotals · grTotals · PKG_SALE.stat) · ค่าใช้จ่าย = ยอดก่อนภาษี (base) · สินทรัพย์ = ราคาทุน (cost) · เอกสารที่ไม่มียอด = –
     ลบบล็อกนี้ (+ CSS) = แท็บหาย ข้อมูลไม่กระทบ
     =================================================================================================== */
(()=>{
 const L=window.DG_DOCLIST;if(!L||typeof DB==='undefined')return;const E=L.E;
 /* ฟังก์ชันของระบบเดิมบางตัวประกาศด้วย const/let (ไม่อยู่บน window) — เก็บตัวที่ใช้ไว้ในตาราง */
 const W=window,G={findCust:typeof findCust==='function'?findCust:null,custName:typeof custName==='function'?custName:null,money:typeof money==='function'?money:null,thDate:typeof thDate==='function'?thDate:null},
  F=name=>G[name]||(typeof W[name]==='function'?W[name]:null),N=v=>+v||0;
 /* สาขา/คลังภายใน: ใช้กติกาเดียวกับทะเบียนของระบบ (36.js brOk) = ทุกสาขาที่บัญชีนี้เข้าถึงได้ · เอกสารไม่มี br = สาขาหลัก */
 const inBr=window.DG_INBR=x=>{const B=window.PKG_BRANCH;if(!x||!B||!B.brOf||!B.access)return true;try{return !!B.access(B.brOf(x));}catch(e){return true;}};
 const cname=id=>{const c=id&&F('findCust')?findCust(id):null;return c&&F('custName')?custName(c):'';};
 const vname=id=>{const v=id&&(DB.vendors||[]).find(x=>x.id===id);return v?(v.name||''):'';};
 const ename=id=>{const e=id&&(DB.emp||[]).find(x=>x.id===id);return e?(e.name||''):'';};
 const APV={draft:'ร่าง',pending:'รออนุมัติ',approved:'อนุมัติแล้ว',rejected:'ไม่อนุมัติ'};
 const st=x=>x.cancelled?'ยกเลิกแล้ว':(x.apv&&APV[x.apv.status])||'บันทึกแล้ว';
 const R=(k,t,x,o)=>Object.assign({k,t,date:String(x.date||'').slice(0,10),no:x.no||'',who:'',amt:null,by:x.createdByName||'',st:st(x),id:x.id},o||{});
 const A=k=>(DB[k]||[]).filter(x=>x&&inBr(x));
 /* ตัวสร้างแถวของแต่ละประเภท */
 const SRC={
  quote:()=>A('quotes').filter(q=>q.no&&!q.superseded).map(q=>{let a=null;try{a=quoteTotals(q).total;}catch(e){}return R('quote','ใบเสนอราคา',q,{who:cname(q.custId),amt:a});}),
  sale:()=>{const out=[],S=W.PKG_SALE,on=!!(S&&S.on&&S.on());
   A('stockCuts').filter(c=>c.no).forEach(c=>{let s=null,Ld=null;try{s=S&&S.stat?S.stat(c):null;Ld=S&&S.led?S.led(c):null;}catch(e){}
    const who=cname(c.custId)||'ลูกค้าทั่วไป',tot=s?N(s.total):null;
    out.push(R('cut','ใบตัดสต็อกสินค้า',c,{who,amt:tot,st:c.cancelled?'ยกเลิกแล้ว':c.superseded?'ถูกแทนด้วยฉบับแก้ไข':'บันทึกแล้ว'}));
    if(!on||!Ld||c.superseded)return;
    let iv=null;try{iv=S.invOf(c);}catch(e){}
    if(iv&&iv.no)out.push(R('inv','ใบแจ้งหนี้',{date:iv.date,no:iv.no,createdByName:iv.byName,apv:iv.apv,cancelled:iv.cancelled},{who,amt:tot,id:c.id}));
    (Ld.payments||[]).forEach(p=>{if(p&&p.reNo)out.push(R('rc','ใบเสร็จรับเงิน',{date:p.date,no:p.reNo,createdByName:p.createdByName,cancelled:p.cancelled},{who,amt:N(p.amt),id:c.id,pay:p.id||''}));});
    (Ld.taxDocs||[]).forEach(t=>{if(t&&t.no)out.push(R('tax','ใบกำกับภาษี',{date:t.date,no:t.no,cancelled:t.cancelled},{who,amt:tot,id:Ld.id}));});});
   /* ใบเสร็จ / ใบกำกับภาษีที่ออกตรง (ไม่ผ่านใบตัดสต็อก) และใบแจ้งหนี้แบบเดิม */
   A('receipts').filter(r=>r.no&&!r.pkgSale).forEach(r=>{let a=null;try{a=receiptTotals(r).total;}catch(e){}out.push(R('rcd','ใบเสร็จรับเงิน',r,{who:cname(r.custId),amt:a}));});
   A('invoices').filter(r=>r.no).forEach(r=>out.push(R('invd','ใบแจ้งหนี้',r,{who:cname(r.custId)})));
   A('billings').filter(b=>b.no).forEach(b=>out.push(R('bn','ใบวางบิล',b,{who:cname(b.custId)})));
   return out;},
  gr:()=>A('purchases').filter(g=>g.no).map(g=>{let a=null;try{a=grTotals(g).total;}catch(e){}return R('gr','ใบรับสินค้า',g,{who:vname(g.vendorId),amt:a});}),
  exp:()=>A('expenses').filter(x=>x.no).map(x=>R('exp','ค่าใช้จ่ายกิจการ',x,{who:x.payee||'',amt:N(x.base),cat:x.cat||''})),
  asset:()=>A('assets').filter(x=>x.no).map(x=>R('asset','ทะเบียนสินทรัพย์',x,{who:x.vendor||x.name||'',amt:N(x.cost)})),
  cap:()=>A('capital').map(x=>R('cap','เงินลงทุน / เงินสด',x,{who:x.note||'',amt:N(x.amt)})),
  claim:()=>A('claims').filter(x=>x.no).map(x=>R('claim','ใบเคลมสินค้า (ผู้ขาย)',x,{who:vname(x.vendorId)})),
  cclaim:()=>A('custClaims').filter(x=>x.no).map(x=>R('cclaim','ใบรับเคลมสินค้าจากลูกค้า',x,{who:cname(x.custId)})),
  issue:()=>A('issues').filter(x=>x.no).map(x=>R('issue','ใบเบิกของภายใน',x,{who:x.byName||x.by||''})),
  count:()=>A('stockCounts').filter(x=>x.no).map(x=>R('count','ใบตรวจนับสินค้า',x,{who:x.byName||x.by||''})),
  move:()=>(DB.transfers||[]).filter(x=>x&&x.no&&(inBr(x)||(x.to&&inBr({br:x.to})))).map(x=>R('move','ใบโอนสินค้าระหว่างสาขา',x,{})),
  warn:()=>A('warns').filter(x=>x.no).map(x=>R('warn','ใบเตือนพนักงาน',x,{who:ename(x.emp),by:x.by||''})),
  hr:()=>A('hr').map(x=>R('hr','บันทึกงานบุคคล',x,{who:ename(x.emp),by:x.by||''}))};
 const VIEWS={quote:['quote'],receipt:['sale'],buy:['gr','exp','asset'],stock:['claim','cclaim','issue','count','move'],acct:['exp','asset','cap'],hr:['warn','hr']};
 /* RIGHTS (2026-12-07 · docs/TEAM-RETURN-2026-12-06.md ก10): แต่ละแถวของแท็บประวัติเห็นได้เฉพาะคนที่เปิดหน้าย่อยเดิมของเอกสารนั้นได้
    ใช้ตัวตรวจเดิมของระบบ: can('tabs.<เมนู>') + can('sub.<หน้าย่อย>') (03.js PERM_SUB / applyPerms) · สาขาแฟรนไชส์ที่ HQ ปิดเมนู (04.js frBranchCan)
    · "เฉพาะของตนเอง" (13.js pkgOwnOk) · ค่าใช้จ่าย = หน้า 08 ค่าใช้จ่ายกิจการ หรือหน้าย่อยของเมนู 06 ตามหมวด (03.js renderUtil / renderOffice / renderOther)
    ตัวตรวจหาไม่เจอ / ผิดพลาด = ไม่แสดง (fail closed) · ไม่มีแถวไหนเห็นได้ = ไม่มีปุ่มแท็บ */
 const mayP=p=>{try{return typeof can==='function'&&can(p)===true;}catch(e){return false;}};
 const menuOk=v=>{try{if(!mayP('tabs.'+v))return false;
   if(typeof FR!=='undefined'&&FR&&FR.enabled){if(typeof frAcc!=='function'||typeof frBranchCan!=='function')return false;const a=frAcc();if(a&&(a.role==='HB'||a.role==='SHB')&&!frBranchCan(v))return false;}
   return true;}catch(e){return false;}};
 const subOk=(v,k)=>menuOk(v)&&mayP('sub.'+k);
 const ownOk=(row,list,id)=>{try{if(typeof curEmp!=='function')return false;if(!curEmp()||!mayP('m.'+row+'_own'))return true;
   if(typeof pkgOwnOk!=='function')return false;const d=(DB[list]||[]).find(x=>x&&x.id===id);return !!d&&pkgOwnOk(row,d)===true;}catch(e){return false;}};
 const expTab=cat=>{try{if(typeof UTIL_CATS==='undefined'||typeof OFFICE_CATS==='undefined'||typeof PAY_CAT==='undefined')return null;
   return UTIL_CATS.includes(cat)?'buyUtil':OFFICE_CATS.includes(cat)?'buyOffice':cat===PAY_CAT?'buyPay':'buyOther';}catch(e){return null;}};
 const SEE={
  quote:r=>menuOk('quote')&&ownOk('quote','quotes',r.id),
  cut:r=>subOk('receipt','rcptRetail')&&ownOk('rcptCut','stockCuts',r.id),
  inv:r=>subOk('receipt','rcptDoc')&&ownOk('rcptCut','stockCuts',r.id),rc:r=>subOk('receipt','rcptDoc')&&ownOk('rcptCut','stockCuts',r.id),
  rcd:r=>subOk('receipt','rcptDoc')&&ownOk('rcptDoc','receipts',r.id),invd:r=>subOk('receipt','rcptDoc')&&ownOk('rcptDoc','invoices',r.id),
  tax:()=>subOk('receipt','rcptTax'),bn:()=>subOk('receipt','rcptBilling'),
  gr:()=>subOk('buy','buyGr'),
  exp:r=>{if(subOk('acct','acctExp'))return true;const t=expTab(r.cat);return !!t&&subOk('buy',t);},
  asset:()=>subOk('acct','acctAsset')||subOk('buy','buyAsset'),cap:()=>subOk('acct','acctCap'),
  claim:()=>subOk('stock','stkClaim'),cclaim:()=>subOk('stock','stkCClaim'),issue:()=>subOk('stock','stkIssue'),count:()=>subOk('stock','stkCount'),move:()=>subOk('stock','stkMove'),
  warn:()=>subOk('hr','hrWarn'),hr:()=>subOk('hr','hrRec')};
 const seeRow=r=>{try{const f=SEE[r.k];return !!f&&f(r)===true;}catch(e){return false;}};
 /* แหล่งข้อมูลของแท็บ: มีสิทธิ์ดูอย่างน้อยหนึ่งชนิดเอกสารของแหล่งนั้นหรือไม่ (ตัดสินว่าจะมีปุ่มแท็บหรือไม่ โดยไม่ต้องอ่านข้อมูล) */
 const SRCK={quote:['quote'],sale:['cut','inv','rc','rcd','invd','tax','bn'],gr:['gr'],exp:['exp'],asset:['asset'],cap:['cap'],claim:['claim'],cclaim:['cclaim'],issue:['issue'],count:['count'],move:['move'],warn:['warn'],hr:['hr']};
 const expAny=()=>subOk('acct','acctExp')||['buyUtil','buyOffice','buyPay','buyOther'].some(t=>subOk('buy',t));
 const srcOk=s=>{try{return (SRCK[s]||[]).some(k=>k==='exp'?expAny():k==='quote'?menuOk('quote'):/^(cut|inv|rc|rcd|invd)$/.test(k)?subOk('receipt',k==='cut'?'rcptRetail':'rcptDoc'):SEE[k]({})===true);}catch(e){return false;}};
 const OPEN={
  quote:d=>F('openQuoteById')&&openQuoteById(d.id),
  cut:d=>{go('receipt');if(F('rOvGo'))rOvGo('retail');F('pkgOpenCut')&&pkgOpenCut(d.id);},
  inv:d=>F('pkgOpenSaleInv')&&pkgOpenSaleInv(d.id+'|'+d.no),
  rc:d=>{go('receipt');if(F('rOvGo'))rOvGo('rcp');const X=W.PKG_SALE_DOCS;X&&X.openReceipt&&X.openReceipt(d.id,d.pay);},
  tax:d=>{go('receipt');if(F('rOvGo'))rOvGo('tax');W.PKG_TAX_WINDOW&&PKG_TAX_WINDOW.show&&PKG_TAX_WINDOW.show(d.id,d.no);},
  rcd:d=>F('openReceiptById')&&openReceiptById(d.id),invd:d=>F('openInvoiceById')&&openInvoiceById(d.id),
  bn:d=>F('openBillingById')&&openBillingById(d.id),gr:d=>F('openGRById')&&openGRById(d.id),
  exp:d=>F('openExp')&&openExp(d.id),asset:d=>F('openAsset')&&openAsset(d.id),
  claim:d=>F('openClaimById')&&openClaimById(d.id),
  cclaim:d=>{go('stock');stkGo('cclaim');F('pkgOpenCClaim')&&pkgOpenCClaim(d.id);},
  issue:d=>F('openIssueById')&&openIssueById(d.id),count:d=>F('openCountById')&&openCountById(d.id),
  move:d=>{go('stock');stkGo('move');F('pkgOpenMove')&&pkgOpenMove(d.id);},
  warn:d=>F('openWarnById')&&openWarnById(d.id)};
 const STC={'ยกเลิกแล้ว':'st-red','รออนุมัติ':'st-orange','ร่าง':'st-gray','ไม่อนุมัติ':'st-red','ถูกแทนด้วยฉบับแก้ไข':'st-gray'};
 function exit(v){v.classList.remove('dg-hist-on');const b=v.querySelector(':scope>.dgtabs .dg-hist-tab');if(b)b.classList.remove('on');}
 function setup(view,srcs){
  const v=document.getElementById('v-'+view);if(!v)return;
  let pane=v.querySelector(':scope>.dg-hist');
  if(!pane){pane=document.createElement('div');pane.className='panel dg-hist dg-rep';v.append(pane);
   const all=()=>{let o=[];srcs.forEach(s=>{try{if(srcOk(s))o=o.concat(SRC[s]().filter(seeRow));}catch(e){console.warn('dg-hist',s,e);}});   /* RIGHTS: เฉพาะแถวที่มีสิทธิ์เปิดหน้าย่อยเดิม */
    o.forEach(r=>{r.text=[r.no,r.who,r.t,r.by].join(' ');});
    return o.sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.no).localeCompare(String(a.no)));};
   pane._dg=L.mount(pane,{title:'ประวัติเอกสาร',hint:'เอกสารที่สร้างในเมนูนี้ — กดเลขที่เอกสารเพื่อเปิดดู',qph:'ค้นหา เลขที่เอกสาร / ชื่อลูกค้า ผู้ขาย / ผู้สร้าง',
    filter:{label:'ประเภทเอกสาร',all:'ทุกประเภท',options:()=>{const s=[];all().forEach(r=>{if(!s.includes(r.t))s.push(r.t);});return s.sort().map(t=>[t,t]);},test:(r,f)=>r.t===f},
    rows:all,
    cols:[{h:'วันที่',cls:'mono',cell:r=>E(F('thDate')&&r.date?thDate(r.date):r.date)},
     {h:'ประเภทเอกสาร',cell:r=>E(r.t)},
     {h:'เลขที่เอกสาร',cls:'mono',cell:r=>OPEN[r.k]?`<a href="#" class="dgr-link" data-open="1" data-kind="${E(r.k)}" data-id="${E(r.id)}" data-no="${E(r.no)}" data-pay="${E(r.pay||'')}">${E(r.no||'เปิดดู')}</a>`:E(r.no||'–')},
     {h:'ลูกค้า / ผู้ขาย / ผู้เกี่ยวข้อง',cell:r=>E(r.who||'–')},
     {h:'ยอดเงิน',cls:'num',cell:r=>r.amt==null?'<span class="dgr-na">–</span>':E(F('money')?money(r.amt):r.amt)},
     {h:'ผู้สร้าง',cell:r=>E(r.by||'–')},
     {h:'สถานะ',cell:r=>`<span class="stbtn ${STC[r.st]||'st-green'}">${E(r.st)}</span>`}],
    open:d=>{const o=OPEN[d.kind];if(!o||!seeRow({k:d.kind,id:d.id,cat:((DB.expenses||[]).find(x=>x&&x.id===d.id)||{}).cat||''}))return;exit(v);o(d);}});}
  /* ปุ่มแท็บ: ต่อท้ายแถบแท็บบนสุดของหน้า */
  const real=[...v.children].filter(e=>e.classList.contains('dgtabs')&&!e.classList.contains('l2')&&!e.classList.contains('dg-histbar'));
  const bar=real.find(e=>getComputedStyle(e).display!=='none')||real[0];
  if(!bar)return;
  [...v.children].forEach(e=>{if(e!==bar&&e.classList.contains('dgtabs')){e.classList.remove('dg-hist-bar');const x=e.querySelector('.dg-hist-tab');if(x)x.remove();}});
  bar.classList.add('dg-hist-bar');
  const allowed=srcs.some(srcOk);   /* RIGHTS: ไม่มีสิทธิ์ดูเอกสารชนิดใดของเมนูนี้ = ไม่มีปุ่มแท็บ และปิดแท็บที่เปิดค้าง */
  if(!allowed){const x=bar.querySelector('.dg-hist-tab');if(x)x.remove();if(v.classList.contains('dg-hist-on'))exit(v);if(pane._dg&&pane.querySelector('tbody tr'))pane._dg.draw();}
  const addBtn=()=>{if(!srcs.some(srcOk)||!bar.classList.contains('dg-hist-bar')||bar.querySelector('.dg-hist-tab'))return;const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.className='dg-hist-tab'+(v.classList.contains('dg-hist-on')?' on':'');
   b.innerHTML='<span class="l">ประวัติเอกสาร</span><span class="s">ประวัติ</span>';bar.append(b);};
  addBtn();
  /* แถบแท็บของระบบเดิมถูกวาดใหม่ทุกครั้งที่เปลี่ยนหน้า — เติมปุ่มกลับทันที */
  if(!bar.dataset.dgHistObs){bar.dataset.dgHistObs='1';new MutationObserver(addBtn).observe(bar,{childList:true});}
  if(!bar.dataset.dgHist){bar.dataset.dgHist='1';
   bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.classList.contains('dg-hist-tab')){if(!srcs.some(srcOk)){b.remove();return;}v.classList.add('dg-hist-on');b.classList.add('on');if(pane._dg)pane._dg.draw();window.scrollTo(0,0);}
    else exit(v);},true);}
 }
 const all=()=>Object.keys(VIEWS).forEach(k=>{try{setup(k,VIEWS[k]);}catch(e){console.warn('dg-hist',k,e);}});
 [200,900,2500,5000].forEach(t=>setTimeout(all,t));
 /* กดเมนูซ้าย = ออกจากแท็บประวัติของทุกหน้า */
 document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#pkg-app [data-v]')){document.querySelectorAll('.dg-hist-on').forEach(exit);setTimeout(all,300);}},true);
 /* ระบบพาไปหน้าอื่นเอง (go / stkGo / rOvGo — เช่น กดเลขที่เอกสารจากรายงาน) = ออกจากแท็บประวัติเช่นกัน ไม่งั้นหน้าปลายทางจะถูกซ่อน */
 ['go','stkGo','rOvGo'].forEach(nm=>{const o=window[nm];if(typeof o!=='function'||o._dgHist)return;
  const w=function(){document.querySelectorAll('.dg-hist-on').forEach(exit);return o.apply(this,arguments);};w._dgHist=1;window[nm]=w;});
 /* RIGHTS: สิทธิ์เปลี่ยน (สลับผู้ใช้ / เจ้าของแก้สิทธิ์จากเครื่องอื่น → applyPerms) = ตรวจปุ่มแท็บและแถวใหม่ทันที */
 if(typeof applyPerms==='function'&&!applyPerms._dgHist){const o=window.applyPerms,w=function(){const r=o.apply(this,arguments);try{all();document.querySelectorAll('.dg-hist-on>.dg-hist').forEach(p=>{if(p._dg)p._dg.draw();});}catch(e){}return r;};w._dgHist=1;window.applyPerms=w;}
 window.DG_HISTORY={all,VIEWS,SRC,SEE,srcOk};
})();

/* ===================================================================================================
     SALESREP v1 — 03 › แท็บ "รายงานเอกสารระบบขาย" (ต่อจาก "รอออกเอกสารถัดไป") · 2026-12-04 รอบ 9 (เจ้าของงานสั่ง)
     1 แถว = 1 งานขาย: ใบเสนอราคา 1 ใบ (พร้อมใบตัดสต็อกของมัน) หรือใบตัดสต็อกขายหน้าร้านที่ไม่มีใบเสนอราคา
     แต่ละช่องเอกสาร: มีแล้ว = เลขที่เอกสาร (กดเปิดเอกสารด้วยฟังก์ชันเดิม) · ยังไม่มีและต้องทำ = "รอสร้างเอกสาร" · ไม่ต้องใช้ในงานนั้น = "–"
       – ใบเสนอราคา: งานขายหน้าร้าน = "–" · ใบแจ้งหนี้ / ใบวางบิล: งานที่ชำระครบแล้วโดยไม่เคยออก = "–" · ใบกำกับภาษี: งานที่ไม่มี VAT = "–"
     สถานะ: ชำระแล้ว / ค้างชำระ (อ่านจาก PKG_SALE.stat ของระบบเดิม) · งานที่ยังไม่ตัดสต็อก = "–" · ยกเลิก = "ยกเลิกแล้ว"
     อ่านอย่างเดียว · กล่อง #qSalesRep สร้างใน 90-dg-subtabs.js (initQuote)
     =================================================================================================== */
(()=>{
 const L=window.DG_DOCLIST;if(!L||typeof DB==='undefined')return;const E=L.E;
 const WAIT='<span class="dgr-wait">รอสร้างเอกสาร</span>',NA='<span class="dgr-na">–</span>';
 const link=(no,o)=>`<a href="#" class="dgr-link" data-open="1" ${Object.keys(o).map(k=>`data-${k}="${E(o[k])}"`).join(' ')}>${E(no)}</a>`;
 const cname=id=>{const c=typeof findCust==='function'?findCust(id):null;return c&&typeof custName==='function'?custName(c):'';};
 function rowOf(q,c){
  const S=window.PKG_SALE,on=!!(S&&S.on&&S.on()),r={q,c,date:(q&&q.date)||(c&&c.date)||'',cust:cname((q&&q.custId)||(c&&c.custId))||(c&&!c.custId?'ลูกค้าทั่วไป':''),inv:null,rc:[],tax:null,bn:null,k:'',amt:0,cancel:false};
  if(c){let st=null,Ld=null;try{st=S&&S.stat?S.stat(c):null;Ld=S&&S.led?S.led(c):null;}catch(e){}
   r.amt=st?+st.total||0:+c.total||0;r.k=c.cancelled?'cancel':st?st.k:(c.paid?'paid':'wait');r.led=Ld;
   if(on&&Ld){try{r.inv=S.invOf(c)||null;}catch(e){}
    r.rc=(Ld.payments||[]).filter(p=>p&&!p.cancelled&&p.reNo);
    try{r.tax=S.taxOf(c)||null;}catch(e){}
    r.bn=(DB.billings||[]).find(b=>b&&!b.cancelled&&(b.receiptIds||[]).includes(Ld.id))||null;}
   else{try{const bl=window.PKG_STOCK_CUT&&PKG_STOCK_CUT.saleBills?PKG_STOCK_CUT.saleBills(c):[];
     bl.filter(b=>!b.cancelled).forEach(b=>{if(b.kind==='invoice')r.inv=r.inv||{no:b.no,legacyId:b.id};else r.rc.push({reNo:b.no,legacyId:b.id});});}catch(e){}}
  }else if(q){try{r.amt=typeof quoteTotals==='function'?+quoteTotals(q).total||0:0;}catch(e){}r.cancel=!!q.cancelled;if(q.cancelled)r.k='cancel';}
  r.text=[q&&q.no,c&&c.no,r.cust,r.inv&&r.inv.no,r.rc.map(p=>p.reNo).join(' '),r.tax&&r.tax.no,r.bn&&r.bn.no].join(' ');
  return r;
 }
 function rows(){
  const out=[],SC=window.PKG_STOCK_CUT,BR=window.DG_INBR||(()=>true),cuts=(DB.stockCuts||[]).filter(c=>c&&c.no&&!c.superseded&&BR(c));   /* รอบ 10: กรองสาขาแบบเดียวกับทะเบียน */
  (DB.quotes||[]).forEach(q=>{if(!q||!q.no||q.superseded||!BR(q))return;
   let c=null;try{c=SC&&SC.activeCut?SC.activeCut(q):null;}catch(e){}
   if(!c)c=cuts.find(x=>x.quoteId===q.id&&!x.cancelled)||null;out.push(rowOf(q,c));});
  cuts.forEach(c=>{if(c.quoteId&&(DB.quotes||[]).some(q=>q.id===c.quoteId))return;out.push(rowOf(null,c));});
  return out.sort((a,b)=>String(b.date).localeCompare(String(a.date))||String((b.c||b.q).no).localeCompare(String((a.c||a.q).no)));
 }
 const paid=r=>r.k==='paid',dead=r=>r.k==='cancel';
 const boot=()=>{const host=document.getElementById('qSalesRep');if(!host)return;
  const cutName=(typeof AUD_KIND==='object'&&AUD_KIND.stockcut?String(AUD_KIND.stockcut).replace(/\s*\(.*\)\s*$/,''):'ใบตัดสต็อกสินค้า');
  const api=L.mount(host,{title:'รายงานเอกสารระบบขาย',hint:'งานขาย 1 งานต่อ 1 แถว — เอกสารไหนทำแล้ว เอกสารไหนยังรอ',qph:'ค้นหา เลขที่เอกสาร / ชื่อลูกค้า',
   filter:{label:'สถานะ',all:'ทุกสถานะ',options:()=>[['paid','ชำระแล้ว'],['due','ค้างชำระ'],['nocut','ยังไม่ตัดสต็อก']],
    test:(r,f)=>f==='paid'?paid(r):f==='due'?(!!r.c&&!paid(r)&&!dead(r)):(!r.c&&!dead(r))},
   rows,
   cols:[{h:'วันที่',cls:'mono',cell:r=>E(typeof thDate==='function'?thDate(r.date):r.date)},
    {h:'ชื่อลูกค้า',cell:r=>E(r.cust||'-')},
    {h:'ใบเสนอราคา',cls:'mono',cell:r=>r.q?link(r.q.no,{kind:'quote',id:r.q.id}):NA},
    {h:cutName,cls:'mono',cell:r=>r.c?link(r.c.no,{kind:'cut',id:r.c.id}):dead(r)?NA:WAIT},
    {h:'ใบแจ้งหนี้',cls:'mono',cell:r=>r.inv?link(r.inv.no,{kind:'inv',id:r.c.id,no:r.inv.no,legacy:r.inv.legacyId||''}):(dead(r)||paid(r))?NA:WAIT},
    {h:'ใบเสร็จรับเงิน',cls:'mono',cell:r=>r.rc.length?r.rc.map(p=>link(p.reNo,{kind:'rc',id:r.c.id,pay:p.id||'',legacy:p.legacyId||''})).join('<br>'):dead(r)?NA:WAIT},
    {h:'ใบกำกับภาษี',cls:'mono',cell:r=>r.tax?link(r.tax.no,{kind:'tax',id:r.led?r.led.id:'',no:r.tax.no}):(dead(r)||(r.c&&!(+r.c.vat>0))||(!r.c&&r.q&&!(+r.q.vat>0)))?NA:WAIT},
    {h:'ใบวางบิล',cls:'mono',cell:r=>r.bn?link(r.bn.no,{kind:'bn',id:r.bn.id}):(dead(r)||paid(r))?NA:WAIT},
    {h:'ยอดเงิน',cls:'num',cell:r=>E(typeof money==='function'?money(r.amt):r.amt)},
    {h:'สถานะ',cell:r=>dead(r)?'<span class="stbtn st-red">ยกเลิกแล้ว</span>':!r.c?NA:paid(r)?'<span class="stbtn st-green">ชำระแล้ว</span>':'<span class="stbtn st-orange">ค้างชำระ</span>'}],
   open:d=>{const W=window,DX=W.PKG_SALE_DOCS;
    if(d.kind==='quote')return W.openQuoteById&&openQuoteById(d.id);
    if(d.kind==='cut'){go('receipt');if(W.rOvGo)rOvGo('retail');return W.pkgOpenCut&&pkgOpenCut(d.id);}
    if(d.kind==='inv'){if(d.legacy)return W.openInvoiceById&&openInvoiceById(d.legacy);return W.pkgOpenSaleInv&&pkgOpenSaleInv(d.id+'|'+d.no);}
    if(d.kind==='rc'){if(d.legacy)return W.openReceiptById&&openReceiptById(d.legacy);go('receipt');if(W.rOvGo)rOvGo('rcp');return DX&&DX.openReceipt&&DX.openReceipt(d.id,d.pay);}
    if(d.kind==='tax'){go('receipt');if(W.rOvGo)rOvGo('tax');return W.PKG_TAX_WINDOW&&PKG_TAX_WINDOW.show&&PKG_TAX_WINDOW.show(d.id,d.no);}
    if(d.kind==='bn')return W.openBillingById&&openBillingById(d.id);}});
  /* วาดใหม่เมื่อกดเข้าแท็บ (ข้อมูลอาจเปลี่ยนจากหน้าอื่น) */
  const T=window.DGTabs&&DGTabs.get('quote');
  if(T&&T.bar)T.bar.addEventListener('click',e=>{if(e.target.closest('[data-tab="rep"]')&&api)setTimeout(api.draw,30);});
  window.DG_SALESREP={draw:()=>api&&api.draw(),rows};
 };
 [150,900,2500].forEach(t=>setTimeout(()=>{try{boot();}catch(e){console.warn('dg-salesrep',e);}},t));
})();

/* ===================================================================================================
     GUIDE v1 — ปุ่มที่ควรกดต่อกระพริบ · 2026-12-04 รอบ 9 (เจ้าของงานสั่ง)
     ของเดิม: แถบปุ่มด้านขวาของเอกสารที่มีขั้นอนุมัติ (FLOW v1) ทำเครื่องหมายปุ่มถัดไปด้วยคลาส dg-next อยู่แล้ว — รอบนี้ทำให้กระพริบชัดขึ้น (CSS)
     เพิ่ม: 1) หน้าต่าง "บันทึกแล้ว" ของ 4.1 (#mSaleDone): กระพริบปุ่มเอกสารถัดไป 1 ปุ่ม ตามลำดับ สร้างใบเสร็จรับเงิน → สร้างใบแจ้งหนี้ → ออกใบกำกับภาษี
              (ปุ่มไหนแสดงอยู่ ระบบเดิมเป็นคนตัดสิน — บล็อกนี้เลือกปุ่มแรกที่แสดง)
           2) การ์ด "ทำเอกสารถัดไป" หลังอนุมัติ (NEXT v1) และปุ่ม "เปลี่ยนสินค้าให้ลูกค้า (ตัดสต๊อก)" ของใบเคลมลูกค้าที่บันทึกแล้ว — กระพริบด้วย CSS
           3) 4.1 ใบใหม่: ปุ่ม "บันทึก / รอรับชำระ" บนแถบขวากระพริบเมื่อมีรายการสินค้าแล้ว (คลาส dg-railon ใช้คู่กับ SALECARD v1)
     ไม่เปลี่ยนการทำงานของปุ่มใด · ผู้ที่ตั้งค่าเครื่องให้ลดการเคลื่อนไหว เห็นเป็นกรอบนิ่ง
     =================================================================================================== */
(()=>{
 const D=document.getElementById('mSaleDone');
 if(D){const mark=()=>{D.querySelectorAll('.dg-blink').forEach(x=>x.classList.remove('dg-blink'));if(!D.classList.contains('on'))return;
   const b=['rcptnew','invnew','taxnew'].map(k=>D.querySelector('[data-sf="'+k+'"]')).find(x=>x&&!x.hidden&&x.getClientRects().length);if(b)b.classList.add('dg-blink');};
  new MutationObserver(()=>setTimeout(mark,80)).observe(D,{attributes:true,attributeFilter:['class']});}
 const M=document.getElementById('mSale');
 if(M){const tick=()=>{if(!M.classList.contains('on'))return;
   const rail=M.querySelector('.pkg-rail'),vis=!!(rail&&rail.getClientRects().length&&getComputedStyle(rail).visibility!=='hidden');M.classList.toggle('dg-railon',vis);
   const sv=M.querySelector('#saSideSave'),rows=M.querySelectorAll('#saItems tbody tr:not(.dg-ghost)').length;
   if(sv)sv.classList.toggle('dg-blink',vis&&!sv.disabled&&!!sv.dataset.sp&&rows>0);};
  new MutationObserver(()=>setTimeout(tick,60)).observe(M,{attributes:true,attributeFilter:['class'],subtree:false});
  /* RAILNOW v1 (รอบ 30 · เจ้าของงานสั่ง 2026-12-05 "แก้เลย"): เดิมคลาส dg-railon ถูกตั้งช้า (60 ms หลังเปิดหน้าต่าง ซึ่งแถบขวายังไม่ถูกวาด แล้วรอรอบตรวจ 1 วินาที)
     ปุ่ม "บันทึก / รอรับชำระ" ท้ายฟอร์มจึงโผล่มาราวครึ่งวินาทีแล้วหายไป (เหลือปุ่มบนแถบขวา) — กดปุ่มที่กำลังจะหายแล้วไม่เกิดอะไร
     ตอนนี้ตรวจทันทีที่เนื้อหาในหน้าต่างเปลี่ยน (ก่อนจอวาดรอบถัดไป) · tick ไม่แก้อะไรเมื่อค่าเท่าเดิม จึงไม่วนซ้ำ */
  new MutationObserver(()=>{try{tick();}catch(e){}}).observe(M,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  window.addEventListener('resize',()=>setTimeout(tick,150));setInterval(tick,1000);/* รายการที่เพิ่มจากกล่องค้นหานอกหน้าต่าง ไม่มีเหตุการณ์ให้จับ — ตรวจทุก 1 วินาทีเฉพาะตอนหน้าต่างเปิด */M.addEventListener('click',()=>setTimeout(tick,120));M.addEventListener('input',()=>setTimeout(tick,120));
  const tb=M.querySelector('#saItems tbody');if(tb)new MutationObserver(()=>setTimeout(tick,60)).observe(tb,{childList:true});}
})();

/* ===================================================================================================
     PENDFIX v1 — ป้าย "รอเติมข้อมูล" หายเมื่อเปิดสินค้าแล้วกดบันทึก · 2026-12-04 รอบ 10
     91-dg-paper.js เขียนไว้ว่าป้ายหายเองเมื่อบันทึกฟอร์มสินค้า แต่ทดสอบจริงไม่หาย: 50.js (carry) คัดลอกช่องเดิมที่ฟอร์มไม่มีกลับมา รวม dgPending
       → สินค้าค้างอยู่ใน "รายการสินค้าค้างทำ" ตลอด (ออกได้ทางแก้ไขแบบตารางทางเดียว)
     บล็อกนี้ครอบ saveStock: บันทึกสำเร็จ (หน้าต่างปิด) = ลบ dgPending ของสินค้านั้น · ไม่แตะจำนวน ต้นทุน ล็อต
     =================================================================================================== */
(()=>{
 if(typeof saveStock!=='function'||saveStock._dgPend)return;const o=saveStock;
 const w=async function(){let id=null;try{id=editStockId;}catch(e){}
  const r=await o.apply(this,arguments);
  try{const m=document.getElementById('mStock'),s=id&&(DB.stock||[]).find(x=>x.id===id);
   if(s&&s.dgPending&&m&&!m.classList.contains('on')){delete s.dgPending;if(typeof save==='function')save();if(typeof renderStock==='function')renderStock();}}catch(e){console.warn('dg-pendfix',e);}
  return r;};
 w._dgPend=1;window.saveStock=w;
})();

/* ===================================================================================================
     PXCAT v1 — 07 › ★ คลังกลาง ProX จากตารางกลางบนเซิร์ฟเวอร์ · 2026-12-04 รอบ 10 (เจ้าของงานสั่ง "ทำครบทั้งระบบ")
     ที่มา: เจ้าของระบบนำเข้าไฟล์ CSV ที่หลังบ้าน /ops › คลังกลาง ProX → ตาราง px_catalog (รายการเดียวใช้ทุกร้าน ไม่คัดลอกลงข้อมูลร้าน)
            ร้านอ่านทีละหน้าผ่าน GET /api/catalog (ค้นหา · หมวด · เฉพาะรายการใหม่ · 10 / 20 / 50 · ‹ เลขหน้า ›)
     คำตอบของเจ้าของงาน: ไม่มีราคาในคลังกลาง · สินค้าเข้าทะเบียนด้วยรหัสกลางไปก่อน · สัญญาณกระพริบหยุดเมื่อผู้ใช้เปิดคลังกลาง
     ร้านติ๊กเลือกหลายรายการ → "นำเข้ารายการที่เลือก" → สร้างสินค้าในทะเบียน (รหัส = รหัสกลาง · เก็บ pxCode ไว้อ้างอิง · คงเหลือ 0 · ทุน/ราคา 0
       · dgPending = ป้าย "รอเติมข้อมูล") → ไปอยู่ที่ 07 › รายการสินค้าค้างทำ ให้ร้านเติมรหัสของอู่ ราคาทุน ราคาขาย เอง
     สัญญาณรายการใหม่: เมนู 07 และแท็บ ★ คลังกลาง ProX กระพริบพร้อมตัวเลข เมื่อมีรหัสที่เพิ่มหลังจากผู้ใช้เครื่องนี้เปิดดูครั้งล่าสุด (จำใน localStorage)
       · แถวที่เพิ่มภายใน 30 วันติดป้าย "ใหม่"
     คลังกลางบนเซิร์ฟเวอร์ยังว่าง / ติดต่อไม่ได้ / แพ็กเกจ Biz / โหมดออนไลน์เครือ ProX (PXNET) = หน้าเดิม (ตัวอย่าง 8 รายการ) ไม่ถูกแตะ
     ไม่แตะ: จำนวนคงเหลือ FIFO บัญชี · สิทธิ์: ต้องมี stock.edit จึงนำเข้าได้ · ลบบล็อกนี้ (+ CSS) = กลับหน้าเดิม
     =================================================================================================== */
(()=>{
 if(typeof DB==='undefined'||window.PKG_PLAN==='biz')return;
 const E=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const root=document.documentElement,NEWDAYS=30;
 const key=()=>'dgPxSeen:'+location.pathname.split('/')[1]+':'+(DB.curEmp||'');
 const seen=()=>{try{return localStorage.getItem(key())||'';}catch(e){return '';}};
 const setSeen=v=>{try{if(v)localStorage.setItem(key(),v);}catch(e){}};
 const online=()=>{try{return typeof PXNET!=='undefined'&&PXNET&&PXNET.on;}catch(e){return false;}};
 async function get(o){
  const p=new URLSearchParams();Object.keys(o).forEach(k=>{if(o[k]!==''&&o[k]!=null)p.set(k,o[k]);});
  const r=await fetch('/api/catalog?'+p.toString(),{headers:{accept:'application/json'},cache:'no-store'});
  if(!r.ok)throw new Error('catalog '+r.status);return r.json();
 }
 const S={q:'',cat:'',onlyNew:false,size:10,page:1,pick:new Map(),latest:'',on:false,busy:false,last:null};
 let pane=null;
 /* ---------- สัญญาณรายการใหม่ ---------- */
 function flag(n){if(n>0)root.dataset.dgPxNew=n>99?'99+':String(n);else delete root.dataset.dgPxNew;paintFlag();}
 function paintFlag(){
  const n=root.dataset.dgPxNew||'';
  document.querySelectorAll('#stkTabs [data-s="px"], #v-stock>.dgtabs button, #pkg-app [data-v="stock"]').forEach(b=>{
   const isPx=b.matches('[data-s="px"],[data-v="stock"]')||/คลังกลาง ProX/.test(b.textContent);
   if(!isPx)return;b.classList.toggle('dg-pxnew',!!n);
   let m=b.querySelector(':scope>.dg-pxnew-n');if(n){if(!m){m=document.createElement('b');m.className='dg-pxnew-n';b.append(m);}if(m.textContent!=='ใหม่ '+n)m.textContent='ใหม่ '+n;}else if(m)m.remove();});
 }
 async function check(){
  if(online())return;
  try{const r=await get({size:10,since:seen()});S.on=r.all>0;S.latest=r.latest||'';
   root.toggleAttribute('data-dg-pxcat',S.on);
   flag(S.on&&S.latest&&S.latest!==seen()?r.newCount:0);
   if(S.on)mount();
   try{watch();}catch(x){}   /* แท็บคลังกลางเปิดอยู่ตอนรายการใหม่มาถึง = เห็นแล้ว (TIMERS 2026-12-09: เดิมรอรอบตรวจ 1.2 วินาที) */
  }catch(e){S.on=false;root.removeAttribute('data-dg-pxcat');flag(0);}
 }
 /* ---------- หน้าคลังกลาง ---------- */
 const inStock=()=>{const s=new Set();(DB.stock||[]).forEach(x=>{if(x.code)s.add(String(x.code).toLowerCase());if(x.pxCode)s.add(String(x.pxCode).toLowerCase());});return s;};
 const isNew=x=>Date.now()-new Date(x.addedAt).getTime()<NEWDAYS*864e5;
 function mount(){
  const panel=document.querySelector('#s-px>.panel');if(!panel||pane)return;
  pane=document.createElement('div');pane.id='dgPxCat';pane.className='dg-rep dg-pxcat';
  pane.innerHTML=`<p class="dgx-hint">รายการรหัสและชื่อสินค้ากลางจาก DriveGo — ค้นหา ติ๊กเลือกรายการที่ร้านใช้ แล้วกด "นำเข้ารายการที่เลือก" · สินค้าจะเข้าทะเบียนด้วยรหัสกลาง คงเหลือ 0 และไปรออยู่ที่ "รายการสินค้าค้างทำ" ให้เติมรหัสของอู่ ราคาทุน และราคาขาย</p>
   <div class="dgr-card"><div class="dgr-cond">
     <label><span>หมวด</span><select data-k="cat"><option value="">ทุกหมวด</option></select></label>
     <label class="dgx-chk"><input type="checkbox" data-k="onlyNew"> <span>เฉพาะรายการใหม่ (${NEWDAYS} วัน)</span></label></div>
    <div class="dgr-find"><span>ค้นหาข้อมูล</span><input type="search" data-k="q" placeholder="ค้นหา รหัสกลาง / OEM / ชื่อสินค้า / แบรนด์"></div></div>
   <div class="dgr-ctl"><label>แสดง <select data-k="size"><option value="10">10 รายการ</option><option value="20">20 รายการ</option><option value="50">50 รายการ</option></select></label>
    <span class="dgr-info"></span><span class="dgr-sp"></span>
    <button type="button" class="btn pri" data-a="add" disabled>นำเข้ารายการที่เลือก (0)</button>
    <button type="button" class="btn gh" data-a="todo" hidden>ไปที่รายการสินค้าค้างทำ</button>
    <nav class="dgr-pg" aria-label="เลือกหน้า"></nav></div>
   <div class="scroll"><table class="tbl dgr-tbl"><thead><tr><th class="ctr"><input type="checkbox" data-a="all" aria-label="เลือกทั้งหน้า"></th><th>รหัสกลาง</th><th>OEM</th><th>ชื่อสินค้า</th><th>แบรนด์</th><th>หมวด</th><th>หน่วย</th><th>สถานะ</th></tr></thead><tbody></tbody></table></div>
   <div class="empty dgr-empty" hidden>ไม่พบรายการ</div>`;
  const head=panel.querySelector(':scope>header');(head||panel.firstElementChild).after(pane);
  let t=0;
  pane.addEventListener('input',e=>{if(e.target.dataset.k==='q'){clearTimeout(t);t=setTimeout(()=>{S.q=e.target.value.trim();S.page=1;load();},300);}});
  pane.addEventListener('change',e=>{const el=e.target,k=el.dataset.k;
   if(k==='cat'||k==='size'){S[k]=k==='size'?(+el.value||10):el.value;S.page=1;load();return;}
   if(k==='onlyNew'){S.onlyNew=el.checked;S.page=1;load();return;}
   if(el.dataset.a==='all'){pane.querySelectorAll('tbody input[data-code]:not(:disabled)').forEach(c=>{c.checked=el.checked;tick(c);});btn();return;}
   if(el.dataset.code){tick(el);btn();}});
  pane.addEventListener('click',e=>{const pg=e.target.closest('[data-pg]');if(pg&&!pg.disabled){S.page=+pg.dataset.pg;load();return;}
   const a=e.target.closest('button[data-a]');if(!a)return;
   if(a.dataset.a==='add')add();
   if(a.dataset.a==='todo'){if(typeof stkGo==='function')stkGo('stock');const T=window.DGTabs&&DGTabs.get('stk');if(T)T.show('todo');}});
  load();
 }
 function tick(c){const r=S.last&&S.last.rows.find(x=>x.code===c.dataset.code);if(c.checked&&r)S.pick.set(r.code,r);else S.pick.delete(c.dataset.code);}
 function btn(){const b=pane.querySelector('[data-a="add"]'),n=S.pick.size;b.textContent='นำเข้ารายการที่เลือก ('+n+')';b.disabled=!n||S.busy;b.classList.toggle('dg-blink',!!n&&!S.busy);
  const all=pane.querySelector('[data-a="all"]'),bx=[...pane.querySelectorAll('tbody input[data-code]:not(:disabled)')];all.checked=!!bx.length&&bx.every(c=>c.checked);all.disabled=!bx.length;}
 async function load(){
  if(!pane)return;
  const since=S.onlyNew?new Date(Date.now()-NEWDAYS*864e5).toISOString():'';
  let r;try{r=await get({q:S.q,cat:S.cat,page:S.page,size:S.size,since,new:S.onlyNew?1:''});}catch(e){pane.querySelector('.dgr-info').textContent='ติดต่อคลังกลางไม่ได้ ลองใหม่อีกครั้ง';return;}
  S.last=r;S.page=r.page;S.latest=r.latest||S.latest;
  const cs=pane.querySelector('[data-k="cat"]'),h='<option value="">ทุกหมวด</option>'+r.cats.map(c=>`<option value="${E(c)}">${E(c)}</option>`).join('');
  if(cs.dataset.h!==h){cs.dataset.h=h;cs.innerHTML=h;cs.value=S.cat;}
  draw();
 }
 function draw(){
  const r=S.last;if(!r||!pane)return;const have=inStock(),may=typeof can!=='function'||can('stock.edit');
  pane.querySelector('tbody').innerHTML=r.rows.map(x=>{const got=have.has(x.code.toLowerCase());
   return `<tr class="${got?'dgx-got':''}"><td class="ctr"><input type="checkbox" data-code="${E(x.code)}" ${got||!may?'disabled':''} ${S.pick.has(x.code)?'checked':''} aria-label="เลือก ${E(x.code)}"></td>
    <td class="mono">${E(x.code)}</td><td class="mono">${E(x.oem||'-')}</td><td><b>${E(x.name)}</b></td><td>${E(x.brand||'-')}</td><td>${E(x.cat||'-')}</td><td>${E(x.unit||'-')}</td>
    <td>${got?'<span class="chip g">อยู่ในทะเบียนแล้ว</span>':''}${isNew(x)?' <span class="chip r dgx-new">ใหม่</span>':''}</td></tr>`;}).join('');
  pane.querySelector('.dgr-empty').hidden=!!r.rows.length;pane.querySelector('.scroll').hidden=!r.rows.length;
  const from=(r.page-1)*r.size;
  pane.querySelector('.dgr-info').textContent=r.total?`พบ ${r.total.toLocaleString('th-TH')} รายการ · แสดง ${from+1}–${from+r.rows.length} · หน้า ${r.page}/${r.pages}`:'พบ 0 รายการ';
  const nums=[];for(let i=Math.max(1,r.page-2);i<=Math.min(r.pages,r.page+2);i++)nums.push(i);
  pane.querySelector('.dgr-pg').innerHTML=`<button type="button" data-pg="${r.page-1}" ${r.page<=1?'disabled':''} aria-label="หน้าก่อน">‹</button>`
   +nums.map(i=>`<button type="button" data-pg="${i}" class="${i===r.page?'on':''}">${i}</button>`).join('')
   +`<button type="button" data-pg="${r.page+1}" ${r.page>=r.pages?'disabled':''} aria-label="หน้าถัดไป">›</button>`;
  const tag=document.getElementById('pxCatCount');if(tag)tag.textContent=r.all.toLocaleString('th-TH')+' รายการ';
  btn();
 }
 function add(){
  if(S.busy||!S.pick.size)return;
  if(typeof can==='function'&&!can('stock.edit')){if(typeof toast==='function')toast('บัญชีนี้ไม่มีสิทธิ์เพิ่มสินค้าในทะเบียน');return;}
  S.busy=true;const have=inStock();let n=0;
  try{S.pick.forEach(x=>{if(have.has(x.code.toLowerCase()))return;
    const rec={id:uid(),code:x.code,pxCode:x.code,oem:x.oem||'',name:x.name,cat:x.cat||'',brand:x.brand||'',unit:x.unit||'',
     cost:0,pa:0,pb:0,pc:0,qty:0,min:0,max:0,stale:6,lastMove:iso(),warr:'',warrNote:'',zone:'',shelf:'',loc:'',dgPending:true,dgFrom:'คลังกลาง ProX'};
    try{stampRec(rec,null);}catch(e){}
    DB.stock.push(rec);have.add(x.code.toLowerCase());n++;
    try{logAudit('stock',{id:rec.id,no:rec.code},'save','เพิ่มจากคลังกลาง DriveGo ProX · รอเติมรหัสของอู่ ราคาทุน ราคาขาย');}catch(e){}});
   if(n){try{save();}catch(e){}try{if(typeof renderStock==='function')renderStock();}catch(e){}}
  }finally{S.busy=false;}
  S.pick.clear();draw();
  const go2=pane.querySelector('[data-a="todo"]');go2.hidden=!n;go2.classList.toggle('dg-blink',!!n);
  if(typeof toast==='function')toast(n?'นำเข้า '+n+' รายการเข้าทะเบียนแล้ว (คงเหลือ 0) — เติมรหัสของอู่ ราคาทุน ราคาขาย ได้ที่ "รายการสินค้าค้างทำ"':'รายการที่เลือกอยู่ในทะเบียนแล้ว');
 }
 /* ---------- เปิดดูแล้ว = หยุดกระพริบ ---------- */
 function watch(){
  paintFlag();
  const px=document.getElementById('s-px'),v=document.getElementById('v-stock');
  const open=S.on&&px&&v&&v.classList.contains('on')&&getComputedStyle(px).display!=='none'&&!v.classList.contains('dg-hist-on');
  if(open){if(!pane)mount();if(S.latest&&seen()!==S.latest){setSeen(S.latest);flag(0);}}
 }
 [1200,4000].forEach(t=>setTimeout(check,t));
 setInterval(check,10*60*1000);          /* ตรวจรายการใหม่ทุก 10 นาที */
 /* TIMERS 2026-12-09 (ตรวจรับงานทีม บั๊ก 15): เดิมตรวจทุก 1.2 วินาที (ค้นปุ่มทั้งหน้า + getComputedStyle · ข้อมูล 36 เดือน 61 ms ต่อ 20 วินาทีขณะไม่มีใครแตะ)
    — เปลี่ยนเป็นตรวจเมื่อหน้าจอมีส่วนที่ถูกเพิ่ม/ลบ หรือมีส่วนที่ซ่อน/แสดง (เมนู แท็บ ถูกวาดใหม่ · เปิดแท็บคลังกลาง) รวมหลายครั้งที่เกิดติดกันเป็นรอบเดียว
    หลังตรวจรายการใหม่จาก server (check) และหลังกด · paintFlag ไม่เขียนข้อความเดิมซ้ำ จึงไม่ปลุกตัวเอง */
 let wDue=0;const wSoon=()=>{if(!wDue)wDue=setTimeout(()=>{wDue=0;try{watch();}catch(e){console.warn('dg pxcat watch',e);}},250);};
 new MutationObserver(wSoon).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','style']});
 document.addEventListener('click',()=>setTimeout(watch,200),true);
 window.DG_PXCAT={check,state:S};
})();

/* ===================================================================================================
     รอบ 11 (2026-12-04 · เจ้าของงานสั่ง) — SUG5 · CRMSUG · PLATEHIST · HOME5      ลบบล็อกนี้ = กลับไปแบบเดิม
     SUG5 v1      รายการแนะนำใต้ช่องพิมพ์ค้นหา (.whoSug ทุกช่องของระบบ) สูงเท่า 5 บรรทัด ที่เหลือเลื่อนขึ้นลง
     CRMSUG v1    01 ลูกค้าสัมพันธ์: ช่องค้นหาแสดงรายการทะเบียนรถ / ลูกค้าให้เลือกระหว่างพิมพ์ (เดิมต้องกด Enter และติดตัวกรอง "ถึงกำหนด")
     PLATEHIST v1 01 ลูกค้าสัมพันธ์: แท็บ "ค้นหาแบบพิเศษ" — กรอกทะเบียนรถ → วันที่ + รายการอะไหล่ที่เคยเปลี่ยน (อ่านอย่างเดียว)
     HOME5 v1     00 Mr.DriveGo: ตารางรายการในการ์ดแสดงครั้งละ 5 บรรทัด มี ‹ 1 2 3 › ของการ์ดนั้น (ซ่อนแถวด้วย CSS ไม่แตะข้อมูล)
     =================================================================================================== */
(()=>{
 const E=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const rem=()=>parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
 const norm=s=>String(s||'').toLowerCase().replace(/[\s\-.]/g,'');
 const plate=v=>{try{const p=v&&typeof plateOf==='function'?plateOf(v):'';return p&&p!=='-'?p:'';}catch(e){return '';}};
 const cname=c=>{try{return c?(typeof custName==='function'?custName(c):c.name)||'':'';}catch(e){return '';}};
 const cust=id=>{try{return typeof findCust==='function'?findCust(id):null;}catch(e){return null;}};
 const dth=d=>{try{return typeof thDate==='function'?thDate(d):d;}catch(e){return d;}};
 const pgHtml=(page,pages)=>{const nums=[];for(let i=Math.max(1,page-2);i<=Math.min(pages,page+2);i++)nums.push(i);
  return `<button type="button" data-pg="${page-1}" ${page<=1?'disabled':''} aria-label="หน้าก่อน">‹</button>`
   +nums.map(i=>`<button type="button" data-pg="${i}" class="${i===page?'on':''}">${i}</button>`).join('')
   +`<button type="button" data-pg="${page+1}" ${page>=pages?'disabled':''} aria-label="หน้าถัดไป">›</button>`;};

 /* ---------- SUG5 v1 ---------- */
 function fit(s){
  if(!s||s.style.display==='none'||!s.getClientRects().length)return;
  const its=s.querySelectorAll(':scope>.it');let h=0;
  if(its.length>5)for(let i=0;i<5;i++)h+=its[i].offsetHeight;
  const v=h?(h/rem()+.125).toFixed(3)+'rem':'';
  if(s.style.maxHeight!==v)s.style.maxHeight=v;
  if(h&&s.style.overflowY!=='auto')s.style.overflowY='auto';
 }
 const fitAll=()=>document.querySelectorAll('.whoSug').forEach(fit);
 ['input','focusin','keyup'].forEach(ev=>document.addEventListener(ev,e=>{if(e.target&&e.target.tagName==='INPUT')setTimeout(fitAll,0);},true));

 /* รายการแนะนำลอยใต้ช่องพิมพ์ (ช่องที่ไม่ได้ผูกกับ bindPicker เดิม) — หน้าตาเดียวกับ .whoSug ของระบบ */
 function sug(inp,o){
  const box=document.createElement('div');box.className='whoSug dg-sug';box.style.display='none';document.body.append(box);
  let list=[],hl=-1;
  const open=()=>box.style.display!=='none';
  const place=()=>{const r=inp.getBoundingClientRect(),u=rem();box.style.left=(r.left/u)+'rem';box.style.top=((r.bottom+2)/u)+'rem';box.style.minWidth=(Math.max(r.width,300)/u)+'rem';};
  let gone=0;const hide=()=>{box.style.display='none';clearInterval(gone);gone=0;};
  const mark=()=>box.querySelectorAll('.it[data-i]').forEach(el=>{const on=+el.dataset.i===hl;el.classList.toggle('hl',on);if(on)el.scrollIntoView({block:'nearest'});});
  const show=()=>{const q=inp.value.trim();if(!q){hide();return;}
   list=(o.rows(q)||[]).slice(0,30);hl=list.length?0:-1;
   box.innerHTML=list.length?list.map((r,i)=>`<div class="it${i===0?' hl':''}" data-i="${i}"><span class="l"><b>${E(r.text)}</b>${r.sub?`<span class="s">${E(r.sub)}</span>`:''}</span></div>`).join('')
    :`<div class="it none"><span class="hint">${E(o.none||'ไม่พบรายการที่ตรงกับคำค้น')}</span></div>`;
   place();box.style.display='block';box.scrollTop=0;fit(box);
   if(!gone)gone=setInterval(()=>{if(!inp.getClientRects().length||document.activeElement!==inp)hide();},300);};   /* เปลี่ยนหน้า/แท็บขณะรายการเปิดอยู่ → ปิดรายการ */
  const choose=i=>{const r=list[i];if(!r)return;hide();o.pick(r);};
  box.addEventListener('mousedown',e=>{const it=e.target.closest('.it[data-i]');if(it){e.preventDefault();choose(+it.dataset.i);}});
  inp.addEventListener('input',show);
  inp.addEventListener('focus',()=>{if(inp.value.trim())show();});
  inp.addEventListener('blur',()=>setTimeout(hide,150));
  inp.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&!open()&&o.enter){e.preventDefault();o.enter(inp.value.trim());return;}
   if(!open())return;
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!list.length)return;hl=(hl+(e.key==='ArrowDown'?1:-1)+list.length)%list.length;mark();}
   else if(e.key==='Enter'){if(hl>=0){e.preventDefault();e.stopImmediatePropagation();choose(hl);}else if(o.enter){e.preventDefault();hide();o.enter(inp.value.trim());}else hide();}
   else if(e.key==='Escape'){hide();}
  },true);
  window.addEventListener('scroll',e=>{if(open()&&e.target!==box)place();},true);
  window.addEventListener('resize',()=>{if(open())place();});
  inp._dgSugHide=hide;
  return {hide,show};
 }

 /* ทะเบียนรถทุกคันในฐานลูกค้า: [{c,i,v,pl,key}] */
 const vehicles=()=>{const out=[];try{(DB.cust||[]).forEach(c=>(c.vehicles||[]).forEach((v,i)=>{const pl=plate(v);out.push({c,i,v,pl,key:norm(pl)});}));}catch(e){}return out;};

 /* ---------- CRMSUG v1 ---------- */
 function crmSug(){
  const inp=document.getElementById('crmSearch');if(!inp||inp._dgSug)return;inp._dgSug=1;
  sug(inp,{rows(q){const k=norm(q),A=[],B=[];
    const cnt=(c,i)=>{const n=(DB.crm||[]).filter(x=>x.custId===c.id&&(i<0||x.vehIdx===i)).length;return n?'นัดหมาย '+n+' รายการ':'ยังไม่มีนัดหมาย';};
    (DB.cust||[]).forEach(c=>{const vs=c.vehicles||[],who=norm([c.name,c.company,c.tel,c.tel2,c.code].filter(Boolean).join(' ')).includes(k);let any=false;
     vs.forEach((v,i)=>{const pl=plate(v);if(!pl)return;const hit=norm(pl).includes(k);if(!hit&&!who)return;any=true;
      (hit?A:B).push({text:pl,val:pl,sub:[cname(c),c.tel,[v.brand,v.model].filter(Boolean).join(' '),cnt(c,i)].filter(Boolean).join(' · ')});});
     if(who&&!any)B.push({text:cname(c)||'-',val:c.name||c.company||cname(c),sub:[c.tel,cnt(c,-1)].filter(Boolean).join(' · ')});});
    A.sort((a,b)=>norm(a.text).indexOf(k)-norm(b.text).indexOf(k));return A.concat(B);},
   pick(r){inp.value=r.val;const f=document.getElementById('crmFilter');if(f&&f.value!=='all')f.value='all';   /* เห็นนัดหมายทุกสถานะของรถคันที่เลือก */
    try{if(typeof LIM_PAGE==='object')LIM_PAGE.crm=1;}catch(e){}
    if(typeof renderCrm==='function')renderCrm();}});
 }

 /* ---------- PLATEHIST v1 ---------- */
 function plateTab(){
  const host=document.getElementById('v-crm');if(!host||!window.DGTabs||document.getElementById('crmPlatePane'))return;
  const pane=document.createElement('div');pane.id='crmPlatePane';pane.className='panel dg-rep dg-plate';
  pane.innerHTML=`<header><h2>ค้นหาแบบพิเศษ · อะไหล่ที่เคยเปลี่ยนตามทะเบียนรถ</h2></header>
   <div class="dgp-find"><label for="crmPlateQ">ทะเบียนรถ</label><input type="text" id="crmPlateQ" autocomplete="off" placeholder="กรอกทะเบียนรถ เช่น 1กข 1234"><span class="dgp-info"></span></div>
   <div class="hint dgp-x" style="display:none;padding:0 1rem .5rem"></div>
   <div class="scroll"><table class="tbl dgr-tbl"><thead><tr><th class="ctr" style="width:4.5rem">ครั้งที่</th><th style="width:9rem">วันที่</th><th class="num" style="width:8rem">เลขไมล์ (กม.)</th><th>รายการอะไหล่ที่เปลี่ยน</th></tr></thead><tbody></tbody></table></div>
   <div class="empty dgp-empty">กรอกทะเบียนรถ แล้วเลือกจากรายการที่แสดง</div>
   <div class="dgr-foot"><span class="dgr-sp"></span><nav class="dgr-pg" aria-label="เลือกหน้า"></nav></div>`;
  host.append(pane);
  DGTabs.make({host,key:'crm',def:'list',tabs:[
   {id:'list',label:'นัดหมายและติดตามลูกค้า',short:'นัดหมาย'},
   {id:'plate',label:'ค้นหาแบบพิเศษ',short:'ค้นหาพิเศษ',pick:el=>el===pane}]});
  const S={key:'',label:'',page:1},$=s=>pane.querySelector(s),inp=$('#crmPlateQ');
  const inBr0=x=>{try{return window.DG_INBR?window.DG_INBR(x):true;}catch(e){return true;}};
  const parts=items=>(items||[]).filter(it=>it&&it.name&&it.type!=='labor'&&it.type!=='service'&&(it.type==='part'||it.stockId));
  /* HQPLATE v1 (รอบ 26 · เจ้าของงานสั่ง 2026-12-05: ค้นหาพิเศษของ HQ เห็นประวัติรถข้ามสาขา "เฉพาะสาขาบริษัท") —
     เมื่อ HQ อยู่บนข้อมูลของ HQ: อ่านข้อมูลของสาขาประเภท "สาขาของบริษัท" (ไม่อ่านของแฟรนไชซี) แล้วใช้กติกาเดิมทุกข้อกับข้อมูลแต่ละสาขา
     (สลับตัวแปร DB ชั่วคราวแบบ synchronous — ไม่มีการบันทึกคั่นกลาง) · อ่านอย่างเดียว · โหลดใหม่เมื่อเกิน 5 นาที */
  const X={ts:0,list:[],busy:false,cur:0};
  const hqOn=()=>{try{return !!(window.DG_HQSTOCK&&DG_HQSTOCK.onHQ()&&window.DG_HQKIND&&typeof frReadBranchDB==='function');}catch(e){return false;}};
  async function xLoad(force){if(!hqOn()||X.busy||(!force&&X.ts&&Date.now()-X.ts<300000))return;X.busy=true;
   try{const out=[];for(const b of (FR.branches||[])){if(DG_HQKIND.kindOf(b)!=='own')continue;const db=await frReadBranchDB(b);if(db&&db!==DB)out.push({b,db});}X.list=out;X.ts=Date.now();}catch(e){}
   X.busy=false;draw();}
  const withDB=(db,fn)=>{const keep=DB;DB=db;X.cur=1;try{return fn();}catch(e){return null;}finally{DB=keep;X.cur=0;}};
  function visits(key){
   const own=visits1(key);if(!hqOn()||!X.list.length)return own;
   const out=own.map(r=>Object.assign({br:'HQ'},r));
   X.list.forEach(({b,db})=>{(withDB(db,()=>visits1(key))||[]).forEach(r=>out.push(Object.assign({br:b.code+' · '+b.name},r)));});
   return out.sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);
  }
  function visits1(key){
   /* รอบ 13: รถของเอกสารใช้กติกากลาง DG_VEH.plateOf (ระบุรถ > รถของใบเสนอราคา > ลูกค้ามีรถคันเดียว · มีหลายคันและไม่ระบุ = ไม่นับ)
      กันนับซ้ำ: งานเดียวกันนับครั้งเดียว ลำดับ ใบตัดสต็อก > ใบเสร็จ > ใบเสนอราคาที่ตัดสต็อกแล้ว · ใบตัดสต็อกที่ถูกแก้ไขแทนที่แล้ว (superseded) และใบยกเลิก ไม่นับ */
   const V=window.DG_VEH,by={},cuts=new Set(),usedQ=new Set();
   const hit=(d,trust)=>{const p=V?V.plateOf(d,trust):"";return !!p&&norm(p)===key;};
   /* ประวัติเลขไมล์ (เจ้าของโปรเจกต์ 2026-12-12, 82-mile-history.js): ครั้งที่เข้ารับบริการ และเลขไมล์ของวันนั้น (สูงสุดของเอกสารในวันนั้น) */
   const M=window.MILEH,mileOf=d=>{const v=M?M.num(typeof docMile==='function'?docMile(d):d.mile):null;return v==null||isNaN(v)?null:v;};
   const add=(date,items,d)=>{const p=parts(items);if(!p.length)return;const g=by[date]=by[date]||{items:[],mile:null,no:null};g.items.push(...p);
    const m=mileOf(d);if(m!=null&&(g.mile==null||m>g.mile))g.mile=m;const v=M&&d&&d.custId?M.visitOf(d):null;if(v&&(g.no==null||v.no>g.no))g.no=v.no;};
   const inBr=x=>X.cur?true:inBr0(x);   /* HQPLATE: ข้อมูลของสาขาอื่นไม่กรองด้วยตัวเลือกสาขาบนจอ */
   (DB.stockCuts||[]).forEach(d=>{if(!d)return;cuts.add(d.id);if(d.cancelled||d.superseded)return;if(d.quoteId)usedQ.add(d.quoteId);if(inBr(d)&&hit(d,true))add(d.date,d.items,d);});
   (DB.receipts||[]).forEach(r=>{if(!r||r.cancelled||(r.saleId&&cuts.has(r.saleId)))return;if(r.quoteId){if(usedQ.has(r.quoteId))return;usedQ.add(r.quoteId);}if(inBr(r)&&hit(r,!!r.quoteId))add(r.date,r.items,r);});
   (DB.quotes||[]).forEach(q=>{if(!q||q.cancelled||!q.deducted||usedQ.has(q.id)||!inBr(q))return;if(hit(q,true))add(q.date,q.items,q);});
   return Object.keys(by).sort().reverse().map(d=>({date:d,items:by[d].items,mile:by[d].mile,no:by[d].no}));
  }
  function draw(){
   const rows=S.key?visits(S.key):[],pages=Math.max(1,Math.ceil(rows.length/10));S.page=Math.min(pages,Math.max(1,S.page));
   const cut=rows.slice((S.page-1)*10,S.page*10);
   const today=typeof iso==='function'?iso():'';
   /* รับประกัน (เจ้าของโปรเจกต์ 2026-12-12): ระยะประกันของอะไหล่ (เดือน) นับจากวันที่เปลี่ยน */
   const warr=(it,date)=>{const m=n(it.warr);if(!m||!date)return '';const d=new Date(date+'T00:00:00');d.setMonth(d.getMonth()+m);
    const end=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),on=end>=today;
    return ` <span class="dgp-warr ${on?'on':'off'}">ประกัน ${m} เดือน ถึง ${E(dth(end))} · ${on?'ยังอยู่ในประกัน':'หมดประกันแล้ว'}</span>`;};
   $('tbody').innerHTML=cut.map(r=>`<tr><td class="ctr">${r.no==null?'-':r.no}</td><td class="mono">${E(dth(r.date))}${r.br?'<div class="hint">'+E(r.br)+'</div>':''}</td><td class="num mono">${r.mile==null?'-':E(r.mile.toLocaleString())}</td><td><ul class="dgp-items">${r.items.map(it=>`<li>${E(it.name)} <span class="hint">× ${E(it.qty)}${it.unit?' '+E(it.unit):''}</span>${warr(it,r.date)}</li>`).join('')}</ul></td></tr>`).join('');
   $('.dgp-info').textContent=S.key?`ทะเบียน ${S.label} · เข้ามาเปลี่ยนอะไหล่ ${rows.length} วัน`:'';
   {const x=$('.dgp-x'),on=hqOn();x.style.display=on?'':'none';if(on)x.textContent=X.list.length?'HQ: รวมประวัติจากสาขาของบริษัท '+X.list.length+' สาขา (ไม่รวมแฟรนไชซี)':'HQ: กำลังอ่านข้อมูลของสาขาของบริษัท…';}
   const em=$('.dgp-empty');em.style.display=cut.length?'none':'block';
   em.textContent=!S.key?'กรอกทะเบียนรถ แล้วเลือกจากรายการที่แสดง':'ยังไม่พบรายการอะไหล่ที่เปลี่ยนของทะเบียนนี้';
   $('.scroll').style.display=cut.length?'':'none';
   $('.dgr-pg').innerHTML=pages>1?pgHtml(S.page,pages):'';
  }
  const allVeh=()=>{const out=vehicles();if(hqOn()&&X.list.length){out.forEach(x=>{x.br='HQ';});X.list.forEach(({b,db})=>{(withDB(db,vehicles)||[]).forEach(x=>{x.br=b.code;out.push(x);});});}return out;};
  const plates=q=>{const k=norm(q),seen=new Map(),out=[];allVeh().forEach(x=>{if(!x.key||!x.key.includes(k))return;let o=seen.get(x.key);
    if(!o){o={text:x.pl,key:x.key,sub:[x.v.brand,x.v.model].filter(Boolean).join(' '),br:[]};seen.set(x.key,o);out.push(o);}
    if(x.br&&!o.br.includes(x.br))o.br.push(x.br);});
   out.forEach(o=>{if(o.br.length)o.sub=[o.sub,o.br.join(', ')].filter(Boolean).join(' · ');});
   return out.sort((a,b)=>(a.key.indexOf(k)-b.key.indexOf(k))||a.text.localeCompare(b.text,'th'));};
  const set=r=>{S.key=r.key;S.label=r.text;S.page=1;inp.value=r.text;draw();};
  sug(inp,{rows:plates,none:'ไม่พบทะเบียนรถนี้ในฐานลูกค้า',pick:set,enter(q){const l=q?plates(q):[];if(l.length)set(l[0]);else{S.key='';draw();if(q)$('.dgp-empty').textContent='ไม่พบทะเบียนรถนี้ในฐานลูกค้า';}}});
  inp.addEventListener('input',()=>{if(!inp.value.trim()){S.key='';draw();}});
  inp.addEventListener('focus',()=>{xLoad();});setTimeout(xLoad,3000);
  pane.addEventListener('click',e=>{const b=e.target.closest('.dgr-pg button[data-pg]');if(b&&!b.disabled){S.page=+b.dataset.pg;draw();}});
  draw();
  window.DG_PLATEHIST={visits,draw,state:S,plates,xLoad,X};
 }

 /* ---------- HOME5 v1 ---------- */
 const H5_SKIP=new Set(['arTbl','mmTbl']);   /* รอบ 30 (เจ้าของงานสั่ง 2026-12-05: "ก) แก้เหลือตัวเดียว"): ตารางลูกหนี้คงค้าง (arTbl) และแจ้งเตือน Min / Max (mmTbl) มีตัวแบ่งหน้าของระบบเดิมอยู่แล้ว (10 แถวต่อหน้า) จึงไม่ใส่ตัวแบ่ง 5 แถวซ้อนอีกชั้น ·รอบ 17 (เจ้าของงานตอบ 2026-12-05: "เหลือ 5 แถว"): ตารางภาษี / ประกันสังคม แบ่งหน้าด้วย — แถวยอดรวม (แถวพื้นเทา) แสดงทุกหน้า ไม่นับเป็นรายการ */
 const H5={};
 function h5(t){
  const tb=t.tBodies[0];if(!tb)return;const pin=r=>/background/.test(r.getAttribute('style')||'');[...tb.rows].filter(pin).forEach(r=>r.classList.remove('dg-h5off'));const rows=[...tb.rows].filter(r=>!pin(r)),n=rows.length,pages=Math.max(1,Math.ceil(n/5));
  const p=H5[t.id]=Math.min(pages,Math.max(1,H5[t.id]||1));
  rows.forEach((r,i)=>r.classList.toggle('dg-h5off',pages>1&&Math.floor(i/5)!==p-1));
  let nav=document.getElementById('dgH5-'+t.id);
  if(pages<2){if(nav)nav.remove();return;}
  if(!nav){nav=document.createElement('nav');nav.id='dgH5-'+t.id;nav.className='dg-h5pg';nav.setAttribute('aria-label','เลือกหน้า');(t.closest('.scroll')||t).after(nav);
   nav.addEventListener('click',e=>{const b=e.target.closest('button[data-pg]');if(!b||b.disabled)return;H5[t.id]=+b.dataset.pg;h5(t);});}
  nav.innerHTML=`<span>แสดง ${(p-1)*5+1}–${Math.min(n,p*5)} จาก ${n} รายการ</span>`+pgHtml(p,pages);
 }
 function home5(){
  document.querySelectorAll('#v-home table.tbl[id]').forEach(t=>{if(H5_SKIP.has(t.id)||t._dgH5||!t.tBodies[0])return;t._dgH5=1;
   new MutationObserver(()=>h5(t)).observe(t.tBodies[0],{childList:true});h5(t);});
 }

 const boot=()=>{try{crmSug();}catch(e){console.warn('dg crmSug',e);}try{plateTab();}catch(e){console.warn('dg plateTab',e);}try{home5();}catch(e){console.warn('dg home5',e);}};
 boot();setTimeout(boot,600);setTimeout(boot,2500);
 window.DG_R11={fitAll,home5};
})();

/* ===================================================================================================
     SEARCHFIX v1 — รอบ 12 (2026-12-04 · เจ้าของงานสั่ง: "ค้นหาในใบวางบิลไม่แสดงผล · ตรวจทุกช่องค้นหา · กด Enter ได้ · มีรูปแว่นขยายให้กด")
     ลบบล็อกนี้ = กลับไปแบบเดิม
     สาเหตุที่พบ: ทะเบียนเอกสาร 5 หน้า (03 ใบเสนอราคา · 4.1 · 4.3 · 4.5 ใบวางบิล · 4.6) เปิดมาที่ "ช่วงวันที่ = วันปัจจุบัน" (ค่าตั้งต้นเดิมของระบบ)
       → พิมพ์ค้นเอกสารวันอื่นแล้วไม่เจอ ทั้งที่มีอยู่จริง
     ที่ทำ (เฉพาะตอนผู้ใช้สั่งค้น = กด Enter หรือกดรูปแว่นขยาย และมีคำค้น):
       1) ช่วงวันที่ของทะเบียนนั้นถูกเปลี่ยนเป็น "เลือกทั้งหมด" (เห็นบนจอ + แจ้งด้วยข้อความ) — ค้นจากทุกวันที่
       2) พิมพ์ทะเบียนรถติดกัน (ษร1022) → เติมเว้นวรรคให้ตรงรูปแบบที่ระบบเก็บ (ษร 1022) เมื่อพบรถคันนั้นในฐานลูกค้า
       3) 01 ลูกค้าสัมพันธ์: "แสดงนัดหมาย" → "ทั้งหมด"
     รูปแว่นขยาย: วาดเป็นพื้นหลังด้านขวาของช่องค้นหาทุกช่อง (ไม่เพิ่ม/ย้ายองค์ประกอบของหน้าเดิม) กดบริเวณรูป = สั่งค้น
       ช่องแบบรายการแนะนำ (เลือกลูกค้า / ผู้ขาย / สินค้า) กดรูป = เปิดรายการ · Enter = เลือกบรรทัดที่เน้นอยู่ (ของเดิม)
     =================================================================================================== */
(()=>{
 const norm=s=>String(s||'').toLowerCase().replace(/[\s\-.]/g,'');
 const rem=()=>parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
 const NOT=new Set(['rqName','xPayee','pkgQpNew']);                       /* ช่องกรอกข้อมูล ไม่ใช่ช่องค้นหา */
 const isSearch=i=>i&&i.tagName==='INPUT'&&(!i.type||i.type==='text'||i.type==='search')&&!i.list&&!NOT.has(i.id)
   &&/ค้นหา|พิมพ์|กรอง|กรอกทะเบียน/.test(i.placeholder||'')
   &&!(i.nextElementSibling&&i.nextElementSibling.classList&&i.nextElementSibling.classList.contains('pkg-mag-btn'));   /* ช่องที่มีปุ่มแว่นขยายของระบบอยู่แล้ว */
 /* ช่องแบบรายการแนะนำ: มีกล่องรายการอยู่ข้าง ๆ */
 const isPicker=i=>{
  if(i.id==='crmPlateQ')return true;
  if(i.id==='crmSearch'||i.id==='stockSearchBottom')return false;
  if(/Pick$|Kw$|-quick$/.test(i.id)||i.classList.contains('pkg-ms-q'))return true;
  const p=i.parentElement,w=i.closest('.pickclear-wrap,.grpick,.pickwrap');
  const has=e=>!!(e&&e.querySelector(':scope>.whoSug,:scope>.pkg-product-suggestions,:scope>.grpick-list'));
  return has(p)||has(w)||has(w&&w.parentElement);
 };
 const modeOf=i=>{const k=String(i.id||'').replace(/Search$/,'');return k?(document.getElementById(k+'DateMode')||document.getElementById(k+'OvDateMode')):null;};
 const say=m=>{try{if(typeof toast==='function')toast(m);}catch(e){}};

 function plateFix(i){
  const q=i.value.trim();if(!q||/\s/.test(q))return;const k=norm(q);let out='';
  try{(DB.cust||[]).some(c=>(c.vehicles||[]).some(v=>{const L=norm(v&&v.plateL),N=String((v&&v.plateN)||'');if(!L||!k.startsWith(L))return false;
    const rest=k.slice(L.length);if(!rest||!N.toLowerCase().startsWith(rest))return false;out=String(v.plateL).trim()+' '+N.slice(0,rest.length);return true;}));}catch(e){}
  if(out&&out!==q)i.value=out;
 }
 function widen(i){
  if(!i.value.trim())return;
  plateFix(i);
  const m=modeOf(i);
  if(m&&m.value){m.value='';m.dispatchEvent(new Event('change',{bubbles:true}));say('ค้นหาจากทุกวันที่ — เปลี่ยน "ช่วงวันที่" เป็น "เลือกทั้งหมด" ให้แล้ว');}
  if(i.id==='crmSearch'){const f=document.getElementById('crmFilter');if(f&&f.value!=='all')f.value='all';}
 }
 /* กด Enter ในช่องค้นหาของทะเบียน: ขยายขอบเขตก่อน แล้วปล่อยให้ตัวค้นเดิมของช่องนั้นทำงานต่อ (จับที่ document ช่วง capture = มาก่อนตัวค้นเดิม) */
 document.addEventListener('keydown',e=>{const i=e.target;if(e.key!=='Enter')return;if(!isSearch(i)||isPicker(i))return;try{const was=i.value;widen(i);if(i.value!==was)i.dispatchEvent(new Event('input',{bubbles:true}));}catch(x){console.warn('dg search',x);}},true);   /* ค่าที่ถูกเติมเว้นวรรค → ช่องที่กรองขณะพิมพ์วาดใหม่ */

 function go(i){
  i.focus();
  if(isPicker(i)){
   if(i.id==='crmPlateQ'){const ev=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(ev);return;}
   i.dispatchEvent(new Event('input',{bubbles:true}));return;                 /* เปิดรายการแนะนำตามที่พิมพ์ไว้ */
  }
  try{widen(i);}catch(x){console.warn('dg search',x);}
  if(i._dgSugHide)i._dgSugHide();
  i.dispatchEvent(new Event('input',{bubbles:true}));                          /* ช่องที่กรองทันทีขณะพิมพ์ */
  if(i._dgSugHide)i._dgSugHide();
  i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));   /* ช่องที่ค้นเมื่อกด Enter */
 }
 /* บริเวณรูปแว่นขยาย = ขอบขวาของช่อง (ช่องที่มีปุ่ม ✕ ล้างค่าอยู่ขวาสุด รูปจะขยับเข้ามา) */
 const zone=(i,x)=>{const r=i.getBoundingClientRect(),u=rem(),off=i.classList.contains('dg-mag2')?1.875*u:0;return x>=r.right-off-2.125*u&&x<=r.right-off;};
 document.addEventListener('click',e=>{const i=e.target;if(!i||!i.classList||!i.classList.contains('dg-mag')||!zone(i,e.clientX))return;go(i);},true);
 document.addEventListener('mousemove',e=>{const i=e.target;if(!i||!i.classList||!i.classList.contains('dg-mag'))return;const c=zone(i,e.clientX)?'pointer':'';if(i.style.cursor!==c)i.style.cursor=c;},true);

 function scan(){
  document.querySelectorAll('input:not(.dg-mag)').forEach(i=>{if(!isSearch(i))return;i.classList.add('dg-mag');
   if(i.closest('.pickclear-wrap'))i.classList.add('dg-mag2');
   if(!i.title)i.title=isPicker(i)?'พิมพ์เพื่อค้นหา แล้วเลือกจากรายการ (กดรูปแว่นขยายเพื่อเปิดรายการ · Enter เพื่อเลือก)':'พิมพ์คำค้น แล้วกด Enter หรือกดรูปแว่นขยายเพื่อค้นหา';});
 }
 /* TIMERS 2026-12-07 (ตรวจรับงานทีม ข้อ 7): เดิมกวาดทุกช่องกรอกของทั้งหน้าทุก 2 วินาที แม้ไม่มีอะไรเปลี่ยน — เปลี่ยนเป็นกวาดเมื่อหน้าจอมีส่วนที่ถูกเพิ่ม/ลบ
    หรือ placeholder ของช่องเปลี่ยน (รวมหลายครั้งที่เกิดติดกันเป็นรอบเดียว) · scan เติมแค่คลาส จึงไม่ปลุกตัวเองซ้ำ */
 let due=0;const soon=()=>{if(!due)due=setTimeout(()=>{due=0;try{scan();}catch(e){console.warn('dg search scan',e);}},250);};
 scan();setTimeout(scan,700);
 new MutationObserver(soon).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['placeholder']});
 document.addEventListener('click',()=>setTimeout(scan,250),true);
 window.DG_SEARCHFIX={go,widen,plateFix,isSearch,isPicker,scan};
})();

/* ===================================================================================================
     PLATETAG v1 — รอบ 13 (2026-12-04 · เจ้าของงานสั่ง: "ทุกเอกสารแสดงทะเบียนรถแบบมีกรอบสีดำไว้ใต้ชื่อลูกค้าทุกครั้ง")
     ลบบล็อกนี้ = กลับไปแบบเดิม (แท็บ "ค้นหาแบบพิเศษ" จะกลับไปนับเฉพาะเอกสารที่ระบุรถ)
     DG_VEH.plateOf(doc, trust) — รถของเอกสาร:
        1) เอกสารระบุรถไว้ (vehIdx >= 0 และ trust)     → รถคันนั้น
        2) เอกสารมาจากใบเสนอราคา                      → รถของใบเสนอราคา
        3) ไม่ได้ระบุรถ แต่ลูกค้ามีรถในระบบคันเดียว    → รถคันนั้น
        4) ไม่ได้ระบุรถ และลูกค้ามีรถหลายคัน           → ไม่แสดง (ไม่เดา)
     ป้ายทะเบียน: เติมใต้ชื่อลูกค้าในตารางรายการเอกสารทุกตารางที่มีคอลัมน์ลูกค้าและยังไม่มีคอลัมน์ทะเบียนรถ
        หาเอกสารของแถวจากเลขที่เอกสารที่อยู่ในแถว (อ่านอย่างเดียว ไม่แตะข้อมูล)
     =================================================================================================== */
(()=>{
 const E=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const plate=v=>{try{const p=v&&typeof plateOf==='function'?plateOf(v):'';return p&&p!=='-'?p:'';}catch(e){return '';}};
 const cust=id=>{try{return id&&typeof findCust==='function'?findCust(id):null;}catch(e){return null;}};
 function vehPlate(d,trust){
  if(!d)return '';
  let cid=d.custId,vi=trust!==false&&d.vehIdx>=0?d.vehIdx:-1;
  if(vi<0&&d.quoteId){const q=(DB.quotes||[]).find(x=>x.id===d.quoteId);if(q){cid=q.custId||cid;vi=q.vehIdx>=0?q.vehIdx:-1;}}
  const c=cust(cid);if(!c)return '';const vs=c.vehicles||[];
  if(vi>=0&&vs[vi]){const p=plate(vs[vi]);if(p)return p;}
  const all=vs.map(plate).filter(Boolean);
  return all.length===1?all[0]:'';
 }
 window.DG_VEH={plateOf:vehPlate};
 const mileOf=d=>{try{const m=typeof docMile==='function'?docMile(d):'';return String(m==null?'':m).trim();}catch(e){return '';}};

 /* เลขที่เอกสาร → เอกสาร (สร้างใหม่เมื่อจำนวนเอกสารเปลี่ยน) */
 let IDX=null,SIG='';
 function index(){
  const sig=[DB.quotes,DB.stockCuts,DB.receipts,DB.billings,DB.cclaims].map(a=>(a||[]).length).join('/')+'/'+(DB.cust||[]).reduce((n,c)=>n+(c.vehicles||[]).length,0);
  if(IDX&&sig===SIG)return IDX;SIG=sig;IDX=new Map();
  const put=(no,d,trust)=>{if(no&&!IDX.has(no))IDX.set(String(no),{d,trust});};
  (DB.stockCuts||[]).forEach(d=>put(d.no,d,true));                 /* ใบตัดสต็อกมีช่อง "รถของลูกค้า" */
  (DB.quotes||[]).forEach(d=>put(d.no,d,true));
  (DB.receipts||[]).forEach(d=>put(d.no,d,!!d.quoteId));           /* ใบเสร็จที่ไม่ได้มาจากใบเสนอราคา: vehIdx เป็นค่าตั้งต้น ไม่ใช่รถที่เลือก */
  (DB.billings||[]).forEach(d=>put(d.no,d,false));
  return IDX;
 }
 const NO=/[A-Z]{2,3}-[A-Z]{2}\d{9}(?:-R\d+)?/g;
 const headOk=h=>/^(ชื่อ)?ลูกค้า/.test(h);
 function colOf(t){
  if(t._dgPlCol!==undefined)return t._dgPlCol;
  const ths=t.tHead&&t.tHead.rows[0]?[...t.tHead.rows[0].cells].map(c=>c.textContent.trim()):[];
  let ci=ths.findIndex(headOk);
  if(ths.some(h=>/ทะเบียน/.test(h)))ci=-1;                         /* มีคอลัมน์ทะเบียนรถอยู่แล้ว */
  return t._dgPlCol=ci;
 }
 function tag(t){
  const ci=colOf(t);if(ci<0||!t.tBodies[0])return;const ix=index();
  const mi=!!t.closest('#v-quote,#v-receipt')&&typeof mileTxt==='function';   /* ประวัติเลขไมล์ (เจ้าของโปรเจกต์ 2026-12-12): ทะเบียนเอกสาร 03 / 04 แสดงเลขไมล์ของงานต่อท้ายทะเบียน */
  for(const r of t.tBodies[0].rows){
   const td=r.cells[ci];if(!td||td._dgPl||td.colSpan>1)continue;td._dgPl=1;
   if(td.querySelector('.dg-pl,.hint.mono'))continue;               /* แถวที่ระบบแสดงทะเบียนใต้ชื่ออยู่แล้ว (เช่น เคลมลูกค้า) */
   const nos=r.textContent.match(NO)||[];let p='';
   let m='';for(const no of nos){const h=ix.get(no);if(!h)continue;p=vehPlate(h.d,h.trust);if(p){m=mi?mileOf(h.d):'';break;}}
   if(p){const el=document.createElement('div');el.className='dg-pl';el.innerHTML='<span>'+E(p)+'</span>'+(m?'<span class="dg-mi"> · '+E(mileTxt(m))+'</span>':'');td.append(el);}
  }
 }
 /* TIMERS 2026-12-07 (ตรวจรับงานทีม ข้อ 7): เดิมกวาดทุกตารางทุก 1.5 วินาที — เปลี่ยนเป็นกวาดเมื่อหน้าจอมีส่วนที่ถูกเพิ่ม/ลบ (รวมหลายครั้งที่เกิดติดกันเป็นรอบเดียว)
    ตารางที่ซ่อนอยู่ก็ติดป้ายไว้เลย (เดิมรอจนมองเห็นแล้วให้รอบกวาดถัดไปติดให้) · ป้ายที่ tag เติมปลุกรอบถัดไปอีกครั้งเดียว ซึ่งไม่เจออะไรใหม่ จึงหยุดเอง */
 function scan(){
  document.querySelectorAll('table').forEach(t=>{
   if(!t.tHead||!t.tBodies[0]||colOf(t)<0)return;
   if(t.closest('.sheetpage,#printStage'))return;                  /* ก19 (2026-12-08): ตารางบนกระดาษ/ใบพิมพ์ไม่ติดป้าย — ทะเบียนแสดงบนจอเท่านั้น */
   if(t._dgPlBody!==t.tBodies[0]){if(t._dgPlObs)t._dgPlObs.disconnect();t._dgPlBody=t.tBodies[0];
    t._dgPlObs=new MutationObserver(()=>{try{tag(t);}catch(e){}});t._dgPlObs.observe(t.tBodies[0],{childList:true});}
   try{tag(t);}catch(e){console.warn('dg plate tag',e);}
  });
 }
 let due=0;const soon=()=>{if(!due)due=setTimeout(()=>{due=0;scan();},250);};
 setTimeout(scan,900);
 new MutationObserver(soon).observe(document.body,{childList:true,subtree:true});
 document.addEventListener('click',()=>setTimeout(scan,300),true);
 window.DG_PLATETAG={scan,index};
})();

/* SHEETPLATE v1 (รอบ 14 · 2026-12-04 · ป้ายทะเบียนรถใต้ชื่อลูกค้าบนใบพิมพ์และตัวอย่างกระดาษ) เอาออก 2026-12-08:
   เจ้าของโปรเจกต์ (ก19) "ในเอกสาร ไม่ต้องมีทะเบียนรถต่อท้ายชื่อ ให้แสดงในการแสดงผลจากจอเท่านั้น" — ใบพิมพ์และตัวอย่างกระดาษกลับเป็นแบบเดิม
   ช่องรถที่มีอยู่ในแบบเอกสารเดิม (เช่น ใบเสนอราคา ใบเสร็จ "รถที่รับบริการ") ยังอยู่ · ทะเบียนบนจอ (PLATETAG ข้างบน, DG_VEH.plateOf) ไม่เปลี่ยน */

/* ===================================================================================================
     AUDITBIN v1 — รอบ 15 (2026-12-04 · เจ้าของงานสั่ง: นับการพิมพ์ + เหตุผลพิมพ์ซ้ำ · แท็บ "เมนูตรวจสอบและถังขยะ" ในตั้งค่าองค์กร)
     ลบบล็อกนี้ = กลับไปแบบเดิม (ข้อมูลที่บล็อกนี้เก็บอยู่ใน DB.dgAudit ช่องเดียว ไม่ปนกับข้อมูลเอกสาร)
     1) พิมพ์: ครอบ printDocs — นับจำนวนครั้งต่อเลขที่เอกสาร · ครั้งที่ 2 เป็นต้นไปต้องเลือกเหตุผลก่อนจึงพิมพ์ได้
        แสดง "พิมพ์แล้ว N ครั้ง" ใต้เลขที่เอกสารในทะเบียน และข้างปุ่มพิมพ์ในฟอร์ม
     2) ถังขยะ: ครอบ save — รายการที่หายไปจากชุดข้อมูลตอนผู้ใช้กดบันทึก (= ถูกลบ) เก็บสำเนาไว้ใน DB.dgAudit.trash
        ไม่แตะวิธีลบเดิม ไม่แตะเลขที่เอกสาร สต็อก หรือบัญชี (เก็บสำเนาเพื่อดูเท่านั้น ไม่มีการกู้คืน)
     3) แท็บในตั้งค่าองค์กร: ถังขยะ + สรุปการบันทึก/แก้ไข/พิมพ์ต่อเอกสาร (จากประวัติเดิมของระบบ DB.audit)
        เห็นเฉพาะเจ้าของ และพนักงานที่เจ้าของติ๊กให้สิทธิ์ในแท็บนี้ (emp.perms.doc.dgAudit ดู RIGHTS) · ลบถาวร = หายถาวร · ปิด = ไม่แสดงอีก
        ลบถาวร (2026-12-08 · เจ้าของโปรเจกต์ตัดสิน ก9, docs/NOTES.md): ทุกคนที่เข้าเมนูนี้ได้ (allowed) ไม่ใช่เฉพาะเจ้าของ
        เจ้าของมอบให้พนักงาน (เช่น ผู้จัดการร้าน) ทำแทนได้โดยไม่ต้องบอกรหัสผ่านของเจ้าของ
     =================================================================================================== */
(()=>{
 if(typeof DB==='undefined'||typeof printDocs!=='function')return;
 const E=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const NO1='[A-Z]{2,3}-[A-Z]{2}[0-9]{9}(?:-R[0-9]+)?';
 const NO=new RegExp(NO1,'g'),NOHEAD=new RegExp('เลขที่[^A-Za-z0-9]{0,6}('+NO1+')');
 const store=()=>{const s=DB.dgAudit=DB.dgAudit||{};s.prints=s.prints||{};s.trash=s.trash||[];s.hide=s.hide||{};s.grant=s.grant||{};return s;};
 const peek=()=>DB.dgAudit||{prints:{},trash:[],hide:{},grant:{}};
 const emp=()=>{try{return typeof curEmp==='function'?curEmp():null;}catch(e){return null;}};
 const who=()=>{const e=emp();return e?((e.code||'')+' · '+(e.name||'')):'เจ้าของกิจการ / ผู้ดูแลระบบ';};
 /* RIGHTS (2026-12-07 · docs/TEAM-RETURN-2026-12-06.md ก9, ข้อ 13): สิทธิ์เข้าเมนูนี้อยู่ในสิทธิ์ของพนักงานตามระบบสิทธิ์เดิม (emp.perms.doc.dgAudit ตรวจด้วย can('doc.dgAudit'))
    เดิมเป็นรายชื่อใน DB.dgAudit.grant ซึ่งพนักงานทุกคนเขียนได้ — สิทธิ์ของพนักงาน (perms) server ยอมให้เฉพาะเจ้าของ / HQ / หัวหน้าสาขาแก้ (server/lib/permissions.ts)
    ตัวตรวจผิดพลาด = ไม่ให้เข้า (fail closed) · ลบถาวร = ผู้ที่เข้าเมนูนี้ได้ (allowed) เท่านั้น
    (server ตรวจซ้ำจากข้อมูลพนักงานที่ server เก็บ: server/lib/save-guard.ts auditEraseProblem → hasDocRight 'dgAudit') */
 const ownerHere=()=>{try{if(typeof curEmp!=='function'||curEmp())return false;if(typeof frAcc!=='function')return false;const a=frAcc();return !a||a.role==='HQ'||a.role==='HB';}catch(e){return false;}};
 const granted=e=>!!(e&&e.perms&&e.perms.doc&&e.perms.doc.dgAudit===true);
 const allowed=()=>{try{if(ownerHere())return true;const e=emp();return !!e&&typeof can==='function'&&can('doc.dgAudit')===true&&granted(e);}catch(e){return false;}};
 /* รายชื่อเดิม (DB.dgAudit.grant) ย้ายเข้าสิทธิ์ของพนักงานครั้งเดียว เมื่อเจ้าของเปิดระบบ */
 function moveGrants(){try{if(!ownerHere())return;const g=(DB.dgAudit||{}).grant;if(!g||!Object.keys(g).length)return;
   (DB.emp||[]).forEach(e=>{if(e&&g[e.id]){e.perms=e.perms||{};e.perms.doc=e.perms.doc||{};e.perms.doc.dgAudit=true;}});
   DB.dgAudit.grant={};doSave();}catch(e){console.warn('dg audit grants',e);}}
 /* ฟอร์มพนักงานสร้างสิทธิ์ใหม่ทั้งชุดจากช่องติ๊กของฟอร์ม (03.js saveEmp) — สิทธิ์นี้ไม่มีช่องในฟอร์ม จึงคงค่าเดิมไว้ให้ */
 if(typeof saveEmp==='function'&&!saveEmp._dgAudit){const o=saveEmp,w=function(){
   let id='',keep=false;try{id=typeof editEmpId!=='undefined'&&editEmpId?editEmpId:'';keep=granted((DB.emp||[]).find(x=>x&&x.id===id));}catch(e){}
   const r=o.apply(this,arguments);
   try{if(keep){const e=(DB.emp||[]).find(x=>x&&x.id===id);if(e&&!granted(e)){e.perms=e.perms||{};e.perms.doc=e.perms.doc||{};e.perms.doc.dgAudit=true;doSave();}}}catch(e){console.warn('dg audit keep',e);}
   return r;};w._dgAudit=1;try{saveEmp=window.saveEmp=w;}catch(e){try{window.saveEmp=w;}catch(x){}}}
 const dt=ts=>{try{return typeof thDateTime==='function'?thDateTime(ts):String(ts||'');}catch(e){return String(ts||'');}};
 const doSave=()=>{try{if(typeof save==='function')save();}catch(e){console.warn('dg audit save',e);}};
 const newId=()=>{try{return typeof uid==='function'?uid():'x'+Date.now()+Math.random().toString(36).slice(2,7);}catch(e){return 'x'+Date.now();}};

 /* ---------- กล่องถาม (ใช้แทน confirm ของเบราว์เซอร์) ---------- */
 function dlg(o){
  return new Promise(res=>{
   const w=document.createElement('div');w.className='dg-ask';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');
   w.innerHTML='<div class="dg-ask-box"><h3>'+E(o.title)+'</h3><div class="dg-ask-body">'+(o.html||'')+'</div><div class="dg-ask-err" hidden></div>'
    +'<div class="dg-ask-foot"><button type="button" class="btn" data-a="no">'+E(o.cancel||'ยกเลิก')+'</button><button type="button" class="btn '+(o.danger?'red':'pri')+'" data-a="ok">'+E(o.ok||'ตกลง')+'</button></div></div>';
   document.body.append(w);
   const done=v=>{w.remove();document.removeEventListener('keydown',key,true);res(v);};
   const err=w.querySelector('.dg-ask-err');
   const ok=()=>{let v=true;if(o.read){v=o.read(w);if(v&&v.error){err.textContent=v.error;err.hidden=false;return;}}done(v);};
   const key=e=>{if(e.key==='Escape'){e.stopPropagation();done(null);}};
   document.addEventListener('keydown',key,true);
   w.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(!b)return;if(b.dataset.a==='ok')ok();else done(null);});
   if(o.ready)o.ready(w);
   const f=w.querySelector('input,button[data-a="ok"]');if(f)f.focus();
  });
 }

 /* ================= 1) การพิมพ์ ================= */
 const REASONS=['ออกเอกสารผิด','ลูกค้าทำเอกสารหาย','เครื่องพิมพ์มีปัญหา','อื่นๆ'];
 function docOf(html){
  try{
   if(typeof html!=='string'||html.indexOf('sheetpage')<0)return null;
   const box=document.createElement('div');box.innerHTML=html;
   const sp=box.querySelector('.sheetpage');if(!sp)return null;
   const m=NOHEAD.exec(sp.textContent.replace(/\s+/g,' '));if(!m)return null;
   const t=sp.querySelector('.dochd h1,.dochd .dtitle,.dochd .title,.dochd h2');
   let title=t?t.textContent.trim():'';
   if(!title){const b=sp.querySelector('b');title=b?b.textContent.trim():'';}
   return {no:m[1],title:title.slice(0,60),pages:box.querySelectorAll('.sheetpage').length};
  }catch(e){return null;}
 }
 function record(info,reason){
  const s=store(),p=s.prints[info.no]=s.prints[info.no]||{n:0,title:'',log:[]};
  p.n=(p.n||0)+1;p.title=info.title||p.title||'';p.last=new Date().toISOString();
  p.log=(p.log||[]).concat([{ts:p.last,user:who(),reason:reason||''}]).slice(-60);
  doSave();setTimeout(scanPrinted,200);
 }
 function askReason(info,p){
  const last=(p.log||[])[p.log.length-1];
  return dlg({title:'พิมพ์เอกสารซ้ำ',ok:'พิมพ์',
   html:'<p>เอกสาร <b>'+E(info.no)+'</b> พิมพ์แล้ว <b>'+p.n+'</b> ครั้ง'+(last?' (ล่าสุด '+E(dt(last.ts))+' โดย '+E(last.user)+')':'')+'</p>'
    +'<p class="dg-ask-q">กรุณาระบุเหตุผลที่สั่งพิมพ์อีกครั้ง</p>'
    +REASONS.map((r,i)=>'<label class="dg-ask-opt"><input type="radio" name="dgRsn" value="'+i+'"> '+E(r)+'</label>').join('')
    +'<input type="text" class="dg-ask-txt" maxlength="120" placeholder="ระบุเหตุผล" hidden>',
   ready:w=>{const tx=w.querySelector('.dg-ask-txt');w.addEventListener('change',e=>{if(e.target.name==='dgRsn'){tx.hidden=e.target.value!=='3';if(!tx.hidden)tx.focus();}});},
   read:w=>{const r=w.querySelector('input[name="dgRsn"]:checked');if(!r)return {error:'กรุณาเลือกเหตุผลก่อนพิมพ์'};
    if(r.value==='3'){const t=w.querySelector('.dg-ask-txt').value.trim();if(!t)return {error:'กรุณาระบุเหตุผล'};return {reason:'อื่นๆ: '+t};}
    return {reason:REASONS[+r.value]};}});
 }
 let flow=[];
 if(!printDocs._dgCount){
  const prev=printDocs;
  const wrap=function(html){
   const info=docOf(html);
   if(!info)return prev.call(this,html);
   /* ปุ่มพิมพ์เดิมของระบบบันทึกประวัติ 'print' ของครั้งนี้เอง (ก่อนหรือหลังเรียก printDocs) — ประวัติที่เก่ากว่านั้นใช้นับการพิมพ์ที่เกิดก่อนมีบล็อกนี้
      ผู้ใช้ยกเลิกการพิมพ์ซ้ำ = ถอนประวัติ 'print' ของครั้งนี้ออก (ไม่ได้พิมพ์จริง) */
   /* แก้ 2026-12-07 (docs/TEAM-RETURN-2026-12-06.md ก8 / บั๊ก 12): ประวัติ 'print' ของครั้งนี้ = รายการที่ปุ่มพิมพ์เดิมบันทึกในจังหวะเดียวกับที่เรียก printDocs
      (flow · ทั้งก่อนและหลังเรียก) ไม่ใช่ "เลขที่เดียวกันภายใน 5 วินาที" — เดิมประวัติที่บันทึกด้วยเลขที่ของเอกสารแม่ (ใบกำกับภาษีของใบเสร็จ ใบแจ้งหนี้ของใบตัดสต็อก
      ใบสำคัญจ่าย …) ไม่ถูกถอนเมื่อกดยกเลิก จึงยังถูกนับเป็นการพิมพ์ · "ส่งลิงก์" (บล็อก SHARE ตั้ง DG_NOT_A_PRINT) ไม่ใช่การพิมพ์: ไม่ถาม ไม่นับ */
   if(window.DG_NOT_A_PRINT)return prev.call(this,html);
   const mineNow=flow,mine=a=>mineNow.includes(a);
   let p=peek().prints[info.no];
   if(!p){const prior=(DB.audit||[]).filter(a=>a&&a.act==='print'&&a.no===info.no&&!mine(a)).length;if(prior>0)p=store().prints[info.no]={n:prior,title:info.title,log:[],last:''};}
   if(p&&p.n>0){askReason(info,p).then(v=>{if(!v){const n0=(DB.audit||[]).length;DB.audit=(DB.audit||[]).filter(a=>!mine(a));if(DB.audit.length!==n0)doSave();return (typeof toast==='function'&&toast('ยกเลิกการพิมพ์ซ้ำ'));}record(info,v.reason);prev.call(this,html);});return;}
   record(info,'');return prev.call(this,html);
  };
  /* ประวัติ 'print' ที่ถูกบันทึกในจังหวะ (task) ปัจจุบัน — ปุ่มพิมพ์เดิมเรียก logAudit(…,'print') ติดกับ printDocs เสมอ */
  const la=window.logAudit;
  if(typeof la==='function'&&!la._dgPrn){
   const w=function(kind,doc,act){const r=la.apply(this,arguments);
    try{if(act==='print'){const a=(DB.audit||[])[(DB.audit||[]).length-1];if(a&&a.act==='print'){if(!flow.length)setTimeout(()=>{flow=[];},0);flow.push(a);}}}catch(e){}
    return r;};
   w._dgPrn=1;try{window.logAudit=w;}catch(e){}
  }
  wrap._dgCount=1;wrap._dgPl=1;
  try{window.printDocs=wrap;}catch(e){}
 }
 /* "พิมพ์แล้ว N ครั้ง" ใต้เลขที่ในทะเบียน และข้างปุ่มพิมพ์ในฟอร์ม */
 const prnText=n=>'พิมพ์แล้ว '+n+' ครั้ง';
 function scanPrinted(){
  const P=peek().prints||{};
  const has=Object.keys(P).length>0;
  if(has)document.querySelectorAll('table.tbl tbody td').forEach(td=>{
   if(td.closest('#dgAuditPane')||td.children.length>6||!td.getClientRects().length)return;
   const own=[...td.childNodes].filter(n=>!(n.nodeType===1&&n.classList.contains('dg-prn'))).map(n=>n.textContent).join(' ');
   const m=own.match(NO);const no=m&&m.length===1&&own.trim().length<60?m[0]:'';
   const p=no&&P[no],old=td.querySelector(':scope>.dg-prn');
   if(!p||!p.n){if(old)old.remove();return;}
   const tx=prnText(p.n);
   if(old){if(old.textContent!==tx)old.textContent=tx;old.classList.toggle('dg-prn-re',p.n>1);return;}
   const el=document.createElement('div');el.className='dg-prn'+(p.n>1?' dg-prn-re':'');el.textContent=tx;td.append(el);
  });
  document.querySelectorAll('.modal .pkg-doc-tools,.modal fieldset.pkg-print-box').forEach(bar=>{
   if(bar.matches('fieldset')&&bar.closest('.pkg-doc-tools'))return;
   const md=bar.closest('.modal');if(!md||!bar.getClientRects().length)return;
   const hd=md.querySelector('header');const m=hd&&hd.textContent.match(NO);
   const p=m&&P[m[0]],old=bar.querySelector(':scope>.dg-prn');
   if(!p||!p.n){if(old)old.remove();return;}
   const tx=prnText(p.n);
   if(old){if(old.textContent!==tx)old.textContent=tx;old.classList.toggle('dg-prn-re',p.n>1);return;}
   const el=document.createElement('span');el.className='dg-prn'+(p.n>1?' dg-prn-re':'');el.textContent=tx;bar.append(el);
  });
 }
 /* TIMERS 2026-12-09 (ตรวจรับงานทีม บั๊ก 15): เดิมกวาดทุกช่องของทุกตารางทุก 1.5 วินาที แม้ไม่มีอะไรเปลี่ยน (ข้อมูล 36 เดือน: 47–181 ms ต่อ 20 วินาทีขณะไม่มีใครแตะ)
    — เปลี่ยนเป็นกวาดเมื่อหน้าจอมีส่วนที่ถูกเพิ่ม/ลบ หรือมีส่วนที่ซ่อน/แสดง (คลาส · hidden · style — แท็บ หน้าต่าง เมนู) รวมหลายครั้งที่เกิดติดกันเป็นรอบเดียว
    และเมื่อข้อมูลจากเครื่องอื่นเข้า · ยังกวาดเฉพาะช่องที่มองเห็นเหมือนเดิม · ป้ายที่ scanPrinted เติมปลุกรอบถัดไปอีกครั้งเดียว ซึ่งไม่เปลี่ยนอะไร จึงหยุดเอง
    · ระหว่างที่หน้าจอเปลี่ยนต่อเนื่อง (พิมพ์ในฟอร์ม) กวาดห่างกันอย่างน้อย 1 วินาที (รอบหนึ่งของข้อมูล 36 เดือนใช้ราว 10–30 ms) ป้ายขึ้นช้าสุดราว 1.25 วินาที (เดิม 1.5)
    · บันทึกการพิมพ์ (record) เรียก scanPrinted หลัง 200 ms อยู่แล้ว */
 let prnDue=0,prnCool=0,prnAgain=false;
 const prnRun=()=>{prnDue=0;try{scanPrinted();}catch(e){console.warn('dg print badge',e);}
  prnCool=setTimeout(()=>{prnCool=0;if(prnAgain){prnAgain=false;prnSoon();}},1000);};
 const prnSoon=()=>{if(prnDue)return;if(prnCool){prnAgain=true;return;}prnDue=setTimeout(prnRun,250);};
 new MutationObserver(prnSoon).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','style']});
 window.addEventListener('drivego:applied',prnSoon);

 /* ================= 2) ถังขยะ ================= */
 const COLLS={quotes:'ใบเสนอราคา',receipts:'ใบเสร็จ / ใบกำกับภาษี',stockCuts:'ใบตัดสต็อกขายสินค้า',billings:'ใบวางบิล',invoices:'ใบแจ้งหนี้',
  purchases:'ใบรับสินค้า / ซื้อสินค้า',claims:'ใบเคลมสินค้า',custClaims:'เคลมสินค้าลูกค้า',issues:'ใบเบิกของภายใน',stockCounts:'ใบตรวจนับสินค้า',
  transfers:'ใบโอนสินค้าระหว่างสาขา',creditNotes:'ใบลดหนี้',expenses:'ค่าใช้จ่ายกิจการ',assets:'ทะเบียนสินทรัพย์',capital:'เงินลงทุน / เงินสด',
  cust:'ข้อมูลลูกค้า',vendors:'ข้อมูลผู้ขาย',stock:'รายการสินค้าคงคลัง',crm:'นัดหมายลูกค้า',warns:'ใบเตือนพนักงาน',hr:'บันทึกงานบุคคล',partsKits:'ชุดอะไหล่ซ่อมบำรุง'};
 const MASS=20,KEEP=300;
 let SNAP=null;
 /* TIMERS 2026-12-09 (ตรวจรับงานทีม บั๊ก 15): สำเนาเป็นแค่สำเนาของรายการ (a.slice() — อ้างถึงรายการเดิมชุดเดียวกัน) ตารางค้นด้วย id สร้างตอนกดบันทึกเท่านั้น (ids)
    เดิมสร้างตารางของทุกรายการทุก 3 วินาที (ข้อมูล 36 เดือน: 16 ms ต่อ 20 วินาที และขยะให้เก็บกวาด) · ผลเหมือนเดิมทุกกรณี: id ซ้ำ = ตัวท้ายชนะ เหมือน Map เดิม */
 function snap(){
  const m={db:DB,br:DB.curBranch,a:{},c:{}};
  for(const k in COLLS){const a=DB[k];m.a[k]=Array.isArray(a)?a.slice():[];}
  return m;
 }
 function ids(S,k){let mm=S.c[k];if(!mm){mm=S.c[k]=new Map();S.a[k].forEach(x=>{if(x&&x.id)mm.set(x.id,x);});}return mm;}
 /* 2026-12-07: ถังขยะเก็บเฉพาะสิ่งที่แท็บนี้แสดง (ชื่อ จำนวน หน่วย ของรายการสินค้า 40 บรรทัดแรก) — เดิมเก็บสำเนาเอกสารทั้งใบ (ต้นทุน ข้อมูลลูกค้า) ซึ่งถูกส่งให้ทุกเครื่องของร้าน */
 const lite=d=>{try{const its=Array.isArray(d.items)?d.items:[];return {id:d.id,no:d.no||'',n:its.length,items:its.slice(0,40).map(it=>({name:String((it&&(it.name||it.code))||'').slice(0,200),qty:it&&it.qty!=null?it.qty:null,unit:String((it&&it.unit)||'').slice(0,40)}))};}catch(e){return {id:d.id,no:d.no};}};
 function nameOf(k,d){
  try{
   if(d.no)return String(d.no);
   if(k==='cust'&&typeof custName==='function')return custName(d)||d.name||'';
   return String(d.name||d.title||d.code||d.desc||d.note||'');
  }catch(e){return '';}
 }
 function subOf(k,d){
  try{
   const out=[];
   if(d.custId&&typeof findCust==='function'&&typeof custName==='function'){const c=findCust(d.custId);if(c)out.push(custName(c));}
   if(k==='cust'){const pl=(d.vehicles||[]).map(v=>typeof plateOf==='function'?plateOf(v):'').filter(p=>p&&p!=='-');if(pl.length)out.push(pl.join(', '));if(d.tel)out.push(d.tel);}
   if(k==='stock'&&d.code)out.push(d.code);
   if(d.date&&typeof thDate==='function')out.push('วันที่ '+thDate(d.date));
   const n=(d.items||[]).length;if(n)out.push(n+' รายการ');
   return out.join(' · ');
  }catch(e){return '';}
 }
 function catchDeleted(){
  try{
   if(!SNAP||SNAP.db!==DB||SNAP.br!==DB.curBranch){SNAP=snap();return;}
   const gone=[];
   for(const k in COLLS){const a=DB[k];if(!Array.isArray(a))continue;const now=new Set(a.map(x=>x&&x.id));ids(SNAP,k).forEach((d,id)=>{if(!now.has(id)&&!REMOTE.has('DB.'+k+'|'+id))gone.push([k,d]);});}
   if(gone.length&&gone.length<=MASS){
    const s=store(),ts=new Date().toISOString(),u=who();
    gone.forEach(([k,d])=>{if(s.trash.some(t=>t.docId===d.id&&t.coll===k))return;
     s.trash.push({id:newId(),ts,user:u,coll:k,docId:d.id,no:d.no||'',name:nameOf(k,d),sub:subOf(k,d),data:lite(d)});});
    if(s.trash.length>KEEP)s.trash=s.trash.slice(-KEEP);
   }
   SNAP=snap();
  }catch(e){console.warn('dg trash',e);}
 }
 if(typeof save==='function'&&!save._dgBin){
  const sv=save;
  const w=function(){catchDeleted();return sv.apply(this,arguments);};
  w._dgBin=1;
  try{save=window.save=w;}catch(e){try{window.save=w;}catch(x){}}
 }
 /* ข้อมูลที่เปลี่ยนโดยไม่ได้กดบันทึกที่เครื่องนี้ (โหลดใหม่ · เครื่องอื่นลบ · เปลี่ยนสาขา) ไม่นับว่าเครื่องนี้ลบ */
 setTimeout(()=>{SNAP=snap();},1500);
 setInterval(()=>{try{SNAP=snap();}catch(e){}},3000);   /* จังหวะ 3 วินาทีคือความหมาย (รายการที่หายไปโดยไม่มีการบันทึกที่เครื่องนี้ภายใน 3 วินาที ไม่นับว่าเครื่องนี้ลบ) จึงคงไว้ — แต่ละรอบเหลือแค่คัดลอกรายการ (TIMERS 2026-12-09) */
 /* 2026-12-07 "ใครลบ" ผิดเมื่อเครื่องอื่นเป็นคนลบ: รายการที่เครื่องอื่นลบเข้ามาถึงเครื่องนี้ (drivego:applied) แล้วเครื่องนี้กดบันทึกภายใน 3 วินาที
    (ก่อนตัวจับเวลาข้างบนจะถ่ายสำเนาใหม่) ถูกนับว่าเครื่องนี้ลบ ในชื่อผู้ใช้ของเครื่องนี้ ซ้ำกับรายการที่เครื่องผู้ลบบันทึกไว้เอง — ถ่ายสำเนาใหม่ทันทีที่ข้อมูลจากเครื่องอื่นเข้า
    และรายการที่ได้ยินว่าเครื่องอื่นลบ (drivego:heard) จำไว้ ไม่นับเป็นของเครื่องนี้แม้ข้อมูลจะเข้าทีหลัง */
 const REMOTE=new Set();
 window.addEventListener('drivego:heard',ev=>{try{((ev.detail||{}).removed||[]).forEach(k=>REMOTE.add(String(k)));if(REMOTE.size>5000)REMOTE.clear();}catch(e){}});
 window.addEventListener('drivego:applied',()=>{try{SNAP=snap();}catch(e){}});

 /* ================= 3) แท็บ เมนูตรวจสอบและถังขยะ ================= */
 const PER=10;
 const ST={tp:1,ap:1,af:'watch',aq:'',open:{}};
 let pane=null,T=null;
 const kindName=k=>{try{return (typeof AUD_KIND!=='undefined'&&AUD_KIND[k])||k||'';}catch(e){return k||'';}};
 const actName=a=>{try{return (typeof AUD_ACT!=='undefined'&&AUD_ACT[a])||a||'';}catch(e){return a||'';}};
 function groups(){
  const by=new Map();
  (DB.audit||[]).forEach(a=>{
   if(!a||(!a.no&&!a.docId)||a.kind==='data')return;
   const key=a.no||(a.kind+':'+a.docId);
   let g=by.get(key);if(!g){g={key,no:a.no||'',kind:a.kind,saves:0,aprints:0,dels:0,list:[],users:new Set(),last:''};by.set(key,g);}
   if(a.act==='open')return;
   g.list.push(a);if(a.userName)g.users.add(a.userName);if(a.ts>g.last)g.last=a.ts;
   if(a.act==='save')g.saves++;else if(a.act==='print')g.aprints++;else if(a.act==='del'||a.act==='payvoid')g.dels++;
  });
  const P=peek().prints||{};
  Object.keys(P).forEach(no=>{if(!by.has(no))by.set(no,{key:no,no,kind:'',title:P[no].title,saves:0,aprints:0,dels:0,list:[],users:new Set(),last:P[no].last||''});});
  const out=[];
  by.forEach(g=>{const p=g.no&&P[g.no];g.plog=p?(p.log||[]):[];g.prints=Math.max(g.aprints,p?p.n||0:0);
   g.plog.forEach(l=>{if(l.user)g.users.add(l.user);if(l.ts>g.last)g.last=l.ts;});
   g.total=g.saves+g.prints+g.dels;if(g.list.length||g.prints)out.push(g);});
  return out;
 }
 const hiddenG=g=>{const h=(peek().hide||{})[g.key];return h!==undefined&&g.total<=h;};
 function pager(cur,pages,attr){
  if(pages<=1)return '';
  let h='<button type="button" class="btn" data-'+attr+'="'+(cur-1)+'"'+(cur<=1?' disabled':'')+' aria-label="หน้าก่อน">‹</button>';
  for(let i=1;i<=pages;i++){if(pages>9&&Math.abs(i-cur)>2&&i!==1&&i!==pages){if(i===2||i===pages-1)h+='<span>…</span>';continue;}
   h+='<button type="button" class="btn'+(i===cur?' on':'')+'" data-'+attr+'="'+i+'">'+i+'</button>';}
  return h+'<button type="button" class="btn" data-'+attr+'="'+(cur+1)+'"'+(cur>=pages?' disabled':'')+' aria-label="หน้าถัดไป">›</button>';
 }
 function itemsHtml(d){
  const its=(d&&d.items)||[];if(!its.length)return '';
  const all=Math.max(its.length,+(d&&d.n)||0);
  return '<ul class="dga-items">'+its.slice(0,40).map(it=>'<li>'+E(it.name||it.code||'-')+(it.qty!=null?' × '+E(it.qty):'')+(it.unit?' '+E(it.unit):'')+'</li>').join('')+(all>40?'<li>… อีก '+(all-40)+' รายการ</li>':'')+'</ul>';
 }
 function draw(){
  if(!pane)return;
  if(!allowed()){pane.querySelector('.dga-body').innerHTML='<div class="empty">เมนูนี้เปิดได้เฉพาะเจ้าของ หรือผู้ที่เจ้าของให้สิทธิ์</div>';return;}
  const s=peek();
  /* --- ถังขยะ --- */
  const tr=(s.trash||[]).filter(t=>!t.hidden).slice().reverse();
  const tpages=Math.max(1,Math.ceil(tr.length/PER));ST.tp=Math.min(Math.max(1,ST.tp),tpages);
  const trows=tr.slice((ST.tp-1)*PER,ST.tp*PER).map(t=>{
   const op=ST.open['t'+t.id];
   return '<tr><td>'+E(dt(t.ts))+'</td><td>'+E(COLLS[t.coll]||t.coll)+'</td><td><b>'+E(t.name||'-')+'</b>'+(t.sub?'<div class="hint">'+E(t.sub)+'</div>':'')+(op?itemsHtml(t.data)||'<div class="hint">ไม่มีรายการสินค้าในเอกสารนี้</div>':'')+'</td><td>'+E(t.user||'-')+'</td>'
    +'<td class="dga-act"><button type="button" class="btn" data-tv="'+E(t.id)+'">'+(op?'ซ่อนรายการ':'ดูรายการ')+'</button>'+(allowed()?'<button type="button" class="btn dgr" data-td="'+E(t.id)+'">ลบถาวร</button>':'')+'<button type="button" class="btn" data-th="'+E(t.id)+'">ปิด</button></td></tr>';
  }).join('');
  /* --- สรุปการแก้ไข / พิมพ์ --- */
  let gs=groups().filter(g=>!hiddenG(g));
  const q=ST.aq.trim().toLowerCase();
  if(ST.af==='watch')gs=gs.filter(g=>g.saves>=2||g.prints>=2||g.dels>0);
  else if(ST.af==='print')gs=gs.filter(g=>g.prints>=2);
  else if(ST.af==='edit')gs=gs.filter(g=>g.saves>=2);
  if(q)gs=gs.filter(g=>(g.no+' '+kindName(g.kind)+' '+[...g.users].join(' ')).toLowerCase().includes(q));
  gs.sort((a,b)=>(b.prints>=2)-(a.prints>=2)||b.total-a.total||(b.last>a.last?1:-1));
  const apages=Math.max(1,Math.ceil(gs.length/PER));ST.ap=Math.min(Math.max(1,ST.ap),apages);
  const arows=gs.slice((ST.ap-1)*PER,ST.ap*PER).map(g=>{
   const op=ST.open['a'+g.key];
   let det='';
   if(op){
    const lines=g.list.map(a=>({ts:a.ts,user:a.userName,act:actName(a.act),note:a.note||''}))
     .concat(g.plog.map((l,i)=>({ts:l.ts,user:l.user,act:'พิมพ์ครั้งที่ '+(i+1+Math.max(0,(peek().prints[g.no]||{n:0}).n-g.plog.length)),note:l.reason?'เหตุผล: '+l.reason:''})))
     .sort((a,b)=>a.ts<b.ts?1:-1);
    det='<tr class="dga-det"><td colspan="7"><table class="tbl"><thead><tr><th>วันเวลา</th><th>ผู้ใช้</th><th>การกระทำ</th><th>รายละเอียด</th></tr></thead><tbody>'
     +lines.map(l=>'<tr><td>'+E(dt(l.ts))+'</td><td>'+E(l.user||'-')+'</td><td>'+E(l.act)+'</td><td>'+E(l.note||'-')+'</td></tr>').join('')+'</tbody></table></td></tr>';
   }
   const k=E(g.key);
   return '<tr class="'+(g.prints>=2||g.dels?'dga-warn':'')+'"><td><b>'+E(g.no||'-')+'</b></td><td>'+E(kindName(g.kind)||g.title||'-')+'</td><td class="num">'+g.saves+'</td><td class="num">'+g.prints+(g.prints>=2?' <span class="dg-prn dg-prn-re">พิมพ์ซ้ำ</span>':'')+'</td>'
    +'<td>'+E([...g.users].join(', ')||'-')+'</td><td>'+E(dt(g.last))+'</td>'
    +'<td class="dga-act"><button type="button" class="btn" data-av="'+k+'">'+(op?'ซ่อนรายละเอียด':'รายละเอียด')+'</button>'+(allowed()?'<button type="button" class="btn dgr" data-ad="'+k+'">ลบถาวร</button>':'')+'<button type="button" class="btn" data-ah="'+k+'">ปิด</button></td></tr>'+det;
  }).join('');
  /* --- ผู้ได้รับสิทธิ์ (เจ้าของเท่านั้น) --- */
  let grant='';
  if(ownerHere()){
   const es=(DB.emp||[]).filter(e=>e&&e.id&&(typeof empActive!=='function'||empActive(e)));
   grant='<div class="dga-sec"><h3>ผู้ได้รับสิทธิ์เข้าเมนูนี้</h3><p class="hint">เจ้าของเข้าได้เสมอ · ติ๊กเฉพาะพนักงานที่ต้องการให้เห็นเมนูนี้</p><div class="dga-grant">'
    +(es.length?es.map(e=>'<label><input type="checkbox" data-gr="'+E(e.id)+'"'+(granted(e)?' checked':'')+'> '+E((e.code?e.code+' · ':'')+(e.name||''))+'</label>').join(''):'<span class="hint">ยังไม่มีพนักงานในระบบ</span>')+'</div></div>';
  }
  const fo=(v,t)=>'<option value="'+v+'"'+(ST.af===v?' selected':'')+'>'+t+'</option>';
  const keepFocus=document.activeElement&&document.activeElement.id==='dgaQ';
  pane.querySelector('.dga-body').innerHTML=
   '<div class="dga-sec"><h3>ถังขยะ — เอกสารและรายการที่ถูกลบ <span class="hint">('+tr.length+' รายการ)</span></h3>'
   +(tr.length?'<div class="scroll"><table class="tbl dga-tbl"><thead><tr><th>วันเวลาที่ลบ</th><th>ประเภท</th><th>เลขที่ / ชื่อ</th><th>ผู้ลบ</th><th></th></tr></thead><tbody>'+trows+'</tbody></table></div><nav class="dga-pg">'+pager(ST.tp,tpages,'tp')+'</nav>'
     :'<div class="empty">ยังไม่มีรายการที่ถูกลบ</div>')+'</div>'
   +'<div class="dga-sec"><h3>สรุปการบันทึก / แก้ไข และการพิมพ์เอกสาร <span class="hint">('+gs.length+' เอกสาร)</span></h3>'
   +'<div class="dga-filter"><select id="dgaF" aria-label="ตัวกรอง">'+fo('watch','ควรตรวจสอบ (แก้ไขหรือพิมพ์ตั้งแต่ 2 ครั้ง · มีการลบ)')+fo('print','พิมพ์ซ้ำ')+fo('edit','แก้ไขหลายครั้ง')+fo('all','เลือกทั้งหมด')+'</select>'
   +'<input type="text" id="dgaQ" placeholder="ค้นหาเลขที่เอกสาร / ผู้ใช้" value="'+E(ST.aq)+'" autocomplete="off"></div>'
   +(gs.length?'<div class="scroll"><table class="tbl dga-tbl"><thead><tr><th>เลขที่เอกสาร</th><th>ประเภท</th><th class="num">บันทึก / แก้ไข (ครั้ง)</th><th class="num">พิมพ์ (ครั้ง)</th><th>ผู้ใช้</th><th>ล่าสุด</th><th></th></tr></thead><tbody>'+arows+'</tbody></table></div><nav class="dga-pg">'+pager(ST.ap,apages,'ap')+'</nav>'
     :'<div class="empty">ไม่มีเอกสารตามเงื่อนไขนี้</div>')+'</div>'+grant;
  if(keepFocus){const i=pane.querySelector('#dgaQ');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}}
 }
 async function onClick(e){
  const b=e.target.closest('button');if(!b||!allowed())return;const d=b.dataset;
  if(d.tp){ST.tp=+d.tp;return draw();}
  if(d.ap){ST.ap=+d.ap;return draw();}
  if(d.tv){ST.open['t'+d.tv]=!ST.open['t'+d.tv];return draw();}
  if(d.av){ST.open['a'+d.av]=!ST.open['a'+d.av];return draw();}
  const s=store();
  if(d.th){const t=s.trash.find(x=>x.id===d.th);if(t){t.hidden=true;doSave();}return draw();}
  if((d.td||d.ad)&&!allowed())return;   /* ลบถาวร: ผู้ที่เข้าเมนูนี้ได้เท่านั้น (ก9 2026-12-08) */
  if(d.td){const t=s.trash.find(x=>x.id===d.td);if(!t)return;
   const ok=await dlg({title:'ลบถาวร',danger:true,ok:'ลบถาวร',html:'<p>ลบ <b>'+E(t.name||'-')+'</b> ออกจากถังขยะ</p><p class="dg-ask-q">ลบแล้วหายถาวร เรียกคืนไม่ได้</p>'});
   if(!ok)return;s.trash=s.trash.filter(x=>x.id!==d.td);doSave();return draw();}
  if(d.ah){const g=groups().find(x=>x.key===d.ah);if(g){s.hide[g.key]=g.total;doSave();}return draw();}
  if(d.ad){const g=groups().find(x=>x.key===d.ad);if(!g)return;
   const ok=await dlg({title:'ลบถาวร',danger:true,ok:'ลบถาวร',html:'<p>ลบประวัติการบันทึก / แก้ไข / พิมพ์ ของ <b>'+E(g.no||g.key)+'</b> ทั้งหมด '+(g.list.length+g.plog.length)+' รายการ</p><p class="dg-ask-q">ลบแล้วหายถาวร เรียกคืนไม่ได้ (ตัวเอกสารไม่ถูกลบ)</p>'});
   if(!ok)return;
   DB.audit=(DB.audit||[]).filter(a=>(a.no||(a.kind+':'+a.docId))!==g.key);
   if(g.no)delete s.prints[g.no];delete s.hide[g.key];doSave();return draw();}
 }
 function mount(){
  const host=document.getElementById('v-setting');if(!host||pane||!window.DGTabs)return;
  pane=document.createElement('div');pane.className='panel';pane.id='dgAuditPane';
  pane.innerHTML='<header><h2>เมนูตรวจสอบและถังขยะ</h2></header><div class="body dga-body"></div>';
  host.append(pane);
  T=DGTabs.make({host,key:'set',def:'main',tabs:[{id:'main',label:'ตั้งค่าองค์กร'},{id:'audit',label:'เมนูตรวจสอบและถังขยะ',short:'ตรวจสอบ / ถังขยะ',pick:el=>el===pane}]});
  if(!T){pane.remove();pane=null;return;}
  pane.addEventListener('click',onClick);
  pane.addEventListener('change',e=>{
   if(e.target.id==='dgaF'){ST.af=e.target.value;ST.ap=1;return draw();}
   const gr=e.target.dataset&&e.target.dataset.gr;
   if(gr&&ownerHere()){const p=(DB.emp||[]).find(x=>x&&x.id===gr);if(!p)return;p.perms=p.perms||{};p.perms.doc=p.perms.doc||{};p.perms.doc.dgAudit=!!e.target.checked;doSave();}
  });
  pane.addEventListener('input',e=>{if(e.target.id==='dgaQ'){ST.aq=e.target.value;ST.ap=1;draw();}});
  T.bar.addEventListener('click',e=>{const b=e.target.closest('button[data-tab="audit"]');if(b)setTimeout(draw,0);});
  gate();
 }
 function gate(){
  if(!T)return;
  moveGrants();
  const b=T.bar.querySelector('button[data-tab="audit"]');if(!b)return;
  const ok=allowed();
  if((b.style.display==='none')===ok){b.style.display=ok?'':'none';if(!ok&&T.current==='audit')T.reset();else T.paint();}
 }
 setTimeout(mount,1000);
 setInterval(()=>{if(!pane)mount();gate();},1500);
 window.DG_AUDITBIN={draw,allowed,groups,docOf,catchDeleted,scanPrinted,store:peek};
})();

/* ===== HQSTOCK v1 (รอบ 20 · เจ้าของงานสั่ง 2026-12-05 "ทำขั้น 2 เลย") — คลังกลาง HQ = ทะเบียนสินค้าจริงของ HQ (เมนู 07) =====
   เดิม: คลังกลาง (FR.hqStock) เป็นตารางพิมพ์ตัวเลขเอง ไม่ผูกกับการซื้อ-ขายของ HQ
   ใหม่: · ครั้งแรกที่ HQ เปิดระบบ ย้ายรายการคลังกลางเดิมเข้าทะเบียนสินค้าของ HQ (รายการที่รหัสยังไม่มี · ยอดยกเข้าเป็นการเคลื่อนไหว "in" ที่ทุนเดิม)
          · FR.hqStock กลายเป็นสำเนาของทะเบียนสินค้า HQ (รหัส ชื่อ หน่วย คงเหลือ Min Max ทุน) ปรับทุกครั้งที่ HQ บันทึก — สาขายังอ่านยอดคลังกลางจากที่เดิม
          · จัดส่งใบเบิก = ตัดสต็อกจริงของ HQ + บันทึกการเคลื่อนไหว "out" อ้างเลขใบเบิก (ดูย้อนได้ในบัตรสินค้า)
          · ตารางคลังกลางในศูนย์กลางแฟรนไชส์ดูได้อย่างเดียว — แก้ไข / รับเข้า ที่เมนู 07
   ทุนที่สาขารับ = ทุนของ HQ (กลไกเดิมของ 59-stock-fifo.js) · ไม่ตั้งหนี้ระหว่าง HQ กับสาขา
   ลบบล็อกนี้ = กลับเป็นตารางพิมพ์เอง (ข้อมูลที่ย้ายเข้าทะเบียน HQ แล้วยังอยู่ในทะเบียน) */
(function(){
 if(typeof FR==='undefined'||typeof frHqShip!=='function'||typeof frRenderHqStock!=='function')return;
 const ck=c=>String(c||'').trim().toLowerCase();
 const onHQ=()=>{try{const a=frAcc();return !!(FR.enabled&&a&&a.role==='HQ'&&typeof HQKEY!=='undefined'&&KEY===HQKEY&&DB&&Array.isArray(DB.stock));}catch(e){return false;}};
 /* แก้ 2026-12-07 (ข้อ 4 ของรายการบั๊กแฟรนไชส์): (ก) รหัสที่มีอยู่แล้วในทะเบียนของ HQ เดิมถูกข้าม ยอดคลังกลางของรหัสนั้นหายเมื่อ mirror() เขียนทับ
    — ตอนนี้บวกยอดเข้ารายการเดิมของทะเบียน พร้อมการเคลื่อนไหว "in" ต่อรายการ (ทุนของคลังกลาง ถ้าไม่มีใช้ทุนในทะเบียน)
    (ข) ทำครั้งเดียวจริง: ธง DB.dgHqStock ในข้อมูลของ HQ (บันทึกพร้อมยอดที่ย้าย) และเมื่อ FR.hqLive เป็นจริง FR.hqStock คือสำเนาของทะเบียน HQ แล้ว
    ไม่ใช่ยอดคลังกลางเดิม จึงไม่บวกซ้ำ · rows = ยอดที่ย้ายต่อรหัส (ไว้ตรวจย้อน) · จังหวะที่ทำ (อัตโนมัติหลัง HQ เข้าระบบ) ไม่เปลี่ยน */
 function migrate(){
  if(!onHQ()||DB.dgHqStock)return false;
  if(FR.hqLive){DB.dgHqStock={mig:iso(),n:0};return true;}
  let add=0,merged=0;const rows={};
  (FR.hqStock||[]).forEach(h=>{const k=h&&ck(h.code);if(!k)return;
   const q=n(h.qty),c=n(h.cost);
   let s=DB.stock.find(x=>ck(x.code)===k);
   if(!s){s={id:uid(),code:h.code,oem:'',name:h.name||'',cat:'อื่น ๆ',unit:h.unit||'ชิ้น',cost:c,pa:0,pb:0,pc:0,qty:0,min:n(h.min),max:n(h.max),stale:6,lastMove:iso(),warr:'',warrNote:'',zone:'',shelf:'',loc:''};
    DB.stock.push(s);add++;}
   else{merged++;if(!(n(s.cost)>0)&&c>0)s.cost=c;if(!n(s.min)&&n(h.min))s.min=n(h.min);if(!n(s.max)&&n(h.max))s.max=n(h.max);}
   if(q>0){s.qty=n(s.qty)+q;s.lastMove=iso();logMove(s.id,'in',q,iso(),'ยกยอดจากคลังกลาง HQ เดิม','','',c>0?c:n(s.cost));}
   rows[k]=(rows[k]||0)+q;});
  DB.dgHqStock={mig:iso(),n:add};
  if(merged)DB.dgHqStock.merged=merged;
  if(Object.keys(rows).length)DB.dgHqStock.rows=rows;
  return true;
 }
 function mirror(){
  if(!onHQ()||!DB.dgHqStock)return false;
  const old=new Map((FR.hqStock||[]).map(h=>[ck(h&&h.code),h])),seen=new Set(),next=[];
  DB.stock.forEach(s=>{const k=ck(s.code);if(!k||seen.has(k))return;seen.add(k);const o=old.get(k);
   /* รอบ 22: สำเนาที่สาขาอ่านได้ไม่มีทุนของ HQ (แฟรนไชซีต้องไม่เห็นทุน) — ทุนใส่ชั่วคราวเฉพาะตอนจัดส่ง */
   const h={id:(o&&o.id)||uid(),code:s.code,name:s.name||'',unit:s.unit||'ชิ้น',qty:n(s.qty),min:n(s.min),max:n(s.max)};next.push(h);});
  if(JSON.stringify(next)===JSON.stringify(FR.hqStock||[])&&FR.hqLive)return false;
  FR.hqStock=next;FR.hqLive=true;return true;
 }
 async function sync(){try{let m=false;if(onHQ()&&!DB.dgHqStock){m=migrate();if(m)await save0();}
  if(mirror()){await frSave();try{if(typeof frHqPane!=='undefined'&&frHqPane==='stock')frRenderHqStock();frHqBadge();}catch(e){}}return m;}catch(e){return false;}}
 let save0=save;
 save=async function(){const r=await save0.apply(this,arguments);try{if(mirror())await frSave();}catch(e){}return r;};
 save._dgHq=true;
 setTimeout(sync,2500);setInterval(()=>{if(onHQ()&&(!DB.dgHqStock||!FR.hqLive))sync();},4000);

 /* จัดส่งใบเบิก: ตัดสต็อกจริงของ HQ
    แก้ 2026-12-07 (ข้อ 1–3 ของรายการบั๊กแฟรนไชส์ · docs/NOTES.md "บั๊กชุดแฟรนไชส์ของทีม"):
    · ทั้งการจัดส่งเป็นงานเดียว: ระหว่างทำ ข้อมูลกลาง (FR) ไม่ถูกส่งขึ้น server (frSave ถูกพักไว้) จึงไม่มีจังหวะที่ทุนของ HQ
      (ที่ใส่ชั่วคราวใน FR.hqStock และบรรทัดของใบเบิก) ไปถึงข้อมูลที่เบราว์เซอร์ของแฟรนไชซีอ่านได้ — ส่งครั้งเดียวตอนจบ หลังเปลี่ยนเป็นราคาที่สาขารับแล้ว
    · สาขาประเภทแฟรนไชซี (นิติบุคคลแยก): ต้องออกใบขายเชื่อของ HQ ได้ก่อน การจัดส่งจึงสำเร็จ — ออกไม่ได้ (ระบบขายใหม่ปิด ผู้ใช้ไม่ยืนยัน ไม่มีสิทธิ์
      ไม่มีทุน เกิดข้อผิดพลาด) = บอกเหตุผล และใบเบิก สต็อก สำเนาคลังกลาง กลับเป็นเหมือนก่อนกด · ไม่มีการส่งแบบโอนภายในแทน
    · สต็อกถูกตัดครั้งเดียว: แฟรนไชซี = ในใบขาย · สาขาของบริษัท = ที่นี่ · ใบขายบันทึกแล้วแต่มีข้อผิดพลาดตามหลัง = ใช้ใบขายนั้น ไม่ตัดซ้ำ
    · ข้อผิดพลาดทุกจุดเขียนลง console และแจ้งผู้ใช้ */
 let hold=0;const frSave0=frSave;
 frSave=async function(){if(hold>0)return;return frSave0.apply(this,arguments);};
 const shipFail=(r,why)=>'ยังไม่ได้จัดส่งใบเบิก '+r.no+' — ส่งให้แฟรนไชซีต้องออกเอกสารขายของ HQ และยังออกไม่ได้'+(why?': '+why:'');
 const ship0=window.frHqShip;
 window.frHqShip=async function(id){
  const r=(FR.reqs||[]).find(x=>x&&x.id===id);if(!r||r.status!=='pending')return ship0.apply(this,arguments);
  if(!onHQ())return toast('จัดส่งจากคลังกลางได้เมื่ออยู่บนข้อมูลของ HQ — ออกจากการเข้าดูสาขาก่อน');
  await sync();mirror();
  /* SHIPCHK รอบ 27 (ทดสอบหาจุดบกพร่อง 2026-12-05): (ก) ไม่มีของให้ส่งเลย = ไม่ให้ "จัดส่ง" ใบเปล่า (ข) ข้อความเรื่องทุน ชี้ไปเมนู 07 (ตารางคลังกลางแก้ไม่ได้แล้วตั้งแต่รอบ 20) */
  {const live=(r.items||[]).filter(i=>n(i.apQty)>0).map(i=>({i,s:DB.stock.find(x=>ck(x.code)===ck(i.code))}));
   if(!live.some(x=>x.s&&n(x.s.qty)>0))return toast('คลัง HQ ไม่มีสินค้าตามใบเบิก '+r.no+' ให้จัดส่งเลย — รับสินค้าเข้าคลัง HQ ก่อน หรือกด "ปฏิเสธคำขอ"');
   const noCost=live.filter(x=>x.s&&n(x.s.qty)>0&&!(n(x.s.cost)>0)).map(x=>x.i.code);
   if(noCost.length)return toast('สินค้า '+noCost.length+' รายการยังไม่มีทุนต่อหน่วย ('+noCost.join(', ')+') — ใส่ทุนที่ทะเบียนสินค้าของ HQ (เมนู 07) ก่อนจัดส่ง');}
  const b=frBranch(r.branchId),K=window.DG_HQKIND,isFr=!!(b&&b.kind==='fr');
  if(isFr){const why=K&&K.sell&&K.sellBlock?K.sellBlock(r):'ไม่พบส่วนออกเอกสารขายให้แฟรนไชซี';if(why)return toast(shipFail(r,why));}
  const snapR=JSON.stringify(r),snapH=JSON.stringify(FR.hqStock||[]),snapDB=isFr?JSON.stringify(DB):'';
  const undo=()=>{Object.keys(r).forEach(k=>{delete r[k];});Object.assign(r,JSON.parse(snapR));FR.hqStock=JSON.parse(snapH);};
  const msgs=[],toast0=toast,self=this,args=arguments;
  let out,ok=false,tell='';
  hold++;toast=function(m){msgs.push(m);};
  try{
   (FR.hqStock||[]).forEach(h=>{const s=DB.stock.find(x=>ck(x.code)===ck(h.code));if(s&&n(s.cost)>0)h.cost=round2(n(s.cost));});
   try{out=await ship0.apply(self,args);}finally{(FR.hqStock||[]).forEach(h=>{delete h.cost;});}
   if(r.status==='shipped'&&!r.hqCut){
    if(isFr){
     /* HQSELL รอบ 25: ส่งให้แฟรนไชซี = ใบขายเชื่อของ HQ (ตัดสต็อกในใบขายนั้น) */
     const n0=msgs.length;let c=null,why='',err=null;
     try{const res=await K.sell(r);c=(res&&res.c)||null;why=(res&&res.why)||'';}
     catch(e){err=e;console.error('[DG_HQSTOCK] ออกเอกสารขายของใบเบิก '+r.no+' ผิดพลาด',e);
      try{c=K.saleOf(r);}catch(e2){console.error('[DG_HQSTOCK] saleOf',e2);c=null;}
      if(!c){why='เกิดข้อผิดพลาด '+String((e&&e.message)||e);
       try{const old=JSON.parse(snapDB);Object.keys(DB).forEach(k=>{delete DB[k];});Object.assign(DB,old);}catch(e2){console.error('[DG_HQSTOCK] คืนข้อมูล HQ',e2);}}}
     if(!c){undo();tell=shipFail(r,why||msgs.slice(n0).pop()||'');msgs.length=0;}
     else{r.hqCut=true;r.docNo=c.no;ok=true;
      if(err)msgs.push('จัดส่งใบเบิก '+r.no+' แล้ว · เอกสารขาย '+c.no+' — มีข้อผิดพลาดระหว่างออกเอกสาร ตรวจเอกสารที่เมนู 4.1');}
    }else{
     r.items.forEach(i=>{const q=n(i.apQty);if(q<=0)return;const s=DB.stock.find(x=>ck(x.code)===ck(i.code));if(!s)return;
      s.qty=n(s.qty)-q;s.lastMove=iso();logMove(s.id,'out',-q,iso(),'จัดส่งให้สาขา '+(b?b.code:'')+' (ใบเบิกแฟรนไชส์)',r.no);});
     r.hqCut=true;ok=true;}
    if(ok){try{if(K&&K.price)K.price(r);}catch(e){console.error('[DG_HQSTOCK] ราคาที่สาขารับ ใบเบิก '+r.no,e);msgs.push('จัดส่งใบเบิก '+r.no+' แล้ว แต่บันทึกราคาที่สาขารับไม่สำเร็จ — แจ้งผู้ดูแลระบบ');}
     await save();}
   }
  }catch(e){
   console.error('[DG_HQSTOCK] จัดส่งใบเบิก '+r.no+' ผิดพลาด',e);
   if(!ok){undo();msgs.length=0;}
   tell='จัดส่งใบเบิก '+r.no+' ผิดพลาด: '+String((e&&e.message)||e)+(ok?' — ตรวจใบเบิกและสต็อกของ HQ':'');
  }finally{
   toast=toast0;hold--;
   if(!hold){try{await frSave0();}catch(e){console.error('[DG_HQSTOCK] frSave',e);}}
  }
  try{frRenderHqReqs();frRenderHqStock();frHqBadge();renderStock();}catch(e){}
  msgs.forEach(m=>toast(m));if(tell)toast(tell);
  return out;
 };

 /* ตารางคลังกลาง: ดูอย่างเดียว */
 const draw0=window.frRenderHqStock;
 window.frRenderHqStock=function(){const out=draw0.apply(this,arguments);
  try{if(!FR.hqLive)return out;const tbl=document.getElementById('frHqStockTbl'),pane=document.getElementById('hq-stock');if(!tbl||!pane)return out;
   tbl.querySelectorAll('tbody input').forEach(el=>{el.disabled=true;});
   if(onHQ())[...tbl.tBodies[0].rows].forEach((tr,i)=>{const h=FR.hqStock[i],el=tr.querySelector('.pkg-hqcost input'),s=h&&DB.stock.find(x=>ck(x.code)===ck(h.code));if(el)el.value=s&&n(s.cost)>0?round2(n(s.cost)):'';});
   tbl.querySelectorAll('tbody button').forEach(el=>{el.style.display='none';});
   /* team 2026-12-06 round 32: ไม่ซ่อนปุ่มในหัวตาราง "สินค้าอยู่ที่ไหน" (#dgWhere อยู่ในแผงเดียวกัน) — เดิมปุ่ม "รีเฟรชตอนนี้" หายตั้งแต่การวาดครั้งที่สอง */
   pane.querySelectorAll('header button').forEach(el=>{if(!el.classList.contains('dg-hqgo')&&!el.closest('#dgWhere'))el.style.display='none';});
   const hd=pane.querySelector('header');
   if(hd&&!hd.querySelector('.dg-hqgo')){const b=document.createElement('button');b.className='btn pri sm dg-hqgo';b.textContent='เปิดทะเบียนสินค้าของ HQ (เมนู 07)';b.onclick=()=>go('stock');hd.appendChild(b);}
   const hint=pane.querySelector('.row .hint');if(hint)hint.textContent='คลังกลางใช้ทะเบียนสินค้าของ HQ (เมนู 07) — เพิ่มสินค้า รับสินค้าเข้า แก้ Min / Max และดูบัตรสินค้าได้ที่เมนู 07 · เมื่อจัดส่งใบเบิก ระบบตัดสต็อกของ HQ อัตโนมัติ · แถวสีส้ม = ต่ำกว่าจุด Min';
   const em=document.getElementById('frHqStockEmpty');if(em)em.textContent='คลังกลางยังว่าง — เพิ่มสินค้าและรับสินค้าเข้าที่เมนู 07 ของ HQ';
  }catch(e){}
  return out;};
 window.DG_HQSTOCK={onHQ,migrate,mirror,sync};
})();

/* ===== HQWHERE v1 (รอบ 21 · เจ้าของงานสั่ง 2026-12-05: "สต็อกสินค้าของ HQ จะดูได้ว่าสินค้ารายการนั้นอยู่ที่สาขาไหน จำนวนเท่าไหร่ … สาขาขายออก HQ ก็เห็นว่าสินค้าลดลง"
   · "อัพเดทเป็นเวลาอัตโนมัติ เช่น 09.00 12.00 16.00 20.00") — ตาราง "สินค้าอยู่ที่ไหน" ใต้คลังกลาง ในศูนย์กลางแฟรนไชส์ =====
   อ่านอย่างเดียว: คงเหลือของ HQ (ทะเบียนสินค้า HQ) + คงเหลือจริงของแต่ละสาขา (ทะเบียนสินค้าของสาขา จับคู่ด้วยรหัสสินค้า)
   + ระหว่างจัดส่ง (ใบเบิกที่ HQ ส่งแล้ว สาขายังไม่กดรับ) + กระจายสะสม (ใบเบิกที่ส่งแล้วทั้งหมด)
   อัปเดต: เปิดแท็บครั้งแรก · ปุ่ม "รีเฟรชตอนนี้" · อัตโนมัติเมื่อถึง 09.00 / 12.00 / 16.00 / 20.00 ขณะเปิดหน้าจอ HQ ค้างไว้
   ไม่เขียนข้อมูลใด ๆ · ลบบล็อกนี้ = ตารางหายไป อย่างอื่นเหมือนเดิม */
(function(){
 if(typeof FR==='undefined'||typeof frRenderHqStock!=='function'||typeof frReadBranchDB!=='function')return;
 const SLOTS=[9,12,16,20],ck=c=>String(c||'').trim().toLowerCase();
 let cache=null,busy=false,q='';
 const isHQ=()=>{try{const a=frAcc();return !!(FR.enabled&&a&&a.role==='HQ');}catch(e){return false;}};
 const qtyOf=s=>n(s.qty)+Object.values(s.bq||{}).reduce((a,x)=>a+n(x&&x.qty),0);   /* ทุกคลังย่อยของร้านนั้น */
 const lastSlot=()=>{const d=new Date(),h=d.getHours()+d.getMinutes()/60;const s=SLOTS.filter(x=>x<=h).pop();if(s==null)return 0;const t=new Date(d);t.setHours(s,0,0,0);return t.getTime();};
 async function load(){
  if(busy||!isHQ())return;busy=true;paint();
  try{const brs=(FR.branches||[]).filter(b=>b&&b.active!==false),cols=[];
   for(const b of brs){const d=await frReadBranchDB(b),m=new Map();
    ((d&&d.stock)||[]).forEach(s=>{const k=ck(s.code);if(!k)return;const o=m.get(k)||{qty:0,name:s.name,unit:s.unit,code:s.code};o.qty+=qtyOf(s);m.set(k,o);});
    cols.push({id:b.id,code:b.code,name:b.name,ok:!!d,m});}
   cache={ts:Date.now(),cols};
  }catch(e){}finally{busy=false;paint();}
 }
 function rows(){
  const hq=new Map(),onOwn=window.DG_HQSTOCK&&DG_HQSTOCK.onHQ();
  (onOwn?DB.stock.map(s=>({code:s.code,name:s.name,unit:s.unit,qty:qtyOf(s)})):(FR.hqStock||[])).forEach(s=>{const k=ck(s.code);if(!k)return;const o=hq.get(k)||{qty:0,name:s.name,unit:s.unit,code:s.code};o.qty+=n(s.qty);hq.set(k,o);});
  const way=new Map(),sent=new Map();
  (FR.reqs||[]).forEach(r=>{if(!r||(r.status!=='shipped'&&r.status!=='received'))return;
   (r.items||[]).forEach(i=>{const k=ck(i.code),v=n(i.apQty);if(!k||v<=0)return;sent.set(k,(sent.get(k)||0)+v);if(r.status==='shipped')way.set(k,(way.get(k)||0)+v);});});
  const keys=new Map();hq.forEach((v,k)=>keys.set(k,v));
  ((cache&&cache.cols)||[]).forEach(c=>c.m.forEach((v,k)=>{if(!keys.has(k))keys.set(k,v);}));
  const out=[];keys.forEach((v,k)=>{const h=hq.get(k),br=((cache&&cache.cols)||[]).map(c=>c.m.has(k)?c.m.get(k).qty:null);
   out.push({k,code:v.code,name:v.name||'',unit:v.unit||'',hq:h?h.qty:null,br,way:way.get(k)||0,sent:sent.get(k)||0,total:(h?h.qty:0)+br.reduce((a,x)=>a+(x||0),0)+(way.get(k)||0)});});
  return out.sort((a,b)=>String(a.code).localeCompare(String(b.code)));
 }
 const tm=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+'.'+String(d.getMinutes()).padStart(2,'0');};
 const cell=v=>v==null?'<span class="dgw-no">–</span>':(v<0?'<b class="dgw-neg">'+qf(v)+'</b>':qf(v));
 /* 2026-12-09 (ข้อความอนุมัติแล้ว, NOTES.md): ⚠ = อ่านข้อมูลสต๊อกของสาขานั้นไม่ได้ (frReadBranchDB คืน null) — ชี้ที่เครื่องหมายแล้วขึ้นคำอธิบาย
    หัวคอลัมน์ยังมี title ชื่อสาขาเหมือนเดิม (ชี้ที่รหัสสาขา) */
 const WARN='อ่านข้อมูลสต๊อกของสาขานี้ไม่ได้ — ตัวเลขของสาขานี้อาจไม่ครบ';
 function paint(){
  const pane=document.getElementById('hq-stock');if(!pane||!isHQ())return;
  let box=document.getElementById('dgWhere');
  if(!box){box=document.createElement('div');box.id='dgWhere';box.className='panel';pane.appendChild(box);
   box.addEventListener('click',e=>{if(e.target.closest('.dgw-re'))load();});
   box.addEventListener('input',e=>{if(e.target.id==='dgWhereQ'){q=e.target.value;body();}});
   box.innerHTML='<header><h2 class="mht">สินค้าอยู่ที่ไหน — HQ และแต่ละสาขา</h2><span class="tag" id="dgWhereTs"></span><div class="spacer"></div>'
    +'<button class="btn sm pri dgw-re">รีเฟรชตอนนี้</button></header>'
    +'<div class="row dgw-bar"><input type="text" id="dgWhereQ" placeholder="ค้นหา รหัสสินค้า / ชื่อสินค้า" autocomplete="off">'
    +'<span class="hint">ยอดของสาขาอ่านจากสต็อกจริงของสาขา (จับคู่ด้วยรหัสสินค้า) · อัปเดตอัตโนมัติเวลา 09.00 · 12.00 · 16.00 · 20.00 ขณะเปิดหน้าจอนี้ค้างไว้ หรือกด "รีเฟรชตอนนี้" · – = สาขานั้นไม่มีสินค้ารหัสนี้ในทะเบียน</span></div>'
    +'<div class="scroll"><table class="tbl" id="dgWhereTbl"><thead></thead><tbody></tbody></table></div><div class="empty" id="dgWhereEmpty" style="display:none"></div>';}
  const ts=document.getElementById('dgWhereTs');if(ts)ts.textContent=busy?'กำลังอ่านยอดจากสาขา…':cache?'อัปเดตล่าสุด '+tm(cache.ts)+' น.':'ยังไม่ได้อ่านยอดจากสาขา';
  body();
 }
 function body(){
  const tbl=document.getElementById('dgWhereTbl');if(!tbl)return;const cols=(cache&&cache.cols)||[];
  tbl.tHead.innerHTML='<tr><th style="width:8.75rem">รหัสสินค้า</th><th>ชื่อสินค้า</th><th class="ctr" style="width:4.375rem">หน่วย</th><th class="num" style="width:5.625rem">HQ</th>'
   +cols.map(c=>`<th class="num" style="width:5.625rem" title="${esc(c.name||'')}">${esc(c.code||'')}${c.ok?'':' <span class="dgw-warn" title="'+WARN+'">⚠</span>'}</th>`).join('')
   +'<th class="num" style="width:6.25rem">ระหว่างจัดส่ง</th><th class="num" style="width:6.25rem">รวมทั้งเครือ</th><th class="num" style="width:6.25rem">กระจายสะสม</th></tr>';
  const qq=q.trim().toLowerCase();let list=rows();const all=list.length;
  if(qq)list=list.filter(r=>(r.code+' '+r.name).toLowerCase().includes(qq));
  const MAX=300;
  tbl.tBodies[0].innerHTML=list.slice(0,MAX).map(r=>`<tr><td class="mono">${esc(r.code)}</td><td>${esc(r.name)}</td><td class="ctr">${esc(r.unit)}</td><td class="num"><b>${cell(r.hq)}</b></td>`
   +r.br.map(v=>`<td class="num">${cell(v)}</td>`).join('')
   +`<td class="num">${r.way?qf(r.way):'<span class="dgw-no">–</span>'}</td><td class="num"><b>${qf(r.total)}</b></td><td class="num">${r.sent?qf(r.sent):'<span class="dgw-no">–</span>'}</td></tr>`).join('');
  const em=document.getElementById('dgWhereEmpty');
  if(em){const msg=!all?'ยังไม่มีสินค้าในทะเบียนของ HQ และสาขา':!list.length?'ไม่พบสินค้าที่ตรงกับคำค้น':list.length>MAX?'แสดง '+MAX+' จาก '+list.length+' รายการ — พิมพ์คำค้นเพื่อดูรายการที่ต้องการ':'';em.textContent=msg;em.style.display=msg?'':'none';}
 }
 const draw0=window.frRenderHqStock;
 window.frRenderHqStock=function(){const out=draw0.apply(this,arguments);try{paint();if(!cache&&!busy)load();}catch(e){}return out;};
 /* อัปเดตตามเวลา: ถึงรอบ 09 / 12 / 16 / 20 แล้วข้อมูลที่ถืออยู่เก่ากว่ารอบนั้น → อ่านใหม่ */
 setInterval(()=>{try{if(!isHQ()||busy||!cache)return;if(cache.ts<lastSlot())load();}catch(e){}},30000);
 window.DG_HQWHERE={load,rows,lastSlot,get cache(){return cache;}};
})();

/* ===== HQKIND v1 (รอบ 22 · เจ้าของงานสั่ง 2026-12-05: "แยกเป็นสองทางคือ สาขาของบริษัทเอง และแฟรนไชซีที่เป็นนิติบุคคลแยก หรือทำงานร่วมกัน …
   ถ้าสาขาของบริษัทคิดราคาทุน ส่งให้แฟรนไชซีอีกราคาหนึ่งต้องบวกกำไร") — ประเภทสาขา + ราคาส่งสินค้า =====
   · สาขาแต่ละแห่งมีประเภท: own = สาขาของบริษัท (ค่าเริ่มต้น) · fr = แฟรนไชซี (นิติบุคคลแยก: ชื่อนิติบุคคล · เลขผู้เสียภาษี · อัตราบวกกำไรเฉพาะสาขา)
   · อัตราบวกกำไรมาตรฐานของเครือ FR.org.frMarkup (ค่าเริ่มต้น 10% — เจ้าของงานยังไม่ได้กำหนดตัวเลข แก้ได้ที่หน้าทะเบียนสาขา)
   · จัดส่งใบเบิก: สาขาของบริษัท รับที่ทุนของ HQ (เหมือนเดิม) · แฟรนไชซี รับที่ทุน HQ × (1 + อัตราบวกกำไร) — ใบเบิกติดเฉพาะราคาที่สาขาต้องรับ
     ทุนของ HQ และส่วนต่างเก็บในข้อมูลของ HQ เอง (DB.dgHqShip) ซึ่งสาขาอ่านไม่ได้
   · สรุปมูลค่าสินค้าที่ส่งให้แต่ละสาขา (ทุน · ราคาที่คิด · ส่วนต่าง) ในแท็บใบขอเบิกของ HQ
   ยังไม่ทำ (รอผู้สอบบัญชี): ใบกำกับภาษี / ลูกหนี้ / ภาษีมูลค่าเพิ่ม ของการส่งให้แฟรนไชซี — ตอนนี้เป็นตัวเลขสรุปเท่านั้น ไม่ลงบัญชี
   ลบบล็อกนี้ = ทุกสาขารับที่ทุนของ HQ เหมือนเดิม */
(function(){
 if(typeof FR==='undefined'||typeof frRenderBranchMgr!=='function'||typeof frHqShip!=='function')return;
 const DEF=10,KIND={own:'สาขาของบริษัท',fr:'แฟรนไชซี (นิติบุคคลแยก)'};
 const kindOf=b=>b&&b.kind==='fr'?'fr':'own';
 const onHQ=()=>!!(window.DG_HQSTOCK&&DG_HQSTOCK.onHQ());
 /* รอบ 23: อัตราบวกกำไรเก็บในข้อมูลของ HQ เอง (DB.dgHqRate={chain,by:{รหัสสาขา:อัตรา}}) — สาขาอ่านไม่ได้ จึงย้อนคำนวณทุนของ HQ ไม่ได้ */
 const rate=()=>(onHQ()&&DB.dgHqRate)||{};
 const chainM=()=>{const v=rate().chain;return v==null||v===''?DEF:Math.max(0,n(v));};
 const own1=b=>{const v=(rate().by||{})[b.id];return v==null||v===''?'':Math.max(0,n(v));};
 const markupOf=b=>kindOf(b)!=='fr'?0:(own1(b)===''?chainM():own1(b));
 const setRate=(id,v)=>{if(!onHQ())return;const R=DB.dgHqRate=DB.dgHqRate||{by:{}};R.by=R.by||{};if(id==null)R.chain=v;else if(v==='')delete R.by[id];else R.by[id]=v;save();};
 /* ย้ายค่าที่เคยเก็บใน FR (รุ่นแรกของรอบ 22) เข้าข้อมูล HQ แล้วลบออกจาก FR */
 function moveRates(){if(!onHQ())return;let ch=false;const R=DB.dgHqRate=DB.dgHqRate||{by:{}};R.by=R.by||{};
  if(FR.org&&'frMarkup' in FR.org){if(R.chain==null)R.chain=FR.org.frMarkup;delete FR.org.frMarkup;ch=true;}
  (FR.branches||[]).forEach(b=>{if('markup' in b){if(b.markup!==''&&b.markup!=null&&R.by[b.id]==null)R.by[b.id]=b.markup;delete b.markup;ch=true;}});
  if(ch){save();frSave();}}
 setTimeout(moveRates,3500);
 /* ===== HQSELL v1 (รอบ 25 · เจ้าของงานสั่ง 2026-12-05 "ทำเลย": เอกสารขายให้แฟรนไชซี = ใบกำกับภาษี + ลูกหนี้) =====
    ส่งสินค้าให้แฟรนไชซี → ใบตัดสต็อก/ขายเชื่อของ HQ (เมนู 4.1 · เลขที่ HQ-SA…) ผ่านทางเดียวกับการขายปกติ (PKG_SALE.saveSale)
    จึงได้ ตัดสต็อก · ต้นทุนขาย · ใบกำกับภาษี · ลูกหนี้ ครบจากตรรกะเดิม · ลูกค้า = แฟรนไชซี (สร้างในทะเบียนลูกค้าของ HQ ให้อัตโนมัติ)
    เครดิต (วัน) ต่อสาขา เก็บใน DB.dgHqRate.days · ลิงก์ลูกค้า DB.dgHqRate.cust · สาขาของบริษัท: โอนภายในเหมือนเดิม ไม่ออกใบขาย */
 const DAYS=30;
 const daysOf=b=>{const v=(rate().days||{})[b.id];return v==null||v===''?DAYS:Math.max(0,Math.round(n(v)));};
 const setDays=(id,v)=>{if(!onHQ())return;const R=DB.dgHqRate=DB.dgHqRate||{by:{}};R.days=R.days||{};if(v==='')delete R.days[id];else R.days[id]=v;save();};
 function custOf(b){
  const R=DB.dgHqRate=DB.dgHqRate||{by:{}};R.cust=R.cust||{};
  let c=DB.cust.find(x=>x.id===R.cust[b.id]);
  const company=b.legal||b.name||b.code;
  if(!c){c={id:uid(),type:'company',company,name:b.manager||b.name||b.code,tel:b.tel||'',tel2:'',tax:b.tax||'',branch:'สำนักงานใหญ่',tier:'B',stars:3,
    addr:{no:b.addr||'',village:'',moo:'',soi:'',road:'',sub:'',dist:'',prov:'',zip:''},vehicles:[]};
   try{stampRec(c,null);}catch(e){}DB.cust.push(c);R.cust[b.id]=c.id;try{if(window.PKG_CODE_SETTINGS&&PKG_CODE_SETTINGS.give)PKG_CODE_SETTINGS.give('cust',c);}catch(e){}}   /* 2026-12-07 ก29: รหัสลูกค้าออกตอนสร้าง (js/35.js) */
  else{c.company=company;if(b.tax)c.tax=b.tax;}
  return c;
 }
 /* แก้ 2026-12-07 (ข้อ 1–2 ของรายการบั๊กแฟรนไชส์): sell() คืน {c} เมื่อมีใบขายของใบเบิกนี้ (ที่เพิ่งออก หรือที่ออกไว้แล้วและรายการตรงกัน)
    หรือ {why} = เหตุผลที่ออกไม่ได้ — ผู้เรียก (frHqShip ในบล็อก HQSTOCK) ไม่จัดส่งถ้าไม่มี c · ไม่แตะ r เอง · ราคา VAT เครดิต ทางบันทึก เหมือนเดิมทุกอย่าง */
 const noteOf=(b,r)=>'ส่งสินค้าให้แฟรนไชซี '+(b.code||'')+' ตามใบเบิก '+r.no;
 /* ใบขายของ HQ ที่ยังใช้อยู่ของใบเบิกนี้ (อ้างอิง = เลขใบเบิก · หมายเหตุที่ระบบเขียน · ลูกค้า = แฟรนไชซีรายนั้น) */
 function saleOf(r){
  const b=r&&frBranch(r.branchId);if(!b||!onHQ())return null;const cid=((rate().cust)||{})[b.id];if(!cid)return null;
  return ((window.PKG_STOCK_CUT&&PKG_STOCK_CUT.list())||[]).find(c=>c&&c.no&&!c.cancelled&&!c.superseded&&c.ref===r.no&&c.custId===cid&&c.note===noteOf(b,r))||null;
 }
 const sellBlock=r=>!(window.PKG_SALE&&PKG_SALE.saveSale&&PKG_SALE.on&&PKG_SALE.on())?'ยังไม่ได้เปิดใช้ระบบขายแบบใหม่':'';
 async function sell(r){
  if(!onHQ()||!r)return {why:'ไม่ได้อยู่บนข้อมูลของ HQ'};const b=frBranch(r.branchId);if(!b||kindOf(b)!=='fr')return {why:'สาขานี้ไม่ใช่แฟรนไชซี'};
  {const w=sellBlock(r);if(w)return {why:w};}
  const m=markupOf(b),items=[],bad=[];
  r.items.forEach(i=>{const q=n(i.apQty);if(q<=0)return;const s=DB.stock.find(x=>String(x.code||'').trim().toUpperCase()===String(i.code||'').trim().toUpperCase());
   if(!s||!(n(i.cost)>0)){bad.push(i.code);return;}
   items.push({stockId:s.id,code:s.code,name:s.name||i.name||'',qty:q,price:round2(n(i.cost)*(1+m/100)),type:'part',unit:s.unit||i.unit||'ชิ้น'});});
  if(bad.length)return {why:'สินค้า '+bad.join(', ')+' ไม่มีในทะเบียนสินค้าของ HQ หรือยังไม่มีทุนต่อหน่วย'};
  if(!items.length)return {why:'ยังไม่มีรายการสินค้า'};
  const old=saleOf(r);
  if(old){const key=L=>L.map(x=>String(x.code||'').trim().toUpperCase()+'|'+n(x.qty)+'|'+n(x.price)).sort().join(';');
   return key(old.items||[])===key(items)?{c:old}:{why:'ใบเบิกนี้มีเอกสารขาย '+old.no+' อยู่แล้วแต่รายการไม่ตรงกับที่จะจัดส่ง — ยกเลิกเอกสารขายนั้นก่อน'};}
  const R=rate(),hadRate=!!DB.dgHqRate,hadMap=!!R.cust,had=!!(R.cust&&R.cust[b.id]&&DB.cust.some(x=>x.id===R.cust[b.id]));
  const c0=custOf(b),days=daysOf(b),d=new Date(iso()+'T00:00:00');d.setDate(d.getDate()+days);
  const due=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const S={id:'',no:'',date:iso(),channel:'retail',custId:c0.id,vehIdx:-1,seller:DB.curEmp||'',tier:'B',items,disc:0,vat:typeof vatDefault==='function'?vatDefault():0,
   note:noteOf(b,r),remark:'',ref:r.no,quoteId:''};
  const c=await PKG_SALE.saveSale(S,'credit',null,{credit:{days,due}});
  if(!c||!c.no){
   /* ไม่ได้ออกใบขาย: ลูกค้าที่เพิ่งสร้างให้แฟรนไชซีรายนี้ไม่ค้างในทะเบียนลูกค้า */
   if(!had){DB.cust=DB.cust.filter(x=>x.id!==c0.id);
    if(!hadRate)delete DB.dgHqRate;else if(!hadMap)delete DB.dgHqRate.cust;else if(DB.dgHqRate.cust)delete DB.dgHqRate.cust[b.id];}
   return {why:''};}
  toast('ออกเอกสารขาย '+c.no+' ให้ '+(c0.company||b.name)+' แล้ว (ขายเชื่อ '+days+' วัน)');
  return {c};
 }

 /* ---------- ทะเบียนสาขา: ประเภท + ข้อมูลนิติบุคคล + อัตราบวกกำไร ---------- */
 function decorate(sel){
  const w=document.querySelector(sel);if(!w)return;const hd=w.querySelector('.panel>header');if(!hd||w.querySelector('.dgk-bar'))return;moveRates();const live=onHQ();
  const bar=document.createElement('div');bar.className='row dgk-bar';
  bar.innerHTML=`<label class="f"><span>อัตราบวกกำไรมาตรฐานเมื่อส่งสินค้าให้แฟรนไชซี (%)</span><input type="number" min="0" step="0.01" id="dgkChain" value="${chainM()}"></label>`
   +'<span class="hint">สาขาของบริษัท: รับสินค้าจาก HQ ที่ราคาทุน · แฟรนไชซี (นิติบุคคลแยก): ราคาทุนของ HQ บวกกำไรตามอัตรานี้ หรือตามอัตราเฉพาะของสาขานั้น · มีผลกับใบเบิกที่จัดส่งหลังจากแก้</span>';
  hd.after(bar);
  if(!live){bar.querySelector('input').disabled=true;bar.querySelector('input').value='';}
  bar.querySelector('input').onchange=e=>{setRate(null,Math.max(0,n(e.target.value)));frRenderBranchMgr(sel);};
  [...w.querySelectorAll('#frBrCards>.permbox')].forEach((card,i)=>{const b=FR.branches[i];if(!b)return;const k=kindOf(b);
   const nm=card.querySelector('.row b');if(nm){const tag=document.createElement('span');tag.className='tag dgk-tag dgk-'+k;tag.textContent=KIND[k];nm.after(tag);}
   const g=document.createElement('div');g.className='grid g4 dgk-grid';
   g.innerHTML=`<label class="f"><span>ประเภทสาขา</span><select data-k="kind"><option value="own"${k==='own'?' selected':''}>${KIND.own}</option><option value="fr"${k==='fr'?' selected':''}>${KIND.fr}</option></select></label>`
    +(k==='fr'?`<label class="f"><span>ชื่อนิติบุคคล</span><input data-k="legal" value="${esc(b.legal||'')}"></label>`
     +`<label class="f"><span>เลขประจำตัวผู้เสียภาษี</span><input data-k="tax" maxlength="13" value="${esc(b.tax||'')}"></label>`
     +`<label class="f"><span>อัตราบวกกำไรเฉพาะสาขา (%)</span><input type="number" min="0" step="0.01" data-k="markup" value="${live?own1(b):''}" placeholder="${live?'ใช้อัตรามาตรฐาน '+chainM()+'%':'ดูได้เมื่ออยู่บนข้อมูลของ HQ'}"${live?'':' disabled'}></label>`
     +`<label class="f"><span>เครดิต (วัน)</span><input type="number" min="0" step="1" data-k="days" value="${live?daysOf(b):''}"${live?'':' disabled'}></label>`
     :'<span class="hint dgk-own">รับสินค้าจาก HQ ที่ราคาทุน</span>');
   const first=card.querySelector('.grid.g4');if(first)first.after(g);
   g.addEventListener('change',e=>{const key=e.target.dataset.k;if(!key)return;
    if(key==='markup'){setRate(b.id,e.target.value===''?'':Math.max(0,n(e.target.value)));return;}
    if(key==='days'){setDays(b.id,e.target.value===''?'':Math.max(0,Math.round(n(e.target.value))));return;}
    frBrEdit(b.id,key,String(e.target.value).trim());
    if(key==='kind')frRenderBranchMgr(sel);});
  });
 }
 const r0=window.frRenderBranchMgr;
 window.frRenderBranchMgr=function(sel){const out=r0.apply(this,arguments);try{decorate(sel);}catch(e){}return out;};

 /* ---------- จัดส่ง: ราคาที่สาขารับ ----------
    แก้ 2026-12-07 (ข้อ 3 ของรายการบั๊กแฟรนไชส์): เดิมเป็นตัวครอบ frHqShip ชั้นนอก ที่เปลี่ยนทุนของ HQ ในใบเบิกเป็นราคาที่สาขารับ "หลัง" ใบเบิกถูกส่งขึ้น
    server ไปแล้วพร้อมทุนของ HQ — ตอนนี้เป็นฟังก์ชันที่ frHqShip (บล็อก HQSTOCK) เรียกก่อนบันทึก · การคำนวณเหมือนเดิมทุกตัว · ไม่บันทึกเอง */
 function price(r){
  if(!r||r.status!=='shipped'||r.kind)return null;
  const b=frBranch(r.branchId),k=kindOf(b),m=markupOf(b);
  const rec={branchId:r.branchId,kind:k,markup:m,date:iso(),items:[]};if(r.docNo)rec.saleNo=r.docNo;
  r.items.forEach(i=>{const q=n(i.apQty),c=n(i.cost);if(q<=0){if(k==='fr')delete i.cost;return;}   /* รอบ 27: บรรทัดที่ส่งไม่ได้ของแฟรนไชซี ไม่ทิ้งทุนของ HQ ไว้ในใบเบิก */
   const p=k==='fr'?round2(c*(1+m/100)):c;
   rec.items.push({code:i.code,qty:q,hqCost:c,price:p});if(k==='fr'&&c>0)i.cost=p;});
  r.kind=k;if(k==='fr')r.amount=round2(rec.items.reduce((a,x)=>a+x.qty*x.price,0));
  if(onHQ()){DB.dgHqShip=DB.dgHqShip||{};DB.dgHqShip[r.no]=rec;}
  return rec;
 }

 /* ---------- สรุปมูลค่าสินค้าที่ส่งให้สาขา (เฉพาะบนข้อมูลของ HQ) ---------- */
 function summary(){
  const by=new Map();
  Object.entries((onHQ()&&DB.dgHqShip)||{}).forEach(([no,rec])=>{if(!rec)return;const r=(FR.reqs||[]).find(x=>x.no===no);if(r&&r.status==='rejected')return;
   const o=by.get(rec.branchId)||{n:0,qty:0,cost:0,price:0};o.n++;
   (rec.items||[]).forEach(x=>{o.qty+=n(x.qty);o.cost+=n(x.qty)*n(x.hqCost);o.price+=n(x.qty)*n(x.price);});by.set(rec.branchId,o);});
  return (FR.branches||[]).map(b=>({b,k:kindOf(b),m:markupOf(b),...(by.get(b.id)||{n:0,qty:0,cost:0,price:0})}));
 }
 function paintSum(){
  const pane=document.getElementById('hq-req');if(!pane)return;let box=document.getElementById('dgkSum');
  if(!onHQ()){if(box)box.style.display='none';return;}
  if(!box){box=document.createElement('div');box.id='dgkSum';box.className='panel';pane.appendChild(box);}
  box.style.display='';const rows=summary(),T=rows.reduce((a,r)=>({cost:a.cost+r.cost,price:a.price+r.price}),{cost:0,price:0});
  box.innerHTML='<header><h2 class="mht">มูลค่าสินค้าที่ส่งให้แต่ละสาขา</h2><span class="tag">นับจากใบเบิกที่จัดส่งแล้ว</span></header>'
   +'<div class="row dgk-note"><span class="hint">สาขาของบริษัท = ราคาทุน (โอนภายใน) · แฟรนไชซี = ทุนบวกกำไร · ออกเป็นใบขายเชื่อของ HQ (เมนู 4.1)</span></div>'
   +'<div class="scroll"><table class="tbl"><thead><tr><th style="width:5rem">สาขา</th><th>ชื่อสาขา</th><th style="width:11rem">ประเภท</th><th class="num" style="width:5rem">บวกกำไร</th><th class="num" style="width:4.5rem">ใบเบิก</th><th class="num" style="width:5.5rem">จำนวน</th><th class="num" style="width:7.5rem">มูลค่าทุน HQ</th><th class="num" style="width:7.5rem">มูลค่าที่คิดกับสาขา</th><th class="num" style="width:6.5rem">ส่วนต่าง</th></tr></thead><tbody>'
   +rows.map(r=>`<tr><td class="mono">${esc(r.b.code)}</td><td>${esc(r.b.name)}</td><td><span class="tag dgk-tag dgk-${r.k}">${KIND[r.k]}</span></td><td class="num">${r.k==='fr'?qf(r.m)+'%':'–'}</td>`
    +`<td class="num">${r.n||'–'}</td><td class="num">${r.qty?qf(r.qty):'–'}</td><td class="num">${money(r.cost)}</td><td class="num">${money(r.price)}</td><td class="num"><b>${money(r.price-r.cost)}</b></td></tr>`).join('')
   +`<tr style="background:#f3f4f6"><td colspan="6"><b>รวมทั้งเครือ</b></td><td class="num"><b>${money(T.cost)}</b></td><td class="num"><b>${money(T.price)}</b></td><td class="num"><b>${money(T.price-T.cost)}</b></td></tr></tbody></table></div>`;
 }
 const q0=window.frRenderHqReqs;
 if(typeof q0==='function')window.frRenderHqReqs=function(){const out=q0.apply(this,arguments);try{paintSum();}catch(e){}return out;};
 /* SELLCANCEL รอบ 27: ยกเลิกใบขายที่มาจากใบเบิก — สาขารับของแล้ว = ยกเลิกไม่ได้ (สต็อกจะซ้ำสองที่) · ยังไม่รับ = ใบเบิกกลับเป็น "รออนุมัติ" */
 if(window.PKG_SALE&&PKG_SALE.canCancel&&PKG_SALE.onCancel&&!PKG_SALE._dgHq){PKG_SALE._dgHq=1;
  const reqOf=c=>c&&c.no?(FR.reqs||[]).find(x=>x&&x.docNo===c.no):null;
  const cc0=PKG_SALE.canCancel,oc0=PKG_SALE.onCancel;
  PKG_SALE.canCancel=function(c){const r=reqOf(c);
   if(r&&r.status==='received'){toast('ใบตัดสต็อก '+c.no+' มาจากใบเบิก '+r.no+' ที่สาขารับสินค้าเข้าสต๊อกแล้ว — ยกเลิกไม่ได้ (ใช้ใบลดหนี้ / รับคืนสินค้าแทน)');return false;}
   return cc0.apply(this,arguments);};
  PKG_SALE.onCancel=function(c){const out=oc0.apply(this,arguments);
   try{const r=reqOf(c);if(r&&r.status==='shipped'){r.status='pending';['costed','hqCut','docNo','kind','amount'].forEach(k=>{delete r[k];});(r.items||[]).forEach(i=>{delete i.cost;});
     (r.log=r.log||[]).push({d:iso(),t:'HQ ยกเลิกเอกสารขาย '+c.no+' — ใบเบิกกลับเป็นรออนุมัติ',by:(frAcc()||{}).name||'HQ'});
     if(onHQ()&&DB.dgHqShip)delete DB.dgHqShip[r.no];frSave();try{frRenderHqReqs();}catch(e){}}}catch(e){}
   return out;};}
 /* SELLREVISE 2026-12-08 (บั๊กที่ผู้ตรวจเจอ, S655): ใบขายที่มาจากใบเบิกทำ "ฉบับแก้ไข" ได้ → ใบเบิก (docNo · ราคาที่สาขารับ · DB.dgHqShip)
    ยังชี้ใบเดิมที่ถูกปิด เอกสารขายกับการจัดส่งไม่ตรงกัน และ SELLCANCEL ข้างบนหาใบเบิกของฉบับแก้ไขไม่เจอ (ยกเลิกหลังสาขารับของได้)
    ทำตามการยกเลิก: สาขารับของแล้ว = ทำฉบับแก้ไขไม่ได้ (ใช้ใบลดหนี้ / รับคืนสินค้า) · จัดส่งแล้วแต่ยังไม่รับ = ทางแก้คือยกเลิกเอกสาร
    (ใบเบิกกลับเป็นรออนุมัติ) แล้วจัดส่งใหม่ — ไม่แก้ใบเบิกตามฉบับแก้ไข · ไม่แตะ VAT ราคา การบันทึกบัญชี เลขที่เอกสาร
    revisePlan ปฏิเสธพร้อมเหตุผล (หน้าต่างใบตัดสต็อกแสดงเหตุผลแทนปุ่ม "ทำฉบับแก้ไข" — ทางเดียวกับงานจากใบเสนอราคา) · revise ปฏิเสธซ้ำ */
 if(window.PKG_SALE&&PKG_SALE.revisePlan&&PKG_SALE.revise&&!PKG_SALE._dgHqRev){PKG_SALE._dgHqRev=1;
  const cutOf=x=>typeof x==='string'?((window.PKG_STOCK_CUT&&PKG_STOCK_CUT.list())||[]).find(c=>c&&(c.id===x||c.no===x)):x;
  const why=x=>{try{const c=cutOf(x),r=c&&c.no?(FR.reqs||[]).find(q=>q&&q.docNo===c.no):null;if(!r)return '';
    if(r.status==='received')return 'ใบตัดสต็อก '+c.no+' มาจากใบเบิก '+r.no+' ที่สาขารับสินค้าเข้าสต๊อกแล้ว — ทำฉบับแก้ไขไม่ได้ (ใช้ใบลดหนี้ / รับคืนสินค้าแทน)';
    if(r.status==='shipped')return 'ใบตัดสต็อก '+c.no+' มาจากใบเบิก '+r.no+' ที่จัดส่งแล้ว — ทำฉบับแก้ไขไม่ได้ (ยกเลิกเอกสารนี้ ใบเบิกจะกลับเป็นรออนุมัติ แล้วจัดส่งใหม่)';
    return '';}catch(e){return '';}};
  const rp0=PKG_SALE.revisePlan,rv0=PKG_SALE.revise;
  PKG_SALE.revisePlan=function(x){const w=why(x);if(w)return {ok:false,error:w,moves:[]};return rp0.apply(this,arguments);};
  PKG_SALE.revise=function(x){const w=why(x);if(w){toast(w);return false;}return rv0.apply(this,arguments);};}
 window.DG_HQKIND={kindOf,markupOf,chainM,summary,sell,sellBlock,saleOf,price,daysOf,custOf};
})();

/* ===== DISTREP v1 (รอบ 28 · เจ้าของงานสั่ง 2026-12-05: "เพิ่มรายงาน ชื่อ สถานะการกระจายสินค้า … แสดงผลแบบเดียวกับรายงานเอกสารระบบขาย
   แต่แก้ไขชื่อคอลัมน์ให้ถูกต้องตามระบบของการกระจายสินค้าไปสาขาและคลัง เพื่อตรวจสอบว่าตอนนี้เอกสารไปถึงไหนแล้ว …
   วางแท็บต่อจากแท็บ โอนสินค้าระหว่างสาขา ทำเฉพาะใน HQ") =====
   เมนู 07 › แท็บ "สถานะการกระจายสินค้า" — เห็นเฉพาะบัญชี HQ ขณะอยู่บนข้อมูลของ HQ
   1 แถว = 1 ใบขอเบิกของสาขา (FR.reqs) ไล่ตามลำดับงาน: ขอเบิก → HQ จัดส่ง → ใบตัดสต็อก HQ → ใบกำกับภาษี → สาขารับเข้าสต๊อก → การชำระเงิน
     มีแล้ว = วันที่ / เลขที่เอกสาร (กดเปิด) · ยังไม่มีและต้องทำ = ป้ายสีเหลือง · ไม่ต้องใช้กับใบนั้น = "–"
     สาขาของบริษัท = โอนภายใน (ไม่มีใบขาย / ใบกำกับ / การชำระเงิน) · แฟรนไชซี = ใบขายเชื่อของ HQ (รอบ 25)
   ใช้ตารางรายงานกลาง DG_DOCLIST (ช่วงเวลา · ตัวกรอง · ค้นหา · แบ่งหน้า) · อ่านอย่างเดียว · ลบบล็อกนี้ (+ CSS) = แท็บหาย ข้อมูลไม่กระทบ */
(function(){
 const L=window.DG_DOCLIST;if(!L||typeof FR==='undefined'||typeof DB==='undefined')return;const E=L.E;
 const onHQ=()=>{try{return !!(window.DG_HQSTOCK&&DG_HQSTOCK.onHQ());}catch(e){return false;}};
 const N=v=>+v||0,D=d=>d?(typeof thDate==='function'?thDate(d):d):'';
 const NA='<span class="dgr-na">–</span>',chip=t=>`<span class="dgr-wait">${E(t)}</span>`;
 const link=(no,o)=>`<a href="#" class="dgr-link" data-open="1" ${Object.keys(o).map(k=>`data-${k}="${E(o[k])}"`).join(' ')}>${E(no)}</a>`;
 const ST={pending:['รอ HQ อนุมัติ','st-orange'],shipped:['จัดส่งแล้ว · รอสาขารับ','st-blue'],received:['สาขารับแล้ว','st-green'],rejected:['ปฏิเสธคำขอ','st-red']};
 const KIND={own:'สาขาของบริษัท',fr:'แฟรนไชซี'};
 function rows(){
  if(!onHQ())return [];
  const S=window.PKG_SALE,ship=DB.dgHqShip||{},cuts=(window.PKG_STOCK_CUT&&PKG_STOCK_CUT.list())||[];
  return (FR.reqs||[]).filter(r=>r&&r.no).map(r=>{
   const b=(typeof frBranch==='function'&&frBranch(r.branchId))||{},rec=ship[r.no]||null;
   const k=r.kind||(rec&&rec.kind)||(window.DG_HQKIND?DG_HQKIND.kindOf(b):'own');
   const lg=re=>{const x=(r.log||[]).filter(l=>l&&re.test(l.t||'')).pop();return x?x.d:'';};
   const sent=r.status==='shipped'||r.status==='received';
   const o={r,b,k,date:String(r.date||'').slice(0,10),st:r.status,sent,
    shipD:sent?(lg(/จัดส่ง/)||(rec&&rec.date)||''):'',recvD:r.status==='received'?lg(/รับของ/):'',
    qReq:(r.items||[]).reduce((a,i)=>a+N(i.qty),0),qAp:(r.items||[]).reduce((a,i)=>a+N(i.apQty),0),
    c:r.docNo?cuts.find(x=>x.no===r.docNo)||null:null,stat:null,tax:null,led:null,val:null};
   if(o.c){try{o.stat=S.stat(o.c);o.led=S.led(o.c);o.tax=S.taxOf(o.c)||null;}catch(e){}}
   o.val=o.stat?N(o.stat.total):rec?(rec.items||[]).reduce((a,x)=>a+N(x.qty)*N(x.price),0):null;
   o.text=[r.no,b.code,b.name,b.legal,KIND[k],r.docNo,(ST[r.status]||[''])[0],(r.items||[]).map(i=>i.code+' '+i.name).join(' ')].join(' ');
   return o;
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.r.no).localeCompare(String(a.r.no)));
 }
 const COLS=[
  {h:'วันที่ขอเบิก',cls:'mono',cell:o=>E(D(o.date))},
  {h:'สาขา / คลังปลายทาง',cell:o=>`<b>${E(o.b.code||'')}</b> ${E(o.b.name||'')}<div class="hint">${E(KIND[o.k])}</div>`},
  {h:'ใบขอเบิก',cls:'mono',cell:o=>link(o.r.no,{kind:'req'})},
  {h:'HQ จัดส่ง',cell:o=>o.st==='rejected'?NA:o.sent?E(D(o.shipD)||'จัดส่งแล้ว'):chip('รอ HQ จัดส่ง')},
  {h:'ใบตัดสต็อก HQ',cls:'mono',cell:o=>o.st==='rejected'?NA:o.k!=='fr'?'<span class="dgr-na">โอนภายใน</span>':o.c?link(o.c.no,{kind:'cut',id:o.c.id}):o.sent?NA:chip('รอสร้างเอกสาร')},
  {h:'ใบกำกับภาษี',cls:'mono',cell:o=>!o.c||o.c.cancelled||!(N(o.c.vat)>0)?NA:o.tax&&o.tax.no&&o.led?link(o.tax.no,{kind:'tax',id:o.led.id,no:o.tax.no}):chip('รอสร้างเอกสาร')},
  {h:'สาขารับเข้าสต๊อก',cell:o=>o.st==='received'?E(D(o.recvD)||'รับแล้ว'):o.st==='shipped'?chip('รอสาขารับของ'):NA},
  {h:'จำนวน (ส่ง / ขอ)',cls:'num',cell:o=>(o.sent?E(typeof qf==='function'?qf(o.qAp):o.qAp):'–')+' / '+E(typeof qf==='function'?qf(o.qReq):o.qReq)},
  {h:'มูลค่า',cls:'num',cell:o=>o.val==null?NA:E(typeof money==='function'?money(o.val):o.val)},
  {h:'การชำระเงิน',cell:o=>!o.c||!o.stat||o.c.cancelled?NA:o.stat.k==='paid'?'<span class="stbtn st-green">ชำระแล้ว</span>':'<span class="stbtn st-orange">ค้างชำระ</span>'},
  {h:'สถานะ',cell:o=>{const s=ST[o.st]||[o.st||'–','st-grey'];return `<span class="stbtn ${s[1]}">${E(s[0])}</span>`;}}];
 const OPEN={
  req:()=>{go('hq');if(typeof frHqGo==='function')frHqGo('req');},
  cut:d=>{go('receipt');if(typeof rOvGo==='function')rOvGo('retail');if(typeof pkgOpenCut==='function')pkgOpenCut(d.id);},
  tax:d=>{go('receipt');if(typeof rOvGo==='function')rOvGo('tax');if(window.PKG_TAX_WINDOW&&PKG_TAX_WINDOW.show)PKG_TAX_WINDOW.show(d.id,d.no);}};

 const view=()=>document.getElementById('v-stock');
 function exit(){const v=view();if(!v)return;v.classList.remove('dg-dist-on');const b=v.querySelector(':scope>.dgtabs .dg-dist-tab');if(b)b.classList.remove('on');}
 function setup(){
  const v=view();if(!v)return;
  const bar=[...v.children].find(e=>e.classList.contains('dgtabs')&&!e.classList.contains('l2')&&getComputedStyle(e).display!=='none');
  if(!bar)return;
  let pane=v.querySelector(':scope>.dg-dist');
  if(!pane){pane=document.createElement('div');pane.className='panel dg-dist dg-rep';v.append(pane);
   pane._dg=L.mount(pane,{title:'สถานะการกระจายสินค้า',hint:'ใบขอเบิกของทุกสาขา — ตอนนี้เอกสารไปถึงขั้นไหนแล้ว · กดเลขที่เอกสารเพื่อเปิดดู',
    qph:'ค้นหา เลขที่ใบขอเบิก / สาขา / เลขที่ใบตัดสต็อก / รหัสหรือชื่อสินค้า',
    filter:{label:'สถานะ',all:'ทุกสถานะ',options:()=>Object.keys(ST).map(k=>[k,ST[k][0]]),test:(o,f)=>o.st===f},
    rows,cols:COLS,open:d=>{const f=OPEN[d.kind];if(!f)return;exit();f(d);}});}
  bar.classList.add('dg-dist-bar');const on=onHQ();
  const add=()=>{const cur=bar.querySelector('.dg-dist-tab');
   if(!onHQ()){if(cur)cur.remove();exit();return;}
   if(cur)return;
   const after=[...bar.children].find(x=>/โอนสินค้าระหว่างสาขา/.test(x.textContent||''));
   const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.className='dg-dist-tab'+(v.classList.contains('dg-dist-on')?' on':'');
   b.textContent='สถานะการกระจายสินค้า';
   if(after)after.after(b);else bar.append(b);};
  add();if(!on)return;
  if(!bar.dataset.dgDistObs){bar.dataset.dgDistObs='1';new MutationObserver(add).observe(bar,{childList:true});}
  if(!bar.dataset.dgDist){bar.dataset.dgDist='1';
   bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.classList.contains('dg-dist-tab')){e.stopPropagation();v.classList.remove('dg-hist-on');const h=bar.querySelector('.dg-hist-tab');if(h)h.classList.remove('on');
     v.classList.add('dg-dist-on');b.classList.add('on');if(pane._dg)pane._dg.draw();window.scrollTo(0,0);}
    else exit();},true);}
 }
 const run=()=>{try{setup();}catch(e){console.warn('dg-dist',e);}};
 [600,2500,5000].forEach(t=>setTimeout(run,t));
 document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#pkg-app [data-v]')){exit();setTimeout(run,350);}},true);
 ['go','stkGo','rOvGo'].forEach(nm=>{const o=window[nm];if(typeof o!=='function'||o._dgDist)return;
  const w=function(){exit();const r=o.apply(this,arguments);setTimeout(run,400);return r;};w._dgDist=1;if(o._dgHist)w._dgHist=1;window[nm]=w;});
 window.DG_DISTREP={rows,setup:run,exit};
})();

/* ===== BARCODE v1 (รอบ 31 · เจ้าของงานสั่ง 2026-12-05: "ตอนนี้ระบบใช้บาร์โค้ดสำหรับยิงสินค้าได้หรือไม่ ถ้าไม่ได้ให้เพิ่มเข้าไปด้วย
   เพื่อเมนูรายการสินค้าคงคลังจะได้รับเข้าได้เร็วขึ้นหรือตรวจสอบ และให้ใบเสนอราคายิงบาร์โค้ดสินค้าได้ทันที"
   เจ้าของงานเลือก: เพิ่มช่องบาร์โค้ด · ยิงซ้ำ = จำนวน +1 · เครื่องยิง USB / Bluetooth · พิมพ์สติกเกอร์บาร์โค้ดด้วย) =====
   1) ฟอร์มสินค้า: ช่อง "บาร์โค้ด" (เก็บใน DB.stock[].barcode · ห้ามซ้ำกับบาร์โค้ด / รหัสของสินค้าอื่น)
   2) DG_BARCODE.find(ค่า) → สินค้าที่ บาร์โค้ด / รหัสสินค้าของอู่ / OEM ตรงทั้งค่า (ต้องตรงรายการเดียว) — บล็อก 91 ใช้ตอนกด Enter ในช่องเพิ่มรายการ
      ของใบเสนอราคา · ใบตัดสต็อกขาย · ใบรับสินค้า (ยิงซ้ำ = +1 อยู่ในบล็อก 91 ท่อน BARCODE v1)
   3) เมนู 07 ช่องค้นหา: ยิงบาร์โค้ดแล้ว Enter = ตารางเหลือสินค้านั้น · ข้อความในช่องถูกเลือกไว้ ยิงตัวถัดไปทับได้เลย
   4) ปุ่ม "พิมพ์สติกเกอร์บาร์โค้ด" ในฟอร์มสินค้า (Code 128 · ใช้ค่าช่องบาร์โค้ด ถ้าว่างใช้รหัสสินค้าของอู่)
   เครื่องยิงทำงานแบบคีย์บอร์ด (พิมพ์ค่าแล้วกด Enter) · ไม่แตะไฟล์ legacy / server · ลบบล็อกนี้ (+ CSS + ท่อน BARCODE ในบล็อก 91) = กลับเป็นเดิม ค่า barcode ที่เก็บไว้ไม่ถูกใช้ */
(function(){
 if(typeof DB==='undefined')return;
 const $id=id=>document.getElementById(id),low=v=>String(v==null?'':v).trim().toLowerCase();
 const E=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const say=m=>{try{if(typeof toast==='function')toast(m);}catch(e){}};

 /* ---------- 2) หาสินค้าจากค่าที่ยิง ---------- */
 function find(q){
  q=low(q);if(!q)return null;const all=DB.stock||[];
  for(const by of ['barcode','code','oem']){const m=all.filter(s=>low(s[by])===q);if(m.length===1)return {s:m[0],by};if(m.length>1)return null;}
  return null;
 }

 /* ---------- 1) ช่องบาร์โค้ดในฟอร์มสินค้า ---------- */
 function field(){
  const oem=$id('fOem');if(!oem||$id('dgBarcode'))return;
  const grid=oem.closest('.grid');if(!grid)return;
  grid.classList.remove('g2');grid.classList.add('g3');
  const lb=document.createElement('label');lb.className='f dg-bcf';lb.style.marginBottom='0';
  lb.innerHTML='<span>บาร์โค้ด</span><input type="text" id="dgBarcode" class="mono" autocomplete="off" placeholder="ยิงบาร์โค้ดบนกล่องสินค้า หรือกรอกเลขเอง">';
  grid.append(lb);
  const tools=$id('mStockTools');
  if(tools&&!$id('dgBcPrintBtn')){const b=document.createElement('button');b.type='button';b.id='dgBcPrintBtn';b.className='btn sm gh';b.textContent='พิมพ์สติกเกอร์บาร์โค้ด';
   b.onclick=()=>{const it=(typeof editStockId!=='undefined'&&editStockId)?(DB.stock||[]).find(x=>x.id===editStockId):null;if(it)openPrint(it);};
   const del=tools.querySelector('.sc-del');if(del)del.before(b);else tools.append(b);}
 }
 function wrap(){
  const oOpen=window.openStock;
  if(typeof oOpen==='function'&&!oOpen._dgBc){const w=function(id){field();const r=oOpen.apply(this,arguments);
    try{const inp=$id('dgBarcode');if(inp){const it=id?(DB.stock||[]).find(x=>x.id===id):null;inp.value=(it&&it.barcode)||'';inp.disabled=!(typeof can==='function'&&can('stock.edit'));}}catch(e){}
    return r;};w._dgBc=1;window.openStock=w;}
  const oSave=window.saveStock;
  if(typeof oSave==='function'&&!oSave._dgBc){const w=function(){
    const inp=$id('dgBarcode');if(!inp)return oSave.apply(this,arguments);
    const bc=inp.value.trim(),id=(typeof editStockId!=='undefined'&&editStockId)||null;
    if(bc){const hit=(DB.stock||[]).find(x=>x.id!==id&&(low(x.barcode)===low(bc)||low(x.code)===low(bc)));
     if(hit)return say('บาร์โค้ดนี้ใช้กับสินค้า '+hit.code+' — '+hit.name+' อยู่แล้ว');}
    /* saveStock ประกอบระเบียนใหม่ทุกครั้ง: ใส่ barcode ลงระเบียนตอนที่ระบบประทับชื่อผู้บันทึก (ก่อนเก็บและก่อน save ครั้งเดียวของระบบ) */
    const oStamp=window.stampRec;
    if(typeof oStamp==='function')window.stampRec=function(rec,old){if(rec){if(bc)rec.barcode=bc;else if(old&&old.barcode)rec.barcode='';   /* ล้างค่า = เก็บค่าว่าง (ระบบคัดลอกช่องที่ระเบียนใหม่ไม่มีมาจากระเบียนเดิม) */
     }return oStamp.apply(this,arguments);};
    try{return oSave.apply(this,arguments);}finally{if(typeof oStamp==='function')window.stampRec=oStamp;}
   };w._dgBc=1;window.saveStock=w;}
 }

 /* ---------- 3) เมนู 07: ยิงบาร์โค้ดในช่องค้นหา ---------- */
 document.addEventListener('keydown',e=>{
  const i=e.target;if(e.key!=='Enter'||!i||i.id!=='stockSearchBottom')return;
  const r=find(i.value);if(!r)return;
  if(low(i.value)!==low(r.s.code)){i.value=r.s.code;i.dispatchEvent(new Event('input',{bubbles:true}));if(typeof renderStock==='function')renderStock();}
  say('พบ '+r.s.code+' — '+r.s.name+' · คงเหลือ '+(typeof qf==='function'?qf(r.s.qty):r.s.qty)+' '+(r.s.unit||''));
  setTimeout(()=>{try{i.focus();i.select();}catch(x){}},80);
 },true);

 /* ---------- 4) สติกเกอร์บาร์โค้ด (Code 128 ชุด B) ---------- */
 const C128=('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 '
  +'221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 '
  +'231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 '
  +'314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 '
  +'111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 '
  +'114131 311141 411131 211412 211214 211232 2331112').split(' ');
 const printable=v=>!!v&&[...v].every(c=>{const n=c.charCodeAt(0);return n>=32&&n<=126;});
 /* คืน SVG ของบาร์โค้ด (กว้างเต็มกล่อง) · ค่าที่มีอักษรนอก ASCII (เช่น ภาษาไทย) ทำบาร์โค้ดไม่ได้ → null */
 function svg(v){
  if(!printable(v))return null;
  const codes=[104];[...v].forEach(c=>codes.push(c.charCodeAt(0)-32));
  codes.push(codes.reduce((a,c,i)=>a+(i?c*i:c),0)%103);codes.push(106);
  let x=10,bars='';
  codes.forEach(c=>{[...C128[c]].forEach((w,i)=>{w=+w;if(i%2===0)bars+='<rect x="'+x+'" y="0" width="'+w+'" height="40"/>';x+=w;});});
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(x+10)+' 40" preserveAspectRatio="none" shape-rendering="crispEdges">'+bars+'</svg>';
 }
 const SIZES=[['50x30','50 × 30 มม. (ม้วน)',50,30],['40x30','40 × 30 มม. (ม้วน)',40,30],['40x25','40 × 25 มม. (ม้วน)',40,25],['60x40','60 × 40 มม. (ม้วน)',60,40],['a4','กระดาษ A4 · 3 คอลัมน์ × 8 แถว (24 ดวงต่อแผ่น)',0,0]];
 function openPrint(it){
  const val=String(it.barcode||it.code||'').trim();
  if(!printable(val))return say('ทำบาร์โค้ดจาก "'+val+'" ไม่ได้ — ใช้ได้เฉพาะตัวเลข อักษรอังกฤษ และเครื่องหมาย · กรอกช่องบาร์โค้ดของสินค้านี้ก่อน');
  closePrint();
  const ov=document.createElement('div');ov.className='dg-bcov';ov.id='dgBcDlg';
  let last='50x30';try{last=localStorage.getItem('dgBcSize')||last;}catch(e){}
  ov.innerHTML='<div class="dg-bcdlg" role="dialog" aria-label="พิมพ์สติกเกอร์บาร์โค้ด"><h3>พิมพ์สติกเกอร์บาร์โค้ด</h3>'
   +'<div class="dg-bcprev"><b>'+E(it.name)+'</b>'+svg(val)+'<span class="mono">'+E(val)+'</span><small>'+E(it.code)+'</small></div>'
   +'<label class="f"><span>ขนาดสติกเกอร์</span><select id="dgBcSize">'+SIZES.map(s=>'<option value="'+s[0]+'"'+(s[0]===last?' selected':'')+'>'+s[1]+'</option>').join('')+'</select></label>'
   +'<label class="f"><span>จำนวนดวง</span><input type="number" id="dgBcQty" min="1" max="500" step="1" value="1"></label>'
   +'<p class="hint">'+(it.barcode?'ใช้ค่าจากช่องบาร์โค้ดของสินค้า':'สินค้านี้ยังไม่ได้กรอกช่องบาร์โค้ด — ใช้รหัสสินค้าของอู่แทน')+' · ตั้งขนาดกระดาษของเครื่องพิมพ์ให้ตรงกับขนาดสติกเกอร์ และเลือกสเกล 100%</p>'
   +'<div class="dg-bcbtn"><button type="button" class="btn gh" data-x="1">ปิด</button><button type="button" class="btn" data-p="1">พิมพ์</button></div></div>';
  ov.addEventListener('click',e=>{
   if(e.target===ov||e.target.closest('[data-x]'))return closePrint();
   if(e.target.closest('[data-p]')){const size=$id('dgBcSize').value,n=Math.max(1,Math.min(500,Math.round(+$id('dgBcQty').value||1)));
    try{localStorage.setItem('dgBcSize',size);}catch(x){}
    print(it,val,size,n);}
  });
  ov.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();closePrint();}});
  document.body.append(ov);setTimeout(()=>{const q=$id('dgBcQty');if(q){q.focus();q.select();}},40);
 }
 function closePrint(){const o=$id('dgBcDlg');if(o)o.remove();}
 function print(it,val,size,n){
  const s=SIZES.find(x=>x[0]===size)||SIZES[0],a4=s[0]==='a4',w=a4?64:s[2],h=a4?34:s[3];
  const one='<div class="lb"><b>'+E(it.name)+'</b>'+svg(val)+'<span>'+E(val)+'</span>'+(low(val)!==low(it.code)?'<small>'+E(it.code)+'</small>':'')+'</div>';
  const css='*{box-sizing:border-box;margin:0;padding:0}body{font-family:Sarabun,Tahoma,sans-serif;color:#000}'
   +'.lb{width:'+w+'mm;height:'+h+'mm;padding:1.5mm 2mm;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;text-align:center}'
   +'.lb b{font-size:'+(h<30?6.5:7.5)+'pt;line-height:1.15;max-height:2.3em;overflow:hidden;width:100%;font-weight:600}'
   +'.lb svg{width:100%;flex:1 1 auto;min-height:0;margin:.6mm 0}.lb span{font:'+(h<30?7:8)+'pt/1.1 monospace;letter-spacing:.3pt}.lb small{font-size:5.5pt;line-height:1.1}'
   +(a4?'@page{size:A4;margin:12.5mm 9mm}.sheet{display:grid;grid-template-columns:repeat(3,64mm)}.lb{break-inside:avoid}'
       :'@page{size:'+w+'mm '+h+'mm;margin:0}.lb{break-after:page}');
  let fr=$id('dgBcFrame');if(fr)fr.remove();
  fr=document.createElement('iframe');fr.id='dgBcFrame';fr.setAttribute('aria-hidden','true');fr.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.append(fr);
  const d=fr.contentDocument;d.open();
  d.write('<!doctype html><html lang="th"><head><meta charset="utf-8"><title>สติกเกอร์บาร์โค้ด '+E(it.code)+'</title><style>'+css+'</style></head><body><div class="sheet">'+one.repeat(n)+'</div></body></html>');
  d.close();
  setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print();}catch(e){say('เปิดหน้าต่างพิมพ์ไม่ได้');}},150);
 }

 const run=()=>{try{field();wrap();}catch(e){console.warn('dg-barcode',e);}};
 run();[600,2500].forEach(t=>setTimeout(run,t));
 window.DG_BARCODE={find,svg,print:openPrint,setup:run};
})();

/* ===== COSTLOT v1 (รอบ 30 · เจ้าของงานสั่ง 2026-12-05: "แก้แบบ ก") — แก้ทุนในฟอร์มสินค้าแล้วล็อตยอดยกมาใช้ทุนเดียวกัน =====
   ก่อนแก้: สินค้าที่ยังไม่มีเอกสารรับ / ตัด ระบบยอมให้แก้ "ราคาซื้อ (ต้นทุน)" ในฟอร์มสินค้า แต่ล็อตยอดยกมา (FIFO) ยังเป็นทุนเดิม
            — ของชิ้นถัดไปที่ออกจึงตัดที่ทุนเดิม และทุนในทะเบียนกลับเป็นค่าเดิม (เจอตอน HQ เพิ่มสินค้าไม่มีทุน ใส่ทุนทีหลัง แล้วจัดส่งให้สาขา:
            HQ ตัดออกที่ทุน 0 แต่สาขารับเข้าที่ทุนที่ใส่)
   หลังแก้: บันทึกฟอร์มสินค้าแล้วทุนเปลี่ยน → ล็อตยอดยกมา (src 'open') ของสินค้านั้นใช้ทุนใหม่
   ทำเฉพาะสินค้าที่ยังไม่มีการตัด FIFO (เงื่อนไขเดียวกับที่ระบบยอมให้แก้ทุนในฟอร์ม) · ไม่แตะล็อตจากใบรับสินค้า จำนวน หรือเอกสารใด
   ลบบล็อกนี้ = กลับเป็นแบบเดิม */
(function(){
 const num=v=>Number(v)||0;
 function wrap(){
  const o=window.saveStock;if(typeof o!=='function'||o._dgCostLot)return;
  const w=function(){
   let id=null,was=null;
   try{id=(typeof editStockId!=='undefined'&&editStockId)||null;const it=id?(DB.stock||[]).find(x=>x.id===id):null;was=it?num(it.cost):null;}catch(e){}
   const r=o.apply(this,arguments);
   try{
    if(id&&was!==null){
     const it=(DB.stock||[]).find(x=>x.id===id),F=DB.fifo;
     if(it&&num(it.cost)!==was&&F&&Array.isArray(F.lots)&&!(F.allocs||[]).some(a=>a.stockId===id)){
      const lots=F.lots.filter(l=>l.stockId===id&&l.src==='open'&&num(l.cost)!==num(it.cost));
      if(lots.length){lots.forEach(l=>{l.cost=num(it.cost);});if(typeof save==='function')save();}
     }
    }
   }catch(e){console.warn('dg-costlot',e);}
   return r;
  };
  w._dgCostLot=1;window.saveStock=w;
 }
 const run=()=>{try{wrap();}catch(e){console.warn('dg-costlot',e);}};
 run();[700,2600].forEach(t=>setTimeout(run,t));
})();

/* ===================================================================================================
     PXLIB v1 — P2 ห้องข้อมูลเทคนิค › ProX Data: เอกสารและคลิปจาก DriveGo · 2026-12-06 รอบ 30
     เจ้าของงานสั่ง: "ทำเลย ให้รองรับทั้งแบบเอกสารและคลิป" (ช่องทางนำเข้าข้อมูลจากเจ้าของระบบของห้องข้อมูลเทคนิค)
     ต้นทาง: ตารางกลาง px_library บนเซิร์ฟเวอร์ (server/db/migrations/0014 · server/lib/px-library.ts)
            ทีมงาน DriveGo เพิ่มที่หน้า /ops › ห้องข้อมูลเทคนิค (ฟอร์ม + แนบไฟล์ไม่เกิน 25 MB หรือใส่ลิงก์ · นำเข้าลิงก์จาก CSV)
            2026-12-08 ก16: คลิปเป็นลิงก์อย่างเดียว ไฟล์แนบเฉพาะเอกสาร ไม่เกิน 5 MB — ไฟล์ที่แนบไว้ก่อนหน้า (วิดีโอ / เกิน 5 MB) ยังเปิดได้ตามเดิม (หน้าจอร้านไม่ต้องแก้)
     ร้าน: การ์ดใหม่ใต้ตารางสเปคเทคนิคในแท็บ ProX Data — ค้นหา · ประเภท (เอกสาร / คลิป) · หมวด · 10 / 20 / 50 · ‹ หน้า ›
          กด "เปิดดู" → หน้าต่างดูเนื้อหาเดิมของคลังความรู้ (#mPxView): รายละเอียด + ไฟล์ (PDF / รูป / วิดีโอ เปิดในหน้า ·
          ไฟล์อื่นเป็นปุ่มดาวน์โหลด) + ปุ่ม "เปิดลิงก์" (แท็บใหม่) · รายการที่เพิ่มภายใน 30 วันติดป้าย "ใหม่"
     ร้านอ่านได้อย่างเดียว (GET /api/library · /api/library/<id>) — ไม่เก็บลงข้อมูลร้าน ไม่แตะคลังความรู้ของอู่ (Publish / Private)
     แพ็กเกจ Biz / ติดต่อเซิร์ฟเวอร์ไม่ได้ / ยังไม่มีรายการ = ไม่แสดงการ์ด (หน้าเดิม) · ลบบล็อกนี้ (+ CSS) = กลับหน้าเดิม
     =================================================================================================== */
(()=>{
 if(typeof DB==='undefined'||window.PKG_PLAN==='biz'||typeof trGo!=='function')return;
 const host=document.getElementById('tech-spec');if(!host)return;
 const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const NEWDAYS=30,KIND={doc:'เอกสาร',clip:'คลิป'};
 const S={q:'',kind:'',cat:'',size:10,page:1,busy:false,last:null,seq:0};
 const mb=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
 const day=t=>{try{const d=new Date(new Date(t).getTime()+7*3600000).toISOString();return d.slice(8,10)+'/'+d.slice(5,7)+'/'+(+d.slice(0,4)+543);}catch(e){return '';}};
 /* 2026-12-07: ลิงก์ภายนอกต้องเป็น http/https เท่านั้น ตรวจที่หน้าจอด้วย (server ตรวจตอนบันทึก: server/lib/px-library.ts linkOf) — ลิงก์แบบอื่น (javascript:, data: ฯลฯ) ถือว่าไม่มีลิงก์ */
 const web=u=>{try{const p=new URL(String(u||'')).protocol;return p==='https:'||p==='http:';}catch(e){return false;}};
 const icon=x=>x.kind==='clip'?'🎬':/^image\//.test(x.mime)?'🖼️':x.mime==='application/pdf'?'📕':x.fname?'📎':web(x.link)?'🔗':'📝';
 async function get(){
  const p=new URLSearchParams({page:S.page,size:S.size});if(S.q)p.set('q',S.q);if(S.kind)p.set('kind',S.kind);if(S.cat)p.set('cat',S.cat);
  const r=await fetch('/api/library?'+p.toString(),{headers:{accept:'application/json'},cache:'no-store'});
  if(!r.ok)throw new Error('library '+r.status);return r.json();
 }
 const pane=document.createElement('div');pane.className='panel dg-pxlib';pane.id='dgPxLib';pane.hidden=true;pane.dataset.noTranslate='';
 pane.innerHTML='<header><h2 class="mht">เอกสารและคลิปจาก DriveGo</h2><span class="tag" id="dgPxLibCount">0 รายการ</span></header>'
  +'<div class="row dgl-bar"><input id="dgPxLibQ" type="search" placeholder="ค้นหาชื่อเรื่อง หมวด รายละเอียด หรือชื่อไฟล์..." aria-label="ค้นหาเอกสารและคลิปจาก DriveGo">'
  +'<select id="dgPxLibKind" aria-label="ประเภท"><option value="">เอกสารและคลิป</option><option value="doc">เฉพาะเอกสาร</option><option value="clip">เฉพาะคลิป</option></select>'
  +'<select id="dgPxLibCat" aria-label="หมวด"><option value="">ทุกหมวด</option></select>'
  +'<select id="dgPxLibSize" aria-label="แสดง"><option value="10">แสดง 10 รายการ</option><option value="20">แสดง 20 รายการ</option><option value="50">แสดง 50 รายการ</option></select>'
  +'<span class="hint">จัดทำโดยส่วนกลาง DriveGo — เปิดดูได้อย่างเดียว</span></div>'
  +'<div id="dgPxLibList" class="dgl-list"></div><div class="empty" id="dgPxLibEmpty" hidden>ไม่พบเอกสารหรือคลิปที่ตรงกับคำค้น</div>'
  +'<div class="dgl-pager" id="dgPxLibPager"></div>';
 host.append(pane);
 const $=id=>document.getElementById(id);
 function paint(r){
  S.last=r;S.page=r.page;
  /* ยังไม่มีรายการเลย (และไม่ได้กรอง) = ไม่แสดงการ์ด */
  pane.hidden=!(r.all>0);if(pane.hidden){$('dgPxLibList').innerHTML='';return;}
  $('dgPxLibCount').textContent='เอกสาร '+r.docs+' · คลิป '+r.clips;
  const cat=$('dgPxLibCat'),keep=S.cat;
  cat.innerHTML='<option value="">ทุกหมวด</option>'+r.cats.map(c=>'<option value="'+E(c)+'">'+E(c)+'</option>').join('');cat.value=r.cats.includes(keep)?keep:'';
  const fresh=Date.now()-NEWDAYS*86400000;
  $('dgPxLibList').innerHTML=r.rows.map(x=>'<div class="lrnCard"><div class="lic2">'+icon(x)+'</div><div class="lbody"><b>'+E(x.title)+'</b>'
   +(new Date(x.addedAt).getTime()>fresh?' <span class="reqst rq-a dgl-new">ใหม่</span>':'')
   +'<div class="lmeta">'+KIND[x.kind]+(x.cat?' · 📁 '+E(x.cat):'')+' · โดย DriveGo · '+day(x.addedAt)+(x.fname?' · '+E(x.fname)+' ('+mb(x.size)+')':'')+(web(x.link)?' · มีลิงก์':'')+'</div>'
   +(x.body?'<div class="ldesc dgl-clip">'+E(x.body)+'</div>':'')+'</div>'
   +'<div class="lact"><button type="button" class="btn" data-open="'+x.id+'">เปิดดู</button></div></div>').join('');
  $('dgPxLibEmpty').hidden=r.rows.length>0;
  const pg=$('dgPxLibPager');
  pg.innerHTML=r.pages>1?'<button type="button" class="btn sm" data-pg="'+(r.page-1)+'"'+(r.page<=1?' disabled':'')+' aria-label="หน้าก่อน">‹</button><span class="hint">หน้า '+r.page+' / '+r.pages+' · '+r.total+' รายการ</span><button type="button" class="btn sm" data-pg="'+(r.page+1)+'"'+(r.page>=r.pages?' disabled':'')+' aria-label="หน้าถัดไป">›</button>':'';
 }
 async function load(){
  const my=++S.seq;
  try{const r=await get();if(my===S.seq)paint(r);}catch(e){if(my===S.seq&&!S.last)pane.hidden=true;}
 }
 function view(x){
  const t=$('pxvTitle'),b=$('pxvBody'),m=$('mPxView');if(!t||!b||!m)return;
  t.textContent=x.title;
  const src='/api/library/'+x.id;let h='<div class="hint" style="margin-bottom:.5rem">'+KIND[x.kind]+(x.cat?' · 📁 '+E(x.cat):'')+' · โดย DriveGo · '+day(x.addedAt)+'</div>';
  if(x.body)h+='<div class="dgl-body">'+E(x.body)+'</div>';
  if(x.fname){
   if(/^video\//.test(x.mime))h+='<video controls preload="metadata" style="width:100%;border-radius:.5rem;background:#000" src="'+src+'"></video>';
   else if(/^audio\//.test(x.mime))h+='<audio controls preload="metadata" style="width:100%" src="'+src+'"></audio>';
   else if(/^image\//.test(x.mime))h+='<img src="'+src+'" alt="'+E(x.title)+'" style="max-width:100%;border-radius:.5rem;border:.0625rem solid var(--line2)">';
   else if(x.mime==='application/pdf')h+='<iframe src="'+src+'" title="'+E(x.fname)+'" style="width:100%;height:62vh;border:.0625rem solid var(--line2);border-radius:.5rem"></iframe>';
   h+='<div style="margin-top:.625rem"><a class="btn" download="'+E(x.fname)+'" href="'+src+'">⬇ ดาวน์โหลด '+E(x.fname)+' ('+mb(x.size)+')</a></div>';
  }
  if(web(x.link))h+='<div style="margin-top:.625rem"><a class="btn pri" target="_blank" rel="noopener noreferrer" href="'+E(x.link)+'">'+(x.kind==='clip'?'▶ เปิดคลิป (แท็บใหม่)':'🔗 เปิดลิงก์ (แท็บใหม่)')+'</a></div>';
  b.innerHTML=h;m.classList.add('on');
 }
 pane.addEventListener('click',e=>{
  const o=e.target.closest('[data-open]');if(o){const x=S.last&&S.last.rows.find(r=>String(r.id)===o.dataset.open);if(x)view(x);return;}
  const p=e.target.closest('[data-pg]');if(p&&!p.disabled){S.page=+p.dataset.pg;load();}
 });
 let timer=0;
 $('dgPxLibQ').addEventListener('input',e=>{clearTimeout(timer);timer=setTimeout(()=>{S.q=e.target.value.trim();S.page=1;load();},300);});
 $('dgPxLibKind').addEventListener('change',e=>{S.kind=e.target.value;S.page=1;load();});
 $('dgPxLibCat').addEventListener('change',e=>{S.cat=e.target.value;S.page=1;load();});
 $('dgPxLibSize').addEventListener('change',e=>{S.size=+e.target.value;S.page=1;load();});
 /* โหลดเมื่อเปิดแท็บ ProX Data ของห้องข้อมูลเทคนิค */
 const tg=trGo;
 trGo=window.trGo=function(r){const v=tg.apply(this,arguments);try{if(r==='prox'&&storageSignedIn())load();}catch(e){}return v;};
 function storageSignedIn(){try{return !window.storage||window.storage.signedIn!==false;}catch(e){return true;}}
})();

/* ===================================================================================================
     PXTECH v1 — P2 ห้องข้อมูลเทคนิค › ProX Data: ตารางสเปคเทคนิคจากส่วนกลาง · 2026-12-06 รอบ 30
     เจ้าของงานสั่ง: "ทำต่อ" (ให้ตารางสเปคเทคนิคนำเข้าจากเจ้าของระบบได้ด้วย — ต่อจาก PXLIB v1)
     ต้นทาง: ตารางกลาง px_tech บนเซิร์ฟเวอร์ (server/db/migrations/0015 · server/lib/px-tech.ts)
            ทีมงาน DriveGo นำเข้าไฟล์ CSV ที่หน้า /ops › สเปคเทคนิค
     ร้าน: เปิดแท็บ ProX Data → อ่าน GET /api/techspec ครั้งเดียว · ถ้าส่วนกลางมีอย่างน้อย 1 รุ่น ตารางแสดงรายการของส่วนกลาง
          แทน 12 รุ่นที่ฝังในโปรแกรม (PX_TECH · 03.js) — ช่องค้นหา ตัวนับ "N รุ่น" และหน้าตาตารางเป็นของเดิมทั้งหมด (renderPxTech)
          ป้าย "NEW จาก HQ" = รุ่นที่เพิ่มภายใน 30 วัน และเพิ่มหลังการนำเข้าครั้งแรก (ครั้งแรกไม่ติดป้ายทั้งตาราง)
     ส่วนกลางยังว่าง / แพ็กเกจ Biz / ติดต่อเซิร์ฟเวอร์ไม่ได้ = 12 รุ่นเดิม · ร้านอ่านได้อย่างเดียว ไม่เก็บลงข้อมูลร้าน
     ข้อความจากส่วนกลางถูกแปลงอักขระ HTML ก่อนใส่ตาราง (renderPxTech เดิมต่อ HTML ตรง ๆ)
     ลบบล็อกนี้ = กลับเป็น 12 รุ่นที่ฝังในโปรแกรม
     =================================================================================================== */
(()=>{
 if(typeof DB==='undefined'||window.PKG_PLAN==='biz'||typeof trGo!=='function'||typeof PX_TECH==='undefined'||typeof renderPxTech!=='function')return;
 const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const BUILT=PX_TECH.slice(),NEWDAYS=30;let seq=0,sig='';
 function use(rows){
  const s=JSON.stringify(rows);if(s===sig)return;sig=s;
  PX_TECH.length=0;
  if(!rows.length)PX_TECH.push(...BUILT);
  else{
   const t=rows.map(r=>new Date(r.addedAt).getTime()),first=Math.min(...t),fresh=Date.now()-NEWDAYS*86400000;
   rows.forEach((r,i)=>PX_TECH.push({m:E(r.model),ref:E(r.ref),g:E(r.grams),oil:E(r.oil),batt:E(r.batt),cf:E(r.cf),note:E(r.note),isNew:t[i]>fresh&&t[i]>first+60000}));
  }
  try{if(document.getElementById('tech-spec').style.display!=='none')renderPxTech();}catch(e){}
 }
 async function load(){
  const my=++seq;
  try{
   const r=await fetch('/api/techspec',{headers:{accept:'application/json'},cache:'no-store'});
   if(!r.ok)return;const j=await r.json();
   if(my===seq&&Array.isArray(j.rows))use(j.rows);
  }catch(e){}
 }
 const tg=trGo;
 trGo=window.trGo=function(r){const v=tg.apply(this,arguments);try{if(r==='prox'&&(!window.storage||window.storage.signedIn!==false))load();}catch(e){}return v;};
})();

/* team 2026-12-06 round 32: หน้าต่างสินค้า (เมนู 07 · #mStock) จำตำแหน่งเลื่อนของครั้งก่อน เปิดใหม่แล้วปุ่มบนหัวหน้าต่างหลุดจอ — เปิดทุกครั้งเลื่อนกลับบนสุด */
(()=>{
 if(typeof openStock!=='function'||openStock._dgTop)return;const o=openStock;
 const top=()=>{try{const m=document.getElementById('mStock');if(m&&m.classList.contains('on'))m.scrollTop=0;}catch(e){}};
 const w=function(){const r=o.apply(this,arguments);top();if(r&&typeof r.then==='function')r.then(top,()=>{});return r;};
 w._dgTop=1;window.openStock=w;
})();

/* ===================================================================================================
     SUBRIGHTS v1 — หน้าย่อยของเมนูเปิดได้เฉพาะหน้าที่พนักงานมีสิทธิ์ · 2026-12-08 (บั๊กที่ผู้ตรวจเจอ, S650)
     เดิม: กดเมนูหลักแล้วระบบเปิด "หน้าย่อยแรกของเมนู" เสมอ (03.js NAV_FIRST_SUB: buyGo('gr') · rOvGo('doc') · stkGo('stock') ·
       acctGo('health') · custGo('list') · 45.js hrGo('sum')) ทับหน้าย่อยแรกที่มีสิทธิ์ที่ 90-dg-subtabs.js เพิ่งกดให้
       → เช่น พนักงานที่มีสิทธิ์เมนู 06 เฉพาะค่าน้ำค่าไฟ เห็นทะเบียนใบรับสินค้า (แถบแท็บถูกซ่อนเพราะเหลือแท็บเดียว)
       ระบบขายแบบใหม่ (52.js) แปลง rOvGo('doc') เป็น 4.1 ตัดสต็อกสินค้า และแท็บ 4.2–4.4 (สิทธิ์ 04.1 เดิม rcptDoc) ไม่ถูกซ่อนตามสิทธิ์
     ใหม่: ทุกทางที่เปลี่ยนหน้าย่อย (custGo · rOvGo · buyGo · stkGo · acctGo · hrGo) ตรวจหน้าที่เปิดอยู่จริงหลังเปลี่ยน
       ถ้าไม่มีสิทธิ์ (can('sub.<หน้าย่อย>') — ตัวตรวจเดิม 03.js PERM_SUB / subGuard) → เปิดหน้าย่อยแรกที่มีสิทธิ์ตามลำดับแท็บแทน
       และซ่อนปุ่มหน้าย่อยที่ไม่มีสิทธิ์ซึ่ง applyPerms ไม่รู้จัก (4.2 ใบแจ้งหนี้ · 4.3 ใบเสร็จรับเงิน · 4.4 ใบหัก ณ ที่จ่าย = สิทธิ์ rcptDoc)
       02: แท็บ "+ เพิ่มลูกค้า" · "แก้ไขแบบตาราง" · "พิมพ์ฟอร์มเปล่ารับรถ" เป็นของหน้ารายชื่อลูกค้า → ตามสิทธิ์ custList (CUSTTAB v2 ข้างบน)
     ไม่เปลี่ยน: เจ้าของร้าน · เมนูที่สิทธิ์หน้าย่อยปิดทั้งหมด (กติกาเดิมของการย้ายข้อมูลพนักงาน 03.js pkgPermFromLegacy:
       เปิดเมนูหลักแต่ไม่เคยเปิดหน้าย่อย = ทั้งเมนู — ชุดสิทธิ์สำเร็จรูปในข้อมูลตั้งต้นเป็นแบบนี้) · หน้าที่ไม่มีสิทธิ์หน้าย่อยของตัวเอง
       (09 ข้อมูลพนักงาน = doc.emp · หน้าเพิ่มของ 07 / 08 ตรวจในไฟล์ของหน้านั้น) · ไม่มีข้อความใหม่
     =================================================================================================== */
(()=>{
 const W=window;
 const G={
  cust:{fn:'custGo',p:()=>typeof custPane!=='undefined'?custPane:null,box:'#custTabs',a:'c',map:{list:'custList',grade:'custGrade'}},
  receipt:{fn:'rOvGo',p:()=>typeof rOvPane!=='undefined'?rOvPane:null,box:'#rOvTabs',a:'t',map:{doc:'rcptDoc',inv:'rcptDoc',rcp:'rcptDoc',wht:'rcptDoc',billing:'rcptBilling',tax:'rcptTax',retail:'rcptRetail'}},
  buy:{fn:'buyGo',p:()=>typeof buyPane!=='undefined'?buyPane:null,box:'#buyTabs',a:'b',map:{gr:'buyGr',util:'buyUtil',asset:'buyAsset',pay:'buyPay',office:'buyOffice',other:'buyOther'}},
  stock:{fn:'stkGo',p:()=>typeof stkPane!=='undefined'?stkPane:null,box:'#stkTabs',a:'s',map:{stock:'stkStock',claim:'stkClaim',issue:'stkIssue',count:'stkCount',kits:'stkKits',move:'stkMove',cclaim:'stkCClaim'}},
  acct:{fn:'acctGo',p:()=>typeof acctPane!=='undefined'?acctPane:null,box:'#acctTabs',a:'a',map:{health:'acctHealth',ar:'acctAr',ap:'acctAp',exp:'acctExp',asset:'acctAsset',cap:'acctCap',tax:'acctTax',coa:'acctCoa',fs:'acctFs'}},
  hr:{fn:'hrGo',p:()=>typeof hrPane!=='undefined'?hrPane:null,box:'#hrTabs',a:'h',map:{sum:'hrSum',rec:'hrRec',load:'hrLoad',warn:'hrWarn'}}};
 const may=k=>{try{return can('sub.'+k)===true;}catch(e){return false;}};
 const emp=()=>{try{return typeof curEmp!=='function'||!!curEmp();}catch(e){return true;}};   /* ตรวจไม่ได้ = ถือว่าเป็นพนักงาน (fail closed) */
 const gated=g=>emp()&&Object.values(g.map).some(may);
 const ok=(g,v)=>{const k=g.map[v];return !k||!gated(g)||may(k);};
 const vis=b=>!!b&&!b.hidden&&getComputedStyle(b).display!=='none';
 const btns=g=>[...document.querySelectorAll(g.box+' button[data-'+g.a+']')];
 function paint(g){btns(g).forEach(b=>{const off=!ok(g,b.dataset[g.a]);
  if(off){if(b.style.display!=='none'){b.style.display='none';b.dataset.subrightsOff='1';}}
  else if(b.dataset.subrightsOff){delete b.dataset.subrightsOff;b.style.display='';}});}
 const pick=g=>{const b=btns(g).find(x=>vis(x)&&g.map[x.dataset[g.a]]&&may(g.map[x.dataset[g.a]]));return b?b.dataset[g.a]:null;};
 const busy={},inner={};
 function guard(g){
  const o=inner[g.fn];if(!o||busy[g.fn])return;
  try{paint(g);const cur=g.p();if(cur==null||ok(g,cur))return;
   const alt=pick(g);if(!alt||alt===cur)return;
   busy[g.fn]=true;try{o.call(W,alt);}finally{busy[g.fn]=false;}
  }catch(e){try{console.warn('subrights',g.fn,e);}catch(x){}}
 }
 Object.values(G).forEach(g=>{const o=W[g.fn];if(typeof o!=='function'||o._subRights)return;inner[g.fn]=o;
  const w=function(){const r=o.apply(this,arguments);guard(g);return r;};w._subRights=1;W[g.fn]=w;});
 if(typeof applyPerms==='function'){const ap=applyPerms;applyPerms=W.applyPerms=function(){const r=ap.apply(this,arguments);Object.values(G).forEach(guard);return r;};}
 W.PKG_SUBRIGHTS={ok:(menu,v)=>{const g=G[menu];return !g||ok(g,v);}};
})();
