// 効果音と、ゲーム中の画面の広さ（すべてのページで共通）
//  ・ボタン「ジョン」：深く響くオリジナルの合成音。スタート系のボタンは高い音
//  ・ボスへのダメージ「ドガッ」：pictSfx.hit(ゲームの音の出口, …) で鳴らす
// 押したボタンやリンクで別のページへ移るときは、音が聞こえるよう少しだけ待ってから移る。
(() => {
  // iPhoneのマナーモードでも鳴るようにする（対応しているSafariのみ）
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
  const VOL = 1.0;            // 全体の音量（1で最大まで大きく。割れないよう最後にリミッターを通す）
  let ctx = null;
  const bus = new WeakMap();   // AudioContext ごとの出口（リミッター＋残響）
  function ac() {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state !== "running") ctx.resume();
    return ctx;
  }
  // 出口：リミッターで音割れを防ぎつつ、全体を大きくする。残響はホールのような響き
  function outOf(c, dest) {
    let b = bus.get(c);
    if (!b) {
      const lim = c.createDynamicsCompressor();
      lim.threshold.value = -10; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.15;
      const master = c.createGain(); master.gain.value = VOL;
      master.connect(lim);
      const len = Math.floor(c.sampleRate * 2.4), buf = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
      const rev = c.createConvolver(); rev.buffer = buf;
      const wet = c.createGain(); wet.gain.value = 0.4; rev.connect(wet).connect(master);
      b = { master, lim, rev, dests: new Set() }; bus.set(c, b);
    }
    const d = dest || c.destination;
    if (!b.dests.has(d)) { b.lim.connect(d); b.dests.add(d); }
    return b;
  }
  // 「ジョン」。high=true でスタート用の高い音
  //  スマホのスピーカーは低すぎる音が出にくいので、土台はレ(D3, 147Hz)。高い音は1オクターブ半上のラ(A4)
  function jon(high) {
    const c = ac(); if (!c) return;
    const b = outOf(c);
    const t = c.currentTime + 0.005, dur = high ? 1.5 : 1.7, base = high ? 440 : 146.8;
    const out = c.createGain();
    // すっと立ち上がって「ジョー…ン」と長めに残る
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.9, t + 0.012); out.gain.exponentialRampToValueAtTime(0.32, t + 0.45); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 3;
    lp.frequency.setValueAtTime(high ? 9000 : 5200, t); lp.frequency.exponentialRampToValueAtTime(high ? 1800 : 700, t + 1.0);
    out.connect(lp); lp.connect(b.master); lp.connect(b.rev);
    // [倍音, 大きさ, 波形]：土台・1オクターブ下（低い響き）・5度・8度・きらきら
    const parts = [[1, 1, "sine"], [0.5, 0.5, "sine"], [1.5, 0.4, "triangle"], [2, 0.3, "triangle"], [3, 0.12, "sine"], [6, high ? 0.12 : 0.06, "sine"]];
    for (const [k, a, type] of parts) {
      for (const det of [-7, 7]) {
        const o = c.createOscillator(), g = c.createGain(), f = base * k;
        o.type = type; o.frequency.setValueAtTime(f * 1.015, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12); o.detune.value = det;
        g.gain.value = a / 2; o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
      }
    }
  }
  // ボスへのダメージ音「ドガッ」：低く落ちる打撃音＋ノイズのはじける音。big=true（PERFECT・ジャンプ）は金属っぽい響きも足す
  //  c と dest はゲーム側の AudioContext と出口（拍に合わせて鳴るよう、ゲームと同じ時計で鳴らす）
  function hit(c, dest, big) {
    if (!c) return;
    const b = outOf(c, dest), t = c.currentTime + 0.005;
    // 打撃：矩形波を高→低へ一気に下げる
    const o = c.createOscillator(), og = c.createGain(), olp = c.createBiquadFilter();
    o.type = "square"; o.frequency.setValueAtTime(big ? 420 : 340, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.16);
    olp.type = "lowpass"; olp.frequency.value = 2400;
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(big ? 1.6 : 1.3, t + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(olp).connect(og).connect(b.master); o.start(t); o.stop(t + 0.22);
    // はじける音：短いノイズ
    const n = c.createBufferSource(), len = Math.floor(c.sampleRate * 0.12), nb = c.createBuffer(1, len, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    n.buffer = nb; const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = big ? 2600 : 1800; bp.Q.value = 0.8;
    const ng = c.createGain(); ng.gain.value = big ? 1.6 : 1.2;
    n.connect(bp).connect(ng).connect(b.master); n.start(t);
    if (big) {
      // 金属っぽい「キン」と残響
      for (const [f, a] of [[1567, 0.4], [2349, 0.22], [3136, 0.12]]) {
        const m = c.createOscillator(), mg = c.createGain();
        m.type = "sine"; m.frequency.value = f;
        mg.gain.setValueAtTime(0.0001, t + 0.01); mg.gain.exponentialRampToValueAtTime(a, t + 0.02); mg.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        m.connect(mg); mg.connect(b.master); mg.connect(b.rev); m.start(t + 0.01); m.stop(t + 0.55);
      }
    }
  }
  function go(url) { setTimeout(() => { location.href = url; }, 260); }
  window.pictSfx = { jon, hit, go };
  // ゲーム中は画面を広く：スタートのボタン（#controls）が隠れているあいだ、見出し・設定・遊び方などを隠す
  document.addEventListener("DOMContentLoaded", () => {
    const ctl = document.getElementById("controls"); if (!ctl) return;
    const sync = () => document.body.classList.toggle("playing", ctl.hidden);
    new MutationObserver(sync).observe(ctl, { attributes: true, attributeFilter: ["hidden"] }); sync();
    const st = document.createElement("style");
    st.textContent = `body.playing header, body.playing details, body.playing .status { display: none !important; }
      body.playing { padding: 4px 0; }
      body.playing .stage, body.land.playing .stage { width: min(100%, calc(98svh * var(--ar, 0.5625))); border-radius: 10px; }`;
    document.head.appendChild(st);
  });
  // ボタンとリンクを押したら鳴らす（キャンバスのタップなどは対象外）。スタート系は高い音
  const HIGH = "#btnStart, #btnPlay, #btnCam, #btnDemo, [data-sfx=high]";
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("button, a[href]");
    if (!el || el.disabled) return;
    jon(el.matches(HIGH));
    if (el.tagName === "A" && !el.target && !e.metaKey && !e.ctrlKey && !e.shiftKey && el.getAttribute("href")[0] !== "#") { e.preventDefault(); go(el.href); }
  }, true);
})();
