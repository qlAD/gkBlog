# 主页 3D 模型动态化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让主页 3D 方块小人按 Minecraft 宣传片风格自动表演一组带预备/停顿/回弹的动作，并配合轻量镜头运镜。

**Architecture:** 纯数据与采样逻辑放在 `modelAnimations.ts`（姿势/关键帧/缓动/调度器/镜头预设），`AnimatedModel.tsx` 在 `useFrame` 中按时间线直接驱动模型关节节点，`CameraRig.tsx` 读取共享的动画状态 ref 做阻尼运镜，`HeaderImage.tsx` 负责组装。

**Tech Stack:** Next.js 15 Pages Router, React 19, @react-three/fiber v9, @react-three/drei v10, three 0.176, TypeScript 5.8。

**Spec:** `docs/superpowers/specs/2026-12-14-homepage-3d-model-animation-design.md`

## Global Constraints

- 不修改 `apps/gkBlog/public/assets/images/model.glb`，不使用 `AnimationMixer`。
- 不增加任何新依赖、不加音频。
- 保留悬停 1.5 秒出现"预留彩蛋位"按钮的逻辑、Canvas 淡入逻辑、页面布局与 `pointerEvents: "none"` 设置。
- 帧循环中不得调用 `setState`，只直接修改 Three.js 对象属性。
- 仓库没有测试框架且约束禁止新增依赖；每个任务的验证方式为 `pnpm --filter gkblog lint:types` + 必要时启动 dev server 人工/浏览器确认。

## Review Focus

- 浏览器标签页切回后 `delta` 突增导致模型关节瞬移或跳到下一个动作 —— `useFrame` 中必须钳制 `delta`（如 `Math.min(delta, 0.05)`）。
- 模型组件因父组件 state（悬停）重渲染时，R3F 重新应用 props 不能重置动画中的 `position/scale/rotation` —— 动画属性写在 `useFrame` 修改的内部节点上，基础 `position/scale` 放在外层 `<group>` 的静态 props 上。
- `useGLTF` 返回的场景被缓存复用，组件重复挂载时初始旋转基准不能是已被动画修改过的值 —— 克隆场景并一次性记录静止旋转。
- 动作切换瞬间（含随机调度不能连续重复同一动作）不得出现旋转跳变。
- 相机运镜幅度不能让模型移出 500×500 Canvas 视野，动作切换时相机位置需平滑阻尼过渡。

---

### Task 1: 动画数据与采样模块

**Files:**
- Create: `apps/gkBlog/src/contents/index/Header/modelAnimations.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  - `type JointName = "head" | "rightArm" | "leftArm" | "rightLeg" | "leftLeg"`
  - `type ClipName = "idle" | "lookAround" | "wave" | "jog" | "jump" | "dance" | "stretch"`
  - `interface JointRotation { x: number; y: number; z: number }`
  - `interface Pose { joints?: Partial<Record<JointName, Partial<JointRotation>>>; root?: { y?: number; scaleY?: number } }`
  - `type EasingName = "linear" | "easeInOutCubic" | "easeOutCubic" | "easeInCubic" | "easeOutBack" | "easeOutElastic"`
  - `interface Keyframe { time: number; pose: Pose; easing?: EasingName }`
  - `interface Clip { name: ClipName; duration: number; loop: boolean; restAfter: number; keys: Keyframe[] }`
  - `interface SampledPose { joints: Record<JointName, JointRotation>; root: { y: number; scaleY: number } }`
  - `interface AnimationState { clip: ClipName; time: number }`
  - `interface CameraPreset { position: [number, number, number]; lookAt: [number, number, number] }`
  - `const clips: Record<ClipName, Clip>`
  - `const cameraPresets: Record<ClipName, CameraPreset>`
  - `function samplePose(clip: Clip, time: number): SampledPose`
  - `function createClipScheduler(random?: () => number): () => Exclude<ClipName, "idle">`

- [ ] **Step 1: 创建 `modelAnimations.ts`，导出上述类型与缓动表**

  `easings` 为 `Record<EasingName, (t: number) => number>`，输入需 clamp 到 `[0, 1]`：
  - `linear`: `t`
  - `easeInOutCubic`: `t < 0.5 ? 4t³ : 1 - (-2t + 2)³ / 2`
  - `easeOutCubic`: `1 - (1 - t)³`
  - `easeInCubic`: `t³`
  - `easeOutBack`: `c1 = 1.70158; c3 = c1 + 1; 1 + c3 * (t - 1)³ + c1 * (t - 1)²`
  - `easeOutElastic`: `t === 0 ? 0 : t === 1 ? 1 : 2^(-10t) * sin((t * 10 - 0.75) * (2π / 3)) + 1`

- [ ] **Step 2: 定义 7 个动作片段 `clips`**

  关键帧数值是起始值，后续任务可按观感调参。缺省关节视为 0，根部默认 `{ y: 0, scaleY: 1 }`。绕 x 轴为前后摆，绕 y 轴为转头/扭转，绕 z 轴为侧举/侧倾（若模型朝向相反，实现后目测翻转符号）。
  - `idle`：`duration: 4, loop: true, restAfter: 0`。关键帧 0/2/4s：手臂微张（z ±0.06）、头微点（x ±0.04）、`root.scaleY` 1 → 1.015 → 1，`easeInOutCubic`。
  - `lookAround`：`duration: 3.2, loop: false, restAfter: 0.6`。头 y 依次 0 → -0.55（0.9s，保持到 1.4s）→ +0.55（2.3s，保持到 2.8s）→ 0（3.2s）；头部 z 微倾 0.08 配合。
  - `wave`：`duration: 2.4, loop: false, restAfter: 0.5`。0–0.45s 右臂 side raise（z 约 ±2.35，`easeOutBack`）并头侧倾 0.15；0.45–1.9s 右臂 z 在 ±2.15/±2.65 间摆动 3 次（`easeInOutCubic`）；1.9–2.4s 收回。
  - `jog`：`duration: 3.2, loop: false, restAfter: 0.5`。4 个 0.8s 周期：左右腿 x 交替 ±0.75，手臂 x 反向 ±0.7，`root.y` 每周期两次轻弹 0.06，0.8s 处回到 0；末尾回到中性姿势。
  - `jump`：`duration: 1.7, loop: false, restAfter: 0.6`。0–0.35s 下蹲：`root.y -0.18, scaleY 0.86`，臂后摆；0.35–0.8s 腾空：`root.y +0.55, scaleY 1.1`，双臂上举（z ±2.6，`easeOutCubic`）；0.8–1.05s 落地：`root.y -0.1, scaleY 0.9`（`easeOutCubic`）；1.05–1.7s `easeOutElastic` 回弹到中性。
  - `dance`：`duration: 3.6, loop: false, restAfter: 0.5`。4 拍（每拍 0.9s）：左右臂交替上举（z 约 ±2.4 / ±0.3），头 z 交替 ±0.25，左右腿交替微抬（x ∓0.35），`root.y` 每拍弹 0.08；末帧回到中性。
  - `stretch`：`duration: 2.8, loop: false, restAfter: 0.5`。0–1.2s 双臂上举（z ±2.7，`easeInOutCubic`）、头后仰（x -0.3）、`scaleY 1.06`，保持到 1.8s；1.8–2.8s 回落中性。

- [ ] **Step 3: 实现 `samplePose(clip, time)`**

  - 若 `clip.loop`，`time = ((time % clip.duration) + clip.duration) % clip.duration`；否则 clamp 到 `[0, clip.duration]`。
  - 找到 `time` 所在的关键帧区间 `[prev, next]`；单关键帧或首帧之前取首帧，末帧之后取末帧。
  - 区间内 `t = (time - prev.time) / (next.time - prev.time)`，用 `next.easing ?? "easeInOutCubic"`；对每个关节的 x/y/z 和 `root.y`/`root.scaleY` 线性插值（缺省值 0 / 0 / 1）。
  - 返回完整 `SampledPose`。

- [ ] **Step 4: 实现 `createClipScheduler(random = Math.random)`**

  维护一个洗牌袋（Fisher–Yates，使用传入 `random`）遍历 6 个非 idle 动作；取到与上一次相同的动作时重新洗牌或移到末尾，保证连续两次不重复；返回 `next()` 每次弹出一个 `ClipName`。

- [ ] **Step 5: 定义 `cameraPresets`**

  基线相机位置 `[0, 0, 4]`，注视点 `[0, 0, 0]`。各动作预设为克制幅度（±0.2~0.6 单位）：
  - `idle`: `{ position: [0, 0, 4], lookAt: [0, 0, 0] }`
  - `lookAround`: `{ position: [0, 0.05, 3.85], lookAt: [0, 0.05, 0] }`
  - `wave`: `{ position: [0.35, 0.1, 3.6], lookAt: [0.05, 0.1, 0] }`
  - `jog`: `{ position: [0, 0.05, 3.8], lookAt: [0, 0.05, 0] }`
  - `jump`: `{ position: [0, -0.2, 4.15], lookAt: [0, 0.2, 0] }`
  - `dance`: `{ position: [0.6, 0.1, 3.7], lookAt: [0, 0, 0] }`
  - `stretch`: `{ position: [0, 0.15, 3.9], lookAt: [0, 0.15, 0] }`

- [ ] **Step 6: 类型检查**

  Run: `pnpm --filter gkblog lint:types`
  Expected: 无错误。

- [ ] **Step 7: Commit**

  ```bash
  git add apps/gkBlog/src/contents/index/Header/modelAnimations.ts
  git commit -m "feat(home): add keyframe pose data and sampler for 3D model"
  ```

---

### Task 2: 模型动画驱动组件与接入

**Files:**
- Create: `apps/gkBlog/src/contents/index/Header/AnimatedModel.tsx`
- Modify: `apps/gkBlog/src/contents/index/Header/HeaderImage.tsx`

**Interfaces:**
- Consumes: Task 1 的 `clips`, `samplePose`, `createClipScheduler`, `AnimationState`, `JointName`, `ClipName`
- Produces:
  - `interface AnimatedModelProps { onHover: () => void; onHoverEnd: () => void; animStateRef: MutableRefObject<AnimationState> }`
  - `default function AnimatedModel(props: AnimatedModelProps): JSX.Element`

- [ ] **Step 1: 创建 `AnimatedModel.tsx`，绑定关节节点**

  - `const { scene } = useGLTF("/assets/images/model.glb")`；`const model = useMemo(() => scene.clone(true), [scene])`。
  - 节点映射表：`{ head: "Head", rightArm: "RightArm", leftArm: "LeftArm", rightLeg: "RightLeg", leftLeg: "LeftLeg" }`，用 `model.getObjectByName(name)` 查找；找不到时跳过该关节（不抛错）。
  - 首次渲染时记录每个关节的静止旋转 `{ x: rotation.x, y: rotation.y, z: rotation.z }` 到 ref。
  - 渲染结构：`<group position={[0, -1.65, 0]} scale={1.6}><primitive object={model} onPointerOver={onHover} onPointerOut={onHoverEnd} /></group>`（动画只改 `model` 及其关节，不碰外层 group 的静态 props）。

- [ ] **Step 2: 在 `useFrame` 中实现时间线与自动串场**

  - `const delta = Math.min(rawDelta, 0.05)`，累加本地 `elapsedRef` 和 `stateRef = { clip, time }`。
  - 初始动作 `"idle"`；创建一次 `createClipScheduler()`。
  - 推进逻辑：
    - 当前为 `idle` 且 `time > 2.2 + schedulerDelay`（每次进入 idle 时随机 0–1.2s 的停留）→ 切换到 `scheduler()` 返回的下一动作，`time` 归零，重置停留时长。
    - 当前为表演动作且 `time > clip.duration + clip.restAfter` → 切换回 `"idle"`，`time` 归零，随机新的 idle 停留时长。
  - 将 `{ clip, time }` 写入 `animStateRef.current`。
  - `samplePose(clip, time)` 后应用到每个关节：`rotation.set(rest.x + pose.x, rest.y + pose.y, rest.z + pose.z)`；根部：`model.position.y = pose.root.y`，`model.scale.set(1 / Math.sqrt(scaleY), scaleY, 1 / Math.sqrt(scaleY))`。
  - 底层自转：`elapsed` 3 秒内角速度从约 `0.9 rad/s` 用 `easeOutCubic` 衰减到 `0.12 rad/s`，累加 `model.rotation.y += speed * delta`（复刻原"开场快转后缓转"观感）。

- [ ] **Step 3: 修改 `HeaderImage.tsx` 接入新组件**

  - 删除 `RotatingModel` 组件、`lerp`、`useGLTF`/`OrbitControls` import、以及未再使用的 `rotationSpeed` 等 state；移除 `<OrbitControls />`（与 CameraRig 冲突）。
  - 在 `HeaderImage` 中 `const animStateRef = useRef<AnimationState>({ clip: "idle", time: 0 })`。
  - Canvas 中 `<RotatingModel .../>` 替换为 `<AnimatedModel onHover={handleHover} onHoverEnd={handleHoverEnd} animStateRef={animStateRef} />`。
  - 保持 Canvas `camera={{ position: [0, 0, 4], fov: 50 }}`、灯光、`Suspense`、外层样式与彩蛋按钮逻辑不变。

- [ ] **Step 4: 类型检查**

  Run: `pnpm --filter gkblog lint:types`
  Expected: 无错误、无未使用变量报错。

- [ ] **Step 5: 运行时初检**

  Run: `pnpm --filter gkblog dev`（后台启动），访问首页确认页面无控制台报错、模型可见且开始轮换动作（可先用浏览器截图/观察数个时间点确认动作在变化）。
  Expected: 模型正常渲染，动作按 idle → 表演动作循环切换，无穿模飞出画面。

- [ ] **Step 6: Commit**

  ```bash
  git add apps/gkBlog/src/contents/index/Header/AnimatedModel.tsx apps/gkBlog/src/contents/index/Header/HeaderImage.tsx
  git commit -m "feat(home): animate 3D model with sequenced keyframe clips"
  ```

---

### Task 3: 镜头运镜组件

**Files:**
- Create: `apps/gkBlog/src/contents/index/Header/CameraRig.tsx`
- Modify: `apps/gkBlog/src/contents/index/Header/HeaderImage.tsx`

**Interfaces:**
- Consumes: Task 1 的 `cameraPresets`, `AnimationState`；Task 2 的 `animStateRef`
- Produces:
  - `interface CameraRigProps { animStateRef: MutableRefObject<AnimationState> }`
  - `default function CameraRig(props: CameraRigProps): null`

- [ ] **Step 1: 创建 `CameraRig.tsx`**

  - 用 `const { camera } = useThree()`；用 ref 保存当前平滑后的位置与注视点向量（初始 `[0,0,4]` / `[0,0,0]`）。
  - `useFrame((state, rawDelta) => { ... })`：
    - `delta = Math.min(rawDelta, 0.05)`；读取 `animStateRef.current.clip` 对应的 `cameraPresets[clip]`。
    - 待机呼吸偏移：在目标位置上叠加 `Math.sin(state.clock.elapsedTime * 0.8) * 0.04` 到 x、`* 0.03` 到 y。
    - 用 `THREE.MathUtils.damp`（lambda ≈ 2.5）分别平滑位置三轴与注视点三轴，再 `camera.position.copy(...)` 和 `camera.lookAt(...)`。

- [ ] **Step 2: 在 `HeaderImage.tsx` 中挂载 CameraRig**

  - import `CameraRig`，在 `<Canvas>` 的 `Suspense` 内、`AnimatedModel` 之后加入 `<CameraRig animStateRef={animStateRef} />`。

- [ ] **Step 3: 类型检查**

  Run: `pnpm --filter gkblog lint:types`
  Expected: 无错误。

- [ ] **Step 4: 运行时检查**

  启动/复用 dev server 访问首页，确认：镜头随动作平滑推拉/绕转、无跳变，模型始终居中可见，跳到 `wave`/`dance`/`jump` 时构图正常。
  Expected: 运镜平滑、无控制台错误。

- [ ] **Step 5: Commit**

  ```bash
  git add apps/gkBlog/src/contents/index/Header/CameraRig.tsx apps/gkBlog/src/contents/index/Header/HeaderImage.tsx
  git commit -m "feat(home): add subtle camera choreography synced to actions"
  ```

---

### Task 4: 观感调优与最终验证

**Files:**
- Modify（按观感调整）：`apps/gkBlog/src/contents/index/Header/modelAnimations.ts`、`AnimatedModel.tsx`、`CameraRig.tsx`

**Interfaces:**
- Consumes: Task 1–3 全部导出
- Produces: 无新接口

- [ ] **Step 1: 目测调参**

  在浏览器中完整观察至少 2–3 个动作循环，按需微调：
  - 各动作关节角度符号（确认手臂/腿摆动方向自然、不穿模）。
  - 关键帧时间分布与缓动（动作有预备、急停、回弹的节奏感）。
  - 动作间隔 idle 停留时长与随机范围。
  - 相机预设幅度（模型不出画、不贴边）。
  - 自转角速度衰减曲线。

- [ ] **Step 2: 最终验证**

  Run: `pnpm --filter gkblog lint:types` 和 `pnpm --filter gkblog build`
  Expected: 两者均成功，无类型与构建错误；dev 页面无控制台报错，动画流畅。

- [ ] **Step 3: Commit**

  ```bash
  git add apps/gkBlog/src/contents/index/Header/modelAnimations.ts apps/gkBlog/src/contents/index/Header/AnimatedModel.tsx apps/gkBlog/src/contents/index/Header/CameraRig.tsx
  git commit -m "chore(home): tune 3D model action timing and camera framing"
  ```
