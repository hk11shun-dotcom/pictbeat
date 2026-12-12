// 消費カロリーの記録・アカウント（ニックネームと体重）・カレンダー（すべてのページで共通）
//  サーバーは使わず、この端末のブラウザの中（localStorage）だけに保存する。
//  カロリー = 運動の強さ(METs) × 体重(kg) × 時間(時間) × 1.05。おおよその目安。
(() => {
  const KEY_PROFILE = "pictgate.profile", KEY_LOG = "pictgate.log", KEY_GOAL = "pictgate.goal";
  // 1日の目標（kcal）。マイページで選ぶ。達成した日はカレンダーに★、れんぞく日数が伸びる
  const GOALS = [10, 20, 30, 50, 80];
  // ゲームごとの運動の強さ（METs）。たのしくポーズは軽め、バーピーは強め
  const GAMES = {
    pose:    { name: "たのしくポーズ",   mets: 4.0 },
    endless: { name: "限界！たのしくポーズ", mets: 5.5 },
    plank:   { name: "限界！プランク",   mets: 3.8 },
    burpee:  { name: "バーピージャンプ", mets: 8.0 },
    kaigo:   { name: "すわって ピクト体操", mets: 2.3 },
    hata:    { name: "旗あげゲーム", mets: 2.3 },
    quiz:    { name: "なつかし 〇×クイズ", mets: 2.0 },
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
  const goal = () => { const g = Number(read(KEY_GOAL, 30)); return GOALS.includes(g) ? g : 30; };
  const setGoal = (g) => { if (GOALS.includes(g)) write(KEY_GOAL, g); };
  const weight = () => (profile() || {}).weight || DEFAULT_WEIGHT;
  const dayKcal = (d = dayKey()) => log().filter(x => x.d === d).reduce((s, x) => s + x.kcal, 0);
  // 食べ物にたとえる：1個以上になるいちばん大きい食べ物。1個に届かなければアメ玉の何個分か
  function food(kcal) {
    let f = FOODS[0];
    for (const x of FOODS) if (kcal >= x.kcal) f = x;
    const n = kcal / f.kcal, num = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
    return { ...f, n: num, text: `${f.name} ${num}${f.unit}分` };
  }

  // ---------- ゲームカラー（マイページで選ぶ。全ページ共通） ----------
  //  役割ごとに色を1つずつ：ノーツ＝note、成功の光＝perfect/ok、ずれ＝miss、ボス＝boss、特別・コンボ＝gold
  const KEY_THEME = "pictgate.theme";
  const THEMES = {
    classic: { name: "クラシック", desc: "いままでの黄色。見なれた色", bg: "#0d1124", panel: "#161c36", line: "#2a3356", fg: "#eef2fb", muted: "#9aa4c2",
      note: "#ffd23f", ink: "#1a1400", shadow: "#b8921a", perfect: "#7fe7ff", ok: "#3ddc97", miss: "#ff5d6c", boss: "#ff4fa3", gold: "#ffcc33" },
    neon: { name: "ネオン・ジム", desc: "黄緑のノーツに水色の光。暗い部屋でもいちばん目立つ", bg: "#0d1024", panel: "#1a2040", line: "#2e3766", fg: "#f3f5ff", muted: "#a3accb",
      note: "#c8ff2e", ink: "#10140a", shadow: "#7fa61a", perfect: "#38d9ff", ok: "#7cf5c9", miss: "#ff4d6d", boss: "#a066ff", gold: "#ffc23d" },
    sunrise: { name: "サンライズ・パワー", desc: "オレンジのノーツにミントの光。熱く元気に", bg: "#1b1020", panel: "#2c1a30", line: "#4a2e50", fg: "#fff4ec", muted: "#c9afc0",
      note: "#ff8a1f", ink: "#1a0e00", shadow: "#b85a0a", perfect: "#2ee6b8", ok: "#8fd8ff", miss: "#ff2e63", boss: "#6c7bff", gold: "#ffe14d" },
    cool: { name: "クール・ストレッチ", desc: "水色のノーツに黄緑の光。落ち着いた色", bg: "#0e1a2a", panel: "#18293f", line: "#2c4466", fg: "#eef8ff", muted: "#a0b4cc",
      note: "#8ee6ff", ink: "#06202b", shadow: "#3c9ab8", perfect: "#b8f55a", ok: "#f5f08a", miss: "#ff7a90", boss: "#c79bff", gold: "#ffb347" },
  };
  const colors = {};
  // 色に透明度をつける（"#rrggbb" → "rgba(r,g,b,a)"）
  colors.a = (name, alpha) => { const x = colors[name] || name, n = parseInt(x.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${alpha})`; };
  const themeId = () => { const t = read(KEY_THEME, "classic"); return THEMES[t] ? t : "classic"; };
  const VARS = { bg: "--bg", panel: "--panel", line: "--line", fg: "--fg", muted: "--muted", note: "--accent", ink: "--ink", shadow: "--accent-shadow", perfect: "--perfect", ok: "--ok", miss: "--bad", boss: "--boss", gold: "--gold" };
  function applyTheme(id = themeId()) {
    Object.assign(colors, THEMES[id] || THEMES.classic);
    const st = document.documentElement.style;
    for (const [k, v] of Object.entries(VARS)) st.setProperty(v, colors[k]);
    st.setProperty("--pink", colors.boss);
    st.setProperty("--sel", colors.a("note", 0.14));
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = colors.bg;
  }
  function setTheme(id) { if (!THEMES[id]) return; write(KEY_THEME, id); applyTheme(id); }
  applyTheme();

  // ---------- 見た目 ----------
  const css = `
  .pc-veil { position: fixed; inset: 0; z-index: 50; background: rgba(5,8,20,.78); display: flex; align-items: center; justify-content: center; padding: 16px; }
  .pc-card { background: var(--panel); color: var(--fg); border: 2px solid var(--accent); border-radius: 18px; padding: 18px; width: min(100%, 420px); max-height: 92svh; overflow: auto; display: flex; flex-direction: column; gap: 12px; font-family: "Zen Kaku Gothic New", "Hiragino Sans", sans-serif; }
  .pc-card h3, .pc-calv h3 { font-family: "Dela Gothic One", "Hiragino Sans", sans-serif; font-weight: 400; margin: 0; font-size: 1.3rem; }
  .pc-card p, .pc-calv p { margin: 0; color: var(--muted); font-size: .85rem; }
  .pc-card label { display: flex; flex-direction: column; gap: 4px; font-weight: 700; font-size: .9rem; }
  .pc-card input { font: inherit; font-size: 1.1rem; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--line); background: var(--bg); color: var(--fg); }
  .pc-card input:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
  .pc-row { display: flex; gap: 10px; }
  .pc-row button { flex: 1; }
  .pc-card button, .pc-calv button { font: inherit; font-weight: 700; border-radius: 12px; padding: 12px; border: 1px solid var(--line); background: var(--bg); color: var(--fg); cursor: pointer; }
  .pc-card button.pc-main { background: var(--accent); color: var(--ink); border-color: var(--accent); }
  .pc-err { color: var(--bad) !important; font-weight: 700; }
  .pc-burn { width: 100%; background: color-mix(in srgb, var(--accent) 10%, transparent); border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); border-radius: 14px; padding: 8px 12px; display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 2px 12px; text-align: left; }
  .pc-burn .pc-food { grid-row: 1 / span 3; font-size: 2.6rem; line-height: 1; }
  .pc-burn b { font-family: "Dela Gothic One", "Hiragino Sans", sans-serif; font-weight: 400; font-size: 1.25rem; color: var(--accent); }
  .pc-burn span { font-size: .9rem; font-weight: 700; }
  .pc-burn small { font-size: .72rem; color: var(--muted); }
  .pc-calv { display: flex; flex-direction: column; gap: 12px; }
  .pc-cal-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .pc-cal-head button { padding: 6px 14px; min-width: 44px; min-height: 40px; }
  .pc-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; text-align: center; }
  .pc-grid .pc-wd { font-size: .72rem; color: var(--muted); font-weight: 700; }
  .pc-day { aspect-ratio: 1 / 1.15; border-radius: 10px; background: var(--bg); border: 1px solid var(--line); display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding: 2px; font-size: .72rem; font-variant-numeric: tabular-nums; min-width: 0; }
  .pc-day.pc-on { background: color-mix(in srgb, var(--accent) 16%, transparent); border-color: var(--accent); }
  .pc-day.pc-goal { border-color: var(--gold); border-width: 2px; }
  .pc-day.pc-goal > span:first-child { color: var(--gold); font-weight: 700; }
  .pc-day.pc-today { box-shadow: 0 0 0 2px var(--perfect) inset; }
  .pc-day .pc-st { font-size: 1.05rem; line-height: 1.15; }
  .pc-day .pc-k { font-size: .62rem; color: var(--accent); font-weight: 700; white-space: nowrap; }
  .pc-sum { background: var(--bg); border-radius: 14px; padding: 10px 12px; display: flex; gap: 12px; align-items: center; }
  .pc-sum .pc-food { font-size: 2.4rem; }
  .pc-sum b { font-family: "Dela Gothic One", "Hiragino Sans", sans-serif; font-weight: 400; color: var(--accent); font-size: 1.15rem; }
  .pc-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; font-size: .85rem; }
  .pc-list li { display: flex; justify-content: space-between; gap: 8px; border-bottom: 1px solid var(--line); padding: 3px 0; }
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
    const ln = h("label", null, "ニックネーム"), name = h("input"); name.maxLength = 12; name.value = p.name || ""; name.placeholder = "例：たろう"; name.autocomplete = "nickname"; ln.appendChild(name);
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
      `${p ? "" : `ゲストのため体重${DEFAULT_WEIGHT}kgで計算・`}今日の合計 ${fmtK(today)} kcal${today >= goal() ? "（今日の目標たっせい！）" : `（目標まであと ${fmtK(goal() - today)} kcal）`}・おおよその目安`));
    return box;
  }

  // ---------- カレンダー ----------
  //  calendarView() → カレンダーの要素（月の切り替えつき）。マイページにそのまま置ける
  function calendarView() {
    const now = new Date(); let y = now.getFullYear(), m = now.getMonth();
    const box = h("div", "pc-calv");
    function render() {
      box.textContent = "";
      const p = profile(), all = log(), ym = `${y}-${String(m + 1).padStart(2, "0")}`;
      const byDay = {}; for (const x of all) if (x.d.startsWith(ym)) (byDay[x.d] ||= []).push(x);
      const head = h("div", "pc-cal-head"), prev = h("button", null, "‹"), next = h("button", null, "›");
      prev.type = next.type = "button"; prev.setAttribute("aria-label", "前の月"); next.setAttribute("aria-label", "次の月");
      prev.onclick = () => { if (--m < 0) { m = 11; y--; } render(); }; next.onclick = () => { if (++m > 11) { m = 0; y++; } render(); };
      head.append(prev, h("h3", null, `${y}年${m + 1}月`), next); box.append(head);
      box.append(h("p", null, p ? `${p.name} さんのきろく` : `ゲストのきろく（体重${DEFAULT_WEIGHT}kgで計算）`));
      const grid = h("div", "pc-grid");
      for (const w of ["日", "月", "火", "水", "木", "金", "土"]) grid.append(h("div", "pc-wd", w));
      const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
      for (let i = 0; i < first; i++) grid.append(h("div"));
      let total = 0, playDays = 0;
      const gl = goal();
      for (let d = 1; d <= days; d++) {
        const key = `${ym}-${String(d).padStart(2, "0")}`, list = byDay[key], k = list ? list.reduce((s, x) => s + x.kcal, 0) : 0;
        const cell = h("div", "pc-day" + (list ? " pc-on" : "") + (k >= gl ? " pc-goal" : "") + (key === dayKey() ? " pc-today" : ""));
        cell.append(h("span", null, k >= gl ? `★${d}` : String(d)));
        if (list) { total += k; playDays++; cell.append(h("span", "pc-st", food(k).e), h("span", "pc-k", fmtK(k))); cell.title = `${fmtK(k)} kcal`; }
        grid.append(cell);
      }
      box.append(grid);
      const f = food(total), sum = h("div", "pc-sum");
      const txt = h("div"); txt.append(h("b", null, `今月 ${fmtK(total)} kcal`), h("br"), h("span", null, total ? `${f.text}！（${playDays}日あそんだ）` : "まだ記録がありません"));
      sum.append(h("div", "pc-food", total ? f.e : "📅"), txt); box.append(sum);
      // 今日の内訳
      const today = all.filter(x => x.d === dayKey());
      if (today.length && ym === dayKey().slice(0, 7)) {
        box.append(h("p", null, "今日あそんだゲーム"));
        const ul = h("ul", "pc-list");
        for (const x of today.slice(-8).reverse()) { const li = h("li"); li.append(h("span", null, `${GAMES[x.game]?.name || x.game}（${Math.floor(x.sec / 60)}分${x.sec % 60}秒）`), h("span", null, `${fmtK(x.kcal)} kcal`)); ul.append(li); }
        box.append(ul);
      }
      box.append(h("p", null, `スタンプは、その日に消費したカロリーを食べ物にたとえた絵です。★は1日の目標（${gl} kcal）を達成した日。カロリーはおおよその目安です。`));
    }
    addCss(); render(); box.refresh = render;
    return box;
  }
  function openCalendar() {
    const card = h("div", "pc-card"); card.dataset.closable = "1";
    const v = veil(card), cv = calendarView();
    const row = h("div", "pc-row"), close = h("button", "pc-main", "とじる");
    close.type = "button"; close.onclick = () => v.remove(); row.append(close);
    card.append(cv, row);
  }
  // 今日の合計と、続けて遊んだ日数（今日まだなら昨日までの連続）
  //  れんぞく日数 = 1日の目標を達成した日が続いた数。休んだ日は「おやすみ券」（週に1枚、月曜はじまり）で1日だけ途切れない
  function stats() {
    const all = log(), gl = goal(), byDay = {};
    for (const x of all) byDay[x.d] = (byDay[x.d] || 0) + x.kcal;
    const today = dayKey(), todayK = byDay[today] || 0, ok = (k) => (byDay[k] || 0) >= gl;
    const week = (dt) => { const m = new Date(dt); m.setDate(m.getDate() - (m.getDay() + 6) % 7); return dayKey(m); };
    const d = new Date(); if (!ok(today)) d.setDate(d.getDate() - 1);   // 今日まだなら昨日までで数える
    let streak = 0, restUsed = new Set(), restThisWeek = false;
    for (let i = 0; i < 400; i++) {
      const k = dayKey(d);
      if (ok(k)) streak++;
      else if (streak > 0 && !restUsed.has(week(d))) { restUsed.add(week(d)); if (week(d) === week(new Date())) restThisWeek = true; }
      else break;
      d.setDate(d.getDate() - 1);
    }
    const total = all.reduce((s, x) => s + x.kcal, 0), everGoal = Object.keys(byDay).some(ok);
    return { todayK, goal: gl, goalDone: todayK >= gl, streak, restLeft: !restThisWeek, everGoal, total, days: Object.keys(byDay).length, fmt: fmtK };
  }

  window.pictCal = { profile, isGuest, ensureProfile, editProfile, record, openCalendar, calendarView, stats, food, kcalOf, goal, setGoal, goals: GOALS, weight, dayKcal };
  window.pictTheme = { colors, themes: THEMES, current: themeId, set: setTheme, apply: applyTheme };
})();
