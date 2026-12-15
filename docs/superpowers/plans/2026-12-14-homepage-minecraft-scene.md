# 主页 Minecraft 光影场景与动作重做 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 重做主页 3D 小人动作编排与镜头，并在 500×500 Canvas 内构建带 Minecraft 光影包质感的微缩方块场景与后期处理。

**Architecture:** `modelAnimations.ts` 扩展根节点变换并重写动作剪辑、新增每动作相机轨道采样；`AnimatedModel` 应用根变换与阴影材质；`CameraRig` 采样相机轨道并阻尼跟随；新增 `MinecraftScene.tsx` 生成方块岛/天空/云/光束/光尘/灯光；新增 `PostEffects.tsx` 用 three 自带后期模块实现 Bloom + 调色 + 暗角；`HeaderImage.tsx` 组装并加 Canvas 遮罩样式。

**Tech Stack:** Next.js 15 Pages Router, React 19, @react-three/fiber v9, @react-three/drei v10, three 0.176（含 examples/jsm/postprocessing）, TypeScript 5.8。

**Spec:** `docs/superpowers/specs/2026-12-14-homepage-minecraft-scene-design.md`

## Global Constraints

- 不新增依赖，不修改 `model.glb`。
- 保留悬停彩蛋按钮、Canvas 淡入、页面布局与 `pointerEvents: "none"`。
- `useFrame` 不触发 React 状态更新；`delta` 钳制 `Math.min(rawDelta, 0.05)`。
- 保持角色正面朝向（外层 group `rotation={[0, Math.PI, 0]}`），不恢复自转。
- 角色脚底在模型根节点原点：下蹲用 scaleY，不用负 root.y 穿地；跳起用正 root.y。
- 所有测试用 `node --test apps/gkBlog/src/contents/index/Header/*.test.mjs`；类型检查 `pnpm --filter gkblog lint:types`；构建 `pnpm --filter gkblog build`。

## Review Focus

- 新相机轨道与阻尼过渡下（含 run/jump 的大幅度根节点位移/旋转/跳跃），模型任一时刻都不得超出 500×500 画布。
- `PostEffects` 的 EffectComposer 渲染尺寸/像素比在窗口缩放后正确更新，卸载时 dispose，且不导致 R3F 双重渲染。
- 阴影贴图相机范围与主光方向匹配，角色与岛面投影可见且无明显阴影 acne/偏移；Bloom 不把亮部糊成一片。
- 所有动作首尾回到中性姿势与对应相机轨道首帧，片间接待 idle 无跳变。
- 场景元素（云、光尘、神光）动画不依赖随机 setState，性能开销可控（500×500 画布）。

---

### Task 1: 动画数据层重做（根节点字段、缓动、动作、相机轨道）

**Files:**
- Modify: `apps/gkBlog/src/contents/index/Header/modelAnimations.ts`
- Test: `apps/gkBlog/src/contents/index/Header/modelAnimations.test.mjs`

**Interfaces:**
- `RootTransform` 扩展：`{ x?: number; y?: number; z?: number; rotX?: number; rotY?: number; rotZ?: number; scaleY?: number }`
- `SampledPose.root` 返回完整：`{ x, y, z, rotX, rotY, rotZ, scaleY }`
- `EasingName` 新增 `"easeInBack" | "easeInOutSine"` 及对应 `easings`
- 新增 `interface CameraKeyframe { time: number; position: [number, number, number]; lookAt: [number, number, number]; easing?: EasingName }`
- 新增 `const cameraTracks: Record<ClipName, CameraKeyframe[]>`
- 新增 `function sampleCameraTrack(clipName: ClipName, time: number): { position: [number, number, number]; lookAt: [number, number, number] }`
- `clips` 动作名保持 `idle | lookAround | wave | jog | jump | dance | stretch`（`jog` 语义改为前倾冲刺跑），调度器列表不变

- [ ] **Step 1: 更新测试（RED）**：在 `modelAnimations.test.mjs` 增加断言：所有 clip 首尾 `samplePose` 回到中性（idle 除外，idle 为呼吸循环；或断言 idle 首尾一致）、首尾 root 与 joints 中性；`sampleCameraTrack` 在每个动作时间范围内返回有限数值且首帧等于轨道首关键帧；新增缓动边界(0→0、1→1)与 easeInBack 下冲 `<0` 的特性；`cameraTracks` 覆盖全部 7 个动作且时间排序在 `[0, clip.duration]` 内。
- [ ] **Step 2: 运行测试确认 RED**：`node --test apps/gkBlog/src/contents/index/Header/modelAnimations.test.mjs`（失败于缺少 `cameraTracks`/`sampleCameraTrack`/新缓动）。
- [ ] **Step 3: 实现**：扩展 `RootTransform` 与 `normalizePose`/`interpolatePoses` 支持新字段；新增两种缓动；按 spec 重写 7 个动作关键帧（`jog` 改为前倾大步跑，`jump` 增加蓄力/腾空/落地缓冲/亮相，`dance` 加扭胯摇摆，其余加身体倾斜与回弹）；定义 `cameraTracks`（每动作一条含 2–4 个关键帧的运镜轨道）；实现 `sampleCameraTrack`（按 clip 时间分段缓动插值，钳制首尾）。
- [ ] **Step 4: 运行测试确认 GREEN**：`node --test .../modelAnimations.test.mjs` 全部通过。
- [ ] **Step 5: 类型检查**：`pnpm --filter gkblog lint:types` 通过。
- [ ] **Step 6: Commit**：`feat(home): rewrite 3D model action clips and camera tracks`

---

### Task 2: 应用根变换与相机轨道驱动，更新投影测试

**Files:**
- Modify: `apps/gkBlog/src/contents/index/Header/AnimatedModel.tsx`
- Modify: `apps/gkBlog/src/contents/index/Header/CameraRig.tsx`
- Modify: `apps/gkBlog/src/contents/index/Header/framing.test.mjs`
- Test: `framing.test.mjs`

**Interfaces:**
- `CameraRig` 改为消费 `sampleCameraTrack(animStateRef.current.clip, animStateRef.current.time)`，阻尼 lambda 3.5，保留待机呼吸偏移（小幅）。
- `AnimatedModel` 每帧应用：`model.position.set(x, y, z)`、`model.rotation.set(rotX, rotY, rotZ)`、按 scaleY 缩放（x/z = 1/sqrt(scaleY)）。
- `AnimatedModel` 遍历克隆场景 mesh：`castShadow = true; receiveShadow = true`；材质保持贴图 NEAREST，可微调 roughness。
- 删除 `cameraPresets` 用法（由 `cameraTracks` 取代）。

- [ ] **Step 1: 更新 `framing.test.mjs`（RED）**：按新的 `sampleCameraTrack` 与 `AnimatedModel` 根变换（位置+旋转+缩放，含外层 group π 朝向）计算所有 clip 每 0.1s、8 个自转角度的投影边界，检查 `|ndc| <= 0.95`；并检查相机从任一其他动作轨道起点阻尼过渡（连续公式 `1-exp(-3.5t)`）时仍在范围内。运行确认旧实现/新轨道下失败（若新轨道已满足则视为通过，但需确认测试确实执行了新字段）。
- [ ] **Step 2: 实现 `AnimatedModel` 根变换**：替换现有 `model.position.y = ...` 为完整 position/rotation/scale 应用；加 mesh 阴影遍历（useMemo 里一次设置）。
- [ ] **Step 3: 实现 `CameraRig` 轨道采样**：每帧从 `animStateRef` 取 clip/time 调 `sampleCameraTrack`，叠加轻微呼吸偏移，用 `THREE.MathUtils.damp` 平滑位置与 lookAt，`camera.position.copy` + `camera.lookAt`。
- [ ] **Step 4: 跑测试与类型检查**：按观感/边界结果调整 `cameraTracks` 距离或姿态幅度至 `framing.test.mjs` 全绿；`lint:types` 通过。
- [ ] **Step 5: Commit**：`feat(home): drive full-body root motion and per-clip camera tracks`

---

### Task 3: 微缩方块场景与灯光

**Files:**
- Create: `apps/gkBlog/src/contents/index/Header/MinecraftScene.tsx`
- Modify: `apps/gkBlog/src/contents/index/Header/HeaderImage.tsx`

**Interfaces:**
- `default function MinecraftScene(): JSX.Element`（无 props，内部读取 `useFrame` 驱动云/光尘/神光微动）
- `HeaderImage.tsx`：Canvas 加 `shadows`、`gl={{ antialias: true }}`，移除旧的三盏简灯，在 `Suspense` 内挂载 `MinecraftScene`（含所有灯光），保留 `AnimatedModel`/`CameraRig`；Canvas 外层容器添加径向 CSS mask 样式与 `overflow-hidden`。

- [ ] **Step 1: 创建 `MinecraftScene.tsx`**
  - 场景背景：用 canvas 生成竖向渐变贴图（顶部深紫蓝 → 地平线暖橙粉）设为 `scene.background`（`useThree` + useEffect，卸载 dispose）。
  - 悬浮岛：固定种子 PRNG 生成 7×7 顶层草方块（绿色系轻微色差）、下层 5×5 泥土、3×3 岩石、1 块底部石，顶面 y = -1.65（角色脚底）；材质 `MeshStandardMaterial` roughness 0.9。使用 merged geometry 或少量 instancedMesh 控制 draw call（≤ 100 方块可接受，InstancedMesh 优先）。
  - 方块树（岛边棕干 + 2–3 层绿色叶块）、2–3 朵小花/草、1 个暖黄 emissive 发光方块（配合 Bloom）。
  - 天空元素：太阳圆盘 + 径向光晕 billboard（additive）、3–5 组方块云（半透明白/暖粉，useFrame 缓慢水平漂移循环）、God rays（从太阳方向斜射的半透明加色平面/锥，低 opacity 缓慢呼吸）、光尘（自实现 Points 或 drei Sparkles，暖金色加色）。
  - 灯光：暖金方向主光 castShadow（shadow-mapSize 1024/2048，正交 shadow camera 覆盖岛与角色，bias 调适）、紫色 HemisphereLight、冷蓝背侧轮廓光、发光方块旁点光。Canvas shadows 开启。
- [ ] **Step 2: 在 `HeaderImage.tsx` 接入**：移除旧 ambientLight/spotLight/pointLight，挂载 `MinecraftScene`；添加 Canvas 径向遮罩样式。
- [ ] **Step 3: 类型检查 + 构建**：`lint:types` 与 `pnpm --filter gkblog build` 通过。
- [ ] **Step 4: 浏览器预览**：启动服务截图确认岛、树、云、太阳、阴影正常且遮罩边缘自然；调灯光/材质避免过暗或死黑。
- [ ] **Step 5: Commit**：`feat(home): add miniature voxel island scene with dramatic lighting`

---

### Task 4: 后期处理（Bloom + 调色 + 暗角）

**Files:**
- Create: `apps/gkBlog/src/contents/index/Header/PostEffects.tsx`
- Modify: `apps/gkBlog/src/contents/index/Header/HeaderImage.tsx`

**Interfaces:**
- `default function PostEffects(): null`
- 使用 `three/examples/jsm/postprocessing/{EffectComposer,RenderPass,UnrealBloomPass,ShaderPass,OutputPass}.js` + `three/examples/jsm/postprocessing/OutputPass.js`。

- [ ] **Step 1: 实现 `PostEffects.tsx`**
  - `const { gl, scene, camera, size } = useThree()`；useMemo/useEffect 创建 composer、RenderPass、UnrealBloomPass（strength/radius/threshold 初值 0.4/0.6/0.8）、自定义 ShaderPass（饱和度 1.15、对比 1.05、暖高光/冷暗部、暗角 0.22）、OutputPass；渲染器设置 `gl.toneMapping = THREE.ACESFilmicToneMapping`、`gl.toneMappingExposure ≈ 1.05`。
  - 尺寸变化时 `composer.setSize(size.width, size.height)`、`composer.setPixelRatio(gl.getPixelRatio())`；卸载 `composer.dispose()`。
  - `useFrame(() => { composer.render(); }, 1)` 接管渲染。
- [ ] **Step 2: 挂载到 `HeaderImage.tsx` 的 Canvas 内**。
- [ ] **Step 3: 类型检查 + 构建**：`lint:types`、`pnpm --filter gkblog build` 通过（确认 three/examples/jsm 导入/转译正常）。
- [ ] **Step 4: 浏览器预览**：确认 Bloom 只影响太阳/发光方块/光尘高光、不过曝；暗角不压暗主体；色彩温暖有层次。
- [ ] **Step 5: Commit**：`feat(home): add bloom and cinematic color grading post-processing`

---

### Task 5: 动作与光影观感调优 + 最终验证

**Files:**
- Modify（按观感）：`modelAnimations.ts`、`MinecraftScene.tsx`、`PostEffects.tsx`、`CameraRig.tsx`、`AnimatedModel.tsx`

**Interfaces:**
- 无新接口

- [ ] **Step 1: 逐帧检查动作**：用浏览器按时间间隔截取 16+ 帧拼图检查每个动作的预备/爆发/缓冲/亮相与穿模；调整关键帧、缓动、相机轨道与呼吸频率，确保像宣传片节奏。
- [ ] **Step 2: 调光影**：调整灯光色温/强度/阴影软硬、Bloom 强度、调色参数、天空/云/光尘密度，保证主体清晰、氛围到位且不过曝。
- [ ] **Step 3: 回归**：`node --test .../*.test.mjs`、`lint:types`、`build` 全绿；确认浏览器无新增控制台错误。
- [ ] **Step 4: Commit**：`chore(home): tune voxel scene lighting and action choreography`
