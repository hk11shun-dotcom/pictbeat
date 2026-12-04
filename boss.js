// ボスの絵（たのしくポーズ・バーピーで共通）。表情でたたかっている感じを出す
//  ふだん   ：つり上がったまゆ・にやっとした口でゆらゆら
//  ダメージ ：ぎゅっとつぶった「> <」の目、への字の口、汗が飛ぶ、ぷるっとつぶれてゆれる（強い攻撃ほど大きく）
//  ピンチ   ：体力30%以下は、まゆが下がって汗をかいた困り顔
//  撃破     ：×の目で、ふくらみながら回って消える
// drawBoss(g, { x, y, r }, { t, since, big, hp, defeatK, color, beat })
//   since：ダメージからの秒数（なければ null）、hp：残り体力の割合 0〜1、defeatK：撃破からの進み 0〜1（なければ null）
(() => {
  const INK = "#0d1124";
  function drawBoss(g, E, o) {
    const { x, y, r } = E, t = o.t || 0;
    const hurtLen = o.big ? 0.55 : 0.45, hurt = o.since != null && o.since >= 0 && o.since < hurtLen, k = hurt ? o.since / hurtLen : 1;
    const pinch = o.hp != null && o.hp <= 0.3 && o.defeatK == null;
    let dx = 0, dy = Math.sin(t * Math.PI * 2 / (o.beat || 1)) * r * 0.05, sx = 1, sy = 1, rot = 0, alpha = 1;
    if (hurt) {
      const amp = (o.big ? 0.22 : 0.13) * r * (1 - k);
      dx = Math.sin(o.since * 70) * amp; dy += Math.cos(o.since * 55) * amp * 0.4;
      // ぷるっとつぶれて戻る
      const sq = Math.sin(Math.min(1, k * 1.4) * Math.PI) * (o.big ? 0.2 : 0.12) * (1 - k);
      sx = 1 + sq; sy = 1 - sq; rot = Math.sin(o.since * 40) * 0.12 * (1 - k);
    } else if (pinch) dx = Math.sin(t * 30) * r * 0.02; // ピンチはぷるぷる
    if (o.defeatK != null) { const d = o.defeatK; sx = sy = 1 + d * 0.5; rot = d * 2.4; alpha = 1 - d; }
    if (alpha <= 0) return;
    g.save(); g.globalAlpha = alpha; g.translate(x + dx, y + dy); g.rotate(rot); g.scale(sx, sy);
    // 体（ダメージの最初は白く光り、そのあと少し赤くなる）
    const flash = hurt && o.since < 0.09;
    g.fillStyle = flash ? "#ffffff" : o.color;
    g.beginPath(); g.moveTo(-r * .62, -r * .55); g.lineTo(-r * .38, -r * 1.12); g.lineTo(-r * .1, -r * .78); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(r * .62, -r * .55); g.lineTo(r * .38, -r * 1.12); g.lineTo(r * .1, -r * .78); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(0, 0, r, r * .9, 0, 0, Math.PI * 2); g.fill();
    if (hurt && !flash) { g.fillStyle = `rgba(255,40,60,${0.35 * (1 - k)})`; g.beginPath(); g.ellipse(0, 0, r, r * .9, 0, 0, Math.PI * 2); g.fill(); }
    // ほっぺ
    g.fillStyle = "rgba(255,255,255,.18)"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * r * .62, r * .2, r * .13, r * .08, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = Math.max(3, r * .1);
    const ey = -r * .15, ex = r * .38;
    if (o.defeatK != null) {
      // ×の目と、べーっと出た舌
      const e = r * .13;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * ex - e, ey - e); g.lineTo(s * ex + e, ey + e); g.moveTo(s * ex + e, ey - e); g.lineTo(s * ex - e, ey + e); g.stroke(); }
      g.beginPath(); g.arc(0, r * .38, r * .2, Math.PI, 0, true); g.stroke();
      g.fillStyle = "#ff8fb1"; g.beginPath(); g.ellipse(r * .08, r * .5, r * .1, r * .13, 0, 0, Math.PI * 2); g.fill();
    } else if (hurt) {
      // > < の目（ぎゅっ）
      const e = r * .14;
      g.beginPath(); g.moveTo(-ex - e, ey - e); g.lineTo(-ex + e * .6, ey); g.lineTo(-ex - e, ey + e); g.stroke();
      g.beginPath(); g.moveTo(ex + e, ey - e); g.lineTo(ex - e * .6, ey); g.lineTo(ex + e, ey + e); g.stroke();
      // 困ったまゆ（ハの字）
      g.beginPath(); g.moveTo(-r * .58, -r * .38); g.lineTo(-r * .2, -r * .52); g.moveTo(r * .58, -r * .38); g.lineTo(r * .2, -r * .52); g.stroke();
      // 「いてっ」と開いたへの字の口
      g.beginPath(); g.moveTo(-r * .3, r * .45); g.quadraticCurveTo(0, r * .12, r * .3, r * .45); g.quadraticCurveTo(0, r * .3, -r * .3, r * .45); g.fill();
      // 飛びちる汗
      g.fillStyle = "#7fe7ff";
      for (const [a, d0] of [[-2.4, 1.05], [-0.7, 1.1], [-1.6, 1.25]]) {
        const d = r * (d0 + k * 0.6), px = Math.cos(a) * d, py = Math.sin(a) * d - r * 0.1 + k * r * 0.3, s = r * .1 * (1 - k * .5);
        g.beginPath(); g.moveTo(px, py - s * 1.6); g.quadraticCurveTo(px + s, py, px, py + s); g.quadraticCurveTo(px - s, py, px, py - s * 1.6); g.fill();
      }
      // 怒りマーク
      g.strokeStyle = "#ff3b3b"; g.lineWidth = Math.max(2, r * .07);
      const mx = r * .78, my = -r * .78, m = r * .14;
      for (const [ax, ay] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(mx + ax * m * .3, my + ay * m); g.quadraticCurveTo(mx + ax * m * .3, my + ay * m * .3, mx + ax * m, my + ay * m * .3); g.stroke(); }
    } else if (pinch) {
      // 困り顔：下がったまゆ、うるんだ目、波の口、汗
      for (const s of [-1, 1]) { g.beginPath(); g.arc(s * ex, ey, r * .13, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = "#ffffff"; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * ex + r * .04, ey - r * .05, r * .045, 0, Math.PI * 2); g.fill(); }
      g.beginPath(); g.moveTo(-r * .6, -r * .36); g.lineTo(-r * .2, -r * .5); g.moveTo(r * .6, -r * .36); g.lineTo(r * .2, -r * .5); g.stroke();
      g.beginPath(); for (let i = 0; i <= 6; i++) { const px = -r * .32 + i * r * .107, py = r * .36 + (i % 2 ? -1 : 1) * r * .05; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
      g.fillStyle = "#7fe7ff"; const sy2 = -r * .55 + ((t * 0.8) % 1) * r * .5, s = r * .1;
      g.beginPath(); g.moveTo(r * .78, sy2 - s * 1.6); g.quadraticCurveTo(r * .78 + s, sy2, r * .78, sy2 + s); g.quadraticCurveTo(r * .78 - s, sy2, r * .78, sy2 - s * 1.6); g.fill();
    } else {
      // ふだん：つり上がったまゆ、ぎょろっとした目、ギザギザの歯でにやり
      for (const s of [-1, 1]) {
        g.beginPath(); g.arc(s * ex, ey, r * .14, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#ffffff"; g.beginPath(); g.arc(s * ex + r * .04, ey - r * .05, r * .045, 0, Math.PI * 2); g.fill(); g.fillStyle = INK;
        g.beginPath(); g.moveTo(s * r * .62, -r * .5); g.lineTo(s * r * .16, -r * .33); g.stroke();
      }
      g.beginPath(); g.moveTo(-r * .38, r * .3); g.lineTo(-r * .19, r * .42); g.lineTo(0, r * .3); g.lineTo(r * .19, r * .42); g.lineTo(r * .38, r * .3); g.stroke();
    }
    g.restore();
  }
  window.drawBoss = drawBoss;

  // ---------- BONUS TIME（ボス撃破のあと、ゲーム終了まで） ----------
  //  rainbow：虹色のグラデーション、draw：枠の外を虹色に光らせ、枠の中もうっすら虹色に、ゲーム画面のまわり（ページ側）も光らせる
  //  title：「BONUS TIME!」の大きな文字（k は出てからの秒数）
  const FONT = (px) => `${px}px "Dela Gothic One", "Hiragino Sans", sans-serif`;
  function rainbow(g, x0, y0, x1, y1, a = 1) {
    const gr = g.createLinearGradient(x0, y0, x1, y1), sh = (performance.now() / 6) % 360;
    for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, `hsla(${(sh + i * 60) % 360}, 100%, 60%, ${a})`);
    return gr;
  }
  function draw(g, W, H, boxes, beat, stage) {
    const now = performance.now() / 1000, pulse = 0.7 + 0.3 * Math.sin(now * Math.PI * 2 / (beat || 0.5)), h = (now * 160) % 360;
    g.save();
    g.beginPath(); g.rect(0, 0, W, H); for (const [x, y, w, hh] of boxes) g.rect(x, y, w, hh); g.clip("evenodd");
    g.globalAlpha = 0.55 + 0.35 * pulse; g.fillStyle = rainbow(g, 0, 0, W, H); g.fillRect(0, 0, W, H);
    g.restore();
    g.save();
    for (const [x, y, w, hh] of boxes) {
      g.globalAlpha = 0.1 + 0.06 * pulse; g.fillStyle = rainbow(g, x, y + hh, x + w, y); g.fillRect(x, y, w, hh); g.globalAlpha = 1;
      g.shadowColor = `hsl(${h}, 100%, 60%)`; g.shadowBlur = 40 * pulse; g.strokeStyle = rainbow(g, x, y, x + w, y + hh); g.lineWidth = 10; g.strokeRect(x, y, w, hh);
    }
    g.restore();
    if (stage) { const c = (d) => `hsl(${(h + d) % 360}, 100%, 60%)`;
      stage.style.boxShadow = `0 0 ${18 + 14 * pulse}px ${6 + 6 * pulse}px ${c(0)}, 0 0 ${50 + 30 * pulse}px ${16 + 10 * pulse}px ${c(120)}, 0 0 ${90 + 40 * pulse}px ${24 + 12 * pulse}px ${c(240)}`; }
  }
  function title(g, cx, cy, k, size = 96, maxW = 640) {
    if (k < 0 || k > 2.4) return;
    g.font = FONT(size); size = Math.min(size, size * maxW / g.measureText("BONUS TIME!").width); // 枠からはみ出さない大きさに
    const s = k < 0.18 ? 0.4 + k / 0.18 * 0.8 : k < 0.3 ? 1.2 - (k - 0.18) / 0.12 * 0.2 : 1 + Math.sin(k * 9) * 0.03;
    g.save(); g.globalAlpha = k < 2 ? 1 : 1 - (k - 2) / 0.4; g.translate(cx, cy); g.rotate(-0.06); g.scale(s, s);
    g.font = FONT(size); g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 16; g.strokeStyle = "rgba(13,17,36,.9)"; g.strokeText("BONUS TIME!", 0, 0);
    g.fillStyle = rainbow(g, -size * 3, 0, size * 3, 0); g.fillText("BONUS TIME!", 0, 0);
    g.font = FONT(size * 0.42); g.lineWidth = 9; g.strokeText("ここから基礎点 ×1.2", 0, size * 0.85); g.fillStyle = "#ffffff"; g.fillText("ここから基礎点 ×1.2", 0, size * 0.85);
    g.restore();
  }
  // HUD のボスの欄に出す「BONUS TIME ×1.2」
  function hudLabel(g, x, y, w) {
    const k = performance.now() / 1000;
    g.save(); g.font = FONT(34); g.textAlign = "left"; g.textBaseline = "middle";
    g.lineWidth = 7; g.strokeStyle = "rgba(13,17,36,.9)"; const txt = "BONUS TIME  ×1.2";
    g.translate(x, y); g.scale(1 + Math.sin(k * 8) * 0.03, 1 + Math.sin(k * 8) * 0.03);
    g.strokeText(txt, 0, 0); g.fillStyle = rainbow(g, 0, 0, w, 0); g.fillText(txt, 0, 0); g.restore();
  }
  window.pictBonus = { rainbow, draw, title, hudLabel, clear: (stage) => { if (stage) stage.style.boxShadow = ""; } };
})();
