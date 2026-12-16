/* DriveGo new system (team via the owner 2026-12-16, INCIDENTS.md "ทีมขอแก้ฟอร์มรถ: ยี่ห้อแยกหมวด และสีเลือกได้",
   NOTES.md "ยี่ห้อรถแยกหมวด รถสันดาป / รถไฟฟ้า และสีรถเลือกได้"): the make and colour of a car in the customer form
   (03.js vehRow, every package).

   ยี่ห้อรถ: a text box instead of the long list. Its list has two tabs, รถสันดาป / รถไฟฟ้า, and shows at most 5 makes:
   the most common ones of the tab, or the ones that match what is typed (English or Thai name). A make sold in both
   kinds is in both tabs; a make the shop added in the settings (34.js DB.brands) and "อื่น ๆ" are in both. Typing a
   make that is in the other tab still finds it. A Franchise shop opens on รถไฟฟ้า, the others on รถสันดาป; a car that
   has a make opens on that make's tab. A new car starts with no make (the list used to start on Toyota).
   What is saved is unchanged: the make's text, as before (typed text that is no make of the list is kept as typed).

   สีรถ: still typed freely; its list offers the usual colours (at most 8, the ones that match what is typed). */
(function(){
 if(typeof window.vehRow!=='function'||typeof BRANDS==='undefined')return;
 const E=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 /* makes with an electric model sold in Thailand, the most common first (the first 5 are shown before anything is typed) */
 const EV=['BYD (บีวายดี)','Tesla (เทสลา)','MG (เอ็มจี)','NETA (เนต้า)','AION (ไอออน)','Deepal (ดีพาล)','ORA (โอร่า)','Zeekr (ซีเคอร์)',
  'XPeng (เอ็กซ์เผิง)','Changan (ฉางอาน)','GAC','Chery (เชอรี่)','Omoda / Jaecoo','Wuling (อู่หลิง)','Volvo (วอลโว่)','BMW (บีเอ็มดับเบิลยู)',
  'Mercedes-Benz (เมอร์เซเดส-เบนซ์)','Hyundai (ฮุนได)','Kia (เกีย)','Toyota (โตโยต้า)','Nissan (นิสสัน)','Honda (ฮอนด้า)','Lexus (เล็กซัส)',
  'Audi (อาวดี้)','Porsche (ปอร์เช่)','MINI (มินิ)','Volkswagen (โฟล์คสวาเกน)','Isuzu (อีซูซุ)','MAXUS (แม็กซัส)','Seres (เซเรส)',
  'Jaguar (จากัวร์)','Lotus (โลตัส)','Peugeot (เปอโยต์)','Fiat (เฟียต)','Mazda (มาสด้า)','Subaru (ซูบารุ)','Ssangyong (ซันยอง)',
  'Foton (โฟตอน)','Genesis (เจเนซิส)','Cadillac (แคดิลแลค)','Rolls-Royce'];
 /* makes that sell electric cars only: not in รถสันดาป */
 const EV_ONLY=['Tesla (เทสลา)','NETA (เนต้า)','AION (ไอออน)','Zeekr (ซีเคอร์)','XPeng (เอ็กซ์เผิง)','ORA (โอร่า)','Seres (เซเรส)'];
 const COLORS=['ขาว','ดำ','เทา','เงิน','ขาวมุก','บรอนซ์เงิน','บรอนซ์ทอง','แดง','น้ำเงิน','ฟ้า','เขียว','น้ำตาล','ส้ม','เหลือง','ทอง','ม่วง','ชมพู','ครีม'];
 const ALIAS={benz:'Mercedes-Benz',เบนซ์:'Mercedes-Benz',vw:'Volkswagen',chevy:'Chevrolet',haval:'GWM',เกรทวอลล์:'GWM'};
 const low=s=>String(s||'').toLowerCase().replace(/\s+/g,'');
 const other=()=>BRANDS.find(b=>/^อื่น/.test(b))||'';
 const own=()=>(Array.isArray(DB.brands)?DB.brands:[]).filter(b=>b&&BRANDS.includes(b));
 const inList=b=>BRANDS.includes(b);
 const tab=k=>{const o=other(),mine=own();
  const base=k==='ev'?EV.filter(inList):BRANDS.filter(b=>b!==o&&!EV_ONLY.includes(b)&&!mine.includes(b));
  return base.concat(mine.filter(b=>!base.includes(b)),o?[o]:[]);};
 const kindOf=b=>{if(!b||!inList(b)||b===other()||own().includes(b))return '';const ev=EV.includes(b),ice=!EV_ONLY.includes(b);return ev&&!ice?'ev':ice&&!ev?'ice':'';};
 const first=()=>window.PKG_PLAN==='franchise'?'ev':'ice';
 /* what is typed matches the start of the English or Thai name first, then any part of it */
 function find(list,q){q=low(q);if(!q)return list;
  const al=Object.keys(ALIAS).find(a=>low(a)===q),hit=al?BRANDS.find(b=>b.startsWith(ALIAS[al])):'';
  const parts=b=>{const en=low(b.replace(/\s*\(.*\)\s*$/,'')),th=low((b.match(/\(([^)]*)\)/)||[])[1]);return [low(b),en,th];};
  return list.map(b=>{const p=parts(b);return{b,r:b===hit?0:p[1].startsWith(q)||p[2].startsWith(q)?1:p[0].includes(q)?2:9};})
   .filter(x=>x.r<9).sort((a,b)=>a.r-b.r).map(x=>x.b);}

 /* ---------- the form: 03.js draws a car row; 28.js keeps an unknown saved make as the selected option ---------- */
 const orig=window.vehRow;
 window.vehRow=function(v){
  let h=orig.apply(this,arguments);v=v||{};
  const brand=h.match(/<label class="f"><span>ยี่ห้อรถ<\/span><select class="vBrand">[\s\S]*?<\/select><\/label>/);
  if(brand)h=h.replace(brand[0],`<label class="f"><span>ยี่ห้อรถ</span><input type="text" class="vBrand" data-cp="brand" value="${E(v.brand||'')}" placeholder="พิมพ์ค้นหายี่ห้อ" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false"></label>`);
  h=h.replace(/<input type="text" class="vColor"/,'<input type="text" class="vColor" data-cp="color" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false"');
  return h;
 };

 /* ---------- the list under the box (the look of the item list of the documents, 91-dg-paper.css) ---------- */
 const dd=document.createElement('div');dd.className='dg-acdd pkg-cp';dd.hidden=true;dd.id='pkgCarPick';
 document.body.appendChild(dd);
 let C=null;   /* {inp,kind:'brand'|'color',tab,typed,list,act} */
 const close=()=>{if(C)C.inp.setAttribute('aria-expanded','false');dd.hidden=true;C=null;};
 function paint(){
  if(!C)return;const {inp,kind}=C,q=C.typed?inp.value.trim():'';
  let list;
  if(kind==='brand'){list=find(tab(C.tab),q);if(!list.length&&q)list=find(BRANDS,q);list=list.slice(0,5);}
  else list=find(COLORS,q).slice(0,8);
  C.list=list;C.act=list.length&&q?0:-1;
  dd.innerHTML=(kind==='brand'?`<div class="pkg-cp-tabs" role="tablist">${[['ice','รถสันดาป'],['ev','รถไฟฟ้า']].map(([k,t])=>
    `<button type="button" role="tab" data-tab="${k}" aria-selected="${C.tab===k}"${C.tab===k?' class="on"':''}>${t}</button>`).join('')}</div>`:'')
   +`<div class="pkg-cp-list" role="listbox" aria-label="${kind==='brand'?'รายการยี่ห้อรถ':'รายการสีรถ'}">`
   +list.map((b,i)=>`<div role="option" data-i="${i}" aria-selected="${b===inp.value}"${b===inp.value?' class="cur"':''}>${E(b)}</div>`).join('')+'</div>';
  mark();place();dd.hidden=false;inp.setAttribute('aria-expanded','true');
 }
 function place(){if(!C)return;const r=C.inp.getBoundingClientRect(),w=Math.min(Math.max(r.width,240),innerWidth-16);
  dd.style.width=w+'px';dd.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
  const h=dd.offsetHeight||(C.list.length*40+(C.kind==='brand'?44:0));
  dd.style.top=(r.bottom+4+h>innerHeight&&r.top-h-4>0?r.top-h-4:r.bottom+4)+'px';}
 const opts=()=>[...dd.querySelectorAll('[role=option]')];
 const mark=()=>opts().forEach((x,i)=>x.classList.toggle('act',i===C.act));
 function pick(i){if(!C)return;const b=C.list[i];if(b==null)return;const inp=C.inp;inp.value=b;C.typed=false;close();
  inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));}
 function open(inp){const kind=inp.dataset.cp;C={inp,kind,tab:kind==='brand'?(inp.dataset.cpTab||kindOf(inp.value)||first()):'',typed:false,list:[],act:-1};paint();}
 /* leaving the box: a make typed in another case or by its Thai name becomes the make of the list */
 function settle(inp){if(inp.dataset.cp!=='brand')return;const v=inp.value.trim();if(!v||inList(v))return;
  const q=low(v),b=BRANDS.find(x=>{const en=low(x.replace(/\s*\(.*\)\s*$/,'')),th=low((x.match(/\(([^)]*)\)/)||[])[1]);return low(x)===q||en===q||(th&&th===q);});
  if(b)inp.value=b;}

 document.addEventListener('focusin',e=>{const t=e.target;if(t&&t.matches&&t.matches('input[data-cp]'))open(t);});
 document.addEventListener('focusout',e=>{const t=e.target;if(!t||!t.matches||!t.matches('input[data-cp]'))return;settle(t);
  setTimeout(()=>{if(C&&C.inp===t&&document.activeElement!==t)close();},0);});
 document.addEventListener('input',e=>{const t=e.target;if(!C||t!==C.inp)return;C.typed=true;paint();},true);
 document.addEventListener('keydown',e=>{if(!C||e.target!==C.inp)return;const n=C.list.length;
  if(e.key==='ArrowDown'&&n){e.preventDefault();C.act=(C.act+1)%n;mark();}
  else if(e.key==='ArrowUp'&&n){e.preventDefault();C.act=(C.act-1+n)%n;mark();}
  else if(e.key==='Enter'&&C.act>=0){e.preventDefault();e.stopPropagation();pick(C.act);}
  else if(e.key==='Escape'){e.stopPropagation();close();}
  else if(e.key==='Tab')close();},true);
 /* the list keeps the focus in the box: a tap on a tab or a make does not leave it */
 dd.addEventListener('mousedown',e=>e.preventDefault());
 dd.addEventListener('click',e=>{if(!C)return;const t=e.target.closest('[data-tab]');
  if(t){C.tab=t.dataset.tab;C.inp.dataset.cpTab=C.tab;paint();return;}
  const o=e.target.closest('[role=option]');if(o)pick(Number(o.dataset.i));});
 document.addEventListener('mousedown',e=>{if(C&&e.target!==C.inp&&!dd.contains(e.target))close();},true);
 document.addEventListener('scroll',e=>{if(C&&!dd.contains(e.target))place();},true);
 addEventListener('resize',()=>{if(C)place();});

 window.PKG_CAR_PICK={tab,find,kindOf,EV,EV_ONLY,COLORS};
})();
