// 消費カロリーの記録・アカウント（ニックネームと体重）・カレンダー（すべてのページで共通）
//  サーバーは使わず、この端末のブラウザの中（localStorage）だけに保存する。
//  カロリー = 運動の強さ(METs) × 体重(kg) × 時間(時間) × 1.05。おおよその目安。
(() => {
  const KEY_PROFILE = "pictgate.profile", KEY_LOG = "pictgate.log";
  // ゲームごとの運動の強さ（METs）。たのしくポーズは軽め、バーピーは強め
  const GAMES = {
    pose:    { name: "たのしくポーズ",   mets: 4.0 },
    endless: { name: "限界！たのしくポーズ", mets: 5.5 },
    plank:   { name: "限界！プランク",   mets: 3.8 },
    burpee:  { name: "バーピージャンプ", mets: 8.0 },
  };
  // 食べ物（だいたいのカロリー）。小さい順
  const FOODS = [
    { e: "🍬", name: "アメ玉", unit: "個", kcal: 20 },
    { e: "🍪", name: "クッキー", unit: "枚", kcal: 50 },
    { e: "🍌", name: "バナナ", unit: "本", kcal: 90 },
    { e: "🍙", name: "おにぎり", unit: "個", kcal: 180 },
    { e: "🍔", name: "ハンバーガー", unit: "個", kcal: 260 },
    { e: "🍰", name: "ショートケーキ", unit: "個", kcal: 340 },
    { e: "🍜", name: "ラーメン", unit: "杯", kcal: 500 },
  ];
  const DEFAULT_WEIGHT = 55;
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const profile = () => { const p = read(KEY_PROFILE, null); return p && p.weight > 0 ? p : null; };
  // ゲスト：アカウントを作らずに遊ぶ（体重は標準の55kgで計算。記録はそのまま残り、あとからアカウントを作れる）
  const isGuest = () => !profile() && !!(read(KEY_PROFILE, null) || {}).guest;
  const log = () => { const l = read(KEY_LOG, []); return Array.isArray(l) ? l : []; };
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const fmtK = (k) => k < 10 ? k.toFixed(1) : Math.round(k).toLocaleString("ja-JP");
  const kcalOf = (game, sec, weight) => (GAMES[game]?.mets || 4) * weight * (sec / 3600) * 1.05;
  // 食べ物にたとえる：1個以上になるいちばん大きい食べ物。1個に届かなければアメ玉の何個分か
  function food(kcal) {
    let f = FOODS[0];
    for (const x of FOODS) if (kcal >= x.kcal) f = x;
    const n = kcal / f.kcal, num = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
    return { ...f, n: num, text: `${f.name} ${num}${f.unit}分` };
  }

  // ---------- 見た目 ----------
  const css = `
  .pc-veil { position: fixed; inset: 0; z-index: 50; background: rgba(5,8,20,.78); display: flex; align-items: center; justify-content: center; padding: 16px; }
  .pc-card { background: #161c36; color: #eef2fb; border: 2px solid #ffd23f; border-radius: 18px; padding: 18px; width: min(100%, 420px); max-height: 92svh; overflow: auto; display: flex; flex-direction: column; gap: 12px; font-family: "Zen Kaku Gothic New", "Hiragino Sans", sans-serif; }
  .pc-card h3 { font-family: "Dela Gothic One", "Hiragino Sans", sans-serif; font-weight: 400; margin: 0; font-size: 1.3rem; }
  .pc-card p { margin: 0; color: #9aa4c2; font-size: .85rem; }
  .pc-card label { display: flex; flex-direction: column; gap: 4px; font-weight: 700; font-size: .9rem; }
  .pc-card input { font: inherit; font-size: 1.1rem; padding: 10px 12px; border-radius: 10px; border: 1px solid #2a3356; background: #0d1124; color: #eef2fb; }
  .pc-card input:focus-visible { outline: 3px solid #ffd23f; outline-offset: 1px; }
  .pc-row { display: flex; gap: 10px; }
  .pc-row button { flex: 1; }
  .pc-card button { font: inherit; font-weight: 700; border-radius: 12px; padding: 12px; border: 1px solid #2a3356; background: #0d1124; color: #eef2fb; cursor: pointer; }
  .pc-card button.pc-main { background: #ffd23f; color: #1a1400; border-color: #ffd23f; }
  .pc-err { color: #ff5d6c !important; font-weight: 700; }
  .pc-burn { width: 100%; background: rgba(255,210,63,.1); border: 1px solid rgba(255,210,63,.45); border-radius: 14px; padding: 8px 12px; display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 2px 12px; text-align: left; }
  .pc-burn .pc-food { grid-row: 1 / span 3; font-size: 2.6rem; line-height: 1; }
  .pc-burn b { font-family: "Dela Gothic One", "Hiragino Sans", sans-serif; font-weight: 400; font-size: 1.25rem; color: #ffd23f; }
  .pc-burn span { font-size: .9rem; font-weight: 700; }
  .pc-burn small { font-size: .72rem; color: #9aa4c2; }
  .pc-cal-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .pc-cal-head button { padding: 6px 12px; }
  .pc-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; text-align: center; }
  .pc-grid .pc-wd { font-size: .72rem; color: #9aa4c2; font-weight: 700; }
  .pc-day { aspect-ratio: 1 / 1.15; border-radius: 10px; background: #0d1124; border: 1px solid #2a3356; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding: 2px; font-size: .72rem; font-variant-numeric: tabular-nums; min-width: 0; }
  .pc-day.pc-on { background: rgba(255,210,63,.16); border-color: #ffd23f; }
  .pc-day.pc-today { box-shadow: 0 0 0 2px #7fe7ff inset; }
  .pc-day .pc-st { font-size: 1.05rem; line-height: 1.15; }
  .pc-day .pc-k { font-size: .62rem; color: #ffd23f; font-weight: 700; white-space: nowrap; }
  .pc-sum { background: #0d1124; border-radius: 14px; padding: 10px 12px; display: flex; gap: 12px; align-items: center; }
  .pc-sum .pc-food { font-size: 2.4rem; }
  .pc-sum b { font-family: "Dela Gothic One", "Hiragino Sans", sans-serif; font-weight: 400; color: #ffd23f; font-size: 1.15rem; }
  .pc-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; font-size: .85rem; }
  .pc-list li { display: flex; justify-content: space-between; gap: 8px; border-bottom: 1px solid #2a3356; padding: 3px 0; }
  `;
  function addCss() { if (document.getElementById("pc-css")) return; const s = document.createElement("style"); s.id = "pc-css"; s.textContent = css; document.head.appendChild(s); }
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function veil(card) {
    addCss(); const v = h("div", "pc-veil"); v.appendChild(card); document.body.appendChild(v);
    v.addEventListener("click", (e) => { if (e.target === v && card.dataset.closable) v.remove(); });
    return v;
  }

  // ---------- アカウント（ニックネームと体重） ----------
  function editProfile(onDone, first) {
    const p = profile() || { name: "", weight: "" };
    const card = h("form", "pc-card"); if (!first) card.dataset.closable = "1";
    card.append(h("h3", null, first ? "はじめまして！" : "アカウント"));
    card.append(h("p", null, first ? "消費カロリーを計算するために、ニックネームと体重を教えてね。" : "ニックネームと体重を変えられます。"));
    const ln = h("label", null, "ニックネーム"), name = h("input"); name.maxLength = 12; name.value = p.name || ""; name.placeholder = "例：しゅん"; name.autocomplete = "nickname"; ln.appendChild(name);
    const lw = h("label", null, "体重（kg）"), wt = h("input"); wt.type = "number"; wt.inputMode = "decimal"; wt.min = "15"; wt.max = "200"; wt.step = "0.1"; wt.value = p.weight || ""; wt.placeholder = "例：55"; lw.appendChild(wt);
    const err = h("p", "pc-err"); err.hidden = true;
    card.append(ln, lw, err, h("p", null, "記録はこのスマホ（このブラウザ）の中だけに保存され、どこにも送られません。"));
    const row = h("div", "pc-row"), ok = h("button", "pc-main", first ? "はじめる" : "保存"); ok.type = "submit"; ok.dataset.sfx = "high";
    if (!first) { const cancel = h("button", null, "やめる"); cancel.type = "button"; cancel.onclick = () => v.remove(); row.append(cancel); }
    row.append(ok); card.append(row);
    if (first || isGuest()) {
      const guest = h("button", null, first ? "ゲストで遊ぶ（アカウントなし）" : "ゲストのまま"); guest.type = "button";
      guest.onclick = () => { write(KEY_PROFILE, { guest: true }); v.remove(); onDone && onDone(null); };
      card.append(guest, h("p", null, `ゲストは体重${DEFAULT_WEIGHT}kgとしてカロリーを計算します。あとからメニューの👤でアカウントを作れます。`));
    }
    const v = veil(card);
    card.addEventListener("submit", (e) => {
      e.preventDefault();
      const w = Number(wt.value), n = name.value.trim();
      if (!n) { err.textContent = "ニックネームを入れてね"; err.hidden = false; name.focus(); return; }
      if (!(w >= 15 && w <= 200)) { err.textContent = "体重は 15〜200kg の数字で入れてね"; err.hidden = false; wt.focus(); return; }
      write(KEY_PROFILE, { name: n, weight: Math.round(w * 10) / 10, created: p.created || Date.now() });
      v.remove(); onDone && onDone(profile());
    });
    setTimeout(() => (p.name ? wt : name).focus(), 50);
  }
  function ensureProfile(onDone) { if (profile() || isGuest()) { onDone && onDone(profile()); return; } editProfile(onDone, true); }

  // ---------- 記録して、結果画面に出す ----------
  //  record(game, 秒数, { demo }) → 結果画面に入れる要素を返す（デモは記録しない）
  function record(game, sec, opt = {}) {
    sec = Math.max(0, Number(sec) || 0);
    const p = profile(), weight = p ? p.weight : DEFAULT_WEIGHT, kcal = kcalOf(game, sec, weight), f = food(kcal);
    if (!opt.demo && sec >= 3) { const l = log(); l.push({ d: dayKey(), game, sec: Math.round(sec), kcal: Math.round(kcal * 10) / 10, t: Date.now() }); write(KEY_LOG, l.slice(-3000)); }
    addCss();
    const box = h("div", "pc-burn");
    box.append(h("div", "pc-food", f.e), h("b", null, `${fmtK(kcal)} kcal 消費！`), h("span", null, `${f.text}${opt.demo ? "" : "！"}`));
    const today = log().filter(x => x.d === dayKey()).reduce((s, x) => s + x.kcal, 0);
    box.append(h("small", null, opt.demo ? "デモなので記録されません（おおよその目安）" :
      `${p ? "" : `ゲストのため体重${DEFAULT_WEIGHT}kgで計算・`}今日の合計 ${fmtK(today)} kcal・おおよその目安`));
    return box;
  }

  // ---------- カレンダー ----------
  function openCalendar() {
    const now = new Date(); let y = now.getFullYear(), m = now.getMonth();
    const card = h("div", "pc-card"); card.dataset.closable = "1";
    const v = veil(card);
    function render() {
      card.textContent = "";
      const p = profile(), all = log(), ym = `${y}-${String(m + 1).padStart(2, "0")}`;
      const byDay = {}; for (const x of all) if (x.d.startsWith(ym)) (byDay[x.d] ||= []).push(x);
      const head = h("div", "pc-cal-head"), prev = h("button", null, "‹"), next = h("button", null, "›");
      prev.type = next.type = "button"; prev.setAttribute("aria-label", "前の月"); next.setAttribute("aria-label", "次の月");
      prev.onclick = () => { if (--m < 0) { m = 11; y--; } render(); }; next.onclick = () => { if (++m > 11) { m = 0; y++; } render(); };
      head.append(prev, h("h3", null, `${y}年${m + 1}月`), next); card.append(head);
      card.append(h("p", null, p ? `${p.name} さんのきろく` : `ゲストのきろく（体重${DEFAULT_WEIGHT}kgで計算）`));
      const grid = h("div", "pc-grid");
      for (const w of ["日", "月", "火", "水", "木", "金", "土"]) grid.append(h("div", "pc-wd", w));
      const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
      for (let i = 0; i < first; i++) grid.append(h("div"));
      let total = 0, playDays = 0;
      for (let d = 1; d <= days; d++) {
        const key = `${ym}-${String(d).padStart(2, "0")}`, list = byDay[key], k = list ? list.reduce((s, x) => s + x.kcal, 0) : 0;
        const cell = h("div", "pc-day" + (list ? " pc-on" : "") + (key === dayKey() ? " pc-today" : ""));
        cell.append(h("span", null, String(d)));
        if (list) { total += k; playDays++; cell.append(h("span", "pc-st", food(k).e), h("span", "pc-k", fmtK(k))); cell.title = `${fmtK(k)} kcal`; }
        grid.append(cell);
      }
      card.append(grid);
      const f = food(total), sum = h("div", "pc-sum");
      const txt = h("div"); txt.append(h("b", null, `今月 ${fmtK(total)} kcal`), h("br"), h("span", null, total ? `${f.text}！（${playDays}日あそんだ）` : "まだ記録がありません"));
      sum.append(h("div", "pc-food", total ? f.e : "📅"), txt); card.append(sum);
      // 今日の内訳
      const today = all.filter(x => x.d === dayKey());
      if (today.length && ym === dayKey().slice(0, 7)) {
        card.append(h("p", null, "今日あそんだゲーム"));
        const ul = h("ul", "pc-list");
        for (const x of today.slice(-8).reverse()) { const li = h("li"); li.append(h("span", null, `${GAMES[x.game]?.name || x.game}（${Math.floor(x.sec / 60)}分${x.sec % 60}秒）`), h("span", null, `${fmtK(x.kcal)} kcal`)); ul.append(li); }
        card.append(ul);
      }
      card.append(h("p", null, "スタンプは、その日に消費したカロリーを食べ物にたとえた絵です。カロリーはおおよその目安です。"));
      const row = h("div", "pc-row"), acct = h("button", null, p ? "アカウント" : "アカウントを作る"), close = h("button", "pc-main", "とじる");
      acct.type = close.type = "button"; acct.onclick = () => editProfile(render); close.onclick = () => v.remove();
      row.append(acct, close); card.append(row);
    }
    render();
  }

  window.pictCal = { profile, isGuest, ensureProfile, editProfile, record, openCalendar, food, kcalOf };
})();
