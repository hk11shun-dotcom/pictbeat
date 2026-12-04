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
  // ---------- リザルトの曲（オリジナル） ----------
  //  win ：勝ったとき。かけ上がる分散和音から、明るいメロディ→最後は大きな和音とキラキラで「やったー！」
  //  lose：負けたとき。ゆっくり下がっていくメロディで「ざんねん…」
  //  ボタンを押すと（もう一回など）すっと止まる
  let music = null;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const CH = { C: [60, 64, 67], Am: [57, 60, 64], F: [53, 57, 60], G: [55, 59, 62], Dm: [50, 53, 57], E: [52, 56, 59] };
  function stopMusic() {
    if (!music) return; const { c, g } = music, t = c.currentTime;
    try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + 0.25); } catch {}
    music = null;
  }
  function playSong(sp) {
    const c = ac(); if (!c) return; stopMusic();
    const b = outOf(c), g = c.createGain(); g.gain.value = sp.vol; g.connect(b.master);
    const send = c.createGain(); send.gain.value = sp.wet; g.connect(send).connect(b.rev);
    music = { c, g };
    const t0 = c.currentTime + 0.06, spb = 60 / sp.bpm, at = (beat) => t0 + beat * spb;
    const env = (node, t, a, peak, d, end) => { node.gain.setValueAtTime(0.0001, t); node.gain.exponentialRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, end); };
    const osc = (type, f, t, end, peak, a = 0.01, dest = g, bend = 0) => {
      const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
      if (bend) o.frequency.linearRampToValueAtTime(f * Math.pow(2, bend / 12), end);
      env(v, t, a, peak, 0, end); o.connect(v).connect(dest); o.start(t); o.stop(end + 0.05); return o;
    };
    // メロディ：矩形波（少しこもらせる）＋1オクターブ上の鈴の音
    const leadBus = c.createBiquadFilter(); leadBus.type = "lowpass"; leadBus.frequency.value = sp.leadCut; leadBus.connect(g);
    for (const [st, du, m] of sp.lead) {
      const t = at(st), end = at(st + du) + (sp.legato || 0.05);
      const o = osc(sp.leadType, hz(m), t, end, sp.leadVol, 0.012, leadBus, sp.bend || 0);
      if (sp.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.5; lg.gain.value = hz(m) * 0.012; l.connect(lg).connect(o.frequency); l.start(t + 0.12); l.stop(end); }
      if (sp.bell) osc("sine", hz(m + 12), t, t + 0.6, sp.bell, 0.004);
    }
    // 和音（やわらかいのこぎり波を重ねる）
    const padBus = c.createBiquadFilter(); padBus.type = "lowpass"; padBus.frequency.value = 1600; padBus.connect(g);
    for (const [st, du, name, oct = 0] of sp.chords) for (const m of CH[name]) for (const d of [-6, 6]) { const o = osc("sawtooth", hz(m + oct), at(st), at(st + du) + 0.2, sp.padVol, 0.06, padBus); o.detune.value = d; }
    // ベース
    for (const [st, du, m] of sp.bass) osc("triangle", hz(m), at(st), at(st + du) - 0.02, sp.bassVol, 0.01);
    // ドラム
    for (const st of sp.kick || []) { const t = at(st), o = c.createOscillator(), v = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); env(v, t, 0.003, 0.9, 0, t + 0.18); o.connect(v).connect(g); o.start(t); o.stop(t + 0.2); }
    const noise = (st, len, peak, f, type = "bandpass") => {
      const t = at(st), n = c.createBufferSource(), L = Math.floor(c.sampleRate * len), nb = c.createBuffer(1, L, c.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 2.5);
      n.buffer = nb; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const v = c.createGain(); v.gain.value = peak;
      n.connect(fl).connect(v).connect(g); n.start(t);
    };
    for (const st of sp.clap || []) noise(st, 0.15, 0.5, 1500);
    for (const st of sp.crash || []) noise(st, 1.6, 0.35, 5000, "highpass");
    // 最後のキラキラ
    for (const [st, m] of sp.sparkle || []) osc("sine", hz(m), at(st), at(st) + 0.5, 0.12, 0.003);
  }
  function win() {
    const sparkle = []; const pent = [84, 86, 88, 91, 93, 96, 98, 100];
    for (let i = 0; i < 14; i++) sparkle.push([9 + i * 0.25, pent[(i * 5) % pent.length]]);
    playSong({
      bpm: 138, vol: 0.55, wet: 0.35, leadType: "square", leadCut: 3600, leadVol: 0.32, bell: 0.1, padVol: 0.035, bassVol: 0.45,
      lead: [[0, .25, 67], [.25, .25, 72], [.5, .25, 76], [.75, .25, 79],
        [1, .5, 84], [1.5, .5, 79], [2, .5, 81], [2.5, .5, 83], [3, 1, 84], [4, .5, 88], [4.5, .5, 86],
        [5, .5, 84], [5.5, .5, 81], [6, 1, 83], [7, .5, 79], [7.5, .5, 83], [8, .5, 86], [8.5, .5, 91], [9, 3, 88]],
      chords: [[1, 2, "C"], [3, 2, "Am"], [5, 1, "F"], [6, 1, "G"], [7, 2, "G"], [9, 3, "C", 12]],
      bass: [[1, .5, 48], [1.5, .5, 48], [2, .5, 55], [2.5, .5, 48], [3, .5, 45], [3.5, .5, 45], [4, .5, 52], [4.5, .5, 45],
        [5, .5, 41], [5.5, .5, 41], [6, .5, 43], [6.5, .5, 43], [7, .5, 43], [7.5, .5, 47], [8, .5, 50], [8.5, .5, 43], [9, 3, 36]],
      kick: [1, 2, 3, 4, 5, 6, 7, 8, 8.5, 9], clap: [2, 4, 6, 8, 8.75], crash: [1, 9], sparkle,
    });
  }
  function lose() {
    playSong({
      bpm: 76, vol: 0.5, wet: 0.45, leadType: "triangle", leadCut: 2200, leadVol: 0.45, bell: 0.05, padVol: 0.03, bassVol: 0.4, vib: true, bend: -0.5, legato: 0.1,
      lead: [[0, .5, 72], [.5, .5, 71], [1, .5, 69], [1.5, .5, 64], [2, .75, 65], [2.75, .25, 64], [3, 2.5, 57]],
      chords: [[0, 2, "Am"], [2, 1, "Dm"], [3, 2.5, "Am", -12]],
      bass: [[0, 1, 45], [1, 1, 41], [2, 1, 38], [3, 2.5, 33]],
      kick: [0, 3],
    });
  }
  function go(url) { setTimeout(() => { location.href = url; }, 260); }
  window.pictSfx = { jon, hit, go, win, lose, stopMusic };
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
    stopMusic(); jon(el.matches(HIGH));
    if (el.tagName === "A" && !el.target && !e.metaKey && !e.ctrlKey && !e.shiftKey && el.getAttribute("href")[0] !== "#") { e.preventDefault(); go(el.href); }
  }, true);
})();
