// 声（号令・声かけ）を音声ファイルから Web Audio で鳴らす（体操・旗あげ・クイズ共通）
//  iPhoneのSafariでは speechSynthesis で話すとカメラ映像が止まり（WebKit Bug 218815）、
//  話しはじめも0.5秒ほど遅れるため、声は前もって作った音声ファイル（voice/*.mp3、tools/make_voice.py で作成）を使う。
//  kVoice.load(ctx) で全部を読みこみ、kVoice.play(ctx, out, ["mazu", "mv_banzai"]) で続けて鳴らす（戻り値は秒数）。
(() => {
  const IDS = ["r_up", "r_down", "r_noup", "r_nodown", "w_up", "w_down", "w_noup", "w_nodown", "both_up", "both_down",
    "intro_hata", "all_ok", "ok1", "ok2", "ok3", "oops", "unseen", "draw", "red_win", "white_win", "good_end", "otsukare",
    "start", "mazu", "tsugi", "mv_banzai", "mv_rightUp", "mv_leftUp", "mv_tpose", "mv_clap", "mv_head", "mv_sideR", "mv_sideL", "mv_guts", "mv_finale",
    "p_subarashii", "p_jouzu", "p_batchiri", "oshii"];
  const base = new URL("voice/", document.currentScript ? document.currentScript.src : location.href).href;
  const buf = {}, GAP = 0.12;
  let loading = null, current = [];
  const asked = new Set();
  // more: ゲームごとに足すセリフ（クイズの問題など）
  function load(ctx, more = []) {
    const todo = [...IDS, ...more].filter(id => !asked.has(id)); todo.forEach(id => asked.add(id));
    loading = Promise.all([loading, ...todo.map(async (id) => {
      try { const r = await fetch(base + id + ".mp3"); if (!r.ok) return; buf[id] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn("voice", id, e); }
    })]);
    return loading;
  }
  const dur = (ids) => ids.reduce((s, id) => s + (buf[id] ? buf[id].duration + GAP : 0), 0);
  // 前の声は止めてから鳴らす。音量が出るよう少し大きめ
  function play(ctx, out, ids, vol = 1.4) {
    stop();
    let t = ctx.currentTime + 0.02;
    const g = ctx.createGain(); g.gain.value = vol; g.connect(out);
    for (const id of ids) {
      const b = buf[id]; if (!b) continue;
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(g); s.start(t); current.push(s); t += b.duration + GAP;
    }
    return dur(ids);
  }
  function stop() { for (const s of current) try { s.stop(); } catch {} current = []; }
  window.kVoice = { load, play, stop, dur, ready: () => Object.keys(buf).length > 0 };
})();
