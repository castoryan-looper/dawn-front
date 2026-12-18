# 破晓战线的部队电台

游戏中的对白和 [25 秒试听](../radio-021.mp3) 都是 AI 合成。试听按顺序播放中国步兵、装甲兵、潜艇、驱逐舰及飞行员的接令和战斗通话，再切换到美国和俄罗斯。样例使用游戏内同一套无线电滤波与收发噪声。

## 直接运行

玩家直接打开仓库中的 `play.html`。常规构建只需要 `npm ci` 和 `npm run build`。所有录音已经放在 `net/` 目录，运行时只解码当前玩家所属阵营。游戏不会向外传输语音或文字。

## 调整台词

- `cast.json` 的 `sides` 顺序与阵营一致。`units` 和 `roles` 按单位编号配对。九个前线岗位依次覆盖步兵、装甲车组、侦察与潜艇、战斗飞行员、水面舰艇、工程与补给、支援航空、救援与通信、火力支援。指挥员使用第十个音色。部分相近单位共用岗位声线。
- `phrases.json` 保存各语言的台词。`takes` 是逐单位录制的中文台词。`distress` 为中英文岗位单独设置受击、重伤、紧急转移和还击台词。其他语言在四类紧急场景中也使用岗位对应的音色。同语种阵营可以在 `render-radio.py` 的 `variants` 中单独设置常用说法。
- `reading` 和 `phonetic` 配合近似发音。乌尔都语借用印地语发音，希伯来语与波斯语借用土耳其语，斯瓦希里语借用意大利语，南非荷兰语借用荷兰语。口音与读音仍需母语者校听。
- `voices.json` 由脚本生成。各阵营依次存放 10 段通用播报或海军技能通话、每单位 3 段专用接令、每前线岗位 15 段短应答。每个切点以秒为单位，记录起点和时长。中文含 055 型驱逐舰，共 259 段。其余各 256 段。

## 本地重新生成

本次制作使用 Python 3.13 和官方预设声线。模型和缓存放在仓库之外。请在使用各模型前查看来源页面及对应的使用条款。

1. 将 [Kokoro 中文 ONNX 包](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_1.tar.bz2) 解压到 `../models/kokoro-int8-multi-lang-v1_1/`，应能直接看到 `model.int8.onnx` 和 `voices.bin`。原始模型见 [Kokoro 1.1 中文](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh)。
2. 将 [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) 的 `onnx/`、`voice_styles/`、`config.json` 和许可证放在 `../models/supertonic-3/`。
3. 从仓库根目录运行以下命令。首次生成需要为全部阵营建立缓存。

```sh
python -m pip install numpy scipy imageio-ffmpeg sherpa-onnx==2.0.4 supertonic==1.3.1
python audio/render-radio.py ../models ../radio-cache --jobs 4
npm run build
npm run test:voices
npm run test:radio
```

已有完整缓存时，可在生成命令末尾追加 `--only cn us` 等阵营代号。若替换模型或更改后处理，使用新的缓存目录并完整重建。每次修改录音都要同时更新切点表和离线页面。

`test:voices` 检查音频时长、响度、截幅、岗位映射、真实浏览器播放、混编轮换与静音字幕。`test:radio` 在战斗中检查遇袭、重伤、移动、还击和通话间隔。自动测试无法判断语气是否自然。
