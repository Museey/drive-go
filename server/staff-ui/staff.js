// The staff web page (docs/STAFF-TOOLS.md "หน้าเว็บของทีมงาน"): signing in (password, then the authenticator app's
// code), every shop with its licence, one shop's actions and log, opening a shop, the sign-ups from the website. Everything shown is put in as text
// (textContent), never as HTML: names and notes come from shops and staff.
'use strict';
(() => {
  const $app = document.getElementById('app');
  const $top = document.getElementById('top');
  const $nav = document.getElementById('nav');
  const $who = document.getElementById('who');
  let me = null;

  // ---------- small helpers ----------
  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, String(v));
    }
    for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : String(c));
    return e;
  }
  const show = (...nodes) => { $app.replaceChildren(...nodes); const f = $app.querySelector('input:not([type=hidden]), select'); if (f) f.focus(); };
  const msg = (kind, text) => el('div', { class: `msg ${kind}`, role: kind === 'bad' ? 'alert' : 'status', text });
  let fieldNo = 0;
  function field(label, input, help) {
    const id = input.id || (input.id = `f${++fieldNo}`);
    return el('div', { class: 'field' }, el('label', { for: id }, label, help ? el('span', { class: 'help', text: ` ${help}` }) : null), input);
  }
  const input = (name, attrs = {}) => el('input', { name, type: 'text', autocomplete: 'off', ...attrs });
  const select = (name, options, value) => el('select', { name }, options.map(([v, t]) => el('option', { value: v, selected: v === value, text: t })));
  const values = form => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]).filter(([, v]) => v !== ''));

  const isoDay = d => d.toISOString().slice(0, 10);
  const dayMs = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const between = (a, b) => Math.round((dayMs(b) - dayMs(a)) / 86400000);
  const addDays = (s, n) => isoDay(new Date(dayMs(s) + n * 86400000));
  // dd/mm/yyyy in the Buddhist year, as the shops' screens write dates.
  const th = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${+s.slice(0, 4) + 543}` : '–';
  const when = t => { const d = new Date(t); return `${th(isoDay(new Date(d.getTime() + 7 * 3600000)))} ${new Date(d.getTime() + 7 * 3600000).toISOString().slice(11, 16)}`; };

  // ---------- the server ----------
  const T = {
    network: 'ติดต่อ server ไม่ได้ ลองใหม่อีกครั้ง',
    expired: 'หมดเวลา กรุณาเข้าสู่ระบบอีกครั้ง',
  };
  // This tab's sign-in (lib/staff.ts): kept for this tab only, so another tab signs in again, and a shop's page opened
  // in this tab removes it before its own scripts run (server/client/storage.ts). Never a cookie.
  const KEY = 'dg_ops';
  let token = '';
  try { token = sessionStorage.getItem(KEY) || ''; } catch {}
  const keep = t => { token = t || ''; try { if (token) sessionStorage.setItem(KEY, token); else sessionStorage.removeItem(KEY); } catch {} };

  async function api(path, data) {
    let res;
    const headers = { accept: 'application/json', ...token ? { authorization: `Bearer ${token}` } : {} };
    try {
      res = await fetch(`/api/ops/${path}`, data === undefined ? { headers }
        : { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(data) });
    } catch { throw new Error(T.network); }
    const body = await res.json().catch(() => ({}));
    if (typeof body.token === 'string') keep(body.token);
    if (res.status === 401) { keep(''); signInScreen(T.expired); throw Object.assign(new Error(T.expired), { silent: true }); }
    if (!res.ok) throw Object.assign(new Error(thai(body.error || `HTTP ${res.status}`)), { key: body.error });
    return body;
  }

  // The tools' messages (lib/licence-admin.ts, lib/shop-open.ts) in Thai; anything else as it is.
  const THAI = [
    [/^wrong$/, 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'],
    [/^locked$/, 'กรอกผิดหลายครั้ง กรุณารอ 15 นาทีแล้วลองใหม่'],
    [/^short$/, 'รหัสผ่านต้องยาวอย่างน้อย 12 ตัวอักษร'],
    [/^same$/, 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม'],
    [/^stage$/, 'ขั้นตอนนี้ทำไปแล้ว กรุณาโหลดหน้าใหม่'],
    [/^origin$/, 'คำขอนี้ไม่ได้มาจากหน้าเว็บทีมงาน'],
    [/^title is required/, 'ต้องใส่ชื่อเรื่อง'],
    [/^link: /, 'ลิงก์ต้องเป็นที่อยู่เว็บที่ขึ้นต้นด้วย https:// หรือ http://'],
    [/^file: too large/, 'ไฟล์ใหญ่เกิน 5 MB — ใช้ลิงก์แทน'],
    [/^file: clips are links/, 'คลิปวิดีโอและไฟล์เสียงแนบเป็นไฟล์ไม่ได้ — ใส่เป็นลิงก์แทน (เช่น YouTube แบบไม่เป็นสาธารณะ หรือ Google Drive)'],
    [/^file: not a doc file/, 'ไฟล์ชนิดนี้แนบกับเอกสารไม่ได้ (รับ PDF รูปภาพ Word Excel PowerPoint)'],
    [/^file: empty/, 'ไฟล์นี้ว่างเปล่า'],
    [/^item kind: remove the file first/, 'เปลี่ยนประเภทไม่ได้ขณะมีไฟล์แนบ — เอาไฟล์ออกก่อน'],
    [/^item kind: /, 'ต้องเลือกประเภท (เอกสาร หรือ คลิป)'],
    [/^no such item/, 'ไม่พบรายการนี้'],
    [/^question is required/, 'ต้องใส่คำถาม'],
    [/^answer is required/, 'ต้องใส่คำตอบ'],
    [/^code is required/, 'ต้องใส่รหัสร้าน'],
    [/^user is required/, 'ต้องใส่ชื่อผู้ใช้ของเจ้าของ'],
    [/^no free shop code/, 'สร้างรหัสร้านไม่ได้ กรุณาลองใหม่'],
    [/^code: 3/, 'รหัสร้านต้องเป็นตัวพิมพ์เล็ก ตัวเลข หรือขีด 3–32 ตัว และห้ามใช้ api, ops หรือรหัสร้านตัวอย่าง'],
    [/^a shop with code \S+ exists already|^exists already/, 'มีร้านที่ใช้รหัสนี้แล้ว'],
    [/^package: /, 'ต้องเลือกแพ็กเกจ'],
    [/^kind: /, 'ต้องเลือกประเภท (ทดลองใช้ หรือ อู่นำร่อง)'],
    [/^name is required/, 'ต้องใส่ชื่อร้าน'],
    [/^owner is required/, 'ต้องใส่ชื่อ-นามสกุลเจ้าของ'],
    [/^user: 2/, 'ชื่อผู้ใช้ต้องเป็นตัวพิมพ์เล็ก ตัวเลข จุด ขีด หรือขีดล่าง 2–40 ตัว'],
    [/not a day/, 'วันที่ไม่ถูกต้อง'],
    [/^years: /, 'จำนวนปีต้องเป็นจำนวนเต็ม 1–10'],
    [/has no licence yet/, 'ร้านนี้ยังไม่มีวันใช้งาน ให้เริ่มนับวันทดลองใช้หรือนำร่องก่อน'],
    [/has no licence$/, 'ร้านนี้ยังไม่มีวันใช้งาน'],
    [/^the new removal day must be after (\S+)/, m => `วันลบใหม่ต้องหลังวันที่ ${th(m[1])}`],
    [/already ends on (\S+)/, m => `ร้านนี้สิ้นสุดวันที่ ${th(m[1])} อยู่แล้ว`],
    [/the last day \S+ is before the first/, 'วันสุดท้ายอยู่ก่อนวันเริ่ม'],
    [/: the licence has not ended/, 'ร้านยังไม่หมดอายุ ยังไม่ต้องโทรแจ้ง'],
    [/: told on (\S+) already/, m => `จดว่าโทรแจ้งแล้วเมื่อ ${th(m[1])}`],
    [/: not due yet: from (\S+)/, m => `ยังไม่ถึงเวลาโทรแจ้ง (เริ่มได้วันที่ ${th(m[1])})`],
    [/data was removed on|data removed on/, 'ข้อมูลของร้านนี้ถูกลบแล้ว'],
    [/: no HQ account|: no account /, 'ไม่พบบัญชีนี้'],
    [/the shop has no owner account/, 'ร้านนี้ยังไม่มีบัญชีเจ้าของ'],
    [/^no shop with code/, 'ไม่พบร้านนี้'],
    [/has (\d+) branches: DriveGo BaziX has one/, m => `ร้านนี้มี ${m[1]} สาขา BaziX มีได้สาขาเดียว จึงเปลี่ยนเป็น BaziX ไม่ได้`],
    [/is a franchise chain/, 'ร้าน Franchise เปลี่ยนแพ็กเกจไม่ได้'],
    [/ is (biz|prox) already/, 'ร้านนี้ใช้แพ็กเกจนี้อยู่แล้ว'],
  ];
  function thai(error) {
    for (const [re, out] of THAI) { const m = String(error).match(re); if (m) return typeof out === 'function' ? out(m) : out; }
    return String(error);
  }

  // A form whose button waits for the server and shows what went wrong above the button.
  function submitting(form, run) {
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const button = form.querySelector('button[type=submit]');
      form.querySelector('.msg.bad')?.remove();
      button.disabled = true;
      try { await run(values(form)); } catch (e) {
        if (!e.silent) button.before(msg('bad', e.message));
      } finally { button.disabled = false; }
    });
    return form;
  }

  // ---------- signing in ----------
  function signedOutTop() { $top.hidden = true; me = null; }

  function signInScreen(note) {
    signedOutTop();
    const form = el('form', { class: 'card narrow', autocomplete: 'off' },
      el('h1', { text: 'เข้าสู่ระบบทีมงาน DriveGo' }),
      note ? msg('warn', note) : null,
      field('ชื่อผู้ใช้', input('login', { autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true })),
      field('รหัสผ่าน', input('password', { type: 'password', autocomplete: 'current-password', required: true })),
      el('button', { type: 'submit', class: 'primary', text: 'เข้าสู่ระบบ' }));
    show(submitting(form, async v => step((await api('sign-in', { login: v.login || '', password: v.password || '' })).next)));
  }

  function step(next) {
    if (next === 'password') return newPasswordScreen();
    if (next === 'app') return appScreen();
    if (next === 'code') return codeScreen();
    return start();
  }

  function newPasswordScreen() {
    const form = el('form', { class: 'card narrow' },
      el('h1', { text: 'ตั้งรหัสผ่านใหม่' }),
      el('p', { text: 'รหัสผ่านที่ใช้อยู่เป็นรหัสชั่วคราว ตั้งรหัสผ่านของคุณเองอย่างน้อย 12 ตัวอักษร (ไม่ต้องมีสัญลักษณ์ แต่ยิ่งยาวยิ่งดี)' }),
      field('รหัสผ่านใหม่', input('password', { type: 'password', autocomplete: 'new-password', minlength: 12, required: true })),
      field('พิมพ์รหัสผ่านใหม่อีกครั้ง', input('again', { type: 'password', autocomplete: 'new-password', required: true })),
      el('button', { type: 'submit', class: 'primary', text: 'บันทึกรหัสผ่าน' }));
    show(submitting(form, async v => {
      if ((v.password || '') !== (v.again || '')) throw new Error('รหัสผ่านสองช่องไม่ตรงกัน');
      step((await api('password', { password: v.password || '' })).next);
    }));
  }

  async function appScreen() {
    const s = await api('app');
    const form = el('form', { class: 'card narrow' },
      el('h1', { text: 'ตั้งค่าแอปยืนยันตัวตน' }),
      el('p', { text: 'ทุกครั้งที่เข้าสู่ระบบ นอกจากรหัสผ่านแล้วต้องใส่รหัส 6 หลักจากแอปในมือถือของคุณด้วย ตั้งค่าครั้งเดียว:' }),
      el('ol', { class: 'steps' },
        el('li', { text: 'ติดตั้งแอป Google Authenticator หรือ Microsoft Authenticator ในมือถือ' }),
        el('li', {}, 'ในแอป กดเพิ่มบัญชี (+) แล้วสแกน QR นี้',
          el('img', { class: 'qr', src: s.qr, alt: 'QR สำหรับแอปยืนยันตัวตน', width: 220, height: 220 }),
          el('span', { class: 'help', text: 'สแกนไม่ได้: เลือกใส่รหัสเอง แล้วพิมพ์รหัสนี้' }),
          el('div', { class: 'mono', 'data-secret': '', text: s.secret.replace(/(.{4})/g, '$1 ').trim() })),
        el('li', { text: 'พิมพ์รหัส 6 หลักที่แอปแสดงสำหรับ DriveGo' })),
      field('รหัส 6 หลัก', input('code', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7, required: true })),
      el('button', { type: 'submit', class: 'primary', text: 'ยืนยัน' }));
    show(submitting(form, async v => { await sendCode(v.code); start(); }));
  }

  async function sendCode(code) {
    try { await api('code', { code: code || '' }); } catch (e) {
      if (e.key === 'wrong') throw new Error('รหัสไม่ถูกต้อง หรือหมดเวลาแล้ว ลองรหัสใหม่ที่แอปแสดง');
      throw e;
    }
  }

  function codeScreen() {
    const form = el('form', { class: 'card narrow' },
      el('h1', { text: 'รหัสยืนยันตัวตน' }),
      el('p', { text: 'เปิดแอปยืนยันตัวตนในมือถือ แล้วพิมพ์รหัส 6 หลักของ DriveGo' }),
      field('รหัส 6 หลัก', input('code', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7, required: true })),
      el('button', { type: 'submit', class: 'primary', text: 'ยืนยัน' }));
    show(submitting(form, async v => { await sendCode(v.code); start(); }));
  }

  // ---------- signed in ----------
  const PAGES = [['#/', 'ร้านทั้งหมด'], ['#/signups', 'คำขอลงทะเบียน'], ['#/line-help', 'ผู้ช่วย LINE'], ['#/new', 'เปิดร้านใหม่'], ['#/catalog', 'คลังกลาง ProX'], ['#/library', 'ห้องข้อมูลเทคนิค'], ['#/techspec', 'สเปคเทคนิค'], ['#/me', 'บัญชีของฉัน']];
  function signedInTop() {
    $top.hidden = false;
    const here = location.hash.startsWith('#/shop/') ? '#/' : location.hash.startsWith('#/signup/') ? '#/signups' : (location.hash || '#/');
    $nav.replaceChildren(...PAGES.map(([href, text]) => el('a', { href, text, 'aria-current': href === here ? 'page' : null })));
    $who.replaceChildren(el('span', { text: `${me.name} (${me.login})` }),
      el('button', { type: 'button', text: 'ออกจากระบบ', onclick: async () => {
        await api('sign-out', {}).catch(() => {});
        keep('');
        history.replaceState(null, '', location.pathname);   // the next sign-in starts at the list
        signInScreen();
      } }));
  }

  async function route() {
    if (!me) return;
    signedInTop();
    const h = location.hash || '#/';
    try {
      if (h.startsWith('#/shop/')) return await shopScreen(decodeURIComponent(h.slice(7)));
      if (h === '#/new') return newShopScreen();
      if (h === '#/signups') return await signupsScreen();
      if (h.startsWith('#/signup/')) return await signupScreen(Number(h.slice(9)));
      if (h === '#/line-help') return await lineHelpScreen();
      if (h === '#/catalog') return await catalogScreen();
      if (h === '#/library') return await libraryScreen();
      if (h === '#/techspec') return await techScreen();
      if (h === '#/me') return myAccountScreen();
      return await listScreen();
    } catch (e) {
      if (!e.silent) show(msg('bad', e.message));
    }
  }

  const PKG = { biz: 'BaziX', prox: 'ProX', franchise: 'Franchise' };   /* BaziX: the owner, 2026-11-20 */
  const KIND = { trial: 'ทดลองใช้', pilot: 'อู่นำร่อง', paid: 'จ่ายแล้ว' };
  // What a shop needs from staff, or where it stands, as one tag.
  function state(s, today) {
    const l = s.licence;
    if (s.status === 'removed' || l?.removedOn) return ['ลบข้อมูลแล้ว', ''];
    if (s.due === 'notice') return ['ต้องโทรแจ้งร้าน', 'bad'];
    if (s.due === 'delete') return ['จะลบข้อมูลคืนนี้', 'bad'];
    if (s.due === 'purge') return ['จะลบประวัติคืนนี้', 'warn'];
    if (s.status === 'suspended') return ['ระงับ', 'bad'];
    if (!l) return ['ยังไม่มีวันใช้งาน', 'warn'];
    if (today > l.end) return l.noticeSentOn ? [`โทรแจ้งแล้ว ${th(l.noticeSentOn)}`, 'warn'] : ['หมดอายุ (อ่านอย่างเดียว)', 'warn'];
    if (between(today, l.end) <= 30) return ['ใกล้หมดอายุ', 'warn'];
    return ['ใช้งานได้', 'ok'];
  }
  const left = (l, today) => !l ? '–' : today > l.end ? 'หมดแล้ว' : `${between(today, l.end)} วัน`;

  async function listScreen() {
    const { shops, today } = await api('shops');
    const search = input('q', { type: 'search', placeholder: 'ค้นหารหัสร้าน ชื่อร้าน หรือช่องทางติดต่อ', 'aria-label': 'ค้นหา' });
    const filter = select('filter', [['all', 'ทุกร้าน'], ['soon', 'หมดอายุแล้ว หรือภายใน 30 วัน'], ['call', 'ต้องโทรแจ้งร้าน']], 'all');
    filter.setAttribute('aria-label', 'แสดง');
    const body = el('tbody');
    const count = el('p', { class: 'muted' });
    const draw = () => {
      const q = search.value.trim().toLowerCase();
      const rows = shops.filter(s => (!q || [s.code, s.name, s.licence?.contact].some(x => String(x || '').toLowerCase().includes(q)))
        && (filter.value === 'all' || (filter.value === 'call' ? s.due === 'notice' : !s.licence || between(today, s.licence.end) <= 30)));
      body.replaceChildren(...rows.map(s => {
        const [label, kind] = state(s, today);
        const open = () => { location.hash = `#/shop/${encodeURIComponent(s.code)}`; };
        return el('tr', { class: 'link', tabindex: 0, onclick: open, onkeydown: e => { if (e.key === 'Enter') open(); } },
          el('td', { class: 'mono', text: s.code }), el('td', { text: s.name || '–' }), el('td', { text: PKG[s.package] || s.package }),
          el('td', { text: s.licence ? KIND[s.licence.kind] || s.licence.kind : '–' }), el('td', { text: th(s.licence?.end) }),
          el('td', { text: left(s.licence, today) }), el('td', { text: th(s.licence?.deleteOn) }),
          el('td', {}, el('span', { class: `tag ${kind}`, text: label })));
      }));
      count.textContent = `${rows.length} จาก ${shops.length} ร้าน · วันนี้ ${th(today)}`;
    };
    search.addEventListener('input', draw);
    filter.addEventListener('change', draw);
    draw();
    show(el('h1', { text: 'ร้านทั้งหมด' }), el('div', { class: 'toolbar' }, search, filter), count,
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['รหัสร้าน', 'ชื่อร้าน', 'แพ็กเกจ', 'ประเภท', 'วันสุดท้าย', 'เหลือ', 'วันลบข้อมูล', 'สถานะ'].map(t => el('th', { text: t })))),
        body)));
    search.focus();
  }

  // A temporary password, shown once.
  const passwordCard = (rows, extra) => el('div', { class: 'secret', role: 'status' },
    el('dl', {}, rows.map(([k, v]) => [el('dt', { text: k }), el('dd', { class: 'mono', text: v })])),
    el('p', { text: 'บอกเจ้าของร้านทางโทรศัพท์เท่านั้น ไม่ส่งทางแชตหรืออีเมล และไม่จดไว้ หน้านี้จะไม่แสดงรหัสนี้อีก ให้เจ้าของเปลี่ยนรหัสเองหลังเข้าระบบ' }),
    extra || null);

  const ACTION = { new: 'เปิดร้าน', open: 'เริ่มนับวันใหม่', renew: 'ต่ออายุ', postpone: 'เลื่อนวันลบข้อมูล', close: 'ปิดร้าน',
    contact: 'แก้ช่องทางติดต่อ', package: 'เปลี่ยนแพ็กเกจ', notice: 'โทรแจ้งแล้ว', password: 'ตั้งรหัสผ่านใหม่', delete: 'ลบข้อมูล', purge: 'ลบประวัติ' };
  function summary(action, d) {
    d = d || {};
    const parts = [];
    if (d.after?.end) parts.push(`ถึง ${th(d.after.end)}`);
    if (action === 'renew') parts.push(`${d.years} ปี จ่ายวันที่ ${th(d.paidOn)}`);
    if (action === 'postpone') parts.push(`วันลบ ${th(d.from)} → ${th(d.to)}`);
    if (action === 'notice') parts.push(`ลบวันที่ ${th(d.removalOn)}`);
    if (action === 'new') parts.push(`${PKG[d.pkg] || d.pkg} ${KIND[d.kind] || d.kind} ${th(d.start)}–${th(d.end)} ผู้ใช้ ${d.user}`);
    if (action === 'password') parts.push(`ผู้ใช้ ${d.user}`);
    if (action === 'package') parts.push(`${PKG[d.from] || d.from} → ${PKG[d.to] || d.to}`);
    if (d.contact && (action === 'contact' || action === 'open')) parts.push(`ติดต่อ: ${d.contact}`);
    if (d.note) parts.push(`หมายเหตุ: ${d.note}`);
    return parts.join(' · ');
  }

  // notice: what the last action said, shown above the buttons of the page drawn again.
  async function shopScreen(code, notice = []) {
    const { shop: s, log, accounts, today } = await api(`shops/${encodeURIComponent(code)}`);
    const l = s.licence;
    const [label, kind] = state(s, today);
    const out = el('div', { 'aria-live': 'polite' }, notice);
    const panel = el('div', { class: 'panel', hidden: true });
    const done = (text, extra) => () => shopScreen(code, [msg('ok', text), extra || null]);

    // One action's form under the buttons; `fill` gives its fields, `run` sends it.
    const forms = {
      password: ['ตั้งรหัสผ่านใหม่ให้เจ้าของร้าน', () => [
        msg('warn', 'ก่อนตั้งรหัสใหม่ โทรกลับไปที่เบอร์ที่ร้านให้ไว้ (ไม่ใช่เบอร์ที่โทรเข้ามา) แล้วถามชื่อ-นามสกุลเจ้าของและเลขผู้เสียภาษีของร้านให้ตรงก่อน'),
        s.package === 'franchise' && accounts.length ? field('บัญชี', select('user', accounts.map(a => [a.user, `${a.user} · ${a.name || a.role}${a.active ? '' : ' (ระงับ)'}`]),
          (accounts.find(a => a.role === 'HQ') || accounts[0]).user)) : null,
        el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'verified', value: '1', required: true }), 'โทรกลับและยืนยันตัวตนเจ้าของร้านแล้ว'),
      ], async v => {
        const r = await api(`shops/${encodeURIComponent(code)}`, { action: 'password', user: v.user });
        await done('ตั้งรหัสผ่านใหม่แล้ว รหัสเดิมใช้ไม่ได้ทันที', passwordCard([['ชื่อผู้ใช้', r.user], ['รหัสผ่านชั่วคราว', r.password]]))();
      }, 'danger'],
      renew: ['ต่ออายุ (ร้านจ่ายเงินแล้ว)', () => [
        el('p', { class: 'help', text: 'นับต่อจากวันสุดท้ายถ้ายังไม่หมดอายุ ถ้าหมดแล้วนับจากวันที่จ่าย ร้านกลับมาบันทึกได้ทันทีและข้อมูลจะไม่ถูกลบ' }),
        el('div', { class: 'grid2' },
          field('จำนวนปี', input('years', { type: 'number', min: 1, max: 10, value: 1, required: true })),
          field('วันที่จ่ายเงิน', input('paidOn', { type: 'date', value: today, required: true }))),
        field('หมายเหตุ', input('note', { placeholder: 'เช่น เลขที่ใบเสร็จ หรือช่องทางที่จ่าย' })),
      ], async v => { await api(`shops/${encodeURIComponent(code)}`, { action: 'renew', ...v }); await done('ต่ออายุแล้ว')(); }],
      /* BaziX ↔ ProX (owner 2026-11-20): the data and the licence's dates stay; back to BaziX only with one branch */
      ...(s.package === 'biz' || s.package === 'prox' ? { package: [`เปลี่ยนเป็น ${s.package === 'biz' ? 'ProX' : 'BaziX'}`, () => [
        el('p', { class: 'help', text: 'ข้อมูลของร้านอยู่ครบ วันเริ่มและวันสุดท้ายเท่าเดิม (ส่วนต่างราคาตกลงกับร้านนอกระบบ) ทุกเครื่องที่เปิดร้านอยู่ต้องเข้าระบบใหม่' }),
        s.package === 'prox' ? msg('warn', 'เปลี่ยนเป็น BaziX ได้เฉพาะร้านที่มีสาขาเดียว') : null,
        field('หมายเหตุ', input('note', { placeholder: 'เช่น ร้านขอเปลี่ยน จ่ายส่วนต่างแล้ว' })),
      ], async v => {
        const r = await api(`shops/${encodeURIComponent(code)}`, { action: 'package', to: s.package === 'biz' ? 'prox' : 'biz', note: v.note });
        await done(`เปลี่ยนเป็น ${PKG[r.to] || r.to} แล้ว`)();
      }] } : {}),
      postpone: ['เลื่อนวันลบข้อมูล', () => [
        el('p', { class: 'help', text: `วันลบตอนนี้ ${th(l?.deleteOn)} ใส่วันใหม่ หรือจำนวนวันที่เลื่อนออกไป อย่างใดอย่างหนึ่ง ร้านจะต้องถูกโทรแจ้งใหม่ 30 วันก่อนวันลบใหม่` }),
        el('div', { class: 'grid2' }, field('เลื่อนไปวันที่', input('to', { type: 'date' })), field('หรือเลื่อนออกไป (วัน)', input('days', { type: 'number', min: 1 }))),
        field('หมายเหตุ', input('note')),
      ], async v => { await api(`shops/${encodeURIComponent(code)}`, { action: 'postpone', ...v }); await done('เลื่อนวันลบข้อมูลแล้ว')(); }],
      close: ['ปิดร้าน', () => [
        msg('warn', 'หลังวันสุดท้าย ร้านเข้าระบบ ดู พิมพ์ และส่งออกข้อมูลได้ แต่แก้ไขไม่ได้ และข้อมูลจะถูกลบ 90 วันหลังวันสุดท้าย (ต้องโทรแจ้งก่อน 30 วัน)'),
        field('วันสุดท้ายที่ใช้งาน', input('lastDay', { type: 'date', value: addDays(today, -1), required: true }), 'ค่าตั้งต้นคือเมื่อวาน = แก้ไขไม่ได้ตั้งแต่ตอนนี้'),
        field('หมายเหตุ', input('note', { placeholder: 'เช่น ร้านขอยกเลิก' })),
      ], async v => { await api(`shops/${encodeURIComponent(code)}`, { action: 'close', ...v }); await done('ปิดร้านแล้ว')(); }, 'danger'],
      told: ['จดว่าโทรแจ้งร้านแล้ว', () => [
        el('p', { class: 'help', text: 'จดหลังโทรบอกร้านแล้วว่าข้อมูลจะถูกลบ ข้อมูลจะถูกลบไม่เร็วกว่า 30 วันหลังวันที่จด' }),
        field('หมายเหตุ', input('note', { placeholder: 'คุยกับใคร เบอร์อะไร' })),
      ], async v => {
        const r = await api(`shops/${encodeURIComponent(code)}`, { action: 'told', ...v });
        await done(`จดแล้ว ข้อมูลจะถูกลบวันที่ ${th(r.removalOn)}`)();
      }],
      contact: ['แก้ช่องทางติดต่อ', () => [
        field('ช่องทางติดต่อ', el('textarea', { name: 'contact', text: l?.contact || '' }), 'ใครที่ต้องโทรหาเรื่องต่ออายุและการลบข้อมูล'),
      ], async v => { await api(`shops/${encodeURIComponent(code)}`, { action: 'contact', contact: v.contact || '' }); await done('บันทึกช่องทางติดต่อแล้ว')(); }],
      open: ['เริ่มนับวันทดลองใช้ / นำร่องใหม่', () => [
        msg('warn', 'แทนวันเริ่มและวันสุดท้ายเดิมของร้านทั้งหมด ใช้กับร้านที่ยังไม่มีวันใช้งาน หรือเปลี่ยนจากทดลองใช้เป็นอู่นำร่อง'),
        el('div', { class: 'grid2' },
          field('ประเภท', select('kind', [['trial', 'ทดลองใช้ 60 วัน'], ['pilot', 'อู่นำร่อง 1 ปี']], l?.kind === 'pilot' ? 'pilot' : 'trial')),
          field('เริ่มนับจากวันที่', input('from', { type: 'date', value: today, required: true }))),
      ], async v => { await api(`shops/${encodeURIComponent(code)}`, { action: 'open', ...v }); await done('เริ่มนับวันใหม่แล้ว')(); }],
    };
    const removed = s.status === 'removed' || !!l?.removedOn;
    const buttons = removed ? [] : Object.entries(forms).map(([key, [title, fill, run, style]]) => el('button', {
      type: 'button', text: title, onclick: () => {
        out.replaceChildren();
        const form = el('form', {}, el('h2', { text: title }), fill(),
          el('div', { class: 'actions' }, el('button', { type: 'submit', class: style || 'primary', text: title }),
            el('button', { type: 'button', text: 'ยกเลิก', onclick: () => { panel.hidden = true; } })));
        panel.replaceChildren(submitting(form, run));
        panel.hidden = false;
        form.querySelector('input:not([type=checkbox]), select, textarea')?.focus();
      },
    }));

    show(el('a', { class: 'back', href: '#/', text: '← ร้านทั้งหมด' }),
      el('div', { class: 'card' },
        el('h1', {}, s.name || s.code, ' ', el('span', { class: `tag ${kind}`, text: label })),
        el('dl', { class: 'info' },
          el('dt', { text: 'รหัสร้าน' }), el('dd', { class: 'mono', text: s.code }),
          el('dt', { text: 'แพ็กเกจ' }), el('dd', { text: PKG[s.package] || s.package }),
          el('dt', { text: 'ประเภท' }), el('dd', { text: l ? KIND[l.kind] || l.kind : 'ยังไม่มีวันใช้งาน' }),
          el('dt', { text: 'วันเริ่ม' }), el('dd', { text: th(l?.start) }),
          el('dt', { text: 'วันสุดท้าย' }), el('dd', { text: l ? `${th(l.end)} (${left(l, today)})` : '–' }),
          el('dt', { text: 'วันลบข้อมูล' }), el('dd', { text: th(l?.deleteOn) }),
          el('dt', { text: 'โทรแจ้งเรื่องลบเมื่อ' }), el('dd', { text: th(l?.noticeSentOn) }),
          el('dt', { text: 'ช่องทางติดต่อ' }), el('dd', { text: l?.contact || '–' }),
          el('dt', { text: s.package === 'franchise' ? 'บัญชีของเครือ' : 'ชื่อผู้ใช้ของเจ้าของ' }),
          el('dd', { class: 'mono', text: accounts.map(a => a.user).join(', ') || '–' })),
        buttons.length ? el('div', { class: 'actions shop-actions' }, buttons) : null,
        out, panel),
      el('h2', { text: 'ประวัติ' }),
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['เมื่อ', 'โดย', 'ทำอะไร', 'รายละเอียด'].map(t => el('th', { text: t })))),
        el('tbody', {}, log.length ? log.map(r => el('tr', {}, el('td', { text: when(r.at) }), el('td', { text: r.actor }),
          el('td', { text: ACTION[r.action] || r.action }), el('td', { class: 'wrap', text: summary(r.action, r.detail) })))
          : el('tr', {}, el('td', { colspan: 4, class: 'muted', text: 'ยังไม่มี' }))))));
  }

  // The fields of a new shop (lib/staff-shops.ts openShop): empty, or from a sign-up (p).
  function shopFields(p = {}) {
    return [
      el('div', { class: 'grid2' },
        field('แพ็กเกจ', select('pkg', [['biz', 'BaziX'], ['prox', 'ProX'], ['franchise', 'Franchise (เครือ)']], p.pkg || 'biz')),
        field('ประเภท', select('kind', [['trial', 'ทดลองใช้ 60 วัน'], ['pilot', 'อู่นำร่อง 1 ปี']], 'trial')),
        field('เริ่มนับจากวันที่', input('from', { type: 'date' }), 'ไม่ใส่ = วันนี้')),
      el('div', { class: 'grid2' },
        field('ชื่อร้าน / ชื่อเครือ', input('name', { required: true, value: p.name })),
        field('ชื่อ-นามสกุลเจ้าของ', input('owner', { required: true, value: p.owner })),
        field('ชื่อผู้ใช้ของเจ้าของ', input('user', { required: true, autocapitalize: 'none', spellcheck: 'false', pattern: '[a-z0-9._\\-]{2,40}', value: p.user || undefined }),
          'ตัวพิมพ์เล็ก ตัวเลข จุด ขีด หรือขีดล่าง 2–40 ตัว (Franchise: บัญชี HQ) · รหัสร้านเป็นเลข 6 หลักที่ระบบสร้างให้'),
        field('เลขประจำตัวผู้เสียภาษี', input('taxId', { inputmode: 'numeric', value: p.taxId })),
        field('โทรศัพท์', input('tel', { type: 'tel', value: p.tel })),
        field('อีเมล', input('email', { type: 'email', value: p.email }))),
      field('ที่อยู่', input('addr', { value: p.addr })),
      el('div', { class: 'grid2' }, field('รหัสไปรษณีย์', input('zip', { inputmode: 'numeric', value: p.zip })),
        field('ช่องทางติดต่อ', input('contact', { placeholder: 'เช่น คุณแดง 081-234-5678', value: p.owner ? `${p.owner} ${p.tel}` : undefined }), 'เรื่องต่ออายุและการลบข้อมูล')),
    ];
  }

  function newShopScreen() {
    const out = el('div');
    const form = el('form', { class: 'card' },
      el('h1', { text: 'เปิดร้านใหม่' }),
      el('p', { class: 'help', text: 'ร้านใหม่เป็นร้านว่าง (ไม่มีข้อมูลตัวอย่าง) มีบัญชีเจ้าของร้าน ข้อมูลจดทะเบียนจะไปอยู่ในเมนู 10 ตั้งค่าองค์กรตอนเจ้าของเข้าครั้งแรก' }),
      shopFields(),
      el('button', { type: 'submit', class: 'primary', text: 'เปิดร้าน' }));
    show(out, submitting(form, async v => {
      const r = await api('shops', v);
      form.reset();
      out.replaceChildren(msg('ok', `เปิดร้าน ${r.code} แล้ว ใช้ได้ถึง ${th(r.end)}`),
        passwordCard([['รหัสร้าน', r.code], ['ที่อยู่ร้าน', `/${r.code}/`], ['ชื่อผู้ใช้', r.user], ['รหัสผ่านชั่วคราว', r.password]],
          el('a', { href: `#/shop/${encodeURIComponent(r.code)}`, text: 'ดูร้านนี้ →' })));
      window.scrollTo(0, 0);
    }));
  }

  // ---------- sign-ups from the website (lib/signup.ts; the owner's request of 2026-11-20) ----------
  const SIGNUP_STATE = { new: ['ใหม่', 'warn'], approved: ['อนุมัติแล้ว', 'ok'], rejected: ['ปฏิเสธ', ''] };
  const NO_MAIL = 'ยังไม่ได้ตั้งค่าการส่งอีเมล: อนุมัติแล้วหน้านี้แสดงรหัสผ่านชั่วคราวให้โทรแจ้งเจ้าของร้าน';

  async function signupsScreen() {
    const { signups, mail } = await api('signups');
    const fresh = signups.filter(x => x.status === 'new').length;
    show(el('h1', { text: 'คำขอลงทะเบียน' }),
      el('p', { class: 'muted', text: `คำขอจากฟอร์มลงทะเบียนทดลองใช้บนหน้าเว็บ · ใหม่ ${fresh} รายการ` }),
      mail ? null : msg('warn', NO_MAIL),
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['วันที่', 'ชื่ออู่', 'เจ้าของ', 'โทรศัพท์', 'อีเมล', 'แพ็กเกจ', 'สถานะ'].map(t => el('th', { text: t })))),
        el('tbody', {}, signups.length ? signups.map(x => {
          const [label, kind] = SIGNUP_STATE[x.status] || [x.status, ''];
          const open = () => { location.hash = `#/signup/${x.id}`; };
          return el('tr', { class: 'link', tabindex: 0, onclick: open, onkeydown: e => { if (e.key === 'Enter') open(); } },
            el('td', { text: when(x.at) }), el('td', { text: x.name }), el('td', { text: x.owner }), el('td', { text: x.tel }),
            el('td', { text: x.email }), el('td', { text: PKG[x.pkg] || x.pkg }),
            el('td', {}, el('span', { class: `tag ${kind}`, text: x.status === 'approved' && x.shopCode ? `${label} · ${x.shopCode}` : label })));
        }) : el('tr', {}, el('td', { colspan: 7, class: 'muted', text: 'ยังไม่มีคำขอ' }))))));
  }

  async function signupScreen(id) {
    const { signups, mail } = await api('signups');
    const x = signups.find(r => Number(r.id) === id);
    if (!x) { show(msg('bad', 'ไม่พบคำขอนี้'), el('a', { href: '#/signups', text: '← คำขอลงทะเบียน' })); return; }
    const [label, kind] = SIGNUP_STATE[x.status] || [x.status, ''];
    const rows = [['วันที่ส่ง', when(x.at)], ['แพ็กเกจที่เลือก', PKG[x.pkg] || x.pkg], ['ชื่ออู่', x.name], ['เจ้าของ', x.owner], ['ชื่อผู้ใช้ที่ขอ', x.user || '–'], ['โทรศัพท์', x.tel],
      ['อีเมล', x.email], ['เลขประจำตัวผู้เสียภาษี', x.taxId || '–'], ['ที่อยู่', [x.addr, x.zip].filter(Boolean).join(' ') || '–'],
      ['สิ่งที่อยากให้ระบบช่วย', x.note || '–'], ['ความยินยอม', x.consent]];
    if (x.status !== 'new') rows.push(['ตัดสินโดย', `${x.decidedBy || '–'} ${x.decidedAt ? when(x.decidedAt) : ''}`]);
    if (x.shopCode) rows.push(['ร้านที่เปิด', x.shopCode]);
    if (x.status === 'approved') rows.push(['อีเมลเข้าระบบ', x.mailedAt ? `ส่งแล้ว ${when(x.mailedAt)}` : `ไม่ได้ส่ง (${x.mailError || '–'})`]);
    if (x.decisionNote) rows.push(['หมายเหตุ', x.decisionNote]);
    const head = [el('p', {}, el('a', { href: '#/signups', text: '← คำขอลงทะเบียน' })),
      el('h1', {}, x.name, ' ', el('span', { class: `tag ${kind}`, text: label })),
      el('div', { class: 'card' }, el('dl', { class: 'facts' }, rows.map(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])))];
    if (x.status !== 'new') { show(...head, x.shopCode ? el('a', { href: `#/shop/${encodeURIComponent(x.shopCode)}`, text: 'ดูร้านนี้ →' }) : null); return; }
    const out = el('div');
    const approve = el('form', { class: 'card' },
      el('h2', { text: 'อนุมัติและเปิดร้าน' }),
      el('p', { class: 'help', text: mail ? `ตรวจข้อมูลแล้วกดอนุมัติ ระบบสร้างรหัสร้าน 6 หลัก เปิดร้าน แล้วส่งรหัสร้าน ชื่อผู้ใช้ และรหัสผ่านชั่วคราวไปที่อีเมลด้านล่าง` : NO_MAIL }),
      shopFields(x),
      el('button', { type: 'submit', class: 'primary', text: 'อนุมัติและเปิดร้าน' }));
    const reject = el('form', { class: 'card' },
      el('h2', { text: 'ปฏิเสธคำขอ' }),
      field('หมายเหตุ', input('note', { placeholder: 'เช่น ข้อมูลไม่ครบ ติดต่อไม่ได้' })),
      el('button', { type: 'submit', text: 'ปฏิเสธคำขอ' }));
    show(...head, out, approve, reject);
    submitting(approve, async v => {
      const r = await api(`signups/${id}`, { ...v, action: 'approve' });
      approve.remove(); reject.remove();
      out.replaceChildren(r.mailed
        ? msg('ok', `เปิดร้าน ${r.code} แล้ว ใช้ได้ถึง ${th(r.end)} · ส่งชื่อผู้ใช้และรหัสผ่านชั่วคราวไปที่ ${r.email} แล้ว`)
        : msg('warn', `เปิดร้าน ${r.code} แล้ว ใช้ได้ถึง ${th(r.end)} · ${r.mailError === 'not-configured' ? 'ยังไม่ได้ตั้งค่าการส่งอีเมล' : `ส่งอีเมลไม่ได้ (${r.mailError})`} โทรแจ้งเจ้าของร้าน`),
      r.mailed ? el('a', { href: `#/shop/${encodeURIComponent(r.code)}`, text: 'ดูร้านนี้ →' })
        : passwordCard([['รหัสร้าน', r.code], ['ที่อยู่ร้าน', `/${r.code}/`], ['ชื่อผู้ใช้', r.user], ['รหัสผ่านชั่วคราว', r.password]],
          el('a', { href: `#/shop/${encodeURIComponent(r.code)}`, text: 'ดูร้านนี้ →' })));
      window.scrollTo(0, 0);
    });
    submitting(reject, async v => {
      await api(`signups/${id}`, { ...v, action: 'reject' });
      await signupScreen(id);
    });
  }

  // ---------- น้องโก, the LINE helper (lib/help-staff.ts; PLAN-line-chatbot-2026-12-10.md) ----------
  const HANDOFF_WHY = { money: 'เงิน/ค่าบริการ', broken: 'ระบบพัง/ข้อมูลหาย', login: 'เข้าระบบไม่ได้', tax: 'บัญชี/ภาษี', complaint: 'ร้องเรียน',
    human: 'ขอคุยกับเจ้าหน้าที่', unknown: 'คู่มือไม่มี', confused: 'อธิบายสองรอบยังไม่เข้าใจ', limit: 'เกินเพดานคำถาม', error: 'น้องโกตอบไม่ได้' };
  const HELP_ACTION = { answer: ['ตอบแล้ว', 'ok'], ask: ['ถามกลับ', ''], handoff: ['ส่งต่อทีม', 'warn'], error: ['ตอบไม่ได้', 'bad'], limit: ['เกินเพดาน', 'warn'] };
  const BAHT_PER_USD = 35;
  const baht = usd => `${(usd * BAHT_PER_USD).toLocaleString('th-TH', { maximumFractionDigits: 0 })} บาท`;

  async function lineHelpScreen(note) {
    const d = await api('line-help');
    const filter = el('select', { 'aria-label': 'แสดง' }, [['all', 'ทุกคำถาม'], ['missed', 'ที่น้องโกตอบไม่ได้หรือลูกค้ากดยังไม่เข้าใจ'], ['opus', 'ที่ไปถึงรอบสอง (Opus)']]
      .map(([v, t]) => el('option', { value: v, text: t })));
    const logBody = el('tbody');
    const approveOut = el('div');
    function approveForm(row) {
      const form = el('form', { class: 'card' },
        el('h2', { text: 'ใช้คำตอบนี้' }),
        el('p', { class: 'help', text: 'น้องโกใช้คำตอบที่รับรองแล้วก่อนคู่มือทันทีโดยไม่ต้อง deploy · ห้ามใส่ชื่อ เบอร์โทร หรือข้อมูลของร้าน' }),
        field('คำถาม', el('textarea', { name: 'question', rows: 2, required: true, text: row ? row.question : '' })),
        field('คำตอบ', el('textarea', { name: 'answer', rows: 6, required: true, text: row ? row.answer : '' })),
        el('button', { type: 'submit', class: 'primary', text: 'บันทึกคำตอบที่รับรอง' }),
        el('button', { type: 'button', text: 'ยกเลิก', onclick: () => approveOut.replaceChildren() }));
      approveOut.replaceChildren(form);
      form.scrollIntoView({ block: 'center' });
      submitting(form, async v => {
        await api('line-help', { action: 'approve', question: v.question || '', answer: v.answer || '', fromLog: row ? row.id : null });
        await lineHelpScreen(msg('ok', 'บันทึกคำตอบที่รับรองแล้ว น้องโกใช้ตั้งแต่คำถามถัดไป'));
      });
    }
    const fillLog = () => {
      const rows = d.log.filter(x => filter.value === 'all' ? true : filter.value === 'opus' ? /opus/.test(x.model) : (x.action !== 'answer' && x.action !== 'ask') || x.confused);
      logBody.replaceChildren(...(rows.length ? rows.map(x => {
        const [label, kind] = HELP_ACTION[x.action] || [x.action, ''];
        return el('tr', {},
          el('td', { text: when(x.at) }),
          el('td', { class: 'wrap' }, x.question || (x.hadImage ? '(รูปหน้าจอ)' : '–'), x.imageNote ? el('div', { class: 'help', text: `รูป: ${x.imageNote}` }) : null),
          el('td', { class: 'pre', text: x.answer || '–' }),
          el('td', {}, el('span', { class: `tag ${kind}`, text: label }), x.reason && HANDOFF_WHY[x.reason] ? el('div', { class: 'help', text: HANDOFF_WHY[x.reason] }) : null,
            x.confused ? el('div', {}, el('span', { class: 'tag warn', text: 'ลูกค้ากดยังไม่เข้าใจ' })) : null,
            el('div', { class: 'help', text: /opus/.test(x.model) ? 'Opus' : /sonnet/.test(x.model) ? 'Sonnet' : '' })),
          el('td', {}, x.question ? el('button', { type: 'button', text: 'ใช้คำตอบนี้', onclick: () => approveForm(x) }) : null));
      }) : [el('tr', {}, el('td', { colspan: 5, class: 'muted', text: 'ยังไม่มีคำถาม' }))]));
    };
    filter.addEventListener('change', fillLog);
    fillLog();
    const total = d.days.reduce((a, x) => a + x.cost_usd, 0);
    show(el('h1', { text: 'ผู้ช่วย LINE (น้องโก)' }),
      note || null,
      d.on.line && d.on.claude ? null : msg('warn', !d.on.line ? 'ยังไม่ได้ตั้งค่า LINE (LINE_CHANNEL_SECRET และ LINE_CHANNEL_ID) น้องโกยังไม่ตอบแชต'
        : 'ยังไม่ได้ตั้งค่า ANTHROPIC_API_KEY น้องโกส่งทุกคำถามต่อให้ทีม'),
      el('h2', { text: `รอทีมตอบ (${d.open.length})` }),
      el('p', { class: 'help', text: 'ตอบลูกค้าใน LINE OA Manager ระหว่างนี้น้องโกเงียบกับลูกค้าคนนั้น 12 ชั่วโมง ตอบเสร็จแล้วกดปุ่มให้น้องโกตอบต่อ' }),
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['เมื่อ', 'เรื่อง', 'สรุปจากน้องโก', ''].map(t => el('th', { text: t })))),
        el('tbody', {}, d.open.length ? d.open.map(x => el('tr', {},
          el('td', { text: when(x.at) }), el('td', { text: HANDOFF_WHY[x.reason] || x.reason }), el('td', { class: 'wrap', text: x.note || '–' }),
          el('td', {}, el('button', { type: 'button', text: 'ตอบเสร็จแล้ว ให้น้องโกตอบต่อ', onclick: async ev => {
            ev.target.disabled = true;
            try { await api('line-help', { action: 'close', id: x.id }); await lineHelpScreen(msg('ok', 'น้องโกกลับมาตอบลูกค้าคนนี้แล้ว')); } catch (e) { ev.target.disabled = false; if (!e.silent) show(msg('bad', e.message)); }
          } }))))
          : el('tr', {}, el('td', { colspan: 4, class: 'muted', text: 'ไม่มีเรื่องที่รอทีม' }))))),
      el('h2', { text: '14 วันล่าสุด' }),
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['วันที่', 'คำถาม', 'ตอบ', 'ถามกลับ', 'ส่งต่อทีม', 'ตอบไม่ได้/เกินเพดาน', 'ยังไม่เข้าใจ', 'รอบสอง (Opus)', 'ค่า Claude โดยประมาณ'].map(t => el('th', { text: t })))),
        el('tbody', {}, d.days.length ? d.days.map(x => el('tr', {}, [th(x.day), x.asked, x.answered, x.asked_back, x.handed, x.failed, x.confused, x.opus, baht(x.cost_usd)].map(v => el('td', { text: String(v) }))))
          : el('tr', {}, el('td', { colspan: 9, class: 'muted', text: 'ยังไม่มีคำถาม' }))))),
      el('p', { class: 'help', text: `รวม 14 วัน ${baht(total)} (คิด ${BAHT_PER_USD} บาทต่อดอลลาร์ ยอดจริงดูที่ Anthropic Console)` }),
      d.frequent.length ? [el('h2', { text: 'คำถามที่ถูกถามซ้ำ (30 วัน)' }),
        el('div', { class: 'table-wrap' }, el('table', {},
          el('thead', {}, el('tr', {}, ['คำถาม', 'ครั้ง', 'ตอบไม่ได้/ไม่เข้าใจ'].map(t => el('th', { text: t })))),
          el('tbody', {}, d.frequent.map(x => el('tr', {}, el('td', { class: 'wrap', text: x.question }), el('td', { text: String(x.n) }), el('td', { text: String(x.missed) }))))))] : null,
      el('h2', { text: 'คำถามล่าสุด' }),
      field('แสดง', filter),
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['เมื่อ', 'คำถาม', 'คำตอบของน้องโก', 'ผล', ''].map(t => el('th', { text: t })))), logBody)),
      el('p', { class: 'help', text: 'ไม่มีชื่อหรือ LINE ของลูกค้าในหน้านี้ เบอร์โทร อีเมล และทะเบียนรถในคำถามถูกตัดออกก่อนเก็บ เก็บ 90 วัน' }),
      el('h2', { text: `คำตอบที่ทีมรับรอง (${d.approved.length})` }),
      approveOut,
      el('button', { type: 'button', text: '+ เพิ่มคำตอบที่รับรอง', onclick: () => approveForm(null) }),
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['คำถาม', 'คำตอบ', 'โดย', ''].map(t => el('th', { text: t })))),
        el('tbody', {}, d.approved.length ? d.approved.map(x => el('tr', {},
          el('td', { class: 'wrap', text: x.question }), el('td', { class: 'pre', text: x.answer }), el('td', { text: `${x.by} ${when(x.at)}` }),
          el('td', {}, el('button', { type: 'button', text: 'เลิกใช้', onclick: async ev => {
            if (!confirm('เลิกใช้คำตอบนี้หรือไม่')) return;
            ev.target.disabled = true;
            try { await api('line-help', { action: 'unapprove', id: x.id }); await lineHelpScreen(msg('ok', 'เลิกใช้คำตอบนี้แล้ว')); } catch (e) { ev.target.disabled = false; if (!e.silent) show(msg('bad', e.message)); }
          } }))))
          : el('tr', {}, el('td', { colspan: 4, class: 'muted', text: 'ยังไม่มี' }))))));
  }

  async function myAccountScreen() {
    const out = el('div');
    const lineCard = el('div', { class: 'card narrow' });
    const form = el('form', { class: 'card narrow' },
      el('h1', { text: 'เปลี่ยนรหัสผ่านของฉัน' }),
      field('รหัสผ่านปัจจุบัน', input('current', { type: 'password', autocomplete: 'current-password', required: true })),
      field('รหัสผ่านใหม่', input('password', { type: 'password', autocomplete: 'new-password', minlength: 12, required: true }), 'อย่างน้อย 12 ตัวอักษร'),
      field('พิมพ์รหัสผ่านใหม่อีกครั้ง', input('again', { type: 'password', autocomplete: 'new-password', required: true })),
      el('button', { type: 'submit', class: 'primary', text: 'บันทึกรหัสผ่าน' }),
      el('p', { class: 'help', text: 'มือถือหายหรือเปลี่ยนเครื่อง: ให้ผู้ดูแลตั้งรหัสชั่วคราวให้ใหม่ แล้วตั้งค่าแอปยืนยันตัวตนอีกครั้ง' }));
    show(out, submitting(form, async v => {
      if ((v.password || '') !== (v.again || '')) throw new Error('รหัสผ่านสองช่องไม่ตรงกัน');
      try { await api('password', { current: v.current || '', password: v.password || '' }); } catch (e) {
        if (e.key === 'wrong') throw new Error('รหัสผ่านปัจจุบันไม่ถูกต้อง');
        throw e;
      }
      form.reset();
      out.replaceChildren(msg('ok', 'เปลี่ยนรหัสผ่านแล้ว เครื่องอื่นที่เข้าระบบด้วยบัญชีนี้ถูกออกจากระบบ'));
    }), lineCard);
    await lineLinkCard(lineCard);
  }

  // "LINE ของฉัน" (PLAN-line-chatbot-2026-12-10.md ส่วนที่ 3, lib/line-staff.ts): a one-time code typed in the OA's
  // chat links this account's LINE; then hand-overs and new requests come there, with buttons.
  async function lineLinkCard(card, note) {
    const d = await api('line-link');
    const head = [el('h2', { text: 'LINE ของฉัน' }), note || null,
      d.line ? null : msg('warn', 'ยังไม่ได้ตั้งค่า LINE (LINE_CHANNEL_SECRET และ LINE_CHANNEL_ID) น้องโกยังไม่ตอบแชต'),
      el('p', { class: 'help', text: 'เชื่อมแล้วจะได้รับแจ้งเรื่องที่น้องโกส่งต่อทีมและคำขอลงทะเบียนใหม่ใน LINE และกดอนุมัติหรือปฏิเสธคำขอจาก LINE ได้' })];
    const failed = (button, e) => { button.disabled = false; if (!e.silent) button.after(msg('bad', e.message)); };
    if (d.linked) {
      card.replaceChildren(...head, el('p', { text: `เชื่อม LINE แล้ว เมื่อ ${when(d.linked.at)}` }),
        el('button', { type: 'button', text: 'ยกเลิกการเชื่อม', onclick: async ev => {
          if (!confirm('ยกเลิกการเชื่อม LINE หรือไม่')) return;
          ev.target.disabled = true;
          try { await api('line-link', { action: 'unlink' }); await lineLinkCard(card, msg('ok', 'ยกเลิกการเชื่อม LINE แล้ว')); } catch (e) { failed(ev.target, e); }
        } }));
      return;
    }
    card.replaceChildren(...head, el('p', { text: 'ยังไม่ได้เชื่อม LINE' }),
      el('button', { type: 'button', class: 'primary', text: 'เชื่อม LINE', onclick: async ev => {
        ev.target.disabled = true;
        try {
          const r = await api('line-link', { action: 'code' });
          card.replaceChildren(el('h2', { text: 'LINE ของฉัน' }),
            el('p', { text: 'เพิ่มเพื่อน LINE OA ของ DriveGo แล้วพิมพ์รหัสนี้ในแชตภายใน 10 นาที (ใช้ได้ครั้งเดียว)' }),
            el('p', { class: 'mono big', text: r.code }),
            el('p', {}, el('a', { href: 'https://lin.ee/VtmOwnO', target: '_blank', rel: 'noopener', text: 'เปิด LINE OA ของ DriveGo' })),
            el('button', { type: 'button', text: 'พิมพ์รหัสแล้ว', onclick: () => lineLinkCard(card) }));
        } catch (e) { failed(ev.target, e); }
      } }));
  }

  // ---------- the ProX central catalogue (team work 2026-12-04; lib/px-catalog.ts) ----------
  // One list of product codes and names for every ProX / Franchise shop: no prices, no quantities. A CSV file is read
  // here, in the browser, and sent in chunks of 2,000 rows; a code that is there already is updated, never doubled.
  const CAT_HEAD = ['รหัสกลาง*', 'ชื่อสินค้า*', 'รหัส OEM', 'แบรนด์', 'หมวด', 'หน่วย'];
  function csvRows(text) {
    const rows = []; let row = [], cell = '', quoted = false;
    text = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch; continue; }
      if (ch === '"') quoted = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim() !== '')) rows.push(row); row = []; }
      else cell += ch;
    }
    row.push(cell); if (row.some(x => x.trim() !== '')) rows.push(row);
    return rows;
  }
  async function readCsv(file) {
    const bytes = await file.arrayBuffer();
    let text = new TextDecoder('utf-8').decode(bytes);
    // A file saved by Excel as "CSV" (not "CSV UTF-8") is in the Thai Windows code page.
    if (text.includes('\uFFFD')) { try { text = new TextDecoder('windows-874').decode(bytes); } catch {} }
    return csvRows(text);
  }
  async function catalogScreen() {
    const out = el('div');
    const state = { q: '', page: 1, size: 10 };
    const search = input('q', { type: 'search', placeholder: 'ค้นหา รหัสกลาง / OEM / ชื่อสินค้า / แบรนด์', 'aria-label': 'ค้นหา' });
    const size = select('size', [['10', '10 รายการ'], ['20', '20 รายการ'], ['50', '50 รายการ']], '10');
    size.setAttribute('aria-label', 'แสดง');
    const body = el('tbody'), count = el('p', { class: 'muted' }), pager = el('div', { class: 'toolbar' });
    const load = async () => {
      const r = await api(`catalog?q=${encodeURIComponent(state.q)}&page=${state.page}&size=${state.size}`);
      state.page = r.page;
      count.textContent = `ทั้งหมด ${r.all.toLocaleString('th-TH')} รายการที่ร้านเห็น · ผลค้นหา ${r.total.toLocaleString('th-TH')} รายการ · หน้า ${r.page}/${r.pages}${r.latest ? ` · นำเข้ารายการใหม่ล่าสุด ${when(r.latest)}` : ''}`;
      body.replaceChildren(...r.rows.map(x => el('tr', {},
        el('td', { class: 'mono', text: x.code }), el('td', { text: x.oem || '–' }), el('td', { text: x.name }), el('td', { text: x.brand || '–' }),
        el('td', { text: x.cat || '–' }), el('td', { text: x.unit || '–' }), el('td', { text: when(x.addedAt) }),
        el('td', {}, el('span', { class: `tag ${x.active ? 'ok' : 'warn'}`, text: x.active ? 'ร้านเห็น' : 'ซ่อนอยู่' })),
        el('td', {}, el('button', { type: 'button', text: x.active ? 'ซ่อน' : 'แสดง', onclick: async ev => {
          ev.target.disabled = true;
          try { await api('catalog', { code: x.code, active: !x.active }); await load(); } catch (e) { if (!e.silent) out.replaceChildren(msg('bad', e.message)); }
        } })))));
      if (!r.rows.length) body.replaceChildren(el('tr', {}, el('td', { colspan: 9, class: 'muted', text: r.all ? 'ไม่พบรายการ' : 'ยังไม่มีรายการในคลังกลาง — นำเข้าไฟล์ CSV ด้านบน' })));
      pager.replaceChildren(
        el('button', { type: 'button', text: '‹ ก่อนหน้า', disabled: r.page <= 1, onclick: () => { state.page--; load(); } }),
        el('span', { class: 'muted', text: `หน้า ${r.page} / ${r.pages}` }),
        el('button', { type: 'button', text: 'ถัดไป ›', disabled: r.page >= r.pages, onclick: () => { state.page++; load(); } }));
    };
    let timer = 0;
    search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { state.q = search.value.trim(); state.page = 1; load().catch(() => {}); }, 300); });
    size.addEventListener('change', () => { state.size = Number(size.value); state.page = 1; load().catch(() => {}); });

    const file = el('input', { type: 'file', name: 'file', accept: '.csv,text/csv', required: true });
    const template = el('a', { href: 'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + CAT_HEAD.join(',') + '\r\nPX-CF01,กรองแอร์ Toyota Revo,87139-0K060,Denso,กรองแอร์,ชิ้น\r\n'), download: 'px-catalog-template.csv', text: 'ดาวน์โหลดไฟล์ตัวอย่าง (CSV)' });
    const form = el('form', { class: 'card' },
      el('h2', { text: 'นำเข้ารายการสินค้าจากไฟล์ CSV' }),
      el('p', { text: `คอลัมน์เรียงตามนี้: ${CAT_HEAD.join(' , ')} (* ต้องมี) — ไม่มีราคาและไม่มีจำนวน ร้านกรอกรหัสของอู่ ราคาทุน และราคาขายเอง` }),
      el('p', { class: 'help', text: 'รหัสกลางที่มีอยู่แล้วจะถูกแก้ไขข้อมูลให้ตรงกับไฟล์ ไม่เพิ่มซ้ำ และไม่นับเป็นรายการใหม่ · รหัสที่ไม่อยู่ในไฟล์ไม่ถูกลบ · ร้านจะเห็นสัญญาณ "มีรายการใหม่" เมื่อมีรหัสที่เพิ่มเข้ามาใหม่' }),
      field('ไฟล์ CSV', file), el('p', {}, template),
      el('button', { type: 'submit', class: 'primary', text: 'นำเข้า' }));
    submitting(form, async () => {
      const f = file.files[0];
      if (!f) throw new Error('กรุณาเลือกไฟล์');
      let rows = await readCsv(f);
      if (rows.length && /รหัส|code/i.test(rows[0][0] || '')) rows = rows.slice(1);   // the header row
      if (!rows.length) throw new Error('ไฟล์นี้ไม่มีรายการ');
      const sum = { file: f.name, rows: rows.length, added: 0, updated: 0, same: 0, skipped: 0 };
      const CHUNK = 2000;
      for (let i = 0; i < rows.length; i += CHUNK) {
        out.replaceChildren(msg('warn', `กำลังนำเข้า ${Math.min(i + CHUNK, rows.length).toLocaleString('th-TH')} / ${rows.length.toLocaleString('th-TH')} รายการ… อย่าปิดหน้านี้`));
        const r = await api('catalog', { rows: rows.slice(i, i + CHUNK).map(x => x.slice(0, 6)) });
        for (const k of ['added', 'updated', 'same', 'skipped']) sum[k] += r[k] || 0;
      }
      await api('catalog', { done: sum });
      form.reset();
      out.replaceChildren(msg('ok', `นำเข้าเสร็จ: อ่าน ${sum.rows.toLocaleString('th-TH')} แถว · เพิ่มใหม่ ${sum.added.toLocaleString('th-TH')} · แก้ไข ${sum.updated.toLocaleString('th-TH')} · เหมือนเดิม ${sum.same.toLocaleString('th-TH')} · ข้าม (ไม่มีรหัสหรือชื่อ / รหัสซ้ำในไฟล์) ${sum.skipped.toLocaleString('th-TH')}`));
      state.page = 1; await load();
    });
    show(el('h1', { text: 'คลังกลาง ProX' }),
      el('p', { class: 'muted', text: 'รายการรหัสและชื่อสินค้ากลางที่ร้าน ProX และ Franchise ค้นหาและเลือกนำเข้าทะเบียนสินค้าของร้านเอง' }),
      form, out, el('h2', { text: 'รายการในคลังกลาง' }), el('div', { class: 'toolbar' }, search, size), count,
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['รหัสกลาง', 'OEM', 'ชื่อสินค้า', 'แบรนด์', 'หมวด', 'หน่วย', 'เพิ่มเมื่อ', 'สถานะ', ''].map(x => el('th', { text: x })))), body)), pager);
    await load();
  }

  // ---------- the technical data room's central library (team work 2026-12-06 round 30; lib/px-library.ts) ----------
  // Documents and clips for every ProX / Franchise shop ("P2 ห้องข้อมูลเทคนิค" › ProX Data). An item has a link (opened
  // by the shop in a new tab), an uploaded file or only its text. Links can also come from a CSV file.
  // Since 2026-12-08 (docs/NOTES.md "ก16"): a clip is a link only (the file field is off for it), and a document's file
  // is at most 5 MB. The server decides (lib/px-library.ts putFile); this page refuses the same early, before the item
  // is saved. A file from before (a clip's video, a bigger document) stays and can be taken away, not put in again.
  const LIB_HEAD = ['ประเภท* (เอกสาร / คลิป)', 'ชื่อเรื่อง*', 'หมวด', 'รายละเอียด', 'ลิงก์'];
  const LIB_KIND = { doc: 'เอกสาร', clip: 'คลิป' };
  const LIB_ENDS = { doc: '.pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx', clip: '' };
  const LIB_MAX = 5 * 1024 * 1024;   // lib/px-library.ts MAX_FILE_BYTES
  const LIB_MEDIA = /\.(mp4|m4v|webm|mov|qt|avi|mkv|wmv|flv|3gp|3g2|mpg|mpeg|m2ts|mts|ogv|ogg|oga|opus|mp3|m4a|aac|wav|flac|wma|amr|aiff|aif)$/i;   // lib/px-library.ts isMedia (names)
  const mb = n => n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
  // A file goes as the request's own body (not JSON); the same sign-in and the same Thai messages as api().
  async function sendFile(path, file) {
    let res;
    try {
      res = await fetch(`/api/ops/${path}`, { method: 'PUT', body: file,
        headers: { accept: 'application/json', 'content-type': 'application/octet-stream', 'x-file-name': encodeURIComponent(file.name), ...token ? { authorization: `Bearer ${token}` } : {} } });
    } catch { throw new Error(T.network); }
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) { keep(''); signInScreen(T.expired); throw Object.assign(new Error(T.expired), { silent: true }); }
    if (!res.ok) throw new Error(thai(body.error || `HTTP ${res.status}`));
    return body;
  }
  async function saveFile(id, name) {
    let res;
    try { res = await fetch(`/api/ops/library/${id}/file`, { headers: token ? { authorization: `Bearer ${token}` } : {} }); } catch { throw new Error(T.network); }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const url = URL.createObjectURL(await res.blob());
    const a = el('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function libraryScreen() {
    const out = el('div');
    const state = { q: '', kind: '', page: 1, size: 10, edit: null };
    const search = input('q', { type: 'search', placeholder: 'ค้นหา ชื่อเรื่อง / หมวด / รายละเอียด / ชื่อไฟล์', 'aria-label': 'ค้นหา' });
    const kindSel = select('kindFilter', [['', 'เอกสารและคลิป'], ['doc', 'เฉพาะเอกสาร'], ['clip', 'เฉพาะคลิป']], '');
    kindSel.setAttribute('aria-label', 'ประเภท');
    const size = select('size', [['10', '10 รายการ'], ['20', '20 รายการ'], ['50', '50 รายการ']], '10');
    size.setAttribute('aria-label', 'แสดง');
    const body = el('tbody'), count = el('p', { class: 'muted' }), pager = el('div', { class: 'toolbar' });

    // The form: a new item, or the one being changed.
    const fKind = select('kind', [['doc', 'เอกสาร'], ['clip', 'คลิป']], 'doc');
    const fTitle = input('title', { required: true, maxlength: 300 });
    const fCat = input('cat', { maxlength: 120, placeholder: 'เช่น ระบบแอร์ · EV · เครื่องยนต์' });
    const fBody = el('textarea', { name: 'body', rows: 5, maxlength: 20000 });
    const fLink = input('link', { type: 'url', maxlength: 1000, placeholder: 'https://… (เช่น ลิงก์ YouTube หรือโฟลเดอร์ที่แชร์)' });
    const fFile = el('input', { type: 'file', name: 'file', accept: LIB_ENDS.doc });
    const fHead = el('h2', { text: 'เพิ่มเอกสาร / คลิป' });
    const fNote = el('p', { class: 'help' });
    const fSave = el('button', { type: 'submit', class: 'primary', text: 'บันทึก' });
    const fCancel = el('button', { type: 'button', text: 'ยกเลิกการแก้ไข', hidden: true });
    const fDrop = el('button', { type: 'button', text: 'เอาไฟล์ที่แนบออก', hidden: true });
    const fileFor = kind => { fFile.setAttribute('accept', LIB_ENDS[kind]); fFile.value = ''; fFile.disabled = kind === 'clip'; };
    fKind.addEventListener('change', () => fileFor(fKind.value));
    const setEdit = x => {
      state.edit = x || null;
      fHead.textContent = x ? `แก้ไข: ${x.title}` : 'เพิ่มเอกสาร / คลิป';
      fKind.value = x ? x.kind : 'doc'; fTitle.value = x ? x.title : ''; fCat.value = x ? x.cat : ''; fBody.value = x ? x.body : ''; fLink.value = x ? x.link : '';
      fileFor(fKind.value);
      fKind.disabled = !!(x && x.fname);   // the file was checked as a document or as a clip
      fNote.textContent = x && x.fname ? `ไฟล์ที่แนบอยู่: ${x.fname} (${mb(x.size)})${x.kind === 'clip' ? '' : ' — เลือกไฟล์ใหม่เพื่อแทนที่'}` : '';
      fCancel.hidden = !x; fDrop.hidden = !(x && x.fname);
    };
    fCancel.addEventListener('click', () => { setEdit(null); out.replaceChildren(); });
    fDrop.addEventListener('click', async () => {
      if (!state.edit) return;
      fDrop.disabled = true;
      try { await api('library', { id: state.edit.id, removeFile: true }); out.replaceChildren(msg('ok', 'เอาไฟล์ที่แนบออกแล้ว')); setEdit(null); await load(); }
      catch (e) { if (!e.silent) out.replaceChildren(msg('bad', e.message)); } finally { fDrop.disabled = false; }
    });
    const form = el('form', { class: 'card' }, fHead,
      el('p', { text: 'ร้าน ProX และ Franchise เห็นที่เมนู P2 ห้องข้อมูลเทคนิค › ProX Data · แต่ละรายการมีได้ทั้งรายละเอียด ลิงก์ และไฟล์แนบ 1 ไฟล์ (อย่างน้อยต้องมีชื่อเรื่อง)' }),
      field('ประเภท', fKind), field('ชื่อเรื่อง', fTitle), field('หมวด', fCat), field('รายละเอียด', fBody),
      field('ลิงก์', fLink, '(ร้านกดแล้วเปิดในแท็บใหม่ — คลิปใส่เป็นลิงก์ เช่น YouTube แบบไม่เป็นสาธารณะ หรือ Google Drive · ไฟล์ใหญ่กว่า 5 MB ก็ใช้ลิงก์)'),
      field('ไฟล์แนบ', fFile, '(เฉพาะเอกสาร ไม่เกิน 5 MB: PDF รูปภาพ Word Excel PowerPoint · คลิปแนบไฟล์ไม่ได้)'), fNote,
      el('div', { class: 'toolbar' }, fSave, fCancel, fDrop));
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      form.querySelector('.msg.bad')?.remove();
      fSave.disabled = true;
      try {
        const f = fFile.disabled ? null : fFile.files[0];
        if (f && LIB_MEDIA.test(f.name)) throw new Error(thai('file: clips are links'));
        if (f && f.size > LIB_MAX) throw new Error(`ไฟล์นี้ใหญ่ ${mb(f.size)} — แนบได้ไม่เกิน 5 MB (ใช้ลิงก์แทน)`);
        const r = await api('library', { item: { id: state.edit ? state.edit.id : undefined, kind: fKind.value, title: fTitle.value, cat: fCat.value, body: fBody.value, link: fLink.value } });
        if (f) {
          out.replaceChildren(msg('warn', `กำลังส่งไฟล์ ${f.name} (${mb(f.size)})… อย่าปิดหน้านี้`));
          try { await sendFile(`library/${r.id}/file`, f); }
          catch (e) { if (!e.silent) out.replaceChildren(msg('bad', `บันทึกรายการแล้ว แต่ส่งไฟล์ไม่สำเร็จ: ${e.message}`)); setEdit(null); await load(); return; }
        }
        out.replaceChildren(msg('ok', r.added ? 'เพิ่มรายการแล้ว — ร้านเห็นได้ทันที' : 'บันทึกการแก้ไขแล้ว'));
        setEdit(null); state.page = 1; await load();
      } catch (e) { if (!e.silent) fSave.before(msg('bad', e.message)); } finally { fSave.disabled = false; }
    });

    const webLink = u => { try { const p = new URL(String(u || '')).protocol; return p === 'https:' || p === 'http:'; } catch { return false; } };
    const load = async () => {
      const r = await api(`library?q=${encodeURIComponent(state.q)}&kind=${state.kind}&page=${state.page}&size=${state.size}`);
      state.page = r.page;
      count.textContent = `ร้านเห็น ${r.all.toLocaleString('th-TH')} รายการ (เอกสาร ${r.docs.toLocaleString('th-TH')} · คลิป ${r.clips.toLocaleString('th-TH')}) · ผลค้นหา ${r.total.toLocaleString('th-TH')} รายการ · หน้า ${r.page}/${r.pages}`;
      body.replaceChildren(...r.rows.map(x => el('tr', {},
        el('td', { text: LIB_KIND[x.kind] }), el('td', { text: x.title }), el('td', { text: x.cat || '–' }),
        el('td', {}, webLink(x.link) ? el('a', { href: x.link, target: '_blank', rel: 'noopener noreferrer', text: 'เปิดลิงก์' }) : '–'),   // http/https only, here as on the server (lib/px-library.ts linkOf)
        el('td', {}, x.fname ? el('button', { type: 'button', text: `${x.fname} (${mb(x.size)})`, title: 'ดาวน์โหลดไฟล์', onclick: async ev => {
          ev.target.disabled = true;
          try { await saveFile(x.id, x.fname); } catch (e) { out.replaceChildren(msg('bad', e.message)); } finally { ev.target.disabled = false; }
        } }) : '–'),
        el('td', { text: when(x.addedAt) }),
        el('td', {}, el('span', { class: `tag ${x.active ? 'ok' : 'warn'}`, text: x.active ? 'ร้านเห็น' : 'ซ่อนอยู่' })),
        el('td', {}, el('button', { type: 'button', text: 'แก้ไข', onclick: () => { setEdit(x); form.scrollIntoView({ block: 'start' }); fTitle.focus(); } }), ' ',
          el('button', { type: 'button', text: x.active ? 'ซ่อน' : 'แสดง', onclick: async ev => {
            ev.target.disabled = true;
            try { await api('library', { id: x.id, active: !x.active }); await load(); } catch (e) { if (!e.silent) out.replaceChildren(msg('bad', e.message)); }
          } })))));
      if (!r.rows.length) body.replaceChildren(el('tr', {}, el('td', { colspan: 8, class: 'muted', text: r.all || state.q || state.kind ? 'ไม่พบรายการ' : 'ยังไม่มีเอกสารหรือคลิป — เพิ่มจากฟอร์มด้านบน หรือนำเข้าลิงก์จากไฟล์ CSV' })));
      pager.replaceChildren(
        el('button', { type: 'button', text: '‹ ก่อนหน้า', disabled: r.page <= 1, onclick: () => { state.page--; load(); } }),
        el('span', { class: 'muted', text: `หน้า ${r.page} / ${r.pages}` }),
        el('button', { type: 'button', text: 'ถัดไป ›', disabled: r.page >= r.pages, onclick: () => { state.page++; load(); } }));
    };
    let timer = 0;
    search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { state.q = search.value.trim(); state.page = 1; load().catch(() => {}); }, 300); });
    kindSel.addEventListener('change', () => { state.kind = kindSel.value; state.page = 1; load().catch(() => {}); });
    size.addEventListener('change', () => { state.size = Number(size.value); state.page = 1; load().catch(() => {}); });

    // Many links at once, from a CSV file (no files: a file is attached to its item in the form above).
    const csv = el('input', { type: 'file', name: 'csv', accept: '.csv,text/csv', required: true });
    const template = el('a', { href: 'data:text/csv;charset=utf-8,' + encodeURIComponent('﻿' + LIB_HEAD.join(',') + '\r\nคลิป,วิธีเติมน้ำยาแอร์ R-1234yf,ระบบแอร์,ขั้นตอนและข้อควรระวัง,https://www.youtube.com/watch?v=xxxxxxxxxxx\r\nเอกสาร,ตารางแรงขันน็อตล้อ,ช่วงล่าง,ค่าแรงขันตามรุ่นรถ,\r\n'), download: 'px-library-template.csv', text: 'ดาวน์โหลดไฟล์ตัวอย่าง (CSV)' });
    const imp = el('form', { class: 'card' },
      el('h2', { text: 'นำเข้าหลายรายการจากไฟล์ CSV (รายละเอียดและลิงก์)' }),
      el('p', { text: `คอลัมน์เรียงตามนี้: ${LIB_HEAD.join(' , ')} (* ต้องมี)` }),
      el('p', { class: 'help', text: 'รายการที่ประเภทและชื่อเรื่องตรงกับที่มีอยู่จะถูกแก้ไขให้ตรงกับไฟล์ ไม่เพิ่มซ้ำ และไฟล์ที่แนบไว้ยังอยู่ · รายการที่ไม่อยู่ในไฟล์ไม่ถูกลบ · ลิงก์ต้องขึ้นต้นด้วย https:// หรือ http://' }),
      field('ไฟล์ CSV', csv), el('p', {}, template),
      el('button', { type: 'submit', class: 'primary', text: 'นำเข้า' }));
    submitting(imp, async () => {
      const f = csv.files[0];
      if (!f) throw new Error('กรุณาเลือกไฟล์');
      let rows = await readCsv(f);
      if (rows.length && /ประเภท|kind/i.test(rows[0][0] || '')) rows = rows.slice(1);   // the header row
      if (!rows.length) throw new Error('ไฟล์นี้ไม่มีรายการ');
      const sum = { file: f.name, rows: rows.length, added: 0, updated: 0, same: 0, skipped: 0 };
      const CHUNK = 500;
      for (let i = 0; i < rows.length; i += CHUNK) {
        out.replaceChildren(msg('warn', `กำลังนำเข้า ${Math.min(i + CHUNK, rows.length).toLocaleString('th-TH')} / ${rows.length.toLocaleString('th-TH')} รายการ… อย่าปิดหน้านี้`));
        const r = await api('library', { rows: rows.slice(i, i + CHUNK).map(x => x.slice(0, 5)) });
        for (const k of ['added', 'updated', 'same', 'skipped']) sum[k] += r[k] || 0;
      }
      await api('library', { done: sum });
      imp.reset();
      out.replaceChildren(msg('ok', `นำเข้าเสร็จ: อ่าน ${sum.rows.toLocaleString('th-TH')} แถว · เพิ่มใหม่ ${sum.added.toLocaleString('th-TH')} · แก้ไข ${sum.updated.toLocaleString('th-TH')} · เหมือนเดิม ${sum.same.toLocaleString('th-TH')} · ข้าม (ไม่มีประเภทหรือชื่อเรื่อง / ลิงก์ไม่ถูกต้อง / ซ้ำในไฟล์) ${sum.skipped.toLocaleString('th-TH')}`));
      state.page = 1; await load();
    });
    show(el('h1', { text: 'ห้องข้อมูลเทคนิค' }),
      el('p', { class: 'muted', text: 'เอกสารและคลิปจาก DriveGo ที่ร้าน ProX และ Franchise เปิดดูได้ (ร้านแก้ไขหรือลบไม่ได้)' }),
      form, imp, out, el('h2', { text: 'รายการในห้องข้อมูลเทคนิค' }), el('div', { class: 'toolbar' }, search, kindSel, size), count,
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['ประเภท', 'ชื่อเรื่อง', 'หมวด', 'ลิงก์', 'ไฟล์แนบ', 'เพิ่มเมื่อ', 'สถานะ', ''].map(x => el('th', { text: x })))), body)), pager);
    await load();
  }

  // ---------- the technical specifications (team work 2026-12-06 round 30; lib/px-tech.ts) ----------
  // The table "สเปคเทคนิค" of P2 ห้องข้อมูลเทคนิค › ProX Data for every ProX / Franchise shop. A CSV file is read here,
  // in the browser; a model that is there already is updated, never doubled. While the list is empty a shop sees the
  // twelve models built into its screens: the sample file holds those twelve, to start from.
  const TECH_HEAD = ['รุ่นรถ*', 'น้ำยาแอร์', 'ปริมาณ (g)', 'น้ำมันคอมเพรสเซอร์', 'แบต 12V', 'กรองแอร์แนะนำ', 'หมายเหตุช่าง'];
  const TECH_SAMPLE = [
    ['Toyota Corolla Cross 1.8 HEV', 'R-1234yf', '475±25', 'ND-OIL 12 (POE 40cc)', 'LN1 45Ah', 'Protect Filter PX-CF01', 'ไฮบริด: คอมไฟฟ้า ห้ามใช้น้ำมัน PAG เด็ดขาด'],
    ['Toyota Yaris ATIV 2022+', 'R-134a', '420±20', 'ND-OIL 8 (PAG46)', 'LN0 38Ah', 'Protect Filter PX-CF01', ''],
    ['Honda City / City e:HEV', 'R-134a', '390±20', 'PAG46 80cc', '44B19L / LN1', 'Protect Filter PX-CF02', 'e:HEV ตรวจชนิดคอมก่อนเติมน้ำมัน'],
    ['Honda HR-V e:HEV', 'R-1234yf', '450±25', 'POE (คอมไฟฟ้า)', 'LN1 45Ah', 'Protect Filter PX-CF02', 'คอมไฟฟ้า — ใช้เครื่องชาร์จสายแยก POE เท่านั้น'],
    ['Isuzu D-Max 1.9/3.0 Ddi', 'R-134a', '500±25', 'PAG46 120cc', '85D26L', 'PX-CF04 (แจ้งเพิ่มได้)', 'รุ่นแค็บ/4 ประตู ปริมาณต่างกัน เช็คสติกเกอร์ฝากระโปรง'],
    ['Mazda 2 (DJ) / CX-3', 'R-134a', '430±20', 'PAG46', 'Q-85 (i-stop)', 'แจ้งเพิ่มในคลังกลาง', 'i-stop ต้องใช้แบต EFB Q-85 เท่านั้น มิฉะนั้นระบบตัด'],
    ['MG ZS EV', 'R-134a', '520±30', 'POE (คอมไฟฟ้า)', 'LN1 45Ah (12V)', 'G-Part EV PX-CF03', 'EV: ปลด service plug ก่อนงานระบบแรงดันสูงทุกครั้ง'],
    ['BYD Atto 3 / Dolphin', 'R-1234yf', '560±30', 'POE 25 (ห้ามปน PAG)', 'LN1 45Ah (12V)', 'G-Part EV PX-CF03', 'EV heat-pump: เติมตามสเปคเป๊ะ น้อย/เกินกระทบระยะทางวิ่ง'],
    ['BYD Seal / Sealion 6', 'R-1234yf', '620±30', 'POE 25', 'LN2 60Ah (12V)', 'G-Part EV PX-CF03', ''],
    ['Tesla Model 3 / Y (LHD→RHD)', 'R-1234yf', '~1,000', 'POE เฉพาะทาง', 'ลิเธียม 15.5V', 'แจ้งเพิ่มในคลังกลาง', 'ระบบ octovalve — แนะนำส่งศูนย์เฉพาะทางถ้าไม่มีเครื่องมือ'],
    ['Ford Ranger / Everest 2.0', 'R-134a', '560±25', 'PAG46 150cc', 'LN3 70Ah (Start-Stop ใช้ AGM)', 'PX-CF05 (แจ้งเพิ่มได้)', ''],
    ['NETA V / V-II', 'R-134a', '480±25', 'POE (คอมไฟฟ้า)', 'LN1 45Ah (12V)', 'G-Part EV PX-CF03', 'EV จีน: เช็คหัวชาร์จน้ำยาเป็น adapter เฉพาะบางล็อต'],
  ];
  const csvCell = s => /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  async function techScreen() {
    const out = el('div');
    const state = { q: '', page: 1, size: 10 };
    const search = input('q', { type: 'search', placeholder: 'ค้นหา รุ่นรถ / น้ำยาแอร์ / น้ำมัน / แบต / กรองแอร์ / หมายเหตุ', 'aria-label': 'ค้นหา' });
    const size = select('size', [['10', '10 รายการ'], ['20', '20 รายการ'], ['50', '50 รายการ']], '10');
    size.setAttribute('aria-label', 'แสดง');
    const body = el('tbody'), count = el('p', { class: 'muted' }), pager = el('div', { class: 'toolbar' });
    const load = async () => {
      const r = await api(`techspec?q=${encodeURIComponent(state.q)}&page=${state.page}&size=${state.size}`);
      state.page = r.page;
      count.textContent = r.all
        ? `ร้านเห็น ${r.all.toLocaleString('th-TH')} รุ่น (แทนที่ 12 รุ่นที่ติดมากับโปรแกรม) · ผลค้นหา ${r.total.toLocaleString('th-TH')} รุ่น · หน้า ${r.page}/${r.pages}`
        : 'ยังไม่มีรุ่นที่ร้านเห็นจากรายการนี้ — ร้านเห็น 12 รุ่นที่ติดมากับโปรแกรม';
      body.replaceChildren(...r.rows.map(x => el('tr', {},
        el('td', { text: x.model }), el('td', { class: 'mono', text: x.ref || '–' }), el('td', { class: 'mono', text: x.grams || '–' }), el('td', { text: x.oil || '–' }),
        el('td', { text: x.batt || '–' }), el('td', { text: x.cf || '–' }), el('td', { text: x.note || '–' }), el('td', { text: when(x.addedAt) }),
        el('td', {}, el('span', { class: `tag ${x.active ? 'ok' : 'warn'}`, text: x.active ? 'ร้านเห็น' : 'ซ่อนอยู่' })),
        el('td', {}, el('button', { type: 'button', text: x.active ? 'ซ่อน' : 'แสดง', onclick: async ev => {
          ev.target.disabled = true;
          try { await api('techspec', { model: x.model, active: !x.active }); await load(); } catch (e) { if (!e.silent) out.replaceChildren(msg('bad', e.message)); }
        } })))));
      if (!r.rows.length) body.replaceChildren(el('tr', {}, el('td', { colspan: 10, class: 'muted', text: state.q ? 'ไม่พบรุ่นที่ค้นหา' : 'ยังไม่มีรายการ — นำเข้าไฟล์ CSV ด้านบน' })));
      pager.replaceChildren(
        el('button', { type: 'button', text: '‹ ก่อนหน้า', disabled: r.page <= 1, onclick: () => { state.page--; load(); } }),
        el('span', { class: 'muted', text: `หน้า ${r.page} / ${r.pages}` }),
        el('button', { type: 'button', text: 'ถัดไป ›', disabled: r.page >= r.pages, onclick: () => { state.page++; load(); } }));
    };
    let timer = 0;
    search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { state.q = search.value.trim(); state.page = 1; load().catch(() => {}); }, 300); });
    size.addEventListener('change', () => { state.size = Number(size.value); state.page = 1; load().catch(() => {}); });

    const file = el('input', { type: 'file', name: 'file', accept: '.csv,text/csv', required: true });
    const template = el('a', { href: 'data:text/csv;charset=utf-8,' + encodeURIComponent('﻿' + [TECH_HEAD, ...TECH_SAMPLE].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'),
      download: 'px-techspec-template.csv', text: 'ดาวน์โหลดไฟล์ตัวอย่าง (CSV · มี 12 รุ่นที่ติดมากับโปรแกรม)' });
    const form = el('form', { class: 'card' },
      el('h2', { text: 'นำเข้าสเปคเทคนิคจากไฟล์ CSV' }),
      el('p', { text: `คอลัมน์เรียงตามนี้: ${TECH_HEAD.join(' , ')} (* ต้องมี)` }),
      el('p', { class: 'help', text: 'เมื่อมีรุ่นที่ร้านเห็นอย่างน้อย 1 รุ่น ร้านจะเห็นเฉพาะรายการนี้ แทน 12 รุ่นที่ติดมากับโปรแกรม — ถ้าต้องการ 12 รุ่นเดิมด้วย ให้ใส่ไว้ในไฟล์ (ไฟล์ตัวอย่างมีให้แล้ว) · รุ่นที่ชื่อตรงกับที่มีอยู่จะถูกแก้ไขให้ตรงกับไฟล์ ไม่เพิ่มซ้ำ · รุ่นที่ไม่อยู่ในไฟล์ไม่ถูกลบ (กด "ซ่อน" ในตารางด้านล่าง) · ร้านเห็นป้าย NEW 30 วันสำหรับรุ่นที่เพิ่มหลังการนำเข้าครั้งแรก' }),
      field('ไฟล์ CSV', file), el('p', {}, template),
      el('button', { type: 'submit', class: 'primary', text: 'นำเข้า' }));
    submitting(form, async () => {
      const f = file.files[0];
      if (!f) throw new Error('กรุณาเลือกไฟล์');
      let rows = await readCsv(f);
      if (rows.length && /รุ่นรถ|model/i.test(rows[0][0] || '')) rows = rows.slice(1);   // the header row
      if (!rows.length) throw new Error('ไฟล์นี้ไม่มีรายการ');
      const sum = { file: f.name, rows: rows.length, added: 0, updated: 0, same: 0, skipped: 0 };
      const CHUNK = 1000;
      for (let i = 0; i < rows.length; i += CHUNK) {
        out.replaceChildren(msg('warn', `กำลังนำเข้า ${Math.min(i + CHUNK, rows.length).toLocaleString('th-TH')} / ${rows.length.toLocaleString('th-TH')} รุ่น… อย่าปิดหน้านี้`));
        const r = await api('techspec', { rows: rows.slice(i, i + CHUNK).map(x => x.slice(0, 7)) });
        for (const k of ['added', 'updated', 'same', 'skipped']) sum[k] += r[k] || 0;
      }
      await api('techspec', { done: sum });
      form.reset();
      out.replaceChildren(msg('ok', `นำเข้าเสร็จ: อ่าน ${sum.rows.toLocaleString('th-TH')} แถว · เพิ่มใหม่ ${sum.added.toLocaleString('th-TH')} · แก้ไข ${sum.updated.toLocaleString('th-TH')} · เหมือนเดิม ${sum.same.toLocaleString('th-TH')} · ข้าม (ไม่มีชื่อรุ่น / ซ้ำในไฟล์) ${sum.skipped.toLocaleString('th-TH')}`));
      state.page = 1; await load();
    });
    show(el('h1', { text: 'สเปคเทคนิค' }),
      el('p', { class: 'muted', text: 'ตารางสเปคเทคนิครุ่นรถที่ร้าน ProX และ Franchise เห็นที่เมนู P2 ห้องข้อมูลเทคนิค › ProX Data' }),
      form, out, el('h2', { text: 'รายการสเปคเทคนิค' }), el('div', { class: 'toolbar' }, search, size), count,
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ['รุ่นรถ', 'น้ำยาแอร์', 'ปริมาณ (g)', 'น้ำมันคอมเพรสเซอร์', 'แบต 12V', 'กรองแอร์แนะนำ', 'หมายเหตุช่าง', 'เพิ่มเมื่อ', 'สถานะ', ''].map(x => el('th', { text: x })))), body)), pager);
    await load();
  }

  async function start() {
    try {
      const r = await api('me');
      if (r.signedIn) { me = r; return route(); }
      if (r.next) return step(r.next);
      signInScreen();
    } catch (e) { if (!e.silent) show(msg('bad', e.message)); }
  }
  window.addEventListener('hashchange', route);
  start();
})();
