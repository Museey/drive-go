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
