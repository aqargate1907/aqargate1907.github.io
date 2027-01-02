/* Aqar Gate — signup gate. Blocks the site until the visitor leaves a name and phone.
   Data goes to the Postgres database (Supabase) and to the Sheet backend, and the
   device remembers the visitor so they are asked once. */
(function () {
  'use strict';
  var LS = 'ag_visitor_v1';
  var PEND = 'ag_visitor_pending_v1';
  var EP = 'https://script.google.com/macros/s/AKfycbwJpf28rW6YWzewBom0IeN8njL9Q5DckDhrtiHBH3eD_sWf8rz5VteOfDvyTRRnjpZ5tg/exec';
  var DB = 'https://cenzskthbbvktzyosbwz.supabase.co/functions/v1/signup';

  function digits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function readStore(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function writeStore(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function dropStore(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function known() {
    var v = readStore(LS);
    if (!v || !v.phone) return null;
    var d = digits(v.phone);
    return d.length >= 10 ? v : null;
  }

  // Egypt-friendly normalisation: keep the local 01xxxxxxxxx form for display,
  // store +20... in the database.
  function normalizePhone(raw) {
    var d = digits(raw);
    if (d.indexOf('0020') === 0) d = d.slice(4);
    else if (d.indexOf('20') === 0 && d.length >= 12) d = '0' + d.slice(2);
    return d;
  }
  function toIntl(local) { return local.charAt(0) === '0' ? '+20' + local.slice(1) : '+' + local; }

  function sendSheet(p) {
    try {
      var f = document.getElementById('agSink');
      if (!f) {
        f = document.createElement('iframe');
        f.id = 'agSink'; f.name = 'agSink'; f.style.display = 'none';
        f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
        document.body.appendChild(f);
      }
      var payload = {
        action: 'signup', kind: 'signup',
        name: p.name, phone: p.phone, unit: '', message: 'تسجيل من بوابة الموقع',
        page: location.pathname, ref: document.referrer || '', hp: ''
      };
      var fm = document.createElement('form');
      fm.method = 'POST'; fm.action = EP; fm.target = 'agSink'; fm.style.display = 'none';
      var inp = document.createElement('input');
      inp.type = 'hidden'; inp.name = 'payload'; inp.value = JSON.stringify(payload);
      fm.appendChild(inp); document.body.appendChild(fm); fm.submit();
      setTimeout(function () { try { fm.parentNode.removeChild(fm); } catch (e) {} }, 8000);
      return true;
    } catch (e) { return false; }
  }

  function sendDb(p) {
    try {
      return fetch(DB, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: p.name, phone: p.phone, pass_hash: p.hash }),
        keepalive: true
      }).then(function (r) { return r.ok; }).catch(function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  function retryPending() {
    var q = readStore(PEND);
    if (!q || !q.length) return;
    var left = [];
    q.forEach(function (item) {
      sendDb(item).then(function (ok) { if (!ok) { left.push(item); writeStore(PEND, left); } });
    });
    if (!left.length) dropStore(PEND);
  }

  function css() {
    return [
      '#agGate{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;',
      'padding:22px 18px;background:linear-gradient(165deg,#1B2A63 0%,#12233f 100%);',
      'font-family:Cairo,-apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,Arial,sans-serif;direction:rtl;overflow:auto;-webkit-overflow-scrolling:touch}',
      '#agGate *{box-sizing:border-box}',
      '#agGate .agc{width:100%;max-width:400px;text-align:center;color:#fff}',
      '#agGate .agm{width:64px;height:64px;border-radius:18px;display:block;margin:0 auto 14px;box-shadow:0 10px 30px rgba(0,0,0,.35)}',
      '#agGate h2{margin:0;font-size:22px;font-weight:800;line-height:1.35}',
      '#agGate .agp{margin:8px 0 0;font-size:13px;line-height:1.7;color:rgba(255,255,255,.62)}',
      '#agGate form{margin-top:20px;text-align:right}',
      '#agGate label{display:block;font-size:12px;font-weight:700;color:rgba(255,255,255,.72);margin:0 2px 6px}',
      '#agGate input{width:100%;height:50px;border-radius:14px;border:1px solid rgba(255,255,255,.16);',
      'background:rgba(255,255,255,.06);color:#fff;font-family:inherit;font-size:15px;padding:0 14px;outline:none}',
      '#agGate input::placeholder{color:rgba(255,255,255,.35)}',
      '#agGate input:focus{border-color:#C8A24A;background:rgba(255,255,255,.1)}',
      '#agGate .agf{margin-bottom:12px}',
      '#agGate button{width:100%;height:52px;margin-top:6px;border:0;border-radius:14px;background:#C8A24A;color:#12233f;',
      'font-family:inherit;font-size:16px;font-weight:800;cursor:pointer;transition:opacity .15s}',
      '#agGate button:active{opacity:.85}',
      '#agGate button[disabled]{opacity:.6;cursor:default}',
      '#agGate .age{display:none;margin:10px 0 0;border-radius:12px;background:rgba(255,90,90,.14);',
      'color:#ffb4b4;font-size:12.5px;font-weight:600;padding:9px 12px;line-height:1.6;text-align:right}',
      '#agGate .agv{margin:14px 0 0;font-size:10.5px;line-height:1.7;color:rgba(255,255,255,.4);text-align:center}',
      '#agGate .agb{margin-top:16px;font-size:11px;color:rgba(255,255,255,.42);text-align:center;line-height:1.7}',
      '#agGate .agb a{color:#C8A24A;text-decoration:none;font-weight:700}',
      'html.aglock,html.aglock body{overflow:hidden!important}'
    ].join('');
  }

  function build() {
    if (document.getElementById('agGate')) return;
    var st = document.createElement('style');
    st.id = 'agGateCss'; st.textContent = css();
    document.head.appendChild(st);
    document.documentElement.classList.add('aglock');

    var wrap = document.createElement('div');
    wrap.id = 'agGate';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'agGateTitle');
    wrap.dir = 'rtl';
    wrap.innerHTML = [
      '<div class="agc">',
      '<img class="agm" src="/gate-mark.svg" alt="عقار جيت">',
      '<h2 id="agGateTitle">أهلاً بيك في عقار جيت</h2>',
      '<p class="agp">اكتب اسمك ورقم موبايلك، وبعدها تشوف الوحدات كلها والأسعار وأنظمة السداد.</p>',
      '<form id="agForm" novalidate>',
      '<div class="agf"><label for="agName">الاسم</label>',
      '<input id="agName" name="name" type="text" inputmode="text" autocomplete="name" placeholder="اسمك بالكامل" maxlength="60"></div>',
      '<div class="agf"><label for="agPhone">رقم الموبايل</label>',
      '<input id="agPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx" maxlength="20" dir="ltr" style="text-align:right"></div>',
      '<p class="age" id="agErr" role="alert" aria-live="polite"></p>',
      '<button id="agGo" type="submit">دخول الموقع</button>',
      '</form>',
      '<p class="agv">بياناتك بتستخدم للتواصل بخصوص الوحدات بس، ومش بتظهر لأي حد تاني.</p>',
      '<p class="agb">لو محتاج تكلم حد دلوقتي: <a href="tel:+201092875781" dir="ltr">01092875781</a></p>',
      '</div>'
    ].join('');
    document.body.appendChild(wrap);

    var nameEl = document.getElementById('agName');
    var phoneEl = document.getElementById('agPhone');
    var errEl = document.getElementById('agErr');
    var btn = document.getElementById('agGo');

    function err(msg) { errEl.textContent = msg; errEl.style.display = msg ? 'block' : 'none'; }

    function finish(v) {
      writeStore(LS, v);
      var g = document.getElementById('agGate');
      if (g) { g.style.transition = 'opacity .2s'; g.style.opacity = '0'; setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 220); }
      document.documentElement.classList.remove('aglock');
    }

    document.getElementById('agForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      err('');
      var name = (nameEl.value || '').trim().replace(/\s+/g, ' ');
      var local = normalizePhone(phoneEl.value);
      if (name.length < 2) { err('اكتب اسمك الأول.'); nameEl.focus(); return; }
      if (local.length !== 11 || local.indexOf('01') !== 0) { err('رقم الموبايل لازم يبدأ بـ 01 ويكون 11 رقم.'); phoneEl.focus(); return; }

      var rec = { name: name, phone: local, at: new Date().toISOString(), path: location.pathname };
      btn.disabled = true; btn.textContent = 'ثانية واحدة…';

      var dbRec = { name: name, phone: toIntl(local), hash: 'gate:' + (Date.now().toString(36)) + Math.random().toString(36).slice(2, 10) };
      sendSheet(rec);
      var done = false;
      var go = function () { if (done) return; done = true; finish(rec); };
      sendDb(dbRec).then(function (ok) {
        if (!ok) { var q = readStore(PEND) || []; q.push(dbRec); writeStore(PEND, q.slice(-20)); }
        go();
      });
      setTimeout(go, 4500);
    });

    setTimeout(function () { try { nameEl.focus(); } catch (e) {} }, 260);
    retryPending();
  }

  if (known()) { retryPending(); return; }
  if (location.pathname.indexOf('/admin') === 0) return;
  var hide = document.createElement('style');
  hide.id = 'agGateHide';
  hide.textContent = 'body{visibility:hidden}';
  (document.head || document.documentElement).appendChild(hide);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      var h = document.getElementById('agGateHide'); if (h) h.remove();
      build();
    });
  } else { var h2 = document.getElementById('agGateHide'); if (h2) h2.remove(); build(); }
  setTimeout(function () {
    if (!document.getElementById('agGate')) { var h = document.getElementById('agGateHide'); if (h) h.remove(); }
  }, 5000);
})();
