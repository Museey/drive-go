/* DriveGo new system (owner 2026-12-12, INCIDENTS.md "เลขไมล์ต้องมีประวัติตามการเข้ารับบริการของรถแต่ละคัน",
   NOTES.md "ประวัติเลขไมล์ของรถ"): a car's service visits and their mileage, read from the documents themselves.

   A visit = one job of one car (custId + vehIdx): a quote (not cancelled, not replaced by a revision) together with its
   stock cut, or a stock cut made without a quote. Numbered "ครั้งที่ 1, 2, …" by date (the quote's job-in date).
   Its mileage: the stock cut's own (field "เลขไมล์" of the cut, 2026-12-10), else the quote's.
   Nothing new is stored for the history: old documents count as they are.

   When a quote or a stock cut is saved for a car (owner's answers 2026-12-12):
   - no mileage                         → refused  "กรุณากรอกเลขไมล์ของรถ"
   - lower than the car's last visit    → refused  "เลขไมล์ต้องมากกว่าครั้งก่อน — ครั้งก่อน 55,004 กม. (13/10/2569 · MA-QT…)"
   - the same as the last visit         → asked    "ใช้เลขไมล์เดิมถูกต้องหรือไม่"  ยืนยัน / แก้ไข
   Only when the document is new or its mileage was changed; a stock cut keeping its quote's mileage is not asked again.
   Saved: the car's "เลขไมล์ล่าสุด" follows the highest mileage on its documents.

   Shown: the customer window (under each car: visits, mileage, documents, amounts), 01 › ค้นหาแบบพิเศษ (94-dg-ux.js
   PLATEHIST: visit number, mileage and each part's warranty), the 03 / 04 registers (mileage under the plate). */
(function(){
 if(typeof DB==='undefined'||typeof askP!=='function')return;
 const num=x=>{const s=String(x==null?'':x).replace(/,/g,'').trim();return s===''?null:Number(s);};
 const km=x=>{const v=num(x);return v==null||isNaN(v)?'-':v.toLocaleString();};
 /* the car of a document: its own (vehIdx), else the customer's only car (the same rule as 01 ค้นหาแบบพิเศษ, DG_VEH) */
 const carOf=d=>{if(!d)return -1;const v=d.vehIdx;if(v!=null&&v!==''&&Number(v)>=0)return Number(v);
  const cu=d.custId&&typeof findCust==='function'?findCust(d.custId):null;return cu&&(cu.vehicles||[]).length===1?0:-1;};
 const sameCar=(d,cid,vi)=>d&&d.custId===cid&&carOf(d)===Number(vi)&&Number(vi)>=0;
 const hasMile=d=>d&&Object.prototype.hasOwnProperty.call(d,'mile')&&String(d.mile==null?'':d.mile).trim()!=='';

 /* ---------- the visits of one car, oldest first ---------- */
 function visits(cid,vi){
  if(!cid||!(Number(vi)>=0))return [];
  const cuts=DB.stockCuts||[],cutOfQ=new Map(),out=[];
  cuts.forEach(c=>{if(c&&!c.cancelled&&!c.superseded&&c.quoteId)cutOfQ.set(c.quoteId,c);});
  (DB.quotes||[]).forEach(q=>{
   if(!q||!q.no||q.cancelled||q.superseded||!sameCar(q,cid,vi))return;
   const c=cutOfQ.get(q.id)||null;
   const items=c?(c.items||[]):(typeof qItemsClean==='function'?qItemsClean(q):(q.items||[]));
   const total=c?Number(c.total||0):(typeof quoteTotals==='function'?Number(quoteTotals(q).total||0):0);
   out.push({date:q.jobIn||q.date||'',mile:hasMile(c)?String(c.mile):String(q.mile==null?'':q.mile),
    docs:[q.no].concat(c?[c.no]:[]),ids:[q.id].concat(c?[c.id]:[]),total,items,cut:c,quote:q});
  });
  cuts.forEach(c=>{
   if(!c||c.cancelled||c.superseded||c.quoteId||!sameCar(c,cid,vi))return;
   out.push({date:c.date||'',mile:String(c.mile==null?'':c.mile),docs:[c.no],ids:[c.id],total:Number(c.total||0),items:c.items||[],cut:c,quote:null});
  });
  /* receipts made without a stock cut or a counted quote (the older way of billing a job) */
  const ids=new Set(out.flatMap(v=>v.ids)),cutIds=new Set(cuts.map(c=>c&&c.id));
  (DB.receipts||[]).forEach(r=>{
   if(!r||!r.no||r.cancelled||r.pkgSale||(r.saleId&&cutIds.has(r.saleId))||(r.quoteId&&(ids.has(r.quoteId)||(DB.quotes||[]).some(q=>q.id===r.quoteId)))||!sameCar(r,cid,vi))return;
   out.push({date:r.date||'',mile:String(r.mile==null?'':r.mile),docs:[r.no],ids:[r.id],total:typeof receiptTotals==='function'?Number(receiptTotals(r).total||0):0,items:r.items||[],cut:null,quote:null,receipt:r});
  });
  out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:((num(a.mile)||0)-(num(b.mile)||0))||String(a.docs[0]).localeCompare(String(b.docs[0])));
  out.forEach((v,i)=>{v.no=i+1;});
  return out;
 }
 /* the visit a document belongs to (by its id), or null */
 function visitOf(d){
  if(!d)return null;const vs=visits(d.custId,carOf(d));
  return vs.find(v=>v.ids.includes(d.id)||(d.quoteId&&v.ids.includes(d.quoteId)))||null;
 }
 /* the visit with the highest mileage on or before `date`, leaving out the documents of this job */
 function lastBefore(cid,vi,date,skip){
  let best=null;
  visits(cid,vi).forEach(v=>{if(v.ids.some(id=>skip.includes(id)))return;if(date&&v.date>date)return;
   const m=num(v.mile);if(m==null||isNaN(m))return;if(!best||m>num(best.mile))best=v;});
  return best;
 }
 /* the documents of one job: itself, the quote it came from and every earlier revision of either */
 function jobIds(d){
  const out=[];const add=id=>{if(id&&!out.includes(id))out.push(id);};
  let x=d;for(let i=0;x&&i<20;i++){add(x.id);add(x.quoteId);const r=x.revOf;x=r?((DB.quotes||[]).find(q=>q.id===r)||(DB.stockCuts||[]).find(c=>c.id===r)):null;}
  if(d&&d.quoteId){let q=(DB.quotes||[]).find(z=>z.id===d.quoteId);for(let i=0;q&&q.revOf&&i<20;i++){add(q.revOf);q=(DB.quotes||[]).find(z=>z.id===q.revOf);}}
  if(d&&d.copiedFrom){const src=(DB.quotes||[]).find(q=>q.no===String(d.copiedFrom));if(src)add(src.id);}   /* "คัดลอกเป็นใบใหม่": the copy replaces its source (49.js) */
  (DB.stockCuts||[]).forEach(c=>{if(c&&c.quoteId&&out.includes(c.quoteId))add(c.id);});
  return out;
 }
 const MSG={empty:'กรุณากรอกเลขไมล์ของรถ',same:'ใช้เลขไมล์เดิมถูกต้องหรือไม่'};
 const lowMsg=v=>'เลขไมล์ต้องมากกว่าครั้งก่อน — ครั้งก่อน '+km(v.mile)+' กม. ('+thDate(v.date)+' · '+v.docs[0]+')';
 const focus=id=>{const e=id&&document.getElementById(id);if(e)try{e.focus();}catch(x){}};
 /* o = {custId, vehIdx, mile, date, doc (the record being saved, may be new), field (input id)}
    → true (go on) / false (refused, told) / a Promise<boolean> (same as the last visit: the owner's popup ยืนยัน / แก้ไข).
    Refusals are answered at once, so the callers that read the document right after saving see it unsaved. */
 function check(o){
  if(window.MILEH&&MILEH.off)return true;   /* 55.js test-copy sample data */
  const cu=o.custId&&typeof findCust==='function'?findCust(o.custId):null;
  if(!cu||!(Number(o.vehIdx)>=0)||!(cu.vehicles||[])[Number(o.vehIdx)])return true;   /* no car: nothing to check */
  const m=num(o.mile);
  if(m==null){toast(MSG.empty);focus(o.field);return false;}
  if(isNaN(m)||m<0)return true;   /* not a mileage: refused by 80-validate.js / createDoc with its own message */
  const prev=lastBefore(o.custId,o.vehIdx,o.date||'',jobIds(o.doc||{}));
  if(!prev)return true;
  const p=num(prev.mile);
  if(m<p){toast(lowMsg(prev));focus(o.field);return false;}
  if(m===p)return askP({title:MSG.same,text:'เลขไมล์ '+km(m)+' กม. เท่ากับครั้งก่อน ('+thDate(prev.date)+' · '+prev.docs[0]+')',yes:'ยืนยัน',no:'แก้ไข'})
   .then(ok=>{if(!ok)focus(o.field);return !!ok;});
  return true;
 }
 /* a stock cut being saved (15.js createDoc, and before its payment window opens): S = the working document.
    Not asked again for the same mileage once confirmed, nor when it keeps the mileage of its quote (checked there). */
 function forCut(S){
  if(!S||S.mile===undefined)return true;   /* programmatic callers that give no mileage: the quote's / the car's is used */
  const q=S.quoteId&&typeof findQuote==='function'?findQuote(S.quoteId):null;
  if(q&&String(q.mile==null?'':q.mile)===String(S.mile))return true;
  if(S._mileOk!==undefined&&String(S._mileOk)===String(S.mile))return true;
  const r=check({custId:S.custId,vehIdx:S.vehIdx,mile:S.mile,date:iso(),doc:{quoteId:S.quoteId||''},field:'saMile'});
  const keep=ok=>{if(ok)S._mileOk=S.mile;return ok;};
  return r&&typeof r.then==='function'?r.then(keep):keep(r);
 }
 /* the car's "เลขไมล์ล่าสุด" follows its documents (true when it changed) */
 function bump(cid,vi,mile){
  const cu=cid&&typeof findCust==='function'?findCust(cid):null,v=cu&&(cu.vehicles||[])[Number(vi)],m=num(mile);
  if(!v||m==null||isNaN(m)||m<=(num(v.mile)||0))return false;
  v.mile=String(m);return true;
 }

 /* ---------- 03 quote: checked before it is saved ----------
    (03.js approveQuote / approveDoc / printQuote wait for it: they read Q.no right after) */
 if(typeof saveQuote==='function'){const o=window.saveQuote;
  window.saveQuote=function(){
   const self=this,args=arguments,e=document.getElementById('qMile');
   const q=typeof Q!=='undefined'?Q:null;if(!q||!e)return o.apply(self,args);
   if(e.validity&&e.validity.badInput)return o.apply(self,args);   /* 80-validate.js refuses it */
   const old=q.id?(DB.quotes||[]).find(x=>x.id===q.id):null;
   const run=()=>{const r=o.apply(self,args);try{if(q.no&&bump(q.custId,q.vehIdx,q.mile))save();}catch(x){}return r;};
   if(old&&old.no&&String(old.mile==null?'':old.mile)===String(e.value))return run();   /* saved before, mileage not changed */
   const jin=document.getElementById('qJobIn');
   const c=check({custId:q.custId,vehIdx:q.vehIdx,mile:e.value,date:(jin&&jin.value)||q.jobIn||q.date||'',doc:q,field:'qMile'});
   if(c===false)return false;
   if(c&&typeof c.then==='function')return c.then(ok=>ok?run():false);
   return run();
  };}

 /* ---------- shown in the customer window: under each car ---------- */
 const E=s=>typeof esc==='function'?esc(s):String(s==null?'':s);
 function carBox(cid,vi){
  const vs=visits(cid,vi);
  if(!vs.length)return '<div class="mh-box"><span class="hint">ยังไม่มีประวัติการเข้ารับบริการ</span></div>';
  const last=vs[vs.length-1];
  return `<details class="mh-box"><summary>เข้ารับบริการ <b>${vs.length}</b> ครั้ง · ครั้งล่าสุด ${E(thDate(last.date))} · เลขไมล์ <b>${E(km(last.mile))}</b> กม.</summary>
   <table class="tbl mh-tbl"><thead><tr><th class="ctr">ครั้งที่</th><th>วันที่</th><th class="num">เลขไมล์ (กม.)</th><th>เอกสาร</th><th class="num">ยอดเงิน</th></tr></thead><tbody>
   ${vs.slice().reverse().map(v=>`<tr><td class="ctr">${v.no}</td><td>${E(thDate(v.date))}</td><td class="num mono">${E(km(v.mile))}</td><td class="mono">${v.docs.map(E).join('<br>')}</td><td class="num">${typeof money==='function'?money(v.total):v.total}</td></tr>`).join('')}
   </tbody></table></details>`;
 }
 if(typeof openCust==='function'){const o=window.openCust;
  window.openCust=function(id){const r=o.apply(this,arguments);
   try{const c=id?findCust(id):null;if(c)[...document.querySelectorAll('#vehWrap > div.grid')].forEach((row,i)=>{
     if(i<(c.vehicles||[]).length&&!row.querySelector('.mh-box'))row.insertAdjacentHTML('beforeend',carBox(c.id,i));});}catch(e){console.error('mile-history',e);}
   return r;};}

 window.MILEH={carOf,visits,visitOf,lastBefore,jobIds,check,forCut,bump,km,num,MSG,off:false};
})();
