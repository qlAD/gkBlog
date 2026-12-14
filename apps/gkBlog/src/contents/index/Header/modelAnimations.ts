export type JointName =
  | "head"
  | "rightArm"
  | "leftArm"
  | "rightLeg"
  | "leftLeg";

export type ClipName =
  | "idle"
  | "lookAround"
  | "wave"
  | "jog"
  | "jump"
  | "dance"
  | "stretch";

export type PerformanceClipName = Exclude<ClipName, "idle">;

export interface JointRotation {
  x: number;
  y: number;
  z: number;
}

export interface RootTransform {
  y?: number;
  scaleY?: number;
}

export interface Pose {
  joints?: Partial<Record<JointName, Partial<JointRotation>>>;
  root?: RootTransform;
}

export type EasingName =
  | "linear"
  | "easeInOutCubic"
  | "easeOutCubic"
  | "easeInCubic"
  | "easeOutBack"
  | "easeOutElastic";

export interface Keyframe {
  time: number;
  pose: Pose;
  easing?: EasingName;
}

export interface Clip {
  name: ClipName;
  duration: number;
  loop: boolean;
  restAfter: number;
  keys: Keyframe[];
}

export interface SampledPose {
  joints: Record<JointName, JointRotation>;
  root: { y: number; scaleY: number };
}

export interface AnimationState {
  clip: ClipName;
  time: number;
}

export interface CameraPreset {
  position: [number, number, number];
  lookAt: [number, number, number];
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export const easings: Record<EasingName, (t: number) => number> = {
  linear: (t) => clamp01(t),
  easeInOutCubic: (t) => {
    const c = clamp01(t);
    return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
  },
  easeOutCubic: (t) => 1 - (1 - clamp01(t)) ** 3,
  easeInCubic: (t) => {
    const c = clamp01(t);
    return c * c * c;
  },
  easeOutBack: (t) => {
    const c = clamp01(t);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * (c - 1) ** 3 + c1 * (c - 1) ** 2;
  },
  easeOutElastic: (t) => {
    const c = clamp01(t);
    if (c === 0 || c === 1) return c;
    return 2 ** (-10 * c) * Math.sin((c * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
};

const JOG_ARM = 0.7;
const JOG_LEG = 0.75;

function buildJogKeys(): Keyframe[] {
  const keys: Keyframe[] = [{ time: 0, pose: {} }];
  for (let i = 0; i < 4; i += 1) {
    const t = i * 0.8;
    keys.push({
      time: t + 0.2,
      pose: {
        joints: {
          rightLeg: { x: -JOG_LEG },
          leftLeg: { x: JOG_LEG },
          rightArm: { x: JOG_ARM },
          leftArm: { x: -JOG_ARM },
        },
        root: { y: 0.06 },
      },
    });
    keys.push({ time: t + 0.4, pose: { root: { y: 0 } } });
    keys.push({
      time: t + 0.6,
      pose: {
        joints: {
          rightLeg: { x: JOG_LEG },
          leftLeg: { x: -JOG_LEG },
          rightArm: { x: -JOG_ARM },
          leftArm: { x: JOG_ARM },
        },
        root: { y: 0.06 },
      },
    });
    keys.push({ time: t + 0.8, pose: { root: { y: 0 } } });
  }
  return keys;
}

function buildDanceKeys(): Keyframe[] {
  const keys: Keyframe[] = [{ time: 0, pose: {} }];
  for (let i = 0; i < 4; i += 1) {
    const t = i * 0.9;
    const rightUp = i % 2 === 0;
    keys.push({
      time: t + 0.45,
      pose: {
        joints: {
          rightArm: rightUp ? { z: 2.4, x: -0.15 } : { z: 0.3 },
          leftArm: rightUp ? { z: -0.3 } : { z: -2.4, x: -0.15 },
          head: { z: rightUp ? 0.25 : -0.25 },
          rightLeg: { x: rightUp ? -0.35 : 0.1 },
          leftLeg: { x: rightUp ? 0.1 : -0.35 },
        },
        root: { y: 0.08 },
      },
    });
    keys.push({ time: t + 0.9, pose: { root: { y: 0 } } });
  }
  return keys;
}

export const clips: Record<ClipName, Clip> = {
  idle: {
    name: "idle",
    duration: 4,
    loop: true,
    restAfter: 0,
    keys: [
      { time: 0, pose: {} },
      {
        time: 2,
        pose: {
          joints: {
            head: { x: 0.04 },
            rightArm: { z: 0.07 },
            leftArm: { z: -0.07 },
          },
          root: { scaleY: 1.015 },
        },
        easing: "easeInOutCubic",
      },
      { time: 4, pose: {}, easing: "easeInOutCubic" },
    ],
  },
  lookAround: {
    name: "lookAround",
    duration: 3.2,
    loop: false,
    restAfter: 0.6,
    keys: [
      { time: 0, pose: {} },
      {
        time: 0.9,
        pose: { joints: { head: { y: -0.55, z: 0.08 } } },
        easing: "easeOutBack",
      },
      {
        time: 1.4,
        pose: { joints: { head: { y: -0.55, z: 0.08 } } },
        easing: "linear",
      },
      {
        time: 2.3,
        pose: { joints: { head: { y: 0.55, z: -0.08 } } },
        easing: "easeInOutCubic",
      },
      {
        time: 2.8,
        pose: { joints: { head: { y: 0.55, z: -0.08 } } },
        easing: "linear",
      },
      { time: 3.2, pose: {}, easing: "easeInOutCubic" },
    ],
  },
  wave: {
    name: "wave",
    duration: 2.4,
    loop: false,
    restAfter: 0.5,
    keys: [
      { time: 0, pose: {} },
      {
        time: 0.45,
        pose: {
          joints: {
            rightArm: { z: 2.35, x: -0.15 },
            leftArm: { z: -0.05 },
            head: { z: 0.15 },
          },
        },
        easing: "easeOutBack",
      },
      {
        time: 0.9,
        pose: {
          joints: { rightArm: { z: 2.65, x: -0.25 }, head: { z: 0.18 } },
        },
        easing: "easeInOutCubic",
      },
      {
        time: 1.3,
        pose: { joints: { rightArm: { z: 2.15, x: -0.1 }, head: { z: 0.14 } } },
        easing: "easeInOutCubic",
      },
      {
        time: 1.7,
        pose: {
          joints: { rightArm: { z: 2.65, x: -0.25 }, head: { z: 0.18 } },
        },
        easing: "easeInOutCubic",
      },
      {
        time: 2.0,
        pose: {
          joints: {
            rightArm: { z: 2.35, x: -0.15 },
            leftArm: { z: -0.05 },
            head: { z: 0.15 },
          },
        },
        easing: "easeInOutCubic",
      },
      { time: 2.4, pose: {}, easing: "easeInOutCubic" },
    ],
  },
  jog: {
    name: "jog",
    duration: 3.2,
    loop: false,
    restAfter: 0.5,
    keys: buildJogKeys(),
  },
  jump: {
    name: "jump",
    duration: 1.7,
    loop: false,
    restAfter: 0.6,
    keys: [
      { time: 0, pose: {} },
      {
        time: 0.35,
        pose: {
          joints: {
            rightArm: { x: 0.4, z: 0.1 },
            leftArm: { x: 0.4, z: -0.1 },
            rightLeg: { x: 0.2 },
            leftLeg: { x: 0.2 },
          },
          root: { y: -0.16, scaleY: 0.88 },
        },
        easing: "easeInOutCubic",
      },
      {
        time: 0.8,
        pose: {
          joints: {
            rightArm: { z: 2.6 },
            leftArm: { z: -2.6 },
            head: { x: -0.1 },
          },
          root: { y: 0.45, scaleY: 1.06 },
        },
        easing: "easeOutCubic",
      },
      {
        time: 1.05,
        pose: {
          joints: {
            rightArm: { z: 0.9 },
            leftArm: { z: -0.9 },
          },
          root: { y: -0.1, scaleY: 0.9 },
        },
        easing: "easeOutCubic",
      },
      {
        time: 1.7,
        pose: { root: { y: 0, scaleY: 1 } },
        easing: "easeOutElastic",
      },
    ],
  },
  dance: {
    name: "dance",
    duration: 3.6,
    loop: false,
    restAfter: 0.5,
    keys: buildDanceKeys(),
  },
  stretch: {
    name: "stretch",
    duration: 2.8,
    loop: false,
    restAfter: 0.5,
    keys: [
      { time: 0, pose: {} },
      {
        time: 1.2,
        pose: {
          joints: {
            rightArm: { z: 2.7 },
            leftArm: { z: -2.7 },
            head: { x: -0.3 },
          },
          root: { scaleY: 1.06 },
        },
        easing: "easeInOutCubic",
      },
      {
        time: 1.8,
        pose: {
          joints: {
            rightArm: { z: 2.7 },
            leftArm: { z: -2.7 },
            head: { x: -0.3 },
          },
          root: { scaleY: 1.06 },
        },
        easing: "linear",
      },
      { time: 2.8, pose: {}, easing: "easeInOutCubic" },
    ],
  },
};

export const cameraPresets: Record<ClipName, CameraPreset> = {
  idle: { position: [0, 0, 4.9], lookAt: [0, 0, 0] },
  lookAround: { position: [0, 0.05, 4.85], lookAt: [0, 0.03, 0] },
  wave: { position: [0.35, 0.1, 5.3], lookAt: [0.05, 0.08, 0] },
  jog: { position: [0, 0.05, 5.0], lookAt: [0, 0.03, 0] },
  jump: { position: [0, -0.1, 6.25], lookAt: [0, 0.22, 0] },
  dance: { position: [0.55, 0.1, 5.4], lookAt: [0, 0.05, 0] },
  stretch: { position: [0, 0.15, 5.3], lookAt: [0, 0.12, 0] },
};

const jointNames: JointName[] = [
  "head",
  "rightArm",
  "leftArm",
  "rightLeg",
  "leftLeg",
];

function normalizePose(pose: Pose): SampledPose {
  const joints = {} as Record<JointName, JointRotation>;
  jointNames.forEach((name) => {
    const rotation = pose.joints?.[name];
    joints[name] = {
      x: rotation?.x ?? 0,
      y: rotation?.y ?? 0,
      z: rotation?.z ?? 0,
    };
  });
  return {
    joints,
    root: {
      y: pose.root?.y ?? 0,
      scaleY: pose.root?.scaleY ?? 1,
    },
  };
}

function interpolatePoses(from: Pose, to: Pose, t: number): SampledPose {
  const a = normalizePose(from);
  const b = normalizePose(to);
  const joints = {} as Record<JointName, JointRotation>;
  jointNames.forEach((name) => {
    joints[name] = {
      x: a.joints[name].x + (b.joints[name].x - a.joints[name].x) * t,
      y: a.joints[name].y + (b.joints[name].y - a.joints[name].y) * t,
      z: a.joints[name].z + (b.joints[name].z - a.joints[name].z) * t,
    };
  });
  return {
    joints,
    root: {
      y: a.root.y + (b.root.y - a.root.y) * t,
      scaleY: a.root.scaleY + (b.root.scaleY - a.root.scaleY) * t,
    },
  };
}

export function samplePose(clip: Clip, time: number): SampledPose {
  let t = time;
  if (clip.loop) {
    t = ((t % clip.duration) + clip.duration) % clip.duration;
  }
  const { keys } = clip;
  if (keys.length === 0) return normalizePose({});
  if (t <= keys[0].time) return normalizePose(keys[0].pose);
  const last = keys[keys.length - 1];
  if (t >= last.time) return normalizePose(last.pose);
  for (let i = 0; i < keys.length - 1; i += 1) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.time && t <= b.time) {
      const span = b.time - a.time;
      const raw = span > 0 ? (t - a.time) / span : 1;
      const eased = easings[b.easing ?? "easeInOutCubic"](raw);
      return interpolatePoses(a.pose, b.pose, eased);
    }
  }
  return normalizePose(last.pose);
}

const performanceClips: PerformanceClipName[] = [
  "lookAround",
  "wave",
  "jog",
  "jump",
  "dance",
  "stretch",
];

export function createClipScheduler(
  random: () => number = Math.random,
): () => PerformanceClipName {
  let bag: PerformanceClipName[] = [];
  let last: PerformanceClipName | null = null;

  const refill = () => {
    const arr = [...performanceClips];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (last && arr[0] === last) {
      const swapIdx = 1 + Math.floor(random() * (arr.length - 1));
      [arr[0], arr[swapIdx]] = [arr[swapIdx], arr[0]];
    }
    bag = arr;
  };

  return () => {
    if (bag.length === 0) refill();
    const nextClip = bag.shift() as PerformanceClipName;
    last = nextClip;
    return nextClip;
  };
}
