# 主页 Minecraft 光影场景与动作重做设计

## 意图与原因

当前主页 3D 模型虽然会动，但动作僵硬（身体直立、仅四肢绕轴摆动、缺少预备与回弹），场景也只有平光、没有阴影和后期处理，不像 Minecraft 电影宣传片的光影包质感。本设计同时重做动作编排与整个 3D 舞台，在现有 500×500 Canvas 内打造一个带夕阳光影的微缩方块场景。

## 目标

- 动作：全身参与（根节点倾斜、扭转、位移、下蹲挤压、腾空），有预备—爆发—回弹—保持的节奏，编排一套连贯表演。
- 光影：暖色方向光投射阴影、冷色环境补光与轮廓光、ACES 色调映射、Bloom 泛光、调色与暗角、接触阴影。
- 场景：微缩悬浮方块草地岛（草方块/泥土/岩石层、一棵方块树、发光方块或花）、暖色黄昏天空渐变、方块云、太阳光晕与 God rays 光束、漂浮光尘。
- 镜头：每个动作有专属运镜时间线（低角度仰拍、侧向环绕、推近等），切换平滑。
- 保持页面布局、彩蛋按钮逻辑与 Canvas 尺寸不变；不新增依赖，不修改 `model.glb`。

## 非目标 / 反面目标

- 不做完整 Minecraft 世界（天空盒、远山、大范围地形），不与首页 UI 争抢视觉。
- 不使用外部图片/HDRI/字体资源，场景几何与天空均由代码生成。
- 不做写实人物动画；保持方块小人的夸张卡通表演风格。

## 约束

- 现有依赖：three 0.176（可用 `three/examples/jsm/postprocessing` 下的 EffectComposer/RenderPass/UnrealBloomPass/ShaderPass/OutputPass）、@react-three/fiber v9、@react-three/drei v10。
- 模型只有一张像素贴图（NEAREST 采样），无骨骼；关节节点为 Head / RightArm / LeftArm / RightLeg / LeftLeg，根节点在脚底，适配 squash & stretch（缩放时脚不离开地面）。
- 角色正面朝向镜头由外层 group 旋转 π 实现；根节点本地 +x 为角色右侧（画面左），本地 -z 朝镜头。
- 帧循环不触发 React 状态更新；`delta` 钳制 0.05。
- 画布目前背景透明叠在页面渐变上；改为场景天空后需用 CSS 径向遮罩柔化 500×500 边缘，与页面融合。

## 方案选择

- **A. 仅光影后期**：保留抽象背景，只加灯光/阴影/Bloom/调色。融合好但缺少光影载体。
- **B. 光影 + 微缩方块场景（已选）**：加悬浮方块草岛、夕阳天空、方块云、光尘与 God rays，500×500 内形成微缩 Minecraft 场景。
- **C. 完整 Minecraft 世界**：最像宣传片但过重、与博客界面冲突大。

## 设计

### 1. 姿势与根节点扩展（`modelAnimations.ts`）

- `Pose.root` 扩展为 `{ x?, y?, z?, rotX?, rotY?, rotZ?, scaleY? }`，插值默认值 0 / scaleY 1。
- `AnimatedModel` 每帧应用：
  - `model.position.set(x, y, z)`（y 用于跳起，x/z 仅小幅移动，保证站在岛上）
  - `model.rotation.set(rotX, rotY, rotZ)`（倾斜、扭转、侧身）
  - `model.scale` 按 `scaleY` 做体积近似保持的 squash & stretch（脚底为原点，下蹲不穿地）
- 采样器支持新增字段插值；新增缓动 `easeInBack`、`easeInOutSine` 以表达蓄力与自然摆动。
- 剪辑（关键帧数值实现时对照预览调优）：
  - `idle`（4s 循环）：重心左右轻移（rotZ ±0.04、x ±0.04）、呼吸 scaleY 1↔1.018、头微动、手臂自然微摆。
  - `lookAround`（约 2.8s）：身体前倾 rotX -0.12，头/上身先后左右张望（rotY ±0.75，上身跟随 ±0.2），带 easeOutBack 回头。
  - `wave`（约 2.4s）：右臂前上方举起挥手（组合 z/x），身体反向侧倾与小幅弹跳，头歪，左臂放松摆动。
  - `run`（约 2.4s，替换原 jog）：明显前倾 rotX ≈ -0.3，2–3 个大步幅跑动周期：大腿高抬、手臂前摆后甩，根节点弹跳与扭身，动态感强。
  - `jump`（约 2.2s）：深蹲蓄力（scaleY 0.8、前倾、双臂后甩）→ 爆发起跳（scaleY 1.12、root.y 约 +0.5、双臂前上摆、腿微收）→ 下落 → 落地缓冲深蹲挤压（scaleY 0.82、手臂张开保持平衡）→ 弹性回正亮相。
  - `dance`（约 3.2s）：根节点左右摇摆与扭胯（rotY ±0.3、rotZ ±0.12）、上下律动、双臂交替向前/向上出拳式摆动、双腿交替踏步。
  - `stretch`（约 2.6s）：双臂前上高举过头（x 轴）、身体后仰、下蹲弹动后放松抖动。
- 节奏：idle 停留缩短到 1.2–2.2s；表演动作之间用 restAfter/中性首尾帧衔接；随机洗牌袋保持不连续重复。

### 2. 镜头运镜时间线

- `cameraPresets` 升级为 `cameraTracks: Record<ClipName, CameraKeyframe[]>`（`{ time, position, lookAt, easing? }`），新增 `sampleCameraTrack(clip, time)`（与姿势相同的分段缓动插值），每个动作可有推拉/环绕/俯仰变化：
  - idle：低角度缓慢呼吸式推近/漂移。
  - lookAround：轻微弧形绕拍。
  - wave：贴近推近并侧移，突出挥手。
  - run：低机位侧向跟拍。
  - jump：仰拍并随起跳上摇、落地下跟。
  - dance：左右环绕摇拍。
  - stretch：拉远并抬高机位。
- `CameraRig` 读取 `animStateRef` 的 clip + time 采样相机目标，继续用 `MathUtils.damp` 平滑位置与注视点（lambda 约 3.5），保证动作切换无跳变。
- 所有机位与过渡需保证模型（含根节点位移/旋转/挥手/跳跃最高点）在 500×500 画布内且留有边距。

### 3. 微缩方块场景与灯光（新增 `MinecraftScene.tsx`）

- 所有几何为代码生成的方块，使用 `MeshStandardMaterial` 与低饱和/暖夕阳配色；布局用固定种子伪随机保证稳定：
  - 悬浮岛：顶层约 7×7 草方块（中心留给角色站立），下层逐层收缩的泥土与岩石方块，底部呈倒锥形；每个方块加微小色差/高度变化。
  - 岛边一棵小方块树（树干 + 2–3 层叶块），几簇小花/草，一个发光方块（暖黄色 emissive，用于 Bloom 亮点）。
  - 天空：Canvas 内用渐变背景（顶部深紫蓝 → 地平线暖橙粉），配太阳圆盘+径向光晕 billboard；3–5 组方块云缓慢水平漂移（useFrame 更新，形成视差）。
  - God rays：从太阳方向发散的半透明加色锥/面片，低透明度缓慢变化。
  - 光尘：drei `Sparkles` 或自实现 Points，暖金色微粒漂浮。
- 灯光（Canvas `shadows` 开启）：
  - 暖金色方向主光（约 #ffd2a0，intensity ~2.5，castShadow，1024/2048 阴影贴图，正交阴影相机收紧至场景范围）。
  - 冷紫色半球光/环境光（天空 #9c8cff / 地面 #3a2a5e）作为补光，贴合博客紫蓝主题。
  - 冷蓝色背侧轮廓光（约 #6ea8ff，intensity ~1.5），勾出角色边缘。
  - 发光方块处一盏小暖色点光。
- 模型材质处理：遍历克隆场景设 `castShadow/receiveShadow = true`，保持像素贴图 NEAREST 采样；可微调 roughness/envMapIntensity 让受光更有体积感；岛面接收投影并叠加 drei `ContactShadows` 软化脚底接触。

### 4. 后期处理（新增 `PostEffects.tsx`）

- 使用 three 自带示例模块搭建 `EffectComposer`（无新依赖）：
  - `RenderPass` 渲染场景。
  - `UnrealBloomPass`（低阈值高半径、strength 约 0.3–0.5）让太阳、光晕、发光方块和光尘泛光。
  - 自定义 `ShaderPass` 调色：提高饱和度、轻微对比度与暖高光/冷暗部色彩分级、暗角（vignette）。暗角不遮挡主体。
  - `OutputPass` 完成 ACES 色调映射与 sRGB 输出（渲染器设置 `ACESFilmicToneMapping`）。
- `useFrame(..., 1)` 接管 R3F 默认渲染调用 `composer.render()`；监听尺寸变化 `setSize` 并更新像素比；卸载时 dispose。
- Canvas 容器加 CSS 径向 `mask-image` 柔化边缘；外发光装饰与页面原有渐变保留。

### 5. 涉及文件

- 修改：`apps/gkBlog/src/contents/index/Header/modelAnimations.ts`（根节点字段、动作重写、相机轨道、采样器）
- 修改：`AnimatedModel.tsx`（应用根变换、阴影/材质设置）
- 修改：`CameraRig.tsx`（采样相机轨道）
- 修改：`HeaderImage.tsx`（组装场景、灯光、后期、遮罩样式）
- 新增：`MinecraftScene.tsx`、`PostEffects.tsx`
- 测试：更新 `modelAnimations.test.mjs`（新字段/缓动/相机轨道/首尾中性连续性）、`framing.test.mjs`（基于相机轨道与过渡逐帧投影检查）

## 验证

- `node --test` 全部通过；`pnpm --filter gkblog lint:types`、`pnpm --filter gkblog build` 通过。
- 浏览器/无头截图检查：场景构图、受光与阴影、Bloom 不过曝、遮罩边缘自然；动作序列（逐帧拼图）观感连贯不穿模、不跳出画布；镜头过渡平滑；无明显掉帧。

## 留给实现者的细节

- 具体方块配色、岛屿尺寸形状、树/花位置与数量。
- 灯光颜色/强度、Bloom 与调色的具体参数。
- 各动作关键帧角度/时间与相机轨道具体位置，以实际渲染预览为准微调。
- 角色材质微调的最终数值。

## 最终实现调整（对照初版设计）

- 取消方形/圆角画布边框、椭圆遮罩与场景天空背景：Canvas 保持透明，直接叠在页面原有网格背景上，场景元素自然"悬浮"融入页面，不再有可见分割线。
- 未采用 EffectComposer/UnrealBloomPass 后期管线（与透明画布 alpha 合成冲突会产生矩形底）：泛光改由场景内自发光、加色光晕精灵与 CSS `drop-shadow` 柔光实现；调色改由 Canvas CSS `filter: saturate/contrast` 实现。
- 日夜模式：通过 `useTheme` 读取 `resolvedTheme`，切换天空省略后的主/补光色温、材质发光、云朵、太阳/月亮光晕、粒子和 CSS 滤镜参数；页面仍是透明叠加，无背景矩形。
- 模型不采用 squash & stretch：所有动作的 `root.scaleY` 固定为 1，避免方块模型被"拉扯"；下蹲改用关节前倾与小幅根节点下沉/回弹表达。
- 缩小平面上为 5×5 方块草地（仅保留少量背面泥土），相机距离拉近到 z≈5.7–7.2，使角色保持足够视觉占比，同时岛屿与云朵在全部运镜及转场中都不触及画布边界（新增投影边界测试覆盖）。
- 加入一只漂浮的方块小精灵（类似 Allay）与彩色纸屑，强化官方动画短片的欢快氛围。
