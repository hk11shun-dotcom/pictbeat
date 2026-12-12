# 号令・声かけの音声ファイルを作る（Open JTalk / pyopenjtalk）。
# iPhoneのSafariでは speechSynthesis で話すとカメラ映像が止まる不具合があるため（WebKit Bug 218815）、
# 声は前もって音声ファイルにして Web Audio で鳴らす。
#   使い方: pip install pyopenjtalk  →  python make_voice.py <出力フォルダ>   （ffmpeg が必要）
import sys, subprocess, wave, os
import numpy as np, pyopenjtalk

LINES = {
    # 旗あげ：号令
    "r_up": "赤、上げて", "r_down": "赤、下げて", "r_noup": "赤、上げない", "r_nodown": "赤、下げない",
    "w_up": "白、上げて", "w_down": "白、下げて", "w_noup": "白、上げない", "w_nodown": "白、下げない",
    "both_up": "赤も白も、上げて", "both_down": "赤も白も、下げて",
    # 旗あげ：声かけ
    "intro_hata": "赤は右手、白は左手です。それでは、はじめましょう！",
    "all_ok": "全員、正解！", "ok1": "正解！", "ok2": "お見事！", "ok3": "いいですね！",
    "oops": "おっと、残念！", "unseen": "あれれ、見えないよ",
    "draw": "引き分け！", "red_win": "赤組の勝ち！", "white_win": "白組の勝ち！",
    # 共通
    "good_end": "よくできました！", "otsukare": "おつかれさまでした",
    # 体操
    "start": "それでは、はじめましょう！", "mazu": "まずは、", "tsugi": "つぎは、",
    "mv_banzai": "ばんざい！両手を上に上げましょう", "mv_rightUp": "右手を上に上げましょう", "mv_leftUp": "左手を上に上げましょう",
    "mv_tpose": "両手を横に広げましょう", "mv_clap": "手をたたきましょう。パン、パン、パン", "mv_head": "両手を頭にのせましょう",
    "mv_sideR": "体をゆっくり右にたおしましょう", "mv_sideL": "こんどは左にたおしましょう", "mv_guts": "力こぶを作りましょう。ぐっと！",
    "mv_finale": "最後に大きく、ばんざい！",
    "p_subarashii": "すばらしい！", "p_jouzu": "じょうず！", "p_batchiri": "ばっちり！", "oshii": "おしい！ドンマイ！",
    # 〇×クイズ
    "intro_quiz": "まるばつクイズを はじめます。まるは、頭の上で 両手で わっか。ばつは、胸の前で 腕を クロスです。",
    "think": "まるか、ばつか、ポーズで こたえてね",
    "ans_maru": "正解は、まる！", "ans_batsu": "正解は、ばつ！",
    **{f"mon{i}": f"第{i}問" for i in range(1, 11)},
}
# クイズの問題と解説（quiz.json）
_qpath = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "quiz.json")
import json
for _q in json.load(open(_qpath, encoding="utf-8")):
    LINES["q_" + _q["id"]] = _q["q"].replace(" ", "")
    LINES["e_" + _q["id"]] = _q["e"].replace(" ", "")
out = sys.argv[1] if len(sys.argv) > 1 else "voice"
os.makedirs(out, exist_ok=True)
only = set(sys.argv[2:])   # 名前を並べると、そのセリフだけ作り直す
for key, text in LINES.items():
    if only and key not in only: continue
    text = text.replace(" ", "")
    x, sr = pyopenjtalk.tts(text, speed=0.92, half_tone=2.0)
    x = x / max(1.0, np.abs(x).max()) * 30000          # 音量をそろえる
    # 前後の無音を切る（鳴らした瞬間に声が出るように）
    idx = np.where(np.abs(x) > 600)[0]
    if len(idx): x = x[max(0, idx[0] - int(sr * 0.02)): idx[-1] + int(sr * 0.08)]
    tmp = os.path.join(out, key + ".wav")
    with wave.open(tmp, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(x.astype(np.int16).tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-ac", "1", "-ar", "24000", "-b:a", "48k", os.path.join(out, key + ".mp3")], check=True)
    os.remove(tmp)
    print(key, text)
