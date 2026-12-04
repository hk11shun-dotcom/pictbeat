// ボタンを押したときの効果音「ジョン」（すべてのページで共通）
// 深く響くオリジナルの合成音：低い音を重ねて、明るい音からこもった音へ変化させ、残響をつける。
// 押したボタンやリンクで別のページへ移るときは、音が聞こえるよう少しだけ待ってから移る。
(() => {
  let ctx = null, rev = null;
  function ac() {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state !== "running") ctx.resume();
    return ctx;
  }
  // 残響：だんだん小さくなるノイズを使ったホールのような響き
  function reverb(c) {
    if (rev) return rev;
    const len = Math.floor(c.sampleRate * 2.4), buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    rev = c.createConvolver(); rev.buffer = buf;
    const wet = c.createGain(); wet.gain.value = 0.45; rev.connect(wet).connect(c.destination);
    return rev;
  }
  function jon() {
    const c = ac(); if (!c) return;
    const t = c.currentTime + 0.005, dur = 1.7;
    const out = c.createGain();
    // すっと立ち上がって「ジョー…ン」と長めに残る
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.28, t + 0.015); out.gain.exponentialRampToValueAtTime(0.11, t + 0.45); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 3;
    lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(420, t + 1.0);
    out.connect(lp); lp.connect(c.destination); lp.connect(reverb(c));
    // [周波数, 大きさ, 波形]：低いレ(D2)を土台に、5度と8度を重ねる。2本を少しずらしてうねらせる
    for (const [f, a, type] of [[73.4, 1, "sine"], [146.8, 0.55, "triangle"], [220.2, 0.32, "sine"], [293.7, 0.2, "triangle"], [880.9, 0.05, "sine"], [1174.7, 0.035, "sine"]]) {
      for (const det of [-7, 7]) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = type; o.frequency.setValueAtTime(f * 1.015, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12); o.detune.value = det;
        g.gain.value = a / 2; o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
      }
    }
  }
  function go(url) { setTimeout(() => { location.href = url; }, 260); }
  window.pictSfx = { jon, go };
  // ボタンとリンクを押したら鳴らす（キャンバスのタップなどは対象外）
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("button, a[href]");
    if (!el || el.disabled) return;
    jon();
    if (el.tagName === "A" && !el.target && !e.metaKey && !e.ctrlKey && !e.shiftKey && el.getAttribute("href")[0] !== "#") { e.preventDefault(); go(el.href); }
  }, true);
})();
