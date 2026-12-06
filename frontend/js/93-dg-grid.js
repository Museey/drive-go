/* บล็อกหน้าจอของทีม 2026-12-01 (ทดลอง) — ย้ายจากท้าย frontend/index.html (frontend/CHANGES.md 187)
 ===================================================================================================
     GRID v1 — แก้ไขข้อมูลหลายรายการแบบตาราง Excel แล้วบันทึกครั้งเดียว · 2026-12-01
     · 07 สต๊อกอะไหล่ › ทะเบียนอะไหล่ › แท็บ "แก้ไขแบบตาราง"   · 02 ข้อมูลลูกค้า › รายชื่อลูกค้า › แท็บ "แก้ไขแบบตาราง"
     · พิมพ์ในช่องได้เลย · วางหลายช่องจาก Excel ได้ (Ctrl+V) · Enter / ลูกศรขึ้น-ลง = เลื่อนช่อง · ช่องที่แก้เป็นสีเหลือง
     · กติกาเดิมของระบบยังใช้: จำนวนคงเหลือแก้ไม่ได้ (ต้องตรวจนับ) · ต้นทุนที่มาจากใบรับสินค้า (FIFO) แก้ไม่ได้ · รหัสสินค้าห้ามซ้ำ
     ลบบล็อกนี้ = แท็บ "แก้ไขแบบตาราง" ว่าง (และลบบรรทัด grid ในบล็อก SUBTABS เพื่อเอาแท็บออก)
     =================================================================================================== 
*/
(()=>{
 const E=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const getP=(o,k)=>k.split('.').reduce((a,x)=>a==null?a:a[x],o);
 const setP=(o,k,v)=>{const ks=k.split('.');let a=o;for(let i=0;i<ks.length-1;i++)a=a[ks[i]]||(a[ks[i]]={});a[ks[ks.length-1]]=v;};
 const norm=(c,v)=>c.type==='num'?(String(v).trim()===''?(c.blank?'':0):(Number(String(v).replace(/,/g,''))||0)):String(v==null?'':v).trim();
 const same=(c,a,b)=>c.type==='num'?(Number(a)||0)===(Number(b)||0)&&(String(a??'')===''?'':'x')===(String(b??'')===''?'':'x')||(!c.blank&&(Number(a)||0)===(Number(b)||0)):String(a??'')===String(b??'');

 function make(o){
  const host=o.host;if(!host||host.dataset.dgg)return;host.dataset.dgg='1';
  const edits=new Map();let page=1,size=50,errId=null;
  host.innerHTML=`<div class="dgg-bar"><input type="text" class="q" placeholder="${E(o.qph)}" autocomplete="off">
    <label class="ck"><input type="checkbox" class="inc"> เฉพาะที่ข้อมูลยังไม่ครบ <b class="incn"></b></label>
    <span class="sp"></span><span class="st"></span>
    <button type="button" class="btn gh rs" disabled>ยกเลิกการแก้ไข</button><button type="button" class="btn pri sv" disabled>บันทึกทั้งหมด</button></div>
   <div class="dgg-wrap"><table class="dgg-tbl"><thead></thead><tbody></tbody></table></div>
   <div class="dgg-foot"><span class="dgg-leg">พิมพ์ในช่องได้เลย · วางหลายช่องจาก Excel ได้ (Ctrl+V) · Enter = ช่องถัดลงไป<i style="background:#fff3c4"></i>แก้ไขแล้ว ยังไม่บันทึก<i style="background:#fff5f4"></i>ข้อมูลยังไม่ครบ<i style="background:#f4f5f7"></i>แก้ที่นี่ไม่ได้</span>
    <span class="info"></span><select class="sz" aria-label="จำนวนแถวต่อหน้า"><option value="50">50 แถว</option><option value="100">100 แถว</option><option value="500">500 แถว</option></select><span class="pg"></span></div>`;
  const $=q=>host.querySelector(q),tb=$('tbody');
  const cols=()=>o.cols.filter(c=>!c.hide||!c.hide());
  const val=(r,c)=>{const e=edits.get(r.id);return e&&c.k in e?e[c.k]:getP(r,c.k);};
  const missCell=(r,c)=>!!c.miss&&c.miss(val(r,c),r,k=>val(r,o.cols.find(x=>x.k===k)));
  const missRow=r=>o.cols.some(c=>missCell(r,c));
  function list(){const q=$('.q').value.trim().toLowerCase(),inc=$('.inc').checked;
   return o.rows().filter(r=>(!q||o.text(r).toLowerCase().includes(q)||edits.has(r.id)&&false)&&(!inc||missRow(r)||edits.has(r.id)));}
  function status(){let cells=0;edits.forEach(e=>cells+=Object.keys(e).length);const n=edits.size;
   $('.st').innerHTML=n?`แก้ไขแล้ว <b>${n}</b> รายการ · <b>${cells}</b> ช่อง — ยังไม่บันทึก`:'';
   $('.sv').disabled=$('.rs').disabled=!n;$('.sv').textContent=n?`บันทึกทั้งหมด (${n})`:'บันทึกทั้งหมด';
   const m=o.rows().filter(missRow).length;$('.incn').textContent=m?'('+m+')':'';}
  function cellHtml(r,c){const v=val(r,c),e=edits.get(r.id),ed=e&&c.k in e,cls=[c.cls||'',ed?'ed':'',missCell(r,c)?'miss':''].join(' ');
   if(c.ro===true||(typeof c.ro==='function'&&c.ro(r)))return `<td class="ro ${c.cls||''}" title="${E(c.roTip||'แก้ที่นี่ไม่ได้')}">${E(c.fmt?c.fmt(v,r):v)}</td>`;
   if(c.type==='sel')return `<td class="${cls}"><select data-k="${c.k}">${c.opts().map(([k,l])=>`<option value="${E(k)}"${String(v??'')===String(k)?' selected':''}>${E(l)}</option>`).join('')}${c.opts().some(([k])=>String(k)===String(v??''))?'':`<option value="${E(v)}" selected>${E(v)}</option>`}</select></td>`;
   return `<td class="${cls}"><input type="text" data-k="${c.k}" class="${c.type==='num'?'num':''}" ${c.type==='num'?'inputmode="decimal"':''} value="${E(v)}" aria-label="${E(c.label)}"></td>`;}
  function render(){
   if(!o.can()){host.querySelector('.dgg-wrap').innerHTML='<div class="empty" style="padding:1.5rem">บัญชีนี้ไม่มีสิทธิแก้ไขข้อมูลส่วนนี้</div>';return;}
   const cs=cols(),all=list(),pages=Math.max(1,Math.ceil(all.length/size));page=Math.min(page,pages);
   const rows=all.slice((page-1)*size,page*size);
   $('thead').innerHTML='<tr><th class="n">#</th>'+cs.map(c=>`<th class="${c.req?'req':''} ${c.cls||''}" style="min-width:${c.w/16}rem">${E(c.label)}</th>`).join('')+'</tr>';
   tb.innerHTML=rows.length?rows.map((r,i)=>`<tr data-id="${E(r.id)}" class="${r.id===errId?'err':''}"><td class="n">${(page-1)*size+i+1}</td>${cs.map(c=>cellHtml(r,c)).join('')}</tr>`).join('')
    :`<tr><td class="ro" colspan="${cs.length+1}" style="padding:1.375rem;text-align:center">ไม่พบรายการตามเงื่อนไข</td></tr>`;
   $('.info').textContent=`พบ ${all.length} รายการ · หน้า ${page}/${pages}`;
   $('.pg').innerHTML=`<button type="button" data-p="-1" ${page<=1?'disabled':''} aria-label="หน้าก่อน">‹</button><button type="button" data-p="1" ${page>=pages?'disabled':''} aria-label="หน้าถัดไป">›</button>`;
   status();
  }
  function setCell(el,raw){const tr=el.closest('tr'),r=o.rows().find(x=>String(x.id)===tr.dataset.id),c=o.cols.find(x=>x.k===el.dataset.k);if(!r||!c)return;
   const v=norm(c,raw),orig=getP(r,c.k);let e=edits.get(r.id);
   if(c.type==='num'?(Number(v)||0)===(Number(orig)||0)&&((String(v)==='')===(String(orig??'')==='')||!c.blank):String(v)===String(orig??'')){ if(e){delete e[c.k];if(!Object.keys(e).length)edits.delete(r.id);} }
   else{ if(!e)edits.set(r.id,e={});e[c.k]=v; }
   const td=el.closest('td');td.classList.toggle('ed',!!(edits.get(r.id)&&c.k in edits.get(r.id)));
   /* ช่องอื่นในแถวเดียวกันอาจ "ครบ/ไม่ครบ" ตามค่าที่เพิ่งแก้ */
   [...tr.querySelectorAll('[data-k]')].forEach(x=>{const cc=o.cols.find(y=>y.k===x.dataset.k);x.closest('td').classList.toggle('miss',missCell(r,cc));});
   if(errId===r.id){errId=null;tr.classList.remove('err');}
   status();}
  tb.addEventListener('input',e=>{if(e.target.dataset.k)setCell(e.target,e.target.value);});
  tb.addEventListener('change',e=>{const t=e.target;if(!t.dataset.k)return;setCell(t,t.value);
   if(t.tagName==='INPUT'){const c=o.cols.find(x=>x.k===t.dataset.k),r=o.rows().find(x=>String(x.id)===t.closest('tr').dataset.id);if(r&&c)t.value=val(r,c)??'';}});
  tb.addEventListener('keydown',e=>{const t=e.target;if(!t.dataset||!t.dataset.k)return;
   const down=e.key==='Enter'||(e.key==='ArrowDown'&&t.tagName==='INPUT'),up=e.key==='ArrowUp'&&t.tagName==='INPUT';if(!down&&!up)return;
   const tr=t.closest('tr'),nx=down?tr.nextElementSibling:tr.previousElementSibling,el=nx&&nx.querySelector(`[data-k="${t.dataset.k}"]`);
   if(el){e.preventDefault();el.focus();if(el.select)el.select();}});
  /* วางหลายช่องจาก Excel: เริ่มที่ช่องที่เคอร์เซอร์อยู่ ไล่ไปทางขวาและลงล่าง (เฉพาะแถวที่แสดงอยู่ในหน้านี้) */
  tb.addEventListener('paste',e=>{const t=e.target;if(!t.dataset||!t.dataset.k)return;
   const txt=(e.clipboardData||window.clipboardData).getData('text');if(!/[\t\n]/.test(txt.replace(/[\r\n]+$/,'')))return;
   e.preventDefault();const lines=txt.replace(/\r/g,'').replace(/\n+$/,'').split('\n').map(l=>l.split('\t'));
   const trs=[...tb.rows],r0=trs.indexOf(t.closest('tr')),cs=cols(),c0=cs.findIndex(c=>c.k===t.dataset.k);let ok=0,skip=0;
   lines.forEach((ln,i)=>{const tr=trs[r0+i];if(!tr){skip+=ln.length;return;}
    ln.forEach((raw,j)=>{const c=cs[c0+j],el=c&&tr.querySelector(`[data-k="${c.k}"]`);if(!el){skip++;return;}let v=raw.trim();
     if(c.type==='sel'){const m=c.opts().find(([k,l])=>String(k).toLowerCase()===v.toLowerCase()||String(l).toLowerCase()===v.toLowerCase());if(!m){skip++;return;}v=m[0];}
     el.value=v;setCell(el,v);if(el.tagName==='INPUT'){const r=o.rows().find(x=>String(x.id)===tr.dataset.id);el.value=val(r,c)??'';}ok++;});});
   toast('วางข้อมูล '+ok+' ช่อง'+(skip?' · ข้าม '+skip+' ช่อง (นอกตาราง / แก้ไม่ได้ / ไม่ตรงตัวเลือก)':''));});
  $('.q').addEventListener('input',()=>{page=1;render();});
  $('.inc').addEventListener('change',()=>{page=1;render();});
  $('.sz').addEventListener('change',e=>{size=+e.target.value;page=1;render();});
  $('.pg').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b&&!b.disabled){page+=+b.dataset.p;render();host.querySelector('.dgg-wrap').scrollTop=0;}});
  $('.rs').addEventListener('click',()=>{edits.clear();errId=null;render();toast('ยกเลิกการแก้ไขที่ยังไม่บันทึกแล้ว');});
  $('.sv').addEventListener('click',()=>{
   if(!o.can())return toast('บัญชีนี้ไม่มีสิทธิแก้ไขข้อมูลส่วนนี้');
   const all=o.rows(),bad=o.validate(all,r=>{const e=edits.get(r.id);return k=>e&&k in e?e[k]:getP(r,k);},edits);
   if(bad){errId=bad.id;const i=list().findIndex(r=>r.id===bad.id);if(i>=0)page=Math.floor(i/size)+1;render();
    const tr=tb.querySelector('tr.err');if(tr)tr.scrollIntoView({block:'center'});return toast('ยังบันทึกไม่ได้ — '+bad.msg);}
   let n=0;edits.forEach((e,id)=>{const r=all.find(x=>x.id===id);if(!r)return;const old=JSON.parse(JSON.stringify(r));
    Object.entries(e).forEach(([k,v])=>setP(r,k,v));o.commit(r,old,Object.keys(e));n++;});
   edits.clear();errId=null;save();try{o.after();}catch(x){}render();toast('บันทึกแล้ว '+n+' รายการ');});
  new MutationObserver(()=>{if(host.offsetParent)render();}).observe(host,{attributes:true,attributeFilter:['class']});
  window.addEventListener('beforeunload',e=>{if(edits.size){e.preventDefault();e.returnValue='';}});
  o.api={render,edits};render();
 }

 function boot(){
  if(typeof DB==='undefined'||!window.DGTabs)return;
  const numMiss=v=>!(Number(v)>0),txtMiss=v=>!String(v??'').trim();
  /* ---------------- 07 ทะเบียนอะไหล่ ---------------- */
  const sp=document.getElementById('stkGridPane');
  if(sp)make({host:sp,qph:'ค้นหา รหัส / OEM / ชื่อ / แบรนด์ / หมวด',can:()=>can('stock.edit'),rows:()=>DB.stock,
   text:s=>[s.code,s.oem,s.name,s.brand,s.cat].join(' '),
   cols:[{k:'code',label:'รหัสสินค้า (อู่)',w:120,req:1,miss:txtMiss},{k:'oem',label:'รหัสอ้างอิง (OEM)',w:130},{k:'name',label:'ชื่อสินค้า',w:250,req:1,miss:txtMiss},
    {k:'cat',label:'หมวด',w:170,type:'sel',opts:()=>CATS.map(c=>[c,c]),miss:v=>!v||v==='อื่น ๆ'},{k:'brand',label:'แบรนด์',w:120},{k:'unit',label:'หน่วย',w:76,miss:txtMiss},
    {k:'qty',label:'คงเหลือ',w:80,ro:true,cls:'sc-qty',roTip:'ปรับยอดผ่าน “ตรวจนับสินค้า” เท่านั้น',fmt:v=>typeof qf==='function'?qf(v):v},
    {k:'cost',label:'ต้นทุน',w:96,type:'num',cls:'sc-cost',miss:numMiss,ro:s=>typeof pkgFifo!=='undefined'&&pkgFifo.touched&&pkgFifo.touched(s.id),roTip:'ต้นทุนมาจากใบรับสินค้า (FIFO) แก้ที่นี่ไม่ได้',fmt:v=>typeof money==='function'?money(v):v},
    {k:'pa',label:'ราคาขาย A',w:96,type:'num',cls:'sc-pa',miss:numMiss},{k:'pb',label:'ราคาขาย B',w:96,type:'num',cls:'sc-pb',miss:numMiss},{k:'pc',label:'ราคาขาย C',w:96,type:'num',cls:'sc-pc',miss:numMiss},
    {k:'min',label:'Min',w:70,type:'num',cls:'sc-minmax'},{k:'max',label:'Max',w:70,type:'num',cls:'sc-minmax'},
    {k:'zone',label:'โซน',w:76,type:'sel',cls:'sc-loc',opts:()=>[['','-'],...(typeof ZONES!=='undefined'?ZONES:[]).map(z=>[z,z])]},{k:'shelf',label:'ชั้นวาง',w:76,type:'num',blank:1,cls:'sc-loc'},
    {k:'warr',label:'ประกัน (เดือน)',w:104,type:'num',blank:1}],
   validate(all,get){const seen={};
    for(const s of all){const g=get(s),code=String(g('code')||'').trim(),name=String(g('name')||'').trim();
     if(!code)return{id:s.id,msg:'มีรายการที่รหัสสินค้าว่าง ('+(name||'ไม่มีชื่อ')+')'};if(!name)return{id:s.id,msg:'รหัส '+code+' ยังไม่มีชื่อสินค้า'};
     const k=code.toLowerCase();if(seen[k])return{id:s.id,msg:'รหัสสินค้า '+code+' ซ้ำกัน 2 รายการ'};seen[k]=1;
     for(const f of ['cost','pa','pb','pc','min','max'])if(Number(g(f))<0)return{id:s.id,msg:'รหัส '+code+' มีตัวเลขติดลบ'};}
    return null;},
   commit(s,old,keys){delete s.dgPending;try{stampRec(s,old);}catch(e){}
    try{logAudit('stock',{id:s.id,no:s.code},'save','แก้ไขแบบตาราง · '+s.name+(keys.includes('cost')?' · ต้นทุน '+money(old.cost)+' → '+money(s.cost)+' บาท':'')+' · '+keys.length+' ช่อง');}catch(e){}},
   after(){if(typeof renderStock==='function')renderStock();if(typeof renderCatBar==='function')renderCatBar();if(typeof refreshOpenDocStockViews==='function')refreshOpenDocStockViews();}});

  /* ---------------- 02 รายชื่อลูกค้า ---------------- */
  const cl=document.getElementById('c-list');
  if(cl&&!document.getElementById('custGridPane')){
   const cp=document.createElement('div');cp.id='custGridPane';cl.append(cp);
   /* แก้ 2026-12-04 (คำสั่งเจ้าของงาน): เมนูรายชื่อลูกค้ามี 4 แท็บ — "+ เพิ่มลูกค้า" เป็นแท็บที่ 2 ต่อจากรายชื่อลูกค้า · "พิมพ์ฟอร์มเปล่ารับรถ" แยกเป็นอีก 1 แท็บ
      ทั้งสองเป็นแท็บแบบปุ่มคำสั่ง (on): กดแล้วเปิดหน้าต่างเดิมของระบบทันที ด้วย onclick ชุดเดียวกับปุ่มเดิม (openCust() / openForms('intake'))
      → บัญชีที่ไม่มีสิทธิ์ "เพิ่ม" ของ 02 · รายชื่อลูกค้า ไม่เห็นแท็บ "+ เพิ่มลูกค้า" เหมือนที่ไม่เห็นปุ่มเดิม (13.js ซ่อนจากข้อความ onclick)
      ปุ่มเดิม 2 ปุ่มในกล่องตัวกรองถูกซ่อนด้วย CSS (CUST v1 ใน 94-dg-ux.css) · เพิ่มลูกค้า: สลับไปแท็บรายชื่อไว้ข้างหลัง บันทึกแล้วเห็นรายใหม่ในรายการทันที */
   DGTabs.make({host:cl,key:'cust',def:'list',level:2,tabs:[{id:'list',label:'รายชื่อลูกค้า',short:'รายชื่อ'},
    {id:'add',label:'+ เพิ่มลูกค้า',short:'+ เพิ่ม',on:'openCust()',act:T=>{if(T)T.show('list',true);}},
    {id:'grid',label:'แก้ไขแบบตาราง',short:'ตาราง',pick:el=>el===cp},
    {id:'forms',label:'พิมพ์ฟอร์มเปล่ารับรถ',short:'ฟอร์มเปล่า',on:"openForms('intake')"}]});
   const provs=()=>{const a=document.getElementById('aProv');return [['','-'],...(a?[...a.options].filter(x=>x.value).map(x=>[x.value,x.textContent]):[])];};
   make({host:cp,qph:'ค้นหา ชื่อ / บริษัท / ทะเบียนรถ / เบอร์โทร / เลขผู้เสียภาษี',can:()=>can('doc.custEdit'),rows:()=>DB.cust,
    text:c=>[c.name,c.company,c.tel,c.tel2,c.tax,c.addr&&c.addr.prov,typeof dgCustPlates==='function'?dgCustPlates(c.id):''].join(' '),   /* รอบ 16: ค้นด้วยทะเบียนรถได้ */
    cols:[{k:'type',label:'ประเภท',w:130,type:'sel',opts:()=>[['person','บุคคลธรรมดา'],['company','นิติบุคคล']]},{k:'name',label:'ชื่อเจ้าของ / ผู้ติดต่อ',w:210,req:1,miss:txtMiss},
     {k:'company',label:'ชื่อบริษัท',w:230,miss:(v,r,g)=>g('type')==='company'&&txtMiss(v)},{k:'branch',label:'สาขา',w:120},{k:'tax',label:'เลขผู้เสียภาษี',w:140,miss:(v,r,g)=>g('type')==='company'&&txtMiss(v)},
     {k:'tel',label:'โทรศัพท์',w:120,miss:txtMiss},{k:'tel2',label:'โทรศัพท์ 2',w:120},{k:'tier',label:'ระดับราคา',w:96,type:'sel',opts:()=>[['A','A'],['B','B'],['C','C']]},
     {k:'addr.no',label:'เลขที่',w:76},{k:'addr.village',label:'หมู่บ้าน / อาคาร',w:150},{k:'addr.moo',label:'หมู่',w:60},{k:'addr.soi',label:'ซอย',w:110},{k:'addr.road',label:'ถนน',w:130},
     {k:'addr.sub',label:'ตำบล / แขวง',w:130},{k:'addr.dist',label:'อำเภอ / เขต',w:130},{k:'addr.prov',label:'จังหวัด',w:150,type:'sel',opts:provs,miss:txtMiss},{k:'addr.zip',label:'รหัสไปรษณีย์',w:104},
     {k:'vehicles',label:'รถ',w:70,ro:true,roTip:'แก้ข้อมูลรถในหน้าต่างลูกค้า',fmt:v=>(v||[]).length+' คัน'}],
    validate(all,get){for(const c of all){if(!String(get(c)('name')||'').trim())return{id:c.id,msg:'มีลูกค้าที่ชื่อว่าง'};
      const z=String(get(c)('addr.zip')||'').trim();if(z&&!/^\d{5}$/.test(z))return{id:c.id,msg:'รหัสไปรษณีย์ของ '+get(c)('name')+' ต้องเป็นตัวเลข 5 หลัก'};}return null;},
    commit(c,old,keys){if(!c.addr)c.addr={};try{stampRec(c,old);}catch(e){}try{logAudit('cust',{id:c.id,no:c.name},'save','แก้ไขแบบตาราง · '+keys.length+' ช่อง');}catch(e){}},
    after(){if(typeof renderCust==='function')renderCust();if(typeof renderCustList==='function')renderCustList();}});
  }
 }
 if(document.readyState==='complete')setTimeout(boot,60);else window.addEventListener('load',()=>setTimeout(boot,60));
})();
