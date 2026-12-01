/* บล็อกหน้าจอของทีม 2026-12-01 (ทดลอง) — ย้ายจากท้าย frontend/index.html (frontend/CHANGES.md 187)
 ===================================================================================================
     COUNTS v1 — ตัวเลขจำนวนเอกสารที่ "รอทำงาน" ในกล่องติ๊กสถานะของทุกทะเบียน · 2026-12-01
     · นับตามตัวกรองอื่นที่ตั้งอยู่ (ช่วงวันที่ คำค้น สาขา ผู้บันทึก และกล่องติ๊กกลุ่มอื่น) — ไม่นับกลุ่มของตัวเอง
     · แสดงเฉพาะสถานะที่ยังรอทำงาน และซ่อนวงเล็บเมื่อเป็น 0
     ใช้ตัวกรองเดิมของระบบ (PKG_REG_FILTER.apply) ในการนับ ไม่มีกติกาสถานะชุดใหม่ · ลบบล็อกนี้ = กลับเป็นแบบเดิม
     =================================================================================================== 
*/
(()=>{
 const F=window.PKG_REG_FILTER;if(!F||!F.config||typeof sortRows!=='function')return;
 /* สถานะที่ถือว่า "รอทำงาน" ของแต่ละกลุ่มกล่องติ๊ก (key ของกลุ่ม → key ของตัวเลือก) · st ต่างกันตามทะเบียน */
 const PEND={apv:['draft','pending'],cut:['n'],bill:['n'],pay:['unpaid','over','wait'],paym:['none'],due:['over']};
 const PEND_ST={bnTbl:['wait'],ccTbl:['open','vendor'],crmTbl:['late','wait'],clTbl:null /* ดูด้านล่าง */};
 const DONE_CLAIM=['back','reject','return','done','cancel','closed'];
 const SKIP={stockTbl:1,custLTbl:1,venTbl:1,empTbl:1,expTbl:1,taxOvTbl:0};
 const pendOf=(id,g)=>{ if(g.k==='st'){ if(id==='clTbl'){const o=typeof g.opts==='function'?g.opts():g.opts;return o.map(x=>x[0]).filter(k=>!DONE_CLAIM.includes(k));} return PEND_ST[id]||[]; }
  return PEND[g.k]||[]; };
 const last={};
 function count(id,rows){
  const c=F.config[id];if(!c||SKIP[id]||!Array.isArray(rows))return;
  const s=F.state(id),out={};
  c.ck.forEach(g=>{const ks=pendOf(id,g);if(!ks.length)return;const keep=s.ck[g.k];
   try{ks.forEach(k=>{s.ck[g.k]={[k]:true};out[g.k+'|'+k]=F.apply(id,rows).length;});}catch(e){}finally{ if(keep===undefined)delete s.ck[g.k]; else s.ck[g.k]=keep; }});
  last[id]=out;setTimeout(()=>paint(id),0);
 }
 function paint(id){
  const out=last[id];if(!out)return;
  document.querySelectorAll(`.pkg-flt[data-for="${id}"] input[type=checkbox][data-g][data-k]`).forEach(i=>{
   const n=out[i.dataset.g+'|'+i.dataset.k],lab=i.closest('label');if(!lab)return;let sp=lab.querySelector('.dg-cnt');
   if(!n){ if(sp)sp.remove(); return; }
   if(!sp){sp=document.createElement('span');sp.className='dg-cnt';sp.dataset.noTranslate='';lab.append(sp);}
   const t='('+n+')';if(sp.textContent!==t)sp.textContent=t;sp.title='รอทำงาน '+n+' ใบ ตามตัวกรองที่ตั้งอยู่';});
 }
 const so=sortRows;
 sortRows=window.sortRows=function(id,rows){ if(F.config[id])try{count(id,rows);}catch(e){console.warn('dgcount',id,e);} return so.apply(this,arguments); };
})();
