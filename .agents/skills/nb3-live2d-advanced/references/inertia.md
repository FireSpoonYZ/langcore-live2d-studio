# 惯性：谁带动谁，哪里该停

**先写受力关系，不先填弹簧值。** 每件记「父级｜固定区｜自由段｜静态垂向｜碰撞面｜释放条件」。动作意图由人、手势或主姿势给出。先剥离物理看接触和轮廓；站姿查支撑脚与骨盆，半身查领口、颈肩和胸廓。再逐组恢复，最后接回真实输入。

| 对象 | 观察点 | 常见误诊 |
|---|---|---|
| 刘海、鬓发、后发 | 发根贴头壳，中段先收，末段可短暂保留上一方向；分束看弯曲传递与投影 | 末节参数还在动，实际末端却被父级反向位移抵消；先核对叠加后的画面 |
| 金属、链坠、流苏 | 基座随父级、硬坠绕铰点、软穗可弯。量相对挂点的方向与投影长度；两端固定的链另看垂度 | 把金属当高频抖动、硬坠拉长，或把整体平移当摆动 |
| 披风、袖口、裙褶 | 肩肘或腰先动，外沿与内衬露出不同。捏住时固定抓点，放手时延续速度、允许回摆 | 只靠横向缩放；换装或打断时把后台累积的极值一帧弹出 |

## 先看解算，再看画面

仓库根运行 `node .agents/skills/nb3-live2d-advanced/scripts/check-inertia.mjs`，输出 JSON。它调用本仓库的 `evaluateAgentKeyframes` 和 `Live2DPhysicsEngine.update`，不是 Cubism Physics3 文件解析器，也不加载角色贴图。它固定一套诊断配置（见输出），不替代实际用户配置。

- 分别驱动头 X 和身体 X，正反方向各做 2 秒慢扫、1/3 秒急停、同幅立即折返、小幅 0.6 秒单程往返。每条独立预热 4 秒；**换向不清速度**，末态观察 4 秒。30 / 60 Hz 使用同一条秒时间轴。
- 关呼吸、自动眨眼和灯效后，物理内部仍有随时间变化的风，某些轴还有非零平衡点。`reset()` 也不重置内部计时。故每条另建同相位实例，始终保持终点姿势。两者同时推进，每步复制输出，不存复用缓冲区的引用。
- `peakAfterStop` 是从最终抵达起相对同期静置对照的最大绝对差；`peakSec` 是该峰值相对抵达的时间；`finalHalfSec` 是末半秒最大残差。仍未收稳就延长观察。各通道单位是参数值，不是屏幕像素。
- `maxRateGap` 比较公共时刻的原始输出；两档各自统计 `atOrBeyondRange`（达到或超过参数声明范围的样本数，不等于实际削顶帧数）。两档样本数不可直接比较；检查持续时间、是否成平台、渲染端是否再裁切。内部摆链限制和参数声明范围不是同一件事。

### 把物理结果送到角色画面

按[脸部检查](face.md)启动独立本地测试页。开发者控制台执行下例，替换成已启用的包 ID 和实际部件名：

```js
const { inspectInertia } = await import('/.agents/skills/nb3-live2d-advanced/scripts/inspect-pack.mjs');
const motion = await inspectInertia('替换为本地包ID', 'hair_side_R', { kind: 'reverse', start: -30 });
const dialog = document.createElement('dialog');
motion.sheet.style.cssText = 'max-width:85vw;height:auto';
dialog.append(motion.sheet);
document.body.append(dialog);
dialog.onclose = () => dialog.remove();
dialog.showModal(); // 右键保存；Esc 关闭
console.table(motion.times.map((seconds, i) => {
  const x = row => motion.rows[5 * row + i].points.bottom[0];
  return { seconds, dx30: x(1) - x(2), dx60: x(3) - x(4), rateGapX: x(1) - x(3) };
}));
```

列是**最后抵达**后 0、0.1、0.3、0.6、1 秒；行依次是主姿势直送、30 Hz 运动、30 Hz 同期静置、60 Hz 运动、60 Hz 同期静置。开关物理看第一行与运动行，分离微风看运动与同频静置；这是五个采样时刻，不是全程峰值。可换 `kind: 'stop'`、`'slow'` 或 `'gentle'`（微动记得把 `start` 改小，例如 8），试身体时用 `axis: 'ParamBodyAngleX', start: -8`。裁切不全就增大 `span`，对照时固定它。

`top/middle/bottom` 是原矩形竖中线上、中、下三处最近的网格顶点，单位为绑定画布像素，**不是识别出的挂点和发梢**。看实际画面核实固定区、留白和遮挡；横向部件应改选沿材质方向的点。渲染器中按实时时钟漂动的道具不是确定性采样对象。

用 [trace](../scripts/check-inertia.mjs) 的 `frames[i].input` 和 `output` 在同包同镜头对照：一侧仅主姿势、另一侧加这份解算结果，**不要送进正在运行的物理再算一次**。取经渲染的根、中、末材质点或独立标注像素。相同姿势开关物理后测屏幕差；也可逆父变换到局部。轮廓仅说明形状，遮住时不假装跟踪到同一顶点。目标是根不滑、自由端可读、动作最后能安静，不是固定要弹几帧。

慢扫就错先修姿态和锚点；急停才错查步长、输入突变、输出映射；折返才错查残余速度和饱和。降低强度后必须复测日常微动，避免为了消除触边把角色调僵。最后单做点头、侧倾、真实手势松开、掉帧恢复和组合动作；本脚本的水平测试不覆盖这些项目。
