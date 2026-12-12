# Nano Banana 3 批量拆件模板 · Batch Split Template

`nb3-live2d-studio` 面对未分层全身立绘时的批量起步方案。仅在获准上传和付费处理后使用；已有分层或局部精修优先复用原图。四轮调用约得到 22 个可配准的候选部件，按动作需要补齐，不以 47 件为配额。

2026-12-12 实测：17 张 AI 娘全身立绘（1152×2048 到 2144×3840，14 个角色），17 张全部跑完，每张 20–22 个部件，叠回原图的色差（角色范围内每通道平均，0–255）为 3.9–9.8，8 路并发约 30 分钟。

完整规则（四轮分工、裁切、自动配准、长鬓发处理、输出对照表、已知问题）见 [nb3-batch-split-template.md](../../.agents/skills/nb3-live2d-studio/references/nb3-batch-split-template.md)。

## 怎么用

```bash
python -m venv .venv
.venv/Scripts/python -m pip install -r scripts/nb3-batch-split/requirements.txt   # macOS/Linux: .venv/bin/python
export GEMINI_API_KEY=...        # PowerShell: $env:GEMINI_API_KEY="..."；不要提交到仓库
.venv/Scripts/python scripts/nb3-batch-split/batch_split.py <图片或文件夹> out/split --workers 8
```

- 传文件夹会递归处理里面所有 png/jpg/webp。`--only 名字1,名字2` 只跑指定的图，`--exclude 关键词` 跳过文件名里带这个词的图（比如 `turnaround` 跳过三视图）。
- 每轮结果缓存在 `out/split/<图名>/raw/<轮>/`。仅在源图、提示词和裁切规则未变时复用缓存；改图、改提示或同名来源请使用新输出目录。
- 模型名默认 `gemini-nano-banana-3`，可用环境变量 `NB3_MODEL` 改。
- 提示词在 `prompts/p1_body.txt` … `p4_eyes.txt`。拒绝生成时检查请求与素材授权，或改用现有分层。

## 四轮分工

| 轮 | 输入 | 拆出来的层 |
|---|---|---|
| P1 全身 | 整张图 | 背景 · 后发（含尾巴、翅膀、背后的披风）· 身体 · 双臂和手持物 · 整个头 · 头饰 |
| P2 五官 | 按 P1 头部层裁正方形 | 脸底 · 眉毛 · 眼睛 · 鼻嘴 |
| P3 头发 | 同 P2 | 前发（含呆毛）· 两侧鬓发 |
| P4 眼睛 | 按 P2 眼睛层裁正方形 | 眼白 · 虹膜（完整圆，不带高光）· 高光 · 上睫毛 · 下睫毛 |

P1 → P2、P3 同时跑 → P4；不同的图之间完全并行。

## 两个必须做的后处理

1. **自动配准**：模型经常把某一层整体放大、挪位（实测 17 张里有 3 张的头部层被放大 2–3 倍），按它裁就会裁到身体上。脚本每轮都用 SIFT 特征点把每一层拉回原位，记录写进 `manifest.json`。
2. **长鬓发补全**：垂到胸前的鬓发、麻花辫会被头部裁切截断。脚本用 P1 头部层里框外的那一截，接到两侧鬓发层下面。

## 输出

```
out/split/<图名>/
  parts/        00_background … 15_headwear（_R = 角色右 = 画面左）
  reference/    没细拆的整个头、两只眼
  compare.jpg   左原图，右边所有部件叠回去
  contact.jpg   全部部件垫洋红底的总览
  manifest.json 裁切框、部件外接框、配准记录、叠回色差
```

交给 `rigkit` 前先看 `compare.jpg` 的发缝、睫线、唇缘与衣纹，确认叠回保真。必要时按[分层指南](../../.agents/skills/nb3-live2d-studio/references/nb3-part-decomposition.md)补齐耳前、口型、手臂或衣料。拆分不扩大原图许可。

## English

Batch option for authorized flat artwork; keep existing layers when available. Batch-split the master sheet or finished full-body character art into ~22 registered, full-canvas Live2D starter parts with four Nano Banana 3 calls per image (body → face ∥ hair → eyes). Every layer is snapped back with SIFT because the model often returns parts zoomed or shifted; long side locks are continued from the body pass. Set `GEMINI_API_KEY`, install `requirements.txt`, run `python scripts/nb3-batch-split/batch_split.py <image-or-folder> out/split`. Rules and the part-ID mapping: [nb3-batch-split-template.md](../../.agents/skills/nb3-live2d-studio/references/nb3-batch-split-template.md).
