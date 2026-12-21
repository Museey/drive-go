/* DriveGo new system (team via the owner 2026-12-16, INCIDENTS.md "ทีมขอไม่บังคับชื่อลูกค้า",
   NOTES.md "ชื่อลูกค้าไม่บังคับ ถ้ามีเบอร์โทรหรือทะเบียนรถ"): a customer who gives no name can be saved with a phone
   number or a car plate only (menu 02 customer form, also the form opened from a document's + button).

   The name box may be left empty when the form has a phone number (เบอร์โทรติดต่อ, else the second number) or a car
   with a plate: the customer is then named "ลูกค้า <phone>", or "ลูกค้า ทะเบียน <plate>" when there is no phone, and
   that name is what the list, the search and the documents show. It can be changed later like any name.
   With no name, no phone and no plate the form is not saved and says what to fill in.

   This wrapper is the outermost one of saveCust (loaded after 94-dg-ux.js): it puts the name in the box before the
   checks of 80-validate.js and 94-dg-ux.js run, which check only a form that has a name. When the save does not go
   through (a check stopped it, or a question was answered no), the box is emptied again. */
(function(){
 if(typeof window.saveCust!=='function')return;
 const $i=id=>document.getElementById(id);
 const val=id=>{const e=$i(id);return e?String(e.value).trim():'';};
 const formOpen=()=>{const m=$i('mCust');return !!(m&&m.classList.contains('on'));};
 const MSG={none:'กรอกชื่อ เบอร์โทร หรือทะเบียนรถอย่างน้อยหนึ่งอย่างก่อนบันทึก',
  byTel:t=>'ลูกค้า '+t, byPlate:p=>'ลูกค้า ทะเบียน '+p};
 const plate=()=>{
  for(const r of document.querySelectorAll('#vehWrap > div.grid')){
   const q=c=>{const e=r.querySelector(c);return e?String(e.value).trim():'';};
   const p=[q('.vPL'),q('.vPN')].filter(Boolean).join(' ');if(p)return p;}
  return '';};
 const autoName=()=>{const t=val('cTel')||val('cTel2');if(t)return MSG.byTel(t);const p=plate();return p?MSG.byPlate(p):'';};
 const orig=window.saveCust;
 window.saveCust=function(){
  const nm=$i('cName');
  if(!nm||nm.value.trim()||!formOpen()||(typeof can==='function'&&!can('doc.custEdit')))return orig.apply(this,arguments);
  const name=autoName();
  if(!name){toast(MSG.none);try{nm.focus();}catch(e){}return false;}
  nm.value=name;
  const undo=()=>{if(formOpen()&&nm.value===name)nm.value='';};
  let r;
  try{r=orig.apply(this,arguments);}catch(e){undo();throw e;}
  if(r&&typeof r.then==='function')return r.then(x=>{undo();return x;},e=>{undo();throw e;});
  undo();return r;
 };
 window.PKG_CUST_NONAME={autoName,MSG};
})();
