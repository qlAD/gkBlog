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
  x?: number;
  y?: number;
  z?: number;
  rotX?: number;
  rotY?: number;
  rotZ?: number;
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
  | "easeOutElastic"
  | "easeInBack"
  | "easeInOutSine";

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
  root: {
    x: number;
    y: number;
    z: number;
    rotX: number;
    rotY: number;
    rotZ: number;
    scaleY: number;
  };
}

export interface AnimationState {
  clip: ClipName;
  time: number;
}

export interface CameraPreset {
  position: [number, number, number];
  lookAt: [number, number, number];
}

export interface CameraKeyframe {
  time: number;
  position: [number, number, number];
  lookAt: [number, number, number];
  easing?: EasingName;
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
  easeInBack: (t) => {
    const c = clamp01(t);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return c3 * c * c * c - c1 * c * c;
  },
  easeInOutSine: (t) => -(Math.cos(Math.PI * clamp01(t)) - 1) / 2,
};

function buildRunKeys(): Keyframe[] {
  const keys: Keyframe[] = [{ time: 0, pose: {} }];
  const start = 0.28;
  const stride = 0.36;
  for (let i = 0; i < 4; i += 1) {
    const t = start + i * stride;
    const forward = i % 2 === 0;
    keys.push({
      time: t,
      pose: {
        joints: forward
          ? {
              rightLeg: { x: 0.85, z: 0.05 },
              leftLeg: { x: -0.65 },
              rightArm: { x: -0.85, z: 0.12 },
              leftArm: { x: 0.9, z: -0.12 },
              head: { x: 0.2 },
            }
          : {
              leftLeg: { x: 0.85, z: -0.05 },
              rightLeg: { x: -0.65 },
              leftArm: { x: -0.85, z: -0.12 },
              rightArm: { x: 0.9, z: 0.12 },
              head: { x: 0.2 },
            },
        root: {
          rotX: -0.3,
          rotY: forward ? 0.1 : -0.1,
          y: 0.09,
          scaleY: 1,
        },
      },
      easing: i === 0 ? "easeOutCubic" : "easeInOutCubic",
    });
    keys.push({
      time: t + stride / 2,
      pose: {
        joints: {
          rightLeg: { x: 0.1 },
          leftLeg: { x: 0.1 },
          rightArm: { x: forward ? 0.05 : -0.05 },
          leftArm: { x: forward ? -0.05 : 0.05 },
          head: { x: 0.18 },
        },
        root: { rotX: -0.28, y: 0.02, scaleY: 1 },
      },
      easing: "easeInOutCubic",
    });
  }
  keys.push({
    time: 2.0,
    pose: {
      joints: {
        rightLeg: { x: 0.2 },
        leftLeg: { x: -0.15 },
        rightArm: { x: 0.15 },
        leftArm: { x: -0.1 },
      },
      root: { rotX: -0.08, y: 0, scaleY: 1 },
    },
    easing: "easeOutCubic",
  });
  keys.push({ time: 2.4, pose: {}, easing: "easeInOutCubic" });
  return keys;
}

function buildDanceKeys(): Keyframe[] {
  const beatPose = (right: boolean): Pose => ({
    joints: right
      ? {
          rightArm: { z: 2.35, x: 0.55 },
          leftArm: { z: -0.85, x: 0.65 },
          rightLeg: { x: 0.42, z: 0.12 },
          leftLeg: { x: -0.2 },
          head: { z: 0.18, y: 0.22 },
        }
      : {
          leftArm: { z: -2.35, x: 0.55 },
          rightArm: { z: 0.85, x: 0.65 },
          leftLeg: { x: 0.42, z: -0.12 },
          rightLeg: { x: -0.2 },
          head: { z: -0.18, y: -0.22 },
        },
    root: {
      x: right ? 0.15 : -0.15,
      y: 0.05,
      rotY: right ? 0.34 : -0.34,
      rotZ: right ? 0.17 : -0.17,
      scaleY: 1,
    },
  });
  const settlePose = (right: boolean): Pose => ({
    joints: right
      ? {
          rightArm: { z: 2.15, x: 0.5 },
          leftArm: { z: -0.7, x: 0.55 },
          head: { z: 0.12, y: 0.16 },
        }
      : {
          leftArm: { z: -2.15, x: 0.5 },
          rightArm: { z: 0.7, x: 0.55 },
          head: { z: -0.12, y: -0.16 },
        },
    root: {
      x: right ? 0.1 : -0.1,
      y: 0,
      rotY: right ? 0.28 : -0.28,
      rotZ: right ? 0.12 : -0.12,
      scaleY: 1,
    },
  });
  return [
    { time: 0, pose: {} },
    {
      time: 0.22,
      pose: { root: { y: -0.03, rotZ: 0.04 } },
      easing: "easeInOutCubic",
    },
    { time: 0.55, pose: beatPose(true), easing: "easeOutBack" },
    { time: 0.95, pose: settlePose(true), easing: "easeInOutCubic" },
    { time: 1.35, pose: beatPose(false), easing: "easeOutBack" },
    { time: 1.75, pose: settlePose(false), easing: "easeInOutCubic" },
    { time: 2.15, pose: beatPose(true), easing: "easeOutBack" },
    { time: 2.55, pose: settlePose(true), easing: "easeInOutCubic" },
    {
      time: 2.85,
      pose: {
        joints: {
          rightArm: { z: 2.4, x: 0.4 },
          leftArm: { z: -2.4, x: 0.4 },
          head: { x: -0.1 },
        },
        root: { rotY: 0.5, y: 0.05, scaleY: 1 },
      },
      easing: "easeOutBack",
    },
    { time: 3.2, pose: {}, easing: "easeInOutCubic" },
  ];
}

export const clips: Record<ClipName, Clip> = {
  idle: {
    name: "idle",
    duration: 4.8,
    loop: true,
    restAfter: 0,
    keys: [
      { time: 0, pose: {} },
      {
        time: 1.2,
        pose: {
          joints: {
            head: { x: 0.04, y: -0.14, z: 0.04 },
            rightArm: { z: 0.14, x: 0.06 },
            leftArm: { z: -0.1, x: -0.04 },
          },
          root: { x: 0.07, rotZ: 0.07, scaleY: 1 },
        },
        easing: "easeInOutSine",
      },
      {
        time: 2.4,
        pose: { root: { y: 0.02 } },
        easing: "easeInOutSine",
      },
      {
        time: 3.6,
        pose: {
          joints: {
            head: { x: -0.03, y: 0.16, z: -0.04 },
            rightArm: { z: 0.06, x: 0.1 },
            leftArm: { z: -0.15, x: -0.08 },
          },
          root: { x: -0.07, rotZ: -0.07, scaleY: 1 },
        },
        easing: "easeInOutSine",
      },
      { time: 4.8, pose: {}, easing: "easeInOutSine" },
    ],
  },
  lookAround: {
    name: "lookAround",
    duration: 2.8,
    loop: false,
    restAfter: 0.45,
    keys: [
      { time: 0, pose: {} },
      {
        time: 0.45,
        pose: {
          joints: {
            head: { y: 0.55, z: 0.06 },
            rightArm: { x: 0.25 },
            leftArm: { x: -0.1 },
          },
          root: { rotX: -0.12, rotY: 0.12, x: 0.03 },
        },
        easing: "easeOutBack",
      },
      {
        time: 1.15,
        pose: {
          joints: {
            head: { y: 0.85, z: 0.05 },
            rightArm: { x: 0.3 },
            leftArm: { x: -0.1 },
          },
          root: { rotX: -0.14, rotY: 0.25, x: 0.04 },
        },
        easing: "easeInOutCubic",
      },
      {
        time: 1.65,
        pose: {
          joints: {
            head: { y: -0.85, z: -0.05 },
            rightArm: { x: -0.1 },
            leftArm: { x: 0.3 },
          },
          root: { rotX: -0.12, rotY: -0.22, x: -0.03 },
        },
        easing: "easeInOutCubic",
      },
      {
        time: 2.05,
        pose: {
          joints: {
            head: { y: -0.85, z: -0.05 },
            rightArm: { x: -0.1 },
            leftArm: { x: 0.3 },
          },
          root: { rotX: -0.12, rotY: -0.25, x: -0.03 },
        },
        easing: "linear",
      },
      { time: 2.8, pose: {}, easing: "easeInOutCubic" },
    ],
  },
  wave: {
    name: "wave",
    duration: 2.4,
    loop: false,
    restAfter: 0.45,
    keys: [
      { time: 0, pose: {} },
      {
        time: 0.35,
        pose: {
          joints: {
            rightArm: { x: 0.25, z: 0.15 },
            head: { z: 0.05 },
          },
          root: { rotZ: 0.05, rotX: -0.05 },
        },
        easing: "easeInOutCubic",
      },
      {
        time: 0.7,
        pose: {
          joints: {
            rightArm: { z: 2.5, x: 0.45 },
            leftArm: { z: -0.18, x: -0.1 },
            head: { z: -0.14, y: 0.1 },
          },
          root: { rotZ: -0.12, rotX: -0.06, x: 0.06, scaleY: 1 },
        },
        easing: "easeOutBack",
      },
      {
        time: 1.05,
        pose: {
          joints: {
            rightArm: { z: 2.85, x: 0.4 },
            leftArm: { z: -0.18, x: -0.1 },
            head: { z: -0.16, y: 0.1 },
          },
          root: { rotZ: -0.14, rotX: -0.06, x: 0.07, scaleY: 1 },
        },
        easing: "easeInOutSine",
      },
      {
        time: 1.35,
        pose: {
          joints: {
            rightArm: { z: 2.35, x: 0.5 },
            leftArm: { z: -0.18, x: -0.1 },
            head: { z: -0.11, y: 0.1 },
          },
          root: { rotZ: -0.1, rotX: -0.06, x: 0.05, scaleY: 1 },
        },
        easing: "easeInOutSine",
      },
      {
        time: 1.65,
        pose: {
          joints: {
            rightArm: { z: 2.85, x: 0.4 },
            leftArm: { z: -0.18, x: -0.1 },
            head: { z: -0.16, y: 0.1 },
          },
          root: { rotZ: -0.14, rotX: -0.06, x: 0.07, scaleY: 1 },
        },
        easing: "easeInOutSine",
      },
      {
        time: 1.95,
        pose: {
          joints: {
            rightArm: { z: 2.5, x: 0.45 },
            leftArm: { z: -0.18, x: -0.1 },
            head: { z: -0.14, y: 0.1 },
          },
          root: { rotZ: -0.12, rotX: -0.06, x: 0.06, scaleY: 1 },
        },
        easing: "easeInOutCubic",
      },
      { time: 2.4, pose: {}, easing: "easeInOutCubic" },
    ],
  },
  jog: {
    name: "jog",
    duration: 2.4,
    loop: false,
    restAfter: 0.45,
    keys: buildRunKeys(),
  },
  jump: {
    name: "jump",
    duration: 2.2,
    loop: false,
    restAfter: 0.55,
    keys: [
      { time: 0, pose: {} },
      {
        time: 0.35,
        pose: {
          joints: {
            rightArm: { x: -0.9, z: 0.15 },
            leftArm: { x: -0.9, z: -0.15 },
            rightLeg: { x: 0.25 },
            leftLeg: { x: 0.25 },
            head: { x: 0.15 },
          },
          root: { y: -0.12, rotX: -0.15, scaleY: 1 },
        },
        easing: "easeInOutCubic",
      },
      {
        time: 0.55,
        pose: {
          joints: {
            rightArm: { x: 1.8 },
            leftArm: { x: 1.8 },
            rightLeg: { x: -0.1 },
            leftLeg: { x: -0.1 },
          },
          root: { y: 0.15, scaleY: 1, rotX: -0.05 },
        },
        easing: "easeOutCubic",
      },
      {
        time: 0.85,
        pose: {
          joints: {
            rightArm: { x: 2.4, z: 0.35 },
            leftArm: { x: 2.4, z: -0.35 },
            rightLeg: { x: 0.75 },
            leftLeg: { x: 0.45 },
            head: { x: -0.1 },
          },
          root: { y: 0.55, scaleY: 1, rotX: 0.05 },
        },
        easing: "easeOutCubic",
      },
      {
        time: 1.05,
        pose: {
          joints: {
            rightArm: { z: 1.6, x: 0.3 },
            leftArm: { z: -1.6, x: 0.3 },
            rightLeg: { x: 0.2 },
            leftLeg: { x: -0.1 },
          },
          root: { y: 0.3, scaleY: 1 },
        },
        easing: "easeInCubic",
      },
      {
        time: 1.22,
        pose: {
          joints: {
            rightArm: { z: 1.1, x: 0.1 },
            leftArm: { z: -1.1, x: 0.1 },
            rightLeg: { x: 0.35 },
            leftLeg: { x: 0.35 },
            head: { x: 0.1 },
          },
          root: { y: -0.1, rotX: -0.2, scaleY: 1 },
        },
        easing: "easeOutCubic",
      },
      {
        time: 1.55,
        pose: {
          joints: {
            rightArm: { z: 0.5, x: 0.2 },
            leftArm: { z: -0.9, x: 0.1 },
            rightLeg: { x: 0.1 },
            leftLeg: { x: 0.1 },
            head: { y: 0.15 },
          },
          root: { scaleY: 1, rotX: -0.05 },
        },
        easing: "easeOutBack",
      },
      { time: 2.2, pose: {}, easing: "easeInOutCubic" },
    ],
  },
  dance: {
    name: "dance",
    duration: 3.2,
    loop: false,
    restAfter: 0.5,
    keys: buildDanceKeys(),
  },
  stretch: {
    name: "stretch",
    duration: 2.6,
    loop: false,
    restAfter: 0.45,
    keys: [
      { time: 0, pose: {} },
      {
        time: 0.35,
        pose: {
          joints: {
            rightArm: { x: -0.3, z: 0.1 },
            leftArm: { x: -0.3, z: -0.1 },
          },
          root: { scaleY: 1, rotX: -0.05 },
        },
        easing: "easeInOutCubic",
      },
      {
        time: 1.0,
        pose: {
          joints: {
            rightArm: { x: 2.7, z: 0.55 },
            leftArm: { x: 2.7, z: -0.55 },
            head: { x: 0.25 },
          },
          root: { scaleY: 1, rotX: 0.14 },
        },
        easing: "easeOutBack",
      },
      {
        time: 1.5,
        pose: {
          joints: {
            rightArm: { x: 2.8, z: 0.55 },
            leftArm: { x: 2.8, z: -0.55 },
            head: { x: 0.25 },
          },
          root: { scaleY: 1, rotX: 0.14, rotZ: 0.05 },
        },
        easing: "easeInOutSine",
      },
      { time: 2.6, pose: {}, easing: "easeInOutCubic" },
    ],
  },
};

export const cameraTracks: Record<ClipName, CameraKeyframe[]> = {
  idle: [
    {
      time: 0,
      position: [0.25, -0.06, 6.0],
      lookAt: [0, 0.02, 0],
      easing: "easeInOutSine",
    },
    {
      time: 2.4,
      position: [-0.22, 0.02, 5.78],
      lookAt: [0, -0.02, 0],
      easing: "easeInOutSine",
    },
    {
      time: 4.8,
      position: [0.25, -0.06, 6.0],
      lookAt: [0, 0.02, 0],
      easing: "easeInOutSine",
    },
  ],
  lookAround: [
    {
      time: 0,
      position: [0, -0.03, 6.15],
      lookAt: [0, 0.03, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 1.0,
      position: [0.72, 0.04, 5.82],
      lookAt: [0, 0.03, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 2.0,
      position: [-0.72, 0.04, 5.82],
      lookAt: [0, 0.03, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 2.8,
      position: [0, -0.03, 6.15],
      lookAt: [0, 0.03, 0],
      easing: "easeInOutCubic",
    },
  ],
  wave: [
    {
      time: 0,
      position: [0, -0.03, 6.05],
      lookAt: [0, 0.04, 0],
      easing: "easeOutCubic",
    },
    {
      time: 0.75,
      position: [0.32, 0.05, 5.95],
      lookAt: [-0.03, 0.12, 0],
      easing: "easeInOutSine",
    },
    {
      time: 1.9,
      position: [0.24, 0.03, 6.08],
      lookAt: [-0.02, 0.1, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 2.4,
      position: [0, -0.03, 6.05],
      lookAt: [0, 0.04, 0],
      easing: "easeInOutCubic",
    },
  ],
  jog: [
    {
      time: 0,
      position: [0, -0.03, 6.2],
      lookAt: [0, 0, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 0.6,
      position: [-0.95, 0, 5.82],
      lookAt: [0, 0, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 1.4,
      position: [0.95, 0, 5.82],
      lookAt: [0, 0, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 2.4,
      position: [0, -0.05, 6.1],
      lookAt: [0, 0, 0],
      easing: "easeInOutCubic",
    },
  ],
  jump: [
    {
      time: 0,
      position: [0, -0.15, 6.1],
      lookAt: [0, 0.02, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 0.35,
      position: [0, -0.2, 5.95],
      lookAt: [0, 0.05, 0],
      easing: "easeOutCubic",
    },
    {
      time: 0.85,
      position: [0, 0.2, 7.2],
      lookAt: [0, 0.6, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 1.22,
      position: [0.15, -0.24, 5.95],
      lookAt: [0, 0.08, 0],
      easing: "easeOutCubic",
    },
    {
      time: 1.7,
      position: [0, -0.12, 6.0],
      lookAt: [0, 0.06, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 2.2,
      position: [0, -0.13, 6.05],
      lookAt: [0, 0.04, 0],
      easing: "easeInOutCubic",
    },
  ],
  dance: [
    {
      time: 0,
      position: [0.32, -0.04, 6.0],
      lookAt: [0, 0.04, 0],
      easing: "easeInOutSine",
    },
    {
      time: 0.8,
      position: [-0.85, -0.08, 5.7],
      lookAt: [0, 0.03, 0],
      easing: "easeInOutSine",
    },
    {
      time: 1.6,
      position: [0.85, -0.02, 5.7],
      lookAt: [0, 0.03, 0],
      easing: "easeInOutSine",
    },
    {
      time: 2.4,
      position: [-0.65, -0.05, 5.85],
      lookAt: [0, 0.04, 0],
      easing: "easeInOutSine",
    },
    {
      time: 3.2,
      position: [0.32, -0.04, 6.0],
      lookAt: [0, 0.04, 0],
      easing: "easeInOutCubic",
    },
  ],
  stretch: [
    {
      time: 0,
      position: [0, -0.05, 6.05],
      lookAt: [0, 0.04, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 1.2,
      position: [0, 0.25, 6.7],
      lookAt: [0, 0.26, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 2.0,
      position: [0, 0.14, 6.4],
      lookAt: [0, 0.22, 0],
      easing: "easeInOutCubic",
    },
    {
      time: 2.6,
      position: [0, -0.05, 6.05],
      lookAt: [0, 0.04, 0],
      easing: "easeInOutCubic",
    },
  ],
};

function firstCameraKey(name: ClipName): CameraPreset {
  const key = cameraTracks[name][0];
  return { position: key.position, lookAt: key.lookAt };
}

export const cameraPresets: Record<ClipName, CameraPreset> = {
  idle: firstCameraKey("idle"),
  lookAround: firstCameraKey("lookAround"),
  wave: firstCameraKey("wave"),
  jog: firstCameraKey("jog"),
  jump: firstCameraKey("jump"),
  dance: firstCameraKey("dance"),
  stretch: firstCameraKey("stretch"),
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
      x: pose.root?.x ?? 0,
      y: pose.root?.y ?? 0,
      z: pose.root?.z ?? 0,
      rotX: pose.root?.rotX ?? 0,
      rotY: pose.root?.rotY ?? 0,
      rotZ: pose.root?.rotZ ?? 0,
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
  const lerp = (fromValue: number, toValue: number) =>
    fromValue + (toValue - fromValue) * t;
  return {
    joints,
    root: {
      x: lerp(a.root.x, b.root.x),
      y: lerp(a.root.y, b.root.y),
      z: lerp(a.root.z, b.root.z),
      rotX: lerp(a.root.rotX, b.root.rotX),
      rotY: lerp(a.root.rotY, b.root.rotY),
      rotZ: lerp(a.root.rotZ, b.root.rotZ),
      scaleY: lerp(a.root.scaleY, b.root.scaleY),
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

function interpolateCamera(
  from: CameraKeyframe,
  to: CameraKeyframe,
  rawT: number,
  easing: EasingName = "easeInOutCubic",
): { position: [number, number, number]; lookAt: [number, number, number] } {
  const t = easings[easing](rawT);
  const mix = (
    a: [number, number, number],
    b: [number, number, number],
  ): [number, number, number] => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  return {
    position: mix(from.position, to.position),
    lookAt: mix(from.lookAt, to.lookAt),
  };
}

export function sampleCameraTrack(
  clipName: ClipName,
  time: number,
): { position: [number, number, number]; lookAt: [number, number, number] } {
  const track = cameraTracks[clipName];
  const clip = clips[clipName];
  let t = time;
  if (clip.loop) {
    t = ((t % clip.duration) + clip.duration) % clip.duration;
  }
  if (t <= track[0].time) {
    return { position: [...track[0].position], lookAt: [...track[0].lookAt] };
  }
  const last = track[track.length - 1];
  if (t >= last.time) {
    return { position: [...last.position], lookAt: [...last.lookAt] };
  }
  for (let i = 0; i < track.length - 1; i += 1) {
    const a = track[i];
    const b = track[i + 1];
    if (t >= a.time && t <= b.time) {
      const span = b.time - a.time;
      const raw = span > 0 ? (t - a.time) / span : 0;
      return interpolateCamera(a, b, raw, b.easing ?? "easeInOutCubic");
    }
  }
  return { position: [...last.position], lookAt: [...last.lookAt] };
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
