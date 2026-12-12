# 脸部体积与表情：先找哪一步变成了纸片

## 直接看当前包的 25 格

在仓库根执行 `npm run dev -- --host 127.0.0.1`，打开 Vite 输出的**本地开发地址**。只在独立测试页的开发者控制台运行下例；将 ID 换成当前开发服务器已启用的本地角色（不是目录名清单；检查 `pack.json` 的 `disabled` 和 `registry.ts` 的环境开关）。脚本使用独立画布和此仓库的 `parseRigManifest`、`Live2DWebGLRenderer`，不改直播参数、不依赖全局测试接口，不适用于生产站或远程包。

```js
const { inspectPack } = await import('/.agents/skills/nb3-live2d-advanced/scripts/inspect-pack.mjs');
const take = await inspectPack('替换为本地包ID');
const panel = document.createElement('dialog');
take.sheet.style.cssText = 'max-width:85vw;height:auto';
panel.append(take.sheet);
document.body.append(panel);
panel.onclose = () => panel.remove();
panel.showModal(); // 右键保存；Esc 关闭
console.table(take.inactive);
console.table(take.rows.slice(21).map(({ pose, mouthChangedPixels }) => ({ ...pose, mouthChangedPixels })));
console.table(take.rows.slice(0, 15).map(({ pose, points, noseDelta, lipDelta }) => ({
  ...pose, noseX: noseDelta?.[0], noseY: noseDelta?.[1], lipY: lipDelta?.[1], mouthToBase: points.face_base && points.mouth_closed
    ? points.face_base[1] - points.mouth_closed[1] : null
})));
```

[检查脚本](../scripts/inspect-pack.mjs)只载入包自身及其渲染配置。使用默认参数、固定取景，不经过实时面捕、物理、已穿戴社区配饰或舞台控制。可传第二参数 `{ yaw: 20, pitch: 16, span: 300, hide: ['hair_bangs'] }`，幅度不超过 30°，取实际存在的部件名；`span` 是方形取景边长（绑定坐标），缺省由眼距与画布估算。前后对照锁定同一 span 并检查构图。无此环境时可手动复现：

- 前三排：横转 −全幅、−半幅、正面、+半幅、+全幅，依次抬头、平视、低头。另录左右慢扫、四角往返及遮挡交界的停留，不把静帧拼接成动画。
- 第四排：闭合不变，双侧笑眼 0 / 0.35 / 0.8，再左、右单眼独立闭合。观察睫线、下睑、虹膜漏光和另一眼。若依赖 `eye_*_closed` 覆盖层，先查其可见性与 `eyeLayerOpacity.ts`，不能直接删掉让眼睛变空；有无覆盖层都查半闭时的双线和穿帮。
- 第五排：`ParamMouthOpenY=.52`，依次基础、仅 Funnel、仅 Pucker、嘴角向下、嘴角向上。看角点、内口宽高、上牙与舌面是否有前后关系。再连续试「嗯，明白了」的闭唇与浅开。无录音只称形态测试。

`rows` 前 15 格保存固定网格点在渲染后的坐标：两眼白、鼻和闭口层取最靠近原矩形中心的顶点，脸底取原矩形下边中点附近的顶点。**它们可能落在透明留边或被遮挡，不是实际五官边缘**。`noseDelta` 与 `lipDelta` 表示实测点减去两眼白与脸底三点的仿射预测（[x, y]，画布像素）。缺层、隐藏、锚点退化或左右反转时不算对应偏差，记 null；网格拓扑、透明边或锚点改变后重新标定，不跨包比较绝对数值。单眼、面具、非人角色换成其可见的固定标志。

## 文件都在，为什么眨眼或张嘴时笔画消失？

先看 `inactive`：解析后没有常用前缀为 `missing`，有图层但全部不可见或不透明度为零是 `inactive`。这是排查线索，特殊画法不按件数判失败。`mouthChangedPixels` 比较末排后四格与首格，统计 `mouthCenter` 周围 80×60 像素内任一 RGB 通道差大于 2 的像素数。取景越界不统计；先目视确认锚点和裁切。零变化先排查没画出来；有变化也可能是消失、漂移或遮挡，不代表形状好。

- `rigkit.registerPart` 的 `includeInSanity: false` 只从静态叠回图排除候选层。**不能用 `visible: false` 代替**：渲染器会跳过整层，参数再大也没用。闭眼覆盖层的初始零透明度可能被解析器校正，但隐藏标志不会；嘴层的不透明度还会与动态权重相乘。
- 如果角色包默认闭眼时睫线消失、同开度五个口型没有区别，先在副本只恢复相关层的可见性和正常基准不透明度，再复拍。检查中性不重影、半眨不双线、口腔不露齿；有用后改源配方，保留用户手动隐藏的意图。不要全包强行开层。
- 当前 `prepareFrameKinematics` 把张口的闭口层切到口腔组（开度 0.10–0.16），再按 Funnel 和 Pucker 的较大值在 0.36–0.50 之间过渡到 `mouth_pout*`。缺这层可能使「乌」消失。慢扫这两个交界；实际需求是连续可读，不是凑齐 ID。

## 从结果定位

1. **正面先对齐。** 原画、分层叠回、运行时静息三张等尺排开，只做一次统一配准。比较未参与配准的眼尾、发缝、唇缝、阴影与下颌。第一处就丢笔，先保原像素和采样密度；不要用加网格或高光去掩盖。
2. **隔离平移。** 锁眼球、眉口和滚转，固定两眼窝与颏点做三点仿射对齐，看未参与配准的鼻尖、唇中和两颊相对平面预测的轨迹。用中性脸宽归一化。另看鼻唇、唇颏间隔和轮廓。若只有头发在转、多个留出点都像印在纸上，查脸内曲面。偏差不是深度真值，鼻子单独滑走也会产生大数，不能以偏差大为优。
3. **先修曲面。** 以双耳或颞侧为转轴参考。眼窝回收，眉弓和颧颊支撑，鼻唇颏不同步平移；远颊转入轮廓，近侧耳前展开。低头下半脸收转，抬头露出颏底，颈影接住下颌。查 `webglRenderer.ts` 的 `prepareFrameKinematics`、`FACE_BASE` 的 FFD 与 `chinLock`、各部件的 `applyHeadTransformInPlace`；眼白和睫线不能重复缩短，斜角不能把整枚眼球切成平行四边形。不要用拉长脖子替代抬头。
4. **再查前后。** 暂隐前发、帽子和遮挡件，看耳根、脸缘、下颌；再恢复它们。额发投影要裁在皮肤，硬饰物应逐段被遮住，不用整片淡出。已画在底图上的鼻影/眼线先清掉。缺少隐藏面就是缺图。只改某个包先改源图、锚点及已有配置；确需通用引擎改动时另验不同头身比、左右不对称和缺部件包。
5. **复合复测。** 同一斜角下走半眨→闭眼转笑→复开及说话，恢复次动后在遮挡最差处急停反向。不能用只挑好看的小角度演示代替承诺范围。

## 直送能合眼，面捕呢？

在仓库根运行 `node .agents/skills/nb3-live2d-advanced/scripts/check-tracking.mjs`。它和仓库的镜像测试一样，替换检测器输出，再进入实际 `WebcamFaceTracker.step()`；使用默认 Studio 配置、约 30 Hz 合成步长、镜像开关和两档闭合峰值。没有摄像头采集、设备识别或 VTS 结果。

- 对比前 13 个样本，索引 3–5 是连续闭合请求。查 `scores` 和 **过滤后的** `output`，再把对应值送到图层看闭合。峰值 0.85 是压力样本，不等于此工程一定漏光。再看单眼、半眯、丢失、重获；镜像先查哪一侧被映射，不按画面左右猜。
- `seal` 在下颌不为零时给出闭唇信号，`pucker` 单送撅嘴。当前网页开度由 `jawOpen` 派生，不独立读取 `mouthClose`，撅嘴也会影响嘴角。实际通道是 `ParamMouthPucker`、`ParamMouthFunnel`、`ParamMouthForm`，不能直接粘贴其他引擎的 `ParamJawOpen` 或 `ParamMouthPuckerWiden`。
- 直送合格才查静息、双眼各自端点和噪声、同帧重复采样、滤波、表情抢写与重获。若改映射，用有效标定保护真正闭合，不把半眯吸到零。物理开启时另验单眨：当前 `physics.ts` 用双眼平均开度激励共享眼部次动，不能用纯滑杆通过证明另一眼不会受影响。
