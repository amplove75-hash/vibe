/* 강사·학생 화면이 함께 쓰는 도구 */
(function () {
  const { DB } = VP;
  const $ = (s, r = document) => r.querySelector(s);
  let tt;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }
  async function copy(t, msg) {
    try { await navigator.clipboard.writeText(t); }
    catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (!ok) return toast(msg || '복사하지 못했어요. 글을 직접 선택해 복사하세요.'); }
    toast(msg || '복사했어요. AI에게 붙여넣으세요!');
  }
  function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/html;charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  // 게임이 창보다 크면 잘리지 않게 전체를 줄여서 보여 줌
  function fit(w, f) {
    let W = 0, H = 0, vw = 0, vh = 0, bw = 0, wide = 0, extra = -1, stop = false; // wide: 0 아직, 1 옆까지 채움, 2 채우면 더 길어져서 안 함
    const draw = () => { const s = Math.min(1, W / vw, H / vh); f.style.cssText = `width:${vw}px;height:${vh}px;transform:translate(${(W - vw * s) / 2}px,${(H - vh * s) / 2}px) scale(${s})`; };
    const reset = () => { W = w.clientWidth; H = w.clientHeight; vw = bw = W; vh = H; wide = 0; extra = -1; stop = false; draw(); };
    const onMsg = (e) => {
      if (!w.isConnected) return removeEventListener('message', onMsg);
      const z = e.source === f.contentWindow && e.data && e.data.vibeSize; if (!Array.isArray(z) || stop) return;
      if (Math.abs(z[2] - vw) > 2 || Math.abs(z[3] - vh) > 2) return; // 크기를 바꾸기 전에 잰 값은 무시
      const nw = Math.min(+z[0] || 0, W * 3), nh = Math.min(+z[1] || 0, H * 3), more = nh - vh;
      const ask = () => { draw(); f.contentWindow.postMessage('vibeMeasure', '*'); };
      if (more <= 2 && nw - vw <= 2) return;
      if (wide === 1) { wide = 2; vw = bw; return ask(); }
      if (more > 2 && Math.abs(more - extra) <= 2) { stop = true; return; } // 창 높이를 따라 계속 커지는 게임
      extra = more; bw = Math.max(bw, nw); vh = Math.max(vh, nh); vw = wide ? bw : Math.max(bw, W * vh / H); wide = wide || 1; ask();
    };
    addEventListener('message', onMsg); reset();
    const ro = new ResizeObserver(() => { if (!w.isConnected) return ro.disconnect(); if (w.clientWidth !== W || w.clientHeight !== H) { reset(); f.contentWindow.postMessage('vibeMeasure', '*'); } }); ro.observe(w);
  }
  // 다른 사람이 만든 코드도 안전하게: 항상 격리된 새 화면에서 실행
  function play(box, code, mine) {
    const w = document.createElement('div'), f = document.createElement('iframe'); w.className = 'frame'; f.title = '게임 화면'; w.append(f);
    f.setAttribute('sandbox', 'allow-scripts' + (mine ? ' allow-modals' : '')); f.srcdoc = withHelper(code); f.onload = () => f.focus(); box.replaceChildren(w); fit(w, f); return w;
  }
  // data-do="이름" 버튼 연결
  function acts(root, map) { root.onclick = (e) => { const b = e.target.closest('[data-do]'); if (b && root.contains(b) && !b.disabled && map[b.dataset.do]) map[b.dataset.do](b, e); }; }
  // 방 정보를 항목별로 실시간 수신 (큰 게임 코드·그림은 필요할 때만 받음)
  function watch(room, keys, cb) {
    const data = {}, got = new Set(); let q = false;
    const offs = keys.map((k) => DB.on(`rooms/${room}/${k}`, (v) => { data[k] = v; got.add(k); if (got.size === keys.length && !q) { q = true; setTimeout(() => { q = false; cb(data); }, 30); } }));
    return () => offs.forEach((f) => f());
  }
  function online(cb) { if (DB.mode === 'firebase') DB.on('.info/connected', (v) => cb(!!v)); else cb(true); }
  // 디자인 바꾸기: '' 기본, 'light' 밝음, 'dark' 어둠. 강사가 고르면 방의 meta/theme에 저장돼 반 전체에 적용
  const SKINS = [['', '🎨 기본'], ['light', '☀️ 밝음'], ['dark', '🌙 어둠']];
  function theme(v, d) { // d: 색 번호 (1~6)
    const r = document.documentElement; v = v === 'light' || v === 'dark' ? v : '';
    if (v) r.dataset.theme = v; else delete r.dataset.theme; if (d) r.dataset.day = d; else delete r.dataset.day;
    try { localStorage.setItem('ai16_skin', v); } catch (e) { /* */ }
  }
  const skin = () => document.documentElement.dataset.theme || '';
  const safeUrl = (u) => /^https:\/\/[^\s"'<>]+$/i.test(u || '') ? u : '';
  Object.assign(VP, { $, toast, copy, download, play, acts, watch, online, safeUrl, theme, skin, SKINS });
})();
