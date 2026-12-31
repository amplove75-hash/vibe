/* 기획서 PDF 만들기: 한 사람당 A4 한 장. 화면 그대로 그리고, 글은 복사할 수 있게 겹쳐 둠 (바깥 라이브러리 없음) */
(function () {
  const W = 1240, H = 1754, M = 80, INK = '#2b2d33', SUB = '#5d616b', PRI = '#2f6690';
  const font = (w, s) => `${w} ${s}px Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
  function wrap(c, text, width) {
    const out = [];
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const word of para.split(/(?<= )/)) {
        if (c.measureText(line + word.trimEnd()).width <= width) { line += word; continue; }
        if (line) { out.push(line.trimEnd()); line = ''; }
        for (const ch of word) { if (c.measureText(line + ch).width > width) { out.push(line); line = ''; } line += ch; }
      }
      out.push(line.trimEnd());
    }
    return out;
  }
  const image = (src) => new Promise((ok) => { if (!/^data:image\/jpeg;base64,/.test(src || '')) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

  async function page(it) {
    const p = it.plan, pic = await image(it.img), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'); let lines;
    const put = (t, x, y, w, s, col) => { c.font = font(w, s); c.fillStyle = col; c.fillText(t, x, y); if (t) lines.push({ t, x, y, s, w: c.measureText(t).width }); };
    const block = (t, x, y, width, w, s, col) => { c.font = font(w, s); const l = wrap(c, t, width), h = s * 1.42; l.forEach((v, i) => put(v, x, y + s + i * h, w, s, col)); return y + l.length * h; };
    const draw = (k) => {
      lines = []; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
      c.fillStyle = PRI; c.fillRect(0, 0, W, 14);
      const px = W - M - 480, py = 80, tw = pic ? 540 : W - M * 2;
      let y = block('내 불편함으로 만든 게임 기획서', M, py, tw, 800, 26, PRI) + 8;
      y = block(p.name || '이름 없는 게임', M, y, tw, 900, 46, INK) + 14;
      y = block([it.cls, it.nick].filter(Boolean).join(' · '), M, y, tw, 700, 26, SUB);
      if (pic) { c.drawImage(pic, px, py, 480, 270); c.strokeStyle = '#cfc8bc'; c.lineWidth = 3; c.strokeRect(px, py, 480, 270); y = Math.max(y, py + 270); }
      y += 30 * k;
      for (const [key, label] of L16.PLAN.filter((x) => x[0] !== 'name')) {
        c.fillStyle = '#e2ddd4'; c.fillRect(M, y, W - M * 2, 2); y += 11 * k;
        const a = block(label, M, y, 250, 800, 25 * k, SUB), b = block(String(p[key] || '').trim() || '아직 안 정함', M + 280, y, W - M * 2 - 280, 700, 27 * k, p[key] ? INK : '#8b8f99');
        y = Math.max(a, b) + 11 * k;
      }
      y += 16 * k; y = block('AI에게 줄 프롬프트 (복사해서 Gemini에 붙여넣기)', M, y, W - M * 2, 900, 29 * k, INK) + 12 * k;
      const top = y; c.font = font(500, 24 * k); const pr = it.prompt || L16.prompt(p), bh = wrap(c, pr, W - M * 2 - 56).length * 24 * k * 1.42 + 40 * k;
      c.fillStyle = '#f3f0ea'; c.fillRect(M, top, W - M * 2, bh); c.strokeStyle = '#cfc8bc'; c.lineWidth = 2; c.setLineDash([12, 8]); c.strokeRect(M, top, W - M * 2, bh); c.setLineDash([]);
      block(pr, M + 28, top + 18 * k, W - M * 2 - 56, 500, 24 * k, INK); y = top + bh;
      const cm = (it.fb || []).map((x) => '· ' + x);
      if (cm.length) { y += 22 * k; y = block('친구들의 한마디', M, y, W - M * 2, 900, 27 * k, INK) + 6 * k; for (const t of cm) { if (y > H - M - 40) break; y = block(t, M, y, W - M * 2, 500, 23 * k, INK); } }
      return top + bh;
    };
    for (let k = 1; draw(k) > H - 60 && k > .6; k -= .06);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', .88));
    return { jpg: new Uint8Array(await blob.arrayBuffer()), lines };
  }

  function build(pages) {
    const enc = new TextEncoder(), parts = [], at = []; let pos = 0;
    const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); pos += b.length; };
    const obj = (n, dict, stream) => { at[n] = pos; add(`${n} 0 obj\n`); if (stream === undefined) add(dict); else { const b = typeof stream === 'string' ? enc.encode(stream) : stream; add(`<<${dict}/Length ${b.length}>>\nstream\n`); add(b); add('\nendstream'); } add('\nendobj\n'); };
    const hex = (n) => n.toString(16).padStart(4, '0').toUpperCase(), id = (i) => 7 + i * 3, K = 595.28 / W, PH = 841.89, f = (n) => n.toFixed(2);
    add('%PDF-1.4\n'); add(new Uint8Array([37, 226, 227, 207, 211, 10]));
    obj(1, '<</Type/Catalog/Pages 2 0 R>>');
    obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => id(i) + ' 0 R').join(' ')}]>>`);
    obj(3, '<</Type/Font/Subtype/Type0/BaseFont/PlanText/Encoding/Identity-H/DescendantFonts[4 0 R]/ToUnicode 6 0 R>>');
    obj(4, '<</Type/Font/Subtype/CIDFontType2/BaseFont/PlanText/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/DW 1000/CIDToGIDMap/Identity/FontDescriptor 5 0 R>>');
    obj(5, '<</Type/FontDescriptor/FontName/PlanText/Flags 4/FontBBox[0 -200 1000 900]/ItalicAngle 0/Ascent 900/Descent -200/CapHeight 700/StemV 80>>');
    let cm = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /PlanU def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
    for (let s = 0; s < 256; s += 64) { cm += '64 beginbfrange\n'; for (let i = s; i < s + 64; i++) cm += `<${hex(i * 256)}> <${hex(i * 256 + 255)}> <${hex(i * 256)}>\n`; cm += 'endbfrange\n'; }
    obj(6, '', cm + 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend');
    pages.forEach((p, i) => {
      const n = id(i); let s = `q 595.28 0 0 ${PH} 0 0 cm /I Do Q\nBT 3 Tr\n`;
      for (const l of p.lines) { const u = [...l.t].filter((ch) => ch.length === 1 && ch !== '\uFE0F').map((ch) => ch.charCodeAt(0)); if (u.length) s += `/F ${f(l.s * K)} Tf ${f(l.w / (u.length * l.s) * 100)} Tz 1 0 0 1 ${f(l.x * K)} ${f(PH - l.y * K)} Tm <${u.map(hex).join('')}> Tj\n`; }
      obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 ${PH}]/Resources<</XObject<</I ${n + 2} 0 R>>/Font<</F 3 0 R>>>>/Contents ${n + 1} 0 R>>`);
      obj(n + 1, '', s + 'ET');
      obj(n + 2, `/Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`, p.jpg);
    });
    const x = pos, N = id(pages.length);
    add(`xref\n0 ${N}\n0000000000 65535 f \n`); for (let i = 1; i < N; i++) add(String(at[i]).padStart(10, '0') + ' 00000 n \n');
    add(`trailer\n<</Size ${N}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  // items: [{ plan, prompt, img, nick, cls, fb: [친구 의견 글] }]
  async function planPDF(items) {
    const all = items.map((i) => Object.values(i.plan).join('') + i.nick + (i.prompt || L16.prompt(i.plan)) + (i.fb || []).join('')).join('') + '내불편함으로만든게임기획서프롬프트복사해서붙여넣기친구들의한마디아직안정함';
    await Promise.race([Promise.all([500, 700, 800, 900].map((w) => document.fonts.load(font(w, 20), all))).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
    const ps = []; for (const i of items) ps.push(await page(i));
    return build(ps);
  }
  VP.planPDF = planPDF;
  // 버튼을 누르면 만드는 동안 표시하고 내려받기
  VP.savePDF = async function (btn, name, getItems) {
    const t = btn.textContent; btn.disabled = true; btn.textContent = 'PDF 만드는 중…';
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(await planPDF(await getItems())); a.download = name.replace(/[\\/:*?"<>|]/g, '') + '.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      VP.toast('PDF를 받았어요. 다운로드 폴더를 확인하세요.');
    } catch (e) { console.error(e); VP.toast('PDF를 만들지 못했어요. 다시 눌러 주세요.'); }
    btn.disabled = false; btn.textContent = t;
  };
})();
