/* 단계별 화면: 학생(S)과 강사(T). 각 함수는 (그릴 곳, 단계, 도구)를 받고, 데이터가 바뀔 때 부를 함수를 돌려줘요. */
(function () {
  const { DB, esc, $, toast, copy, play, acts } = VP, L = L16;
  const has = (v) => String(v ?? '').trim();
  const filled = (p, ks) => (ks || L.PLAN.map((x) => x[0])).filter((k) => has((p || {})[k])).length;
  const shuffle = (a, seed) => { let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0; return a.map((x, i) => [x, Math.sin(h + i * 99) ]).sort((p, q) => p[1] - q[1]).map((p) => p[0]); };
  const timers = {};
  function later(key, fn, ms = 600) { clearTimeout(timers[key]); timers[key] = setTimeout(fn, ms); }
  const say = (el, m) => { if (el) el.textContent = m; };
  const saveTo = (path, v, el) => { say(el, '저장하는 중…'); later(path, async () => say(el, await DB.set(path, v) ? '✔ 저장됐어요' : '저장하지 못했어요. 인터넷을 확인해 주세요.')); };
  const bars = (opts, cnt, ok) => { const n = cnt.reduce((a, b) => a + b, 0) || 1; return opts.map((o, i) => `<div class="bar-row"><b>${ok === i ? '✔ ' : ''}${esc(o)}</b><div class="bar-track"><div class="bar-fill" style="width:${Math.round(cnt[i] / n * 100)}%;${ok !== undefined && ok !== i ? 'opacity:.35' : ''}"></div></div><b>${cnt[i]}</b></div>`).join(''); };
  const planHTML = (p, ks) => `<div class="plan">${(ks || L.PLAN.map((x) => x[0])).map((k) => `<div class="prow"><label>${L.label[k]}</label><div>${has((p || {})[k]) ? esc(p[k]) : '<span class="muted">비어 있어요</span>'}</div></div>`).join('')}</div>`;
  const tile = (v, l) => `<div class="card tile"><div class="disp">${v}</div><b>${l}</b></div>`;
  const gameUrl = (k) => `game.html?g=${encodeURIComponent(k)}&embed=1`;
  const gameOf = (k) => L.GAMES.find((g) => g.k === k) || { k, t: k, d: '' };
  // 예시 게임 창 (선생님이 연 게임만)
  function openArcade(k, isOpen) {
    const g = gameOf(k), ov = document.createElement('div'); ov.className = 'stage';
    ov.innerHTML = `<div class="stbar"><b class="grow">🎮 ${esc(g.t)}</b><button class="btn sm" data-do="x">닫기 ✕</button></div><div class="stbody"><div class="frame arc"><iframe title="${esc(g.t)}" src="${gameUrl(k)}"></iframe></div></div>`;
    document.body.append(ov); const close = () => { ov.remove(); clearInterval(t); removeEventListener('keydown', key); };
    const key = (e) => { if (e.key === 'Escape') close(); }; addEventListener('keydown', key);
    const t = setInterval(() => { if (isOpen && !isOpen(k)) { close(); toast('선생님이 게임을 닫았어요.'); } }, 800);
    ov.querySelector('[data-do=x]').onclick = close; setTimeout(() => { const f = ov.querySelector('iframe'); if (f) f.focus(); }, 300);
  }
  // 친구 게임 실행 (격리된 창)
  async function runCode(P, slot, c, title) {
    const code = await DB.get(P(`code/${slot}/${c}`)); if (!code) return toast('게임을 불러오지 못했어요.');
    const ov = document.createElement('div'); ov.className = 'stage';
    ov.innerHTML = `<div class="stbar"><b class="grow">🕹️ ${esc(title || '게임')}</b><button class="btn sm" data-do="x">닫기 ✕</button></div><div class="stbody" id="rc"></div>`;
    document.body.append(ov); play($('#rc', ov), String(code), false); ov.querySelector('[data-do=x]').onclick = () => ov.remove();
  }

  // 코드 연습장: 왼쪽 코드, 오른쪽 결과 (격리된 창에서 실행)
  function codePad(r, s, onSave) {
    r.innerHTML = `<div class="g2 codepad"><div class="card"><div class="row" style="margin-bottom:8px"><b class="grow">✍️ 코드 (고쳐 보세요)</b><button class="btn sm" data-do="reset">처음 코드로</button></div><textarea class="input code" id="cd" rows="14" spellcheck="false" aria-label="코드"></textarea></div>
      <div class="card"><b>▶ 결과 (고치면 바로 바뀌어요)</b><iframe class="cpv" id="cp" sandbox="allow-scripts allow-modals" title="결과"></iframe></div></div>
      <div class="g2" style="margin-top:18px"><div class="card"><h2 style="margin-bottom:10px">코드 읽는 법</h2>${s.ex.map(([c, m]) => `<div class="exrow"><code>${esc(c)}</code><span>${esc(m)}</span></div>`).join('')}</div>
      <div class="card"><h2 style="margin-bottom:10px">미션</h2><ol class="howto">${s.mission.map((m) => `<li>${esc(m)}</li>`).join('')}</ol></div></div>`;
    const ta = $('#cd', r), run = () => { $('#cp', r).srcdoc = `<!DOCTYPE html><meta charset="utf-8">${ta.value}`; };
    ta.value = s.saved || s.code; run();
    ta.oninput = () => { later('cp' + s.id, run, 350); if (onSave) onSave(ta.value); };
    ta.onkeydown = (e) => { if (e.key === 'Tab') { e.preventDefault(); const p = ta.selectionStart; ta.setRangeText('  ', p, ta.selectionEnd, 'end'); ta.oninput(); } };
    acts(r, { reset() { if (ta.value !== s.code && !confirm('처음 코드로 되돌릴까요?')) return; ta.value = s.code; run(); if (onSave) onSave(null); } });
  }

  // 기획서 PDF와 올린 파일 (발표 자료)
  const planItems = (X, cs) => cs.map((c) => ({ plan: (X.d().plan || {})[c] || {}, prompt: has((X.d().prm || {})[c]), nick: X.nameOf(c), cls: (X.d().meta || {}).name, fb: Object.values((X.d().rev || {})[c] || {}).map((v) => `좋은 점: ${v.good} / 바라는 점: ${v.wish}`) }));
  const MAXF = 7 * 1024 * 1024, OKF = /\.(pdf|pptx?|key|odp|hwpx?|docx?|png|jpe?g|gif|webp)$/i;
  const kb = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
  async function saveFile(X, c) {
    const m = ((X.d().fm || {})[c]) || {}; if (!m.name) return;
    const u = await DB.get(X.P(`file/${c}`)); if (!u) return toast('파일을 불러오지 못했어요.');
    const a = document.createElement('a'); a.href = URL.createObjectURL(await (await fetch(u)).blob()); a.download = `${X.nameOf(c)}_${m.name}`.replace(/[\\/:*?"<>|]/g, ''); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  /* ======================= 학생 화면 ======================= */
  const S = {
    talk(r, s) {
      // 강사 화면과 같은 내용을 학생 화면에도 보여 줘요
      r.innerHTML = `<p class="small muted" style="margin-bottom:8px">👀 선생님 설명을 함께 봐요</p><div class="tslide talk"><div class="big-emoji">${s.big || '📺'}</div><h2>${esc(s.title)}</h2><ul>${s.pts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`;
    },
    quiz(r, s, X) {
      const path = X.P(`ans/${s.id}/${X.cid}`);
      r.innerHTML = `<div class="card"><h2 class="q">${esc(s.q)}</h2><div class="opts">${s.o.map((o, i) => `<button class="opt" data-do="pick" data-i="${i}">${esc(o)}</button>`).join('')}</div><div id="res" style="margin-top:16px"></div></div>`;
      acts(r, { pick(b) { if ((X.d().phase || {}).rev) return; DB.set(path, { o: +b.dataset.i, at: Date.now() }); } });
      return (d) => {
        const mine = ((d.ans || {})[s.id] || {})[X.cid], rev = (d.phase || {}).rev;
        r.querySelectorAll('.opt').forEach((b) => { const i = +b.dataset.i; b.setAttribute('aria-pressed', mine && mine.o === i); b.classList.toggle('right', !!rev && i === s.a); b.classList.toggle('wrong', !!rev && mine && mine.o === i && i !== s.a); b.disabled = !!rev; });
        $('#res', r).innerHTML = rev ? `<div class="mission ${mine && mine.o === s.a ? 'good' : ''}"><b>${!mine ? '정답은 이거예요' : mine.o === s.a ? '🎉 정답!' : '아쉬워요!'}</b> ${esc(s.why || '')}</div>` : mine ? '<p class="muted">골랐어요. 선생님이 정답을 공개할 때까지 바꿀 수 있어요.</p>' : '';
      };
    },
    vote(r, s, X) {
      const path = X.P(`ans/${s.id}/${X.cid}`), mine = () => ((X.d().ans || {})[s.id] || {})[X.cid] || {};
      r.innerHTML = `<div class="card"><h2 class="q">${esc(s.q)}</h2><div class="opts">${s.o.map((o, i) => `<button class="opt" data-do="pick" data-i="${i}">${esc(o)}</button>`).join('')}</div>${s.why ? `<label class="lbl" style="margin-top:16px">왜 그렇게 생각하나요? (한 줄)<input class="input" id="why" maxlength="80" placeholder="이유를 짧게"></label><p class="small muted" id="st"></p>` : ''}</div><div id="res"></div>`;
      const w = $('#why', r); if (w) { w.value = mine().why || ''; w.oninput = () => { if (mine().o === undefined) return say($('#st', r), '먼저 위에서 하나를 골라 주세요.'); saveTo(path, { ...mine(), why: w.value.slice(0, 80) }, $('#st', r)); }; }
      acts(r, { pick(b) { DB.set(path, { ...mine(), o: +b.dataset.i, at: Date.now() }); } });
      return (d) => {
        const m = mine(); r.querySelectorAll('.opt').forEach((b) => b.setAttribute('aria-pressed', m.o === +b.dataset.i));
        const all = Object.values((d.ans || {})[s.id] || {}); $('#res', r).innerHTML = m.o !== undefined ? `<div class="card" style="margin-top:18px"><h3 style="margin-bottom:10px">우리 반은? (${all.length}명)</h3>${bars(s.o, s.o.map((_, i) => all.filter((a) => a.o === i).length))}</div>` : '';
      };
    },
    memo(r, s, X) {
      const base = X.P(`memo/${s.id}`);
      r.innerHTML = `<form class="card" id="mf"><h2 class="q">${esc(s.q)}</h2>${s.anon ? '<p class="muted small">이름은 친구들에게 보이지 않아요.</p>' : ''}<div class="row" style="margin-top:12px"><input class="input grow" id="mt" maxlength="60" placeholder="${esc(s.ph || '')}" style="width:auto"><button class="btn pri">붙이기</button></div></form><p class="muted small" style="margin:14px 0 8px">마음에 드는 쪽지에 ❤️를 눌러요.</p><div class="memos" id="mw"></div>`;
      $('#mf', r).onsubmit = async (e) => { e.preventDefault(); const t = has($('#mt', r).value); if (!t) return; const mine = Object.values((X.d().memo || {})[s.id] || {}).filter((m) => m.by === X.cid).length; if (mine >= 3) return toast('쪽지는 세 장까지 붙일 수 있어요.'); $('#mt', r).value = ''; await DB.push(base, { t: t.slice(0, 60), by: X.cid, at: Date.now() }); };
      acts(r, { heart(b) { const k = b.dataset.k, p = X.P(`heart/${s.id}/${k}/${X.cid}`); DB.set(p, (((X.d().heart || {})[s.id] || {})[k] || {})[X.cid] ? null : true); }, del(b) { DB.remove(`${base}/${b.dataset.k}`); } });
      return (d) => {
        const ms = Object.entries((d.memo || {})[s.id] || {}).sort((a, b) => b[1].at - a[1].at), hs = (d.heart || {})[s.id] || {};
        $('#mw', r).innerHTML = ms.map(([k, m]) => { const h = hs[k] || {}, on = !!h[X.cid]; return `<div class="memo"><p>${esc(m.t)}</p><div class="row" style="margin-top:8px">${s.anon ? '' : `<span class="small muted grow">${esc(X.nameOf(m.by))}</span>`}<span class="grow"></span>${m.by === X.cid ? '<button class="x" data-do="del" data-k="' + esc(k) + '" aria-label="지우기">✕</button>' : ''}<button class="heart" data-do="heart" data-k="${esc(k)}" aria-pressed="${on}">${on ? '❤️' : '🤍'} ${Object.keys(h).length}</button></div></div>`; }).join('') || '<p class="muted">첫 쪽지를 붙여 봐요!</p>';
      };
    },
    write(r, s, X) {
      const path = X.P(`ans/${s.id}/${X.cid}`), mine = { ...(((X.d().ans || {})[s.id] || {})[X.cid] || {}) };
      r.innerHTML = `<div class="card">${s.f.map(([k, q, ph]) => `<label class="lbl">${esc(q)}<textarea class="input" rows="2" maxlength="120" data-k="${k}" placeholder="${esc(ph || '')}"></textarea></label>`).join('')}<p class="small muted" id="st">쓰는 대로 저장돼요.</p></div>`;
      r.querySelectorAll('[data-k]').forEach((t) => { t.value = mine[t.dataset.k] || ''; t.oninput = () => { mine[t.dataset.k] = t.value.slice(0, 120); mine.at = Date.now(); saveTo(path, mine, $('#st', r)); }; });
    },
    check(r, s, X) {
      const path = X.P(`ans/${s.id}/${X.cid}`);
      r.innerHTML = `<div class="card"><h2 style="margin-bottom:12px">${esc(s.title || '스스로 점검')}</h2>${s.items.map((t, i) => `<label class="switch chk"><input type="checkbox" data-i="${i}"> ${esc(t)}</label>`).join('')}<p style="margin-top:12px"><b id="n"></b></p></div>`;
      r.querySelectorAll('[data-i]').forEach((c) => { c.onchange = () => DB.set(`${path}/${c.dataset.i}`, c.checked || null); });
      return (d) => { const m = ((d.ans || {})[s.id] || {})[X.cid] || {}, n = s.items.filter((_, i) => m[i]).length; r.querySelectorAll('[data-i]').forEach((c) => { c.checked = !!m[c.dataset.i]; }); $('#n', r).textContent = n === s.items.length ? '🎉 모두 됐어요!' : `${n}/${s.items.length}`; };
    },
    arcade(r, s, X) {
      r.innerHTML = `<p class="lead" style="margin-bottom:14px">${esc(s.tip || '')}</p><div class="gal" id="ga"></div>`;
      acts(r, { go(b) { openArcade(b.dataset.k, X.isOpen); } });
      return () => { $('#ga', r).innerHTML = s.g.map((k) => { const g = gameOf(k), on = X.isOpen(k); return on ? `<button class="gcard" data-do="go" data-k="${k}"><div class="t">${esc(g.t)}</div><div class="muted">${esc(g.d)}</div><b class="small">▶ 눌러서 하기</b></button>` : `<div class="gcard off"><div class="t">${esc(g.t)}</div><div class="muted">🔒 선생님이 열면 할 수 있어요</div></div>`; }).join(''); };
    },
    plan(r, s, X) { return planForm(r, s.k, X, s.tip, s.pick); },
    refine(r, s, X) {
      const box = document.createElement('div'); r.innerHTML = '<div class="psheet"><div id="pf"></div><div class="card"><h2>친구들이 준 의견</h2><div id="rv" style="margin-top:10px"></div></div></div>'; r.querySelector('#pf').append(box);
      planForm(box, null, X, '빨간 칸부터 채우고, 의견을 보고 고쳐요.');
      return (d) => { const rv = Object.entries((d.rev || {})[X.cid] || {}); $('#rv', r).innerHTML = rv.length ? rv.map(([c, v]) => `<div class="cm"><b>👍 ${esc(v.good || '')}</b><br>🙏 ${esc(v.wish || '')}<div class="small muted">${esc(X.nameOf(c))}</div></div>`).join('') : '<p class="muted">아직 받은 의견이 없어요. 기획서를 먼저 다듬어요.</p>'; };
    },
    review(r, s, X) {
      let cur = '';
      r.innerHTML = '<p class="lead">친구 기획서를 골라 좋은 점 하나, 바라는 점 하나를 써 줘요. <b id="gv"></b></p><div class="gal" id="pl" style="margin-top:14px"></div><div id="one" style="margin-top:20px"></div>';
      acts(r, {
        see(b) { cur = b.dataset.id; draw(X.d()); setTimeout(() => $('#one', r).scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); },
        async send() { const g = has($('#g1', r).value), w = has($('#w1', r).value); if (!g || !w) return toast('좋은 점과 바라는 점을 모두 써 주세요.'); if (await DB.set(X.P(`rev/${cur}/${X.cid}`), { good: g.slice(0, 80), wish: w.slice(0, 80), at: Date.now() })) { toast('의견을 보냈어요!'); cur = ''; draw(X.d()); } },
      });
      const draw = (d) => {
        const mine = Object.entries(d.plan || {}).filter(([c, p]) => c !== X.cid && filled(p) >= 4), given = mine.filter(([c]) => ((d.rev || {})[c] || {})[X.cid]).length;
        $('#gv', r).textContent = `(내가 준 의견 ${given}개)`;
        $('#pl', r).innerHTML = shuffle(mine, X.cid).map(([c, p]) => `<button class="gcard ${cur === c ? 'sel' : ''}" data-do="see" data-id="${esc(c)}"><div class="t">${esc(p.name || '이름 없는 게임')}</div><div class="muted small">${esc(p.problem || '')}</div><b class="small">${((d.rev || {})[c] || {})[X.cid] ? '✔ 의견 줬어요' : '의견 주기'}</b></button>`).join('') || '<p class="muted">아직 기획서를 다 쓴 친구가 없어요. 잠깐 기다려요.</p>';
        if (!cur) { $('#one', r).innerHTML = ''; return; }
        const p = (d.plan || {})[cur] || {}, old = ((d.rev || {})[cur] || {})[X.cid] || {};
        if ($('#one', r).dataset.c === cur) return; $('#one', r).dataset.c = cur;
        $('#one', r).innerHTML = `<div class="g2"><div class="card"><h2 style="margin-bottom:10px">${esc(p.name || '이름 없는 게임')}</h2>${planHTML(p)}</div><div class="card"><label class="lbl">👍 좋은 점<textarea class="input" rows="2" id="g1" maxlength="80" placeholder="예: 알람이 도망가는 게 웃겨요"></textarea></label><label class="lbl">🙏 바라는 점<textarea class="input" rows="2" id="w1" maxlength="80" placeholder="예: 몇 초 동안 하는지 숫자로 쓰면 좋겠어요"></textarea></label><button class="btn pri" data-do="send">의견 보내기</button></div></div>`;
        $('#g1', r).value = old.good || ''; $('#w1', r).value = old.wish || '';
      };
      return (d) => { const keep = cur; draw(d); cur = keep; };
    },
    prompt(r, s, X) {
      const path = X.P(`prm/${X.cid}`), auto = () => L.prompt((X.d().plan || {})[X.cid]);
      r.innerHTML = `<div class="card"><p class="muted" style="margin-bottom:10px">기획서로 자동으로 만든 프롬프트예요. 내 말로 더 자세히 고쳐도 돼요.</p><textarea class="input code" id="pt" rows="18"></textarea><p class="small" style="margin:6px 0 12px"><b id="hole"></b> <span class="muted" id="st"></span></p><div class="row"><button class="btn pri" data-do="cp">📋 복사하기</button><a class="btn green" href="${L.GEMINI}" target="_blank" rel="noopener noreferrer">Gemini 열기</a><span class="grow"></span><button class="btn sm" data-do="re">기획서로 다시 만들기</button></div></div>`;
      const t = $('#pt', r), hole = () => { const n = (t.value.match(/\([^)]*\)/g) || []).length; $('#hole', r).textContent = n ? `⚠️ 아직 빈칸 ( ) ${n}개` : '✔ 빈칸 없음'; };
      t.value = has(((X.d().prm || {})[X.cid])) || auto(); hole();
      t.oninput = () => { hole(); saveTo(path, t.value.slice(0, 4000), $('#st', r)); };
      acts(r, { cp: () => copy(t.value, '복사했어요! Gemini에 붙여넣으세요.'), re() { if (!confirm('지금 고친 내용 대신 기획서로 새로 만들까요?')) return; t.value = auto(); hole(); DB.set(path, null); } });
    },
    copy(r, s) {
      r.innerHTML = `<div class="card"><p class="lead" style="margin-bottom:12px">${esc(s.tip || '')}</p><div class="prompt">${esc(s.text)}</div><div class="row"><button class="btn pri" data-do="cp">📋 복사하기</button><a class="btn green" href="${L.GEMINI}" target="_blank" rel="noopener noreferrer">Gemini 열기</a></div></div>`;
      acts(r, { cp: () => copy(s.text, '복사했어요! Gemini에 붙여넣으세요.') });
    },
    video(r, s) { // 학생은 앞 화면(TV)으로 함께 봐요
      r.innerHTML = `<div class="card center look"><div class="eyes">🎬</div><h2>선생님 화면에서 영상을 함께 봐요</h2><p class="lead" style="margin-top:10px">${esc(s.v[0][1])}</p>${s.ask ? `<div class="mission" style="margin-top:18px;text-align:left"><b>보면서 생각해요</b> ${esc(s.ask)}</div>` : ''}</div>`;
    },
    code(r, s, X) {
      const path = X.P(`ans/${s.id}/${X.cid}`), mine = ((X.d().ans || {})[s.id] || {})[X.cid] || {};
      codePad(r, { ...s, saved: mine.code }, (v) => later(path, () => DB.set(path, v ? { code: v.slice(0, 6000), at: Date.now() } : null), 900));
    },
    doc(r, s, X) {
      const path = X.P(`fm/${X.cid}`);
      r.innerHTML = `<div class="g3">
        <div class="card"><span class="ticket">1</span><h2 style="margin:10px 0 6px">내 기획서 PDF 받기</h2><p class="muted" style="margin-bottom:14px">지금까지 쓴 기획서와 프롬프트, 친구 의견이 A4 한 장에 담겨요.</p><button class="btn pri full" data-do="pdf">📄 기획서 PDF 받기</button></div>
        <div class="card"><span class="ticket">2</span><h2 style="margin:10px 0 6px">발표 자료로 꾸미기</h2><p class="muted">PDF를 보면서 PPT, 미리캔버스, 캔바, 구글 슬라이드 등으로 3~5장을 만들어요.</p><ol class="howto" style="margin-top:10px;font-size:1rem"><li>표지: 게임 이름과 닉네임</li><li>불편한 순간</li><li>게임 방법과 조작</li><li>점수, 끝, 성공·실패</li><li>게임 화면 상상 그림</li></ol></div>
        <div class="card"><span class="ticket">3</span><h2 style="margin:10px 0 6px">파일 올리기</h2><p class="muted" style="margin-bottom:10px">PPT, PDF, 한글, 그림 파일 (7MB까지)</p><label class="btn green full">⬆️ 파일 고르기<input type="file" id="fu" class="vh" accept=".pdf,.ppt,.pptx,.key,.odp,.hwp,.hwpx,.doc,.docx,.png,.jpg,.jpeg,.gif,.webp"></label>
          <label class="lbl" style="margin-top:14px">또는 공유 링크 (캔바, 구글 슬라이드)<input class="input" id="fl" maxlength="300" placeholder="https://"></label><p class="small" id="st" style="margin-top:6px"></p><div id="mine" style="margin-top:10px"></div></div></div>
        <p class="muted small center" style="margin-top:14px">얼굴 사진이나 진짜 이름, 학교 이름은 넣지 않아요.</p>`;
      const m = () => ((X.d().fm || {})[X.cid]) || {};
      $('#fl', r).value = m().link || '';
      $('#fl', r).oninput = (e) => { const v = e.target.value.trim(); if (v && !/^https:\/\/\S+$/.test(v)) return say($('#st', r), 'https:// 로 시작하는 주소를 넣어요.'); saveTo(`${path}/link`, v || null, $('#st', r)); };
      $('#fu', r).onchange = async (e) => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        if (!OKF.test(f.name)) return toast('PPT, PDF, 한글, 그림 파일만 올릴 수 있어요.'); if (f.size > MAXF) return toast(`파일이 너무 커요 (${kb(f.size)}). 7MB 이하로 줄여 주세요.`);
        say($('#st', r), '올리는 중… 창을 닫지 마세요.');
        const u = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(f); }).catch(() => null);
        const ok = u && await DB.set(X.P(`file/${X.cid}`), u) && await DB.update(path, { name: f.name.slice(-80), size: f.size, at: Date.now() });
        say($('#st', r), ok ? '✔ 올렸어요! 선생님 화면에 보여요.' : '올리지 못했어요. 인터넷을 확인하고 다시 해 보세요.'); if (ok) toast('파일을 올렸어요!');
      };
      acts(r, {
        pdf: (b) => VP.savePDF(b, `기획서_${X.nameOf(X.cid)}`, () => planItems(X, [X.cid])),
        get: () => saveFile(X, X.cid),
        async del() { if (!confirm('올린 파일을 지울까요?')) return; await DB.set(X.P(`file/${X.cid}`), null); await DB.update(path, { name: null, size: null }); },
      });
      return () => { const v = m(); $('#mine', r).innerHTML = v.name ? `<div class="vrow"><span class="grow small">📎 <b>${esc(v.name)}</b> (${kb(v.size || 0)})</span><button class="btn sm" data-do="get">받기</button><button class="btn sm danger" data-do="del">지우기</button></div>` : ''; };
    },
    link(r, s) {
      r.innerHTML = `<div class="card"><ol class="howto">${s.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p class="muted" style="margin:12px 0">${esc(s.tip || '')}</p><a class="btn pri big" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">🔗 ${esc(s.btn || '사이트 열기')}</a></div>`;
    },
    build(r, s, X) {
      const slot = s.slot, gm = () => ((X.d().gm || {})[slot] || {})[X.cid] || {};
      r.innerHTML = `<div class="g2"><div class="card"><p class="muted" style="margin-bottom:10px">${esc(s.tip || 'Gemini가 만든 코드를 처음부터 끝까지 복사해서 붙여넣어요.')}</p>
        <label class="lbl">게임 이름<input class="input" id="bt" maxlength="30" placeholder="예: 알람 사냥꾼"></label>
        <label class="lbl">이번에 AI에게 한 말<input class="input" id="ba" maxlength="120" placeholder="예: 알람이 점점 빨라지게 해 줘"></label>
        <label class="lbl">게임 코드<textarea class="input code" id="bc" rows="10" placeholder="&lt;!DOCTYPE html&gt; 로 시작하는 코드를 붙여넣어요"></textarea></label>
        <div class="row"><button class="btn" data-do="pv">▶ 미리 해 보기</button><button class="btn pri" data-do="up">⬆️ 올리기</button></div><p class="small" id="st" style="margin-top:8px"></p></div>
        <div class="stack"><div class="card"><h2 style="margin-bottom:8px">미리 보기</h2><div id="pv" class="pvbox"><p class="muted">[미리 해 보기]를 누르면 여기서 실행돼요.</p></div></div><div class="card"><h2>내가 올린 버전</h2><div id="vs" style="margin-top:8px"></div></div></div></div>`;
      $('#bt', r).value = gm().title || (slot === 'game' ? has(((X.d().plan || {})[X.cid] || {}).name) : '');
      const code = () => clean($('#bc', r).value || '');
      acts(r, {
        pv() { const c = code(); if (!/<\w/.test(c)) return toast('코드를 먼저 붙여넣어 주세요.'); play($('#pv', r), c, true); },
        async up(b) {
          const c = code(), t = has($('#bt', r).value) || '이름 없는 게임', a = has($('#ba', r).value);
          if (!/<\w/.test(c) || c.length < 60) return toast('게임 코드를 붙여넣어 주세요.'); if (c.length > 300000) return toast('코드가 너무 길어요.');
          b.disabled = true; say($('#st', r), '올리는 중…');
          const ok = await DB.set(X.P(`code/${slot}/${X.cid}`), c) && await DB.set(X.P(`gm/${slot}/${X.cid}`), { title: t.slice(0, 30), ask: a.slice(0, 120), at: Date.now(), n: (gm().n || 0) + 1 });
          if (ok) await DB.push(X.P(`ver/${slot}/${X.cid}`), { code: c, title: t.slice(0, 30), ask: a.slice(0, 120), at: Date.now() });
          b.disabled = false; say($('#st', r), ok ? '✔ 올렸어요! 선생님 화면에 보여요.' : '올리지 못했어요. 다시 눌러 주세요.'); if (ok) { toast('게임을 올렸어요!'); $('#ba', r).value = ''; vers(); }
        },
        async back(b) { const v = vlist[b.dataset.k]; if (!v || !confirm('이 버전으로 되돌릴까요? 지금 올린 게임이 이 버전으로 바뀌어요.')) return; await DB.set(X.P(`code/${slot}/${X.cid}`), v.code); await DB.set(X.P(`gm/${slot}/${X.cid}`), { ...gm(), title: v.title, at: Date.now() }); toast('되돌렸어요.'); },
        async load(b) { const v = vlist[b.dataset.k]; if (v) { $('#bc', r).value = v.code; play($('#pv', r), v.code, true); } },
      });
      let vlist = {};
      const vers = async () => { vlist = (await DB.get(X.P(`ver/${slot}/${X.cid}`)).catch(() => null)) || {}; const e = Object.entries(vlist).sort((a, b) => b[1].at - a[1].at); if (!r.isConnected) return; $('#vs', r).innerHTML = e.length ? e.map(([k, v], i) => `<div class="vrow"><b>${e.length - i}번째</b> <span class="grow small">${esc(v.ask || v.title || '')}</span><button class="btn sm" data-do="load" data-k="${esc(k)}">보기</button>${i ? `<button class="btn sm" data-do="back" data-k="${esc(k)}">되돌리기</button>` : ''}</div>`).join('') : '<p class="muted">아직 없어요.</p>'; };
      vers();
    },
    play(r, s, X) {
      const slot = s.slot; let cur = '';
      r.innerHTML = '<p class="lead">친구 게임을 해 보고 반응과 의견을 남겨요.</p><div class="gal" id="gl" style="margin-top:14px"></div><div id="fbx"></div>';
      acts(r, {
        go(b) { cur = b.dataset.id; runCode(X.P, slot, cur, b.dataset.t); form(); },
        rx(b) { DB.set(X.P(`fb/${slot}/${cur}/${X.cid}/e`), +b.dataset.i); },
        async send() { const g = has($('#g1', r).value), w = has($('#w1', r).value); if (!g && !w) return toast('한 줄이라도 써 주세요.'); await DB.update(X.P(`fb/${slot}/${cur}/${X.cid}`), { good: g.slice(0, 80), wish: w.slice(0, 80), at: Date.now() }); toast('의견을 보냈어요!'); },
      });
      const form = () => { const g = ((X.d().gm || {})[slot] || {})[cur] || {}, o = (((X.d().fb || {})[slot] || {})[cur] || {})[X.cid] || {};
        $('#fbx', r).innerHTML = `<div class="card" style="margin-top:20px"><h2>${esc(g.title || '')} <span class="small muted">${esc(X.nameOf(cur))}</span></h2><div class="row" style="margin:12px 0">${L.REACT.map(([e, t], i) => `<button class="opt" data-do="rx" data-i="${i}" aria-pressed="${o.e === i}">${e} ${t}</button>`).join('')}</div><label class="lbl">👍 좋은 점<input class="input" id="g1" maxlength="80"></label><label class="lbl">🙏 바라는 점 (고장 난 곳)<input class="input" id="w1" maxlength="80"></label><button class="btn pri" data-do="send">의견 보내기</button></div>`;
        $('#g1', r).value = o.good || ''; $('#w1', r).value = o.wish || ''; };
      return (d) => {
        const gs = Object.entries((d.gm || {})[slot] || {}).filter(([c]) => c !== X.cid), fb = (d.fb || {})[slot] || {};
        $('#gl', r).innerHTML = shuffle(gs, X.cid).map(([c, g]) => `<button class="gcard ${cur === c ? 'sel' : ''}" data-do="go" data-id="${esc(c)}" data-t="${esc(g.title)}"><div class="t">${esc(g.title)}</div><div class="muted">${esc(X.nameOf(c))}</div><b class="small">${(fb[c] || {})[X.cid] ? '✔ 의견 남김' : '▶ 해 보기'}</b></button>`).join('') || '<p class="muted">아직 올라온 게임이 없어요.</p>';
        if (cur) r.querySelectorAll('[data-do=rx]').forEach((b) => b.setAttribute('aria-pressed', ((fb[cur] || {})[X.cid] || {}).e === +b.dataset.i));
      };
    },
    show(r, s, X) {
      return (d) => {
        const w = (d.phase || {}).who; if (r.dataset.w === (w || '') + (w === X.cid)) return; r.dataset.w = (w || '') + (w === X.cid);
        if (!w) { r.innerHTML = '<div class="card center look"><div class="eyes">🎤</div><h2>누가 먼저 발표할까요?</h2><p class="muted">선생님이 뽑아요.</p></div>'; return; }
        const g = ((d.gm || {}).game || {})[w] || {}, sc = ((d.ans || {})[SCRIPT] || {})[w] || {};
        if (w === X.cid) { r.innerHTML = `<div class="card"><span class="sticker">지금 내 차례!</span><h1 style="margin:14px 0">${esc(g.title || '')}</h1>${['s1', 's2', 's3'].map((k, i) => `<div class="sline"><span class="ticket">${i + 1}</span><span>${esc(sc[k] || '(발표 문장을 아직 안 썼어요)')}</span></div>`).join('')}</div>`; return; }
        r.innerHTML = `<div class="card"><span class="ticket">지금 발표</span><h1 style="margin:12px 0">${esc(g.title || '')} <span class="muted small">${esc(X.nameOf(w))}</span></h1><h2 style="margin:16px 0 10px">반응을 눌러 응원해요</h2><div class="row">${L.REACT.map(([e, t], i) => `<button class="opt" data-do="rx" data-i="${i}">${e} ${t}</button>`).join('')}</div></div>`;
        acts(r, { rx(b) { DB.set(X.P(`rx/${w}/${X.cid}`), +b.dataset.i); r.querySelectorAll('[data-do=rx]').forEach((y) => y.setAttribute('aria-pressed', y === b)); toast('응원했어요!'); } });
      };
    },
    award(r, s, X) {
      r.innerHTML = `<p class="lead">내 게임 말고, 가장 해 보고 싶은 게임 하나를 골라요. 바꿀 수 있어요.</p><div class="gal" id="aw" style="margin-top:14px"></div>`;
      acts(r, { v(b) { DB.set(X.P(`best/${X.cid}`), b.dataset.id); } });
      return (d) => { const my = (d.best || {})[X.cid]; $('#aw', r).innerHTML = Object.entries((d.gm || {}).game || {}).filter(([c]) => c !== X.cid).map(([c, g]) => `<button class="gcard ${my === c ? 'sel' : ''}" data-do="v" data-id="${esc(c)}"><div class="t">${esc(g.title)}</div><div class="muted">${esc(X.nameOf(c))}</div><b class="small">${my === c ? '✔ 내가 고른 게임' : '고르기'}</b></button>`).join('') || '<p class="muted">올라온 게임이 없어요.</p>'; };
    },
  };
  const SCRIPT = 'L15_4'; // 발표 세 문장
  // 기획서 칸 채우기 (ks가 없으면 전체)
  function planForm(r, ks, X, tip, pick) { // pick: 불편함 3개를 적은 단계 id (그중에서 고르기)
    const path = (k) => X.P(`plan/${X.cid}/${k}`), keys = ks || L.PLAN.map((x) => x[0]), p = { ...((X.d().plan || {})[X.cid] || {}) };
    const others = ks ? L.PLAN.map((x) => x[0]).filter((k) => !ks.includes(k) && has(p[k])) : [];
    const ch = pick ? ['u1', 'u2', 'u3'].map((k) => has((((X.d().ans || {})[pick] || {})[X.cid] || {})[k])).filter(Boolean) : [];
    const mine = others.length ? `<div class="card mine"><div class="row" style="margin-bottom:6px"><h2 class="grow">📋 지금까지 쓴 내 게임 기획</h2><span class="small muted">오늘은 아래 칸을 채워요</span></div>${planHTML(p, others)}</div>` : '';
    const choose = pick ? `<div class="card" style="margin-bottom:16px"><h2 style="margin-bottom:6px">✏️ 내가 적은 불편함 중에서 골라요</h2>${ch.length ? `<p class="muted" style="margin-bottom:10px">하나를 누르면 아래 [불편한 순간]에 들어가요. 고른 다음 고쳐 써도 돼요.</p><div class="opts">${ch.map((v) => `<button class="opt" data-do="pickp">${esc(v)}</button>`).join('')}</div>` : '<p class="muted">앞 단계에서 적은 불편함이 없어요. 아래 칸에 바로 써요.</p>'}</div>` : '';
    r.innerHTML = `${mine}${choose}<div class="card">${tip ? `<p class="muted" style="margin-bottom:10px">${esc(tip)}</p>` : ''}${keys.map((k) => { const [, l, h] = L.PLAN.find((x) => x[0] === k); return `<div class="prow" data-row="${k}"><label for="pf_${k}">${l}</label><div><textarea class="input" id="pf_${k}" data-k="${k}" rows="1" maxlength="80" placeholder="${esc(h)}"></textarea></div></div>`; }).join('')}<p class="small" style="margin-top:10px"><b id="pn"></b> <span class="muted" id="st">쓰는 대로 저장돼요.</span></p></div>`;
    const size = (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; };
    const mark = () => { r.querySelectorAll('[data-row]').forEach((w) => w.classList.toggle('need', !has(p[w.dataset.row]))); $('#pn', r).textContent = `${filled(p, keys)}/${keys.length}칸`; };
    r.querySelectorAll('[data-k]').forEach((t) => { t.value = p[t.dataset.k] || ''; t.oninput = () => { t.value = t.value.replace(/\s*\n\s*/g, ' '); p[t.dataset.k] = t.value.slice(0, 80); mark(); size(t); saveTo(path(t.dataset.k), p[t.dataset.k] || null, $('#st', r)); }; t.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) e.preventDefault(); }; requestAnimationFrame(() => size(t)); });
    const sel = () => r.querySelectorAll('[data-do=pickp]').forEach((b) => b.setAttribute('aria-pressed', b.textContent === has(p.problem)));
    acts(r, { pickp(b) { const e = $('#pf_problem', r); if (!e) return; e.value = b.textContent; e.oninput(); sel(); toast('불편한 순간에 넣었어요!'); } });
    const pe = $('#pf_problem', r); if (pe) pe.addEventListener('input', sel);
    sel(); mark();
  }

  /* ======================= 강사 화면 ======================= */
  const T = {
    talk(r, s) { r.innerHTML = `<div class="tslide huge talk"><div class="big-emoji">${s.big || '📺'}</div><h2>${esc(s.title)}</h2><ul>${s.pts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`; },
    quiz(r, s, X) {
      r.innerHTML = `<div class="card"><h2 class="q big">${esc(s.q)}</h2><div id="br" style="margin-top:16px"></div><div id="why" style="margin-top:14px"></div><div class="ctrl"><button class="btn big pri" data-do="rev"></button></div></div>`;
      acts(r, { rev() { X.setPh({ rev: !(X.d().phase || {}).rev }); } });
      return (d) => { const a = Object.values((d.ans || {})[s.id] || {}), rev = (d.phase || {}).rev, ok = a.filter((x) => x.o === s.a).length;
        $('#br', r).innerHTML = `<p class="muted" style="margin-bottom:8px">${a.length}/${X.n()}명 답했어요${rev ? ` · 정답 ${ok}명` : ''}</p>` + bars(s.o, s.o.map((_, i) => a.filter((x) => x.o === i).length), rev ? s.a : undefined);
        $('#why', r).innerHTML = rev ? `<div class="mission good"><b>정답: ${esc(s.o[s.a])}</b> ${esc(s.why || '')}</div>` : ''; $('[data-do=rev]', r).textContent = rev ? '정답 숨기기' : '정답 공개'; };
    },
    vote(r, s, X) {
      r.innerHTML = `<div class="card"><h2 class="q big">${esc(s.q)}</h2><div id="br" style="margin-top:16px"></div></div>${s.why ? '<h2 style="margin:22px 0 10px">이유</h2><div class="memos" id="ws"></div>' : ''}`;
      return (d) => { const a = Object.values((d.ans || {})[s.id] || {}); $('#br', r).innerHTML = `<p class="muted" style="margin-bottom:8px">${a.length}/${X.n()}명</p>` + bars(s.o, s.o.map((_, i) => a.filter((x) => x.o === i).length));
        if (s.why) $('#ws', r).innerHTML = a.filter((x) => has(x.why)).map((x) => `<div class="memo"><span class="ticket">${esc(s.o[x.o] || '')}</span><p style="margin-top:6px">${esc(x.why)}</p></div>`).join('') || '<p class="muted">아직 이유가 없어요.</p>'; };
    },
    memo(r, s, X) {
      r.innerHTML = `<h2 class="q big">${esc(s.q)}</h2><p class="muted" style="margin:6px 0 14px" id="mc"></p><div class="memos" id="mw"></div>`;
      acts(r, { del(b) { if (confirm('이 쪽지를 지울까요?')) DB.remove(X.P(`memo/${s.id}/${b.dataset.k}`)); } });
      return (d) => { const hs = (d.heart || {})[s.id] || {}, ms = Object.entries((d.memo || {})[s.id] || {}).sort((a, b) => Object.keys(hs[b[0]] || {}).length - Object.keys(hs[a[0]] || {}).length || a[1].at - b[1].at);
        $('#mc', r).textContent = `쪽지 ${ms.length}장 · ❤️ 많은 순`;
        $('#mw', r).innerHTML = ms.map(([k, m]) => `<div class="memo"><p>${esc(m.t)}</p><div class="row" style="margin-top:8px">${s.anon ? '' : `<span class="small muted">${esc(X.nameOf(m.by))}</span>`}<span class="grow"></span><b>❤️ ${Object.keys(hs[k] || {}).length}</b><button class="x" data-do="del" data-k="${esc(k)}" aria-label="지우기">✕</button></div></div>`).join('') || '<p class="muted">쪽지를 기다리는 중…</p>'; };
    },
    write(r, s, X) {
      r.innerHTML = `<p class="muted" id="wc"></p><div class="gal" id="wl" style="margin-top:12px"></div>`;
      return (d) => { const a = Object.entries((d.ans || {})[s.id] || {}).filter(([, v]) => s.f.some(([k]) => has(v[k])));
        $('#wc', r).textContent = `${a.length}/${X.n()}명 썼어요 · ${s.f.map((f) => f[1]).join(' / ')}`;
        $('#wl', r).innerHTML = a.map(([c, v]) => `<div class="gcard"><b>${esc(X.nameOf(c))}</b>${s.f.map(([k, q]) => has(v[k]) ? `<p style="margin-top:6px">${s.f.length > 1 ? `<span class="small muted">${esc(q)}</span><br>` : ''}${esc(v[k])}</p>` : '').join('')}</div>`).join('') || '<p class="muted">기다리는 중…</p>'; };
    },
    check(r, s, X) {
      r.innerHTML = `<div class="card"><h2 class="big">${esc(s.title || '')}</h2><div id="br" style="margin-top:14px"></div></div>`;
      return (d) => { const a = Object.values((d.ans || {})[s.id] || {}); $('#br', r).innerHTML = `<p class="muted" style="margin-bottom:8px">${a.length}/${X.n()}명 점검 중 · 모두 된 학생 ${a.filter((m) => s.items.every((_, i) => m[i])).length}명</p>` + bars(s.items, s.items.map((_, i) => a.filter((m) => m[i]).length)); };
    },
    arcade(r, s, X) {
      r.innerHTML = `<p class="lead" style="margin-bottom:14px">${esc(s.tip || '')}</p><div class="row" style="margin-bottom:14px"><button class="btn pri" data-do="all">이 게임들 모두 열기</button><button class="btn" data-do="none">모두 닫기</button></div><div class="gal" id="ga"></div>`;
      acts(r, { tg(b) { X.setOpen(b.dataset.k, !X.isOpen(b.dataset.k)); }, all() { s.g.forEach((k) => X.setOpen(k, true)); }, none() { s.g.forEach((k) => X.setOpen(k, false)); }, go(b) { openArcade(b.dataset.k); } });
      return () => { $('#ga', r).innerHTML = s.g.map((k) => { const g = gameOf(k), on = X.isOpen(k); return `<div class="gcard ${on ? 'sel' : ''}"><div class="t">${esc(g.t)}</div><div class="muted">${esc(g.d)}</div><div class="row" style="margin-top:10px"><button class="btn sm ${on ? 'green' : 'pri'}" data-do="tg" data-k="${k}">${on ? '🔓 열려 있어요 (닫기)' : '🔒 학생에게 열기'}</button><button class="btn sm" data-do="go" data-k="${k}">TV로 보기</button></div></div>`; }).join(''); };
    },
    plan(r, s, X) { return planCards(r, s.k, X); },
    refine(r, s, X) { return planCards(r, null, X, true); },
    review(r, s, X) {
      r.innerHTML = '<p class="muted" id="rc"></p><div class="gal" id="rl" style="margin-top:12px"></div>';
      acts(r, { see(b) { const c = b.dataset.id, rv = Object.entries((X.d().rev || {})[c] || {}); X.modal(`<h2>${esc(((X.d().plan || {})[c] || {}).name || '')} <span class="small muted">${esc(X.nameOf(c))}</span></h2><div style="margin-top:12px">${rv.map(([w, v]) => `<div class="cm"><b>👍 ${esc(v.good)}</b><br>🙏 ${esc(v.wish)}<div class="small muted">${esc(X.nameOf(w))}</div></div>`).join('') || '<p class="muted">없어요</p>'}</div><button class="btn" data-do="close" style="margin-top:14px">닫기</button>`); } });
      return (d) => { const ps = Object.keys(X.pl()), rv = d.rev || {}, given = (c) => Object.values(rv).filter((x) => x[c]).length;
        $('#rc', r).textContent = `의견을 2개 이상 준 학생 ${ps.filter((c) => given(c) >= 2).length}/${ps.length}명`;
        $('#rl', r).innerHTML = ps.map((c) => `<button class="gcard" data-do="see" data-id="${esc(c)}"><b>${esc(X.nameOf(c))}</b><div class="small">받은 의견 ${Object.keys(rv[c] || {}).length} · 준 의견 ${given(c)}</div></button>`).join(''); };
    },
    prompt(r, s, X) {
      r.innerHTML = '<p class="muted" id="pc"></p><div class="gal" id="pl" style="margin-top:12px"></div>';
      acts(r, { see(b) { const c = b.dataset.id, t = has((X.d().prm || {})[c]) || L.prompt((X.d().plan || {})[c]); X.modal(`<h2>${esc(X.nameOf(c))}의 프롬프트</h2><div class="prompt" style="margin-top:12px">${esc(t)}</div><button class="btn" data-do="close">닫기</button>`); } });
      return (d) => { const ps = Object.keys(X.pl());
        $('#pc', r).textContent = `내 말로 고친 학생 ${ps.filter((c) => has((d.prm || {})[c])).length}/${ps.length}명 · 카드를 누르면 프롬프트가 보여요`;
        $('#pl', r).innerHTML = ps.map((c) => { const t = has((d.prm || {})[c]) || L.prompt((d.plan || {})[c]), h = (t.match(/\([^)]*\)/g) || []).length; return `<button class="gcard" data-do="see" data-id="${esc(c)}"><b>${esc(X.nameOf(c))}</b><div class="small">${has((d.prm || {})[c]) ? '✏️ 내 말로 고침' : '자동 프롬프트'}</div><div class="small ${h ? 'bad' : ''}">${h ? `빈칸 ${h}개` : '✔ 빈칸 없음'}</div></button>`; }).join(''); };
    },
    video(r, s) {
      let i = 0;
      const draw = () => { const [id, title, ch] = s.v[i];
        r.innerHTML = `<div class="card"><div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
          <div class="row" style="margin-top:12px"><b class="grow">${esc(title)} <span class="muted small">${esc(ch)}</span></b><a class="btn sm" href="https://www.youtube.com/watch?v=${encodeURIComponent(id)}" target="_blank" rel="noopener noreferrer">유튜브에서 열기</a></div>
          ${s.v.length > 1 ? `<div class="row" style="margin-top:10px"><span class="small muted">다른 영상:</span>${s.v.map((v, k) => `<button class="btn sm ${k === i ? 'on' : ''}" data-do="pick" data-k="${k}">${esc(v[1])}</button>`).join('')}</div>` : ''}
          ${s.ask ? `<div class="mission" style="margin-top:14px"><b>보면서 생각해요</b> ${esc(s.ask)}</div>` : ''}</div>`; };
      acts(r, { pick(b) { i = +b.dataset.k; draw(); } }); draw();
    },
    code(r, s, X) {
      const box = document.createElement('div'); r.innerHTML = '<p class="muted" id="cc" style="margin-bottom:10px"></p>'; r.append(box); codePad(box, s);
      return (d) => { const a = Object.values((d.ans || {})[s.id] || {}); $('#cc', r).textContent = `시범을 보이며 함께 고쳐 봐요 · 코드를 고쳐 본 학생 ${a.length}/${X.n()}명`; };
    },
    doc(r, s, X) {
      r.innerHTML = '<div class="g3" id="ts"></div><div class="row" style="margin:16px 0"><button class="btn pri" data-do="all">📄 반 전체 기획서 PDF 한 번에 받기</button><span class="muted small">한 사람당 A4 한 장</span></div><div class="card"><table class="att" id="tl"></table></div>';
      acts(r, {
        all: (b) => VP.savePDF(b, `기획서_${(X.d().meta || {}).name}_전체`, () => planItems(X, Object.keys(X.pl()).filter((c) => filled((X.d().plan || {})[c]) > 0))),
        pdf: (b) => VP.savePDF(b, `기획서_${X.nameOf(b.dataset.id)}`, () => planItems(X, [b.dataset.id])),
        get: (b) => saveFile(X, b.dataset.id),
      });
      return (d) => { const ps = Object.keys(X.pl()).sort((a, b) => X.nameOf(a).localeCompare(X.nameOf(b), 'ko')), fm = d.fm || {};
        $('#ts', r).innerHTML = tile(`${ps.filter((c) => filled((d.plan || {})[c]) === L.PLAN.length).length}/${ps.length}`, '기획서 다 쓴 학생') + tile(ps.filter((c) => (fm[c] || {}).name).length, '파일 올린 학생') + tile(ps.filter((c) => (fm[c] || {}).link).length, '링크 낸 학생');
        $('#tl', r).innerHTML = `<tr><th>닉네임</th><th>기획서</th><th>올린 파일</th><th>링크</th></tr>` + ps.map((c) => { const f = fm[c] || {}, n = filled((d.plan || {})[c]); return `<tr><td><b>${esc(X.nameOf(c))}</b></td><td>${n}/${L.PLAN.length}칸 ${n ? `<button class="btn sm" data-do="pdf" data-id="${esc(c)}">PDF</button>` : ''}</td><td>${f.name ? `<button class="btn sm" data-do="get" data-id="${esc(c)}">📎 ${esc(f.name)} (${kb(f.size || 0)})</button>` : '<span class="muted">-</span>'}</td><td>${f.link && /^https:\/\//.test(f.link) ? `<a href="${esc(f.link)}" target="_blank" rel="noopener noreferrer">열기</a>` : '<span class="muted">-</span>'}</td></tr>`; }).join(''); };
    },
    link(r, s) { r.innerHTML = `<div class="card"><ol class="howto big-list">${s.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p class="lead" style="margin-top:14px">${esc(s.tip || '')}</p><p style="margin-top:14px"><a class="btn big" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">🔗 ${esc(s.btn || '사이트 열기')} (시범 보이기)</a></p></div>`; },
    copy(r, s) { r.innerHTML = `<div class="card"><h2 class="big" style="margin-bottom:12px">${esc(s.title || '')}</h2><div class="prompt big-text">${esc(s.text)}</div><p class="lead">${esc(s.tip || '')}</p></div>`; },
    build(r, s, X) {
      const slot = s.slot;
      r.innerHTML = '<div class="g3" id="ts"></div><div class="gal" id="bl" style="margin-top:18px"></div>';
      acts(r, { go(b) { runCode(X.P, slot, b.dataset.id, b.dataset.t); } });
      return (d) => { const g = (d.gm || {})[slot] || {}, ps = Object.keys(X.pl()), today = (t) => new Date(t).toDateString() === new Date().toDateString();
        $('#ts', r).innerHTML = tile(`${Object.keys(g).length}/${ps.length}`, '올린 학생') + tile(Object.values(g).filter((x) => today(x.at)).length, '오늘 올림') + tile(Object.values(g).reduce((a, x) => a + (x.n || 1), 0), '모든 버전 수');
        $('#bl', r).innerHTML = ps.map((c) => g[c] ? `<button class="gcard" data-do="go" data-id="${esc(c)}" data-t="${esc(g[c].title)}"><div class="t">${esc(g[c].title)}</div><div class="muted">${esc(X.nameOf(c))} · ${g[c].n || 1}번째 버전</div>${g[c].ask ? `<div class="small">💬 ${esc(g[c].ask)}</div>` : ''}<b class="small">▶ 실행</b></button>` : `<div class="gcard off"><div class="t muted">아직</div><div class="muted">${esc(X.nameOf(c))}</div></div>`).join(''); };
    },
    play(r, s, X) {
      const slot = s.slot;
      r.innerHTML = '<p class="muted">반응과 의견이 많은 순</p><div class="gal" id="fl" style="margin-top:12px"></div>';
      acts(r, { see(b) { const c = b.dataset.id, f = Object.entries((((X.d().fb || {})[slot] || {})[c]) || {}); X.modal(`<h2>${esc((((X.d().gm || {})[slot] || {})[c] || {}).title || '')}</h2><div style="margin-top:12px">${f.map(([w, v]) => `<div class="cm">${v.e !== undefined ? L.REACT[v.e][0] + ' ' : ''}${v.good ? `👍 ${esc(v.good)} ` : ''}${v.wish ? `🙏 ${esc(v.wish)}` : ''}<div class="small muted">${esc(X.nameOf(w))}</div></div>`).join('') || '<p class="muted">없어요</p>'}</div><button class="btn" data-do="close">닫기</button>`); } });
      return (d) => { const g = (d.gm || {})[slot] || {}, fb = (d.fb || {})[slot] || {};
        $('#fl', r).innerHTML = Object.entries(g).sort((a, b) => Object.keys(fb[b[0]] || {}).length - Object.keys(fb[a[0]] || {}).length).map(([c, x]) => { const f = Object.values(fb[c] || {}); return `<button class="gcard" data-do="see" data-id="${esc(c)}"><div class="t">${esc(x.title)}</div><div class="muted">${esc(X.nameOf(c))}</div><div>${L.REACT.map(([e], i) => `${e} ${f.filter((v) => v.e === i).length}`).join(' · ')}</div><b class="small">의견 ${f.filter((v) => v.good || v.wish).length}개 보기</b></button>`; }).join('') || '<p class="muted">올라온 게임이 없어요.</p>'; };
    },
    show(r, s, X) {
      r.innerHTML = `<div id="cur"></div><div class="ctrl"><button class="btn big pri" data-do="next">다음 발표자 뽑기</button><button class="btn big" data-do="again">다시 뽑기</button><button class="btn big" data-do="clear">처음부터 다시</button></div><div class="card" style="margin-top:18px"><h2 id="ln"></h2><div class="chips" id="nl" style="margin-top:10px"></div></div>`;
      const ready = () => Object.keys(((X.d().gm || {}).game) || {}), sh = () => X.d().shown || {};
      const go = async (c) => { await DB.set(X.P(`shown/${c}`), true); X.setPh({ who: c }); };
      acts(r, {
        next() { const l = ready().filter((c) => !sh()[c]); if (!l.length) return toast('모두 발표했어요!'); go(l[Math.floor(Math.random() * l.length)]); },
        async again() { const w = (X.d().phase || {}).who; if (!w) return; const l = ready().filter((c) => c !== w && !sh()[c]); if (!l.length) return toast('뽑을 다른 사람이 없어요.'); await DB.remove(X.P(`shown/${w}`)); go(l[Math.floor(Math.random() * l.length)]); },
        async clear() { if (!confirm('누가 발표했는지 기록을 지우고 처음부터 뽑을까요?')) return; await DB.set(X.P('shown'), null); X.setPh({ who: null }); },
        who(b) { go(b.dataset.id); },
        async tv() { const w = (X.d().phase || {}).who; if (w) runCode(X.P, 'game', w, (((X.d().gm || {}).game || {})[w] || {}).title); },
      });
      return (d) => {
        const w = (d.phase || {}).who, l = ready(), shn = d.shown || {};
        $('#ln', r).textContent = `발표할 사람 (${l.filter((c) => shn[c]).length}/${l.length}명 했어요)`;
        $('#nl', r).innerHTML = l.map((c) => `<button class="chip ${shn[c] ? 'done' : ''} ${w === c ? 'sel' : ''}" data-do="who" data-id="${esc(c)}">${shn[c] ? '✔ ' : ''}${esc(X.nameOf(c))}</button>`).join('') || '<span class="muted">게임을 올린 학생이 없어요.</span>';
        const key = w + '|' + JSON.stringify(((d.ans || {})[SCRIPT] || {})[w] || {}) + JSON.stringify((d.rx || {})[w] || {});
        if ($('#cur', r).dataset.k === key) return; $('#cur', r).dataset.k = key;
        if (!w) { $('#cur', r).innerHTML = '<div class="tslide huge talk"><div class="big-emoji">🎤</div><h2>누가 먼저 발표할까요?</h2></div>'; return; }
        const g = ((d.gm || {}).game || {})[w] || {}, sc = ((d.ans || {})[SCRIPT] || {})[w] || {}, rx = Object.values((d.rx || {})[w] || {});
        $('#cur', r).innerHTML = `<div class="card"><div class="row"><h1 class="grow">${esc(g.title || '')} <span class="muted small">${esc(X.nameOf(w))}</span></h1><button class="btn pri big" data-do="tv">▶ 게임 크게 실행</button></div>${['s1', 's2', 's3'].map((k, i) => `<div class="sline"><span class="ticket">${i + 1}</span><span>${esc(sc[k] || '')}</span></div>`).join('')}<div class="row" style="margin-top:10px;font-size:1.5rem">${L.REACT.map(([e], i) => `<b>${e} ${rx.filter((v) => v === i).length}</b>`).join('')}</div></div>`;
      };
    },
    award(r, s, X) {
      r.innerHTML = '<div id="aw"></div><div class="ctrl"><button class="btn big pri" data-do="rev"></button></div>';
      acts(r, { rev() { X.setPh({ rev: !(X.d().phase || {}).rev }); } });
      return (d) => { const v = Object.values(d.best || {}), rev = (d.phase || {}).rev, g = (d.gm || {}).game || {}, rank = Object.keys(g).map((c) => [c, v.filter((x) => x === c).length]).sort((a, b) => b[1] - a[1]);
        $('[data-do=rev]', r).textContent = rev ? '결과 숨기기' : '🏆 결과 발표';
        $('#aw', r).innerHTML = rev ? `<div class="card">${rank.slice(0, 5).map(([c, n], i) => `<div class="rank"><span class="disp">${['🥇', '🥈', '🥉', '4', '5'][i]}</span><span>${esc(g[c].title)} <span class="muted small">${esc(X.nameOf(c))}</span></span><b>${n}표</b></div>`).join('')}</div>` : `<div class="tslide huge talk"><div class="big-emoji">🗳️</div><h2>${v.length}/${X.n()}명 투표했어요</h2><ul><li>결과는 [결과 발표]를 누르면 보여요.</li></ul></div>`; };
    },
  };
  function planCards(r, ks, X, all) {
    const keys = ks || L.PLAN.map((x) => x[0]);
    r.innerHTML = '<p class="muted" id="pc"></p><div class="gal" id="pl" style="margin-top:12px"></div>';
    acts(r, { see(b) { const c = b.dataset.id; X.modal(`<h2>${esc(X.nameOf(c))}의 기획서</h2><div style="margin-top:12px">${planHTML((X.d().plan || {})[c])}</div><button class="btn" data-do="close" style="margin-top:12px">닫기</button>`); } });
    return (d) => { const ps = Object.keys(X.pl()), P = d.plan || {};
      $('#pc', r).textContent = `${keys.map((k) => L.label[k]).join(', ')} · 다 채운 학생 ${ps.filter((c) => filled(P[c], keys) === keys.length).length}/${ps.length}명`;
      $('#pl', r).innerHTML = ps.sort((a, b) => filled(P[a], keys) - filled(P[b], keys)).map((c) => { const p = P[c] || {}, n = filled(p, keys); return `<button class="gcard ${n === keys.length ? 'sel' : ''}" data-do="see" data-id="${esc(c)}"><div class="t">${esc(p.name || p.problem || '아직 빈칸')}</div><div class="muted">${esc(X.nameOf(c))}</div><b class="small">${n}/${keys.length}칸${all ? ` · 받은 의견 ${Object.keys((d.rev || {})[c] || {}).length}` : ''}</b></button>`; }).join('') || '<p class="muted">학생을 기다리는 중…</p>'; };
  }
  window.STEP = { S, T, openArcade, gameOf, filled, planItems };
})();
