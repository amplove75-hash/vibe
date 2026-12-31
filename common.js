/* AI 게임 공방 - 공통 코드 (데이터베이스 연결) */
(function () {
  'use strict';


  /* ---------------- 데이터베이스 (Firebase 또는 체험 모드) ---------------- */
  const FB_VER = '10.12.2';
  const DB = {
    mode: null,
    error: null,
    async init() {
      const c = window.FIREBASE_CONFIG || {};
      const ready = !new URLSearchParams(location.search).has('demo') && c.apiKey && !/여기에|YOUR/i.test(c.apiKey);
      if (!ready) { this.mode = 'demo'; demoInit(); return this.mode; }
      try {
        const appMod = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`);
        const dbMod = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-database.js`);
        if (!c.databaseURL) throw new Error('config.js에 databaseURL이 없어요. Realtime Database 화면 위쪽의 https://...firebaseio.com 또는 ...firebasedatabase.app 주소를 databaseURL에 넣어 주세요.');
        const app = appMod.initializeApp(c);
        fb = { m: dbMod, db: dbMod.getDatabase(app) };
        this.mode = 'firebase';
      } catch (e) {
        this.error = e.message || String(e);
        this.mode = 'demo';
        demoInit();
      }
      return this.mode;
    },
    on(path, cb) {
      if (this.mode === 'firebase') {
        return fb.m.onValue(fb.m.ref(fb.db, path), (s) => cb(s.val()), (err) => showDbError(err));
      }
      const l = { path, cb };
      demoListeners.push(l);
      setTimeout(() => cb(clone(getAt(demoTree, path))), 0);
      return () => { const i = demoListeners.indexOf(l); if (i >= 0) demoListeners.splice(i, 1); };
    },
    async get(path) {
      if (this.mode === 'firebase') { const s = await fb.m.get(fb.m.ref(fb.db, path)); return s.val(); }
      return clone(getAt(demoTree, path));
    },
    async set(path, val) {
      if (this.mode === 'firebase') return fb.m.set(fb.m.ref(fb.db, path), val ?? null).then(() => true, (e) => { showDbError(e); return false; });
      setAt(demoTree, path, clone(val)); demoSave(); return true;
    },
    async update(path, obj) {
      if (this.mode === 'firebase') return fb.m.update(fb.m.ref(fb.db, path), obj).then(() => true, (e) => { showDbError(e); return false; });
      for (const k of Object.keys(obj)) setAt(demoTree, path + '/' + k, clone(obj[k]));
      demoSave(); return true;
    },
    async push(path, val) {
      if (this.mode === 'firebase') {
        const r = fb.m.push(fb.m.ref(fb.db, path));
        await fb.m.set(r, val).catch(showDbError);
        return r.key;
      }
      const key = newKey();
      setAt(demoTree, path + '/' + key, clone(val)); demoSave();
      return key;
    },
    async keys(path) { // 내용은 받지 않고 이름표만
      if (this.mode !== 'firebase') return Object.keys(getAt(demoTree, path) || {});
      const r = await fetch(`${window.FIREBASE_CONFIG.databaseURL.replace(/\/$/, '')}/${path}.json?shallow=true`);
      return r.ok ? Object.keys((await r.json()) || {}) : [];
    },
    async remove(path) { return this.set(path, null); },
  };
  let fb = null;
  function showDbError(err) {
    console.error(err);
    const msg = String(err && err.message || err);
    let box = document.getElementById('dbErrorBox');
    if (!box) { box = document.createElement('div'); box.id = 'dbErrorBox'; box.className = 'db-error'; document.body.appendChild(box); }
    clearTimeout(box._t); box._t = setTimeout(() => box.remove(), 8000);
    box.onclick = () => box.remove();
    box.textContent = /permission/i.test(msg)
      ? '⚠️ 데이터베이스 권한이 막혀 있어요. 안내서의 "규칙(Rules)" 부분을 확인해 주세요.'
      : '⚠️ 데이터베이스 연결 오류: ' + msg;
  }

  // 체험 모드: 이 컴퓨터의 브라우저 저장소 + 탭끼리 실시간 공유
  const DEMO_KEY = 'vibeDemoDB';
  let demoTree = {};
  const demoListeners = [];
  let demoChan = null;
  function demoInit() {
    try { demoTree = JSON.parse(localStorage.getItem(DEMO_KEY) || '{}') || {}; } catch (e) { demoTree = {}; }
    try { demoChan = new BroadcastChannel('vibeDemo'); demoChan.onmessage = demoReload; } catch (e) { /* 미지원 */ }
    window.addEventListener('storage', (e) => { if (e.key === DEMO_KEY) demoReload(); });
  }
  function demoReload() {
    try { demoTree = JSON.parse(localStorage.getItem(DEMO_KEY) || '{}') || {}; } catch (e) { /* 무시 */ }
    demoNotify();
  }
  function demoSave() {
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(demoTree)); } catch (e) { /* 저장 불가 */ }
    if (demoChan) demoChan.postMessage('x');
    demoNotify();
  }
  function demoNotify() { for (const l of demoListeners.slice()) l.cb(clone(getAt(demoTree, l.path))); }
  function parts(path) { return path.split('/').filter(Boolean); }
  function getAt(tree, path) {
    let n = tree;
    for (const p of parts(path)) { if (n == null || typeof n !== 'object') return null; n = n[p]; }
    return n === undefined ? null : n;
  }
  function setAt(tree, path, val) {
    const ps = parts(path);
    let n = tree;
    const chain = [];
    for (let i = 0; i < ps.length - 1; i++) {
      if (n[ps[i]] == null || typeof n[ps[i]] !== 'object') n[ps[i]] = {};
      chain.push([n, ps[i]]);
      n = n[ps[i]];
    }
    const last = ps[ps.length - 1];
    if (val === null || val === undefined) delete n[last]; else n[last] = val;
    for (let i = chain.length - 1; i >= 0; i--) { // 빈 객체 정리 (Firebase와 똑같이)
      const [parent, k] = chain[i];
      if (parent[k] && typeof parent[k] === 'object' && Object.keys(parent[k]).length === 0) delete parent[k];
    }
  }
  function clone(v) { return v == null ? null : JSON.parse(JSON.stringify(v)); }
  let lastKeyTime = 0, keyCounter = 0;
  function newKey() {
    const t = Date.now();
    keyCounter = t === lastKeyTime ? keyCounter + 1 : 0; lastKeyTime = t;
    return 'k' + t.toString(36) + keyCounter.toString(36).padStart(3, '0') + Math.random().toString(36).slice(2, 6);
  }

  /* ---------------- 공용 도우미 ---------------- */
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function clientId() {
    // 체험 모드에서는 탭마다 다른 학생처럼 동작하도록 sessionStorage 사용
    const st = DB.mode === 'demo' ? sessionStorage : localStorage;
    let id = null;
    try { id = st.getItem('vibeClientId'); } catch (e) { /* */ }
    if (!id) { id = 'c' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); try { st.setItem('vibeClientId', id); } catch (e) { /* */ } }
    return id;
  }
  function setClientId(id) { try { (DB.mode === 'demo' ? sessionStorage : localStorage).setItem('vibeClientId', id); } catch (e) { /* */ } }
  // 다시 그리기 전에 입력칸 값을 기억했다가 되살리기
  function keepInputs(root, fn) {
    const vals = {};
    root.querySelectorAll('[data-keep][id]').forEach((el) => { vals[el.id] = el.value; });
    fn();
    root.querySelectorAll('[data-keep][id]').forEach((el) => { if (el.id in vals && vals[el.id] !== '' && !el.dataset.fresh) el.value = vals[el.id]; });
  }
  function isTyping(root) {
    const ae = document.activeElement;
    return !!(ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT') && root.contains(ae) && ae.dataset.keep);
  }
  function list(obj) { return Object.entries(obj || {}).map(([id, v]) => ({ id, ...v })).sort((a, b) => (a.id < b.id ? -1 : 1)); }
  function joinUrl(room) {
    const base = location.href.replace(/[^/]*([?#].*)?$/, '');
    return base + 'index.html?room=' + room + (DB.mode === 'demo' ? '&demo=1' : '');
  }
  window.VP = { DB, esc, clientId, keepInputs, isTyping, list, joinUrl, newKey, setClientId };
})();
