# ピクトビート

iPhoneのカメラで体の動きを読み取り、流れてくるピクトグラムのポーズに合わせて体を動かすリズムゲーム（Web版の試作）。

- 遊ぶ: GitHub Pages で公開した `index.html` を iPhone の Safari で開く
- 姿勢推定: MediaPipe Pose Landmarker（lite）をブラウザ内で実行。映像は外部に送信しない
- 譜面: `index.html` 内の `SONG`（BPM・0拍目の位置・拍ごとのポーズ）
