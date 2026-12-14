/* eslint-disable react/no-unknown-property */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";

import {
  AnimationState,
  ClipName,
  clips,
  createClipScheduler,
  easings,
  JointName,
  JointRotation,
  samplePose,
} from "./modelAnimations";

import type { Object3D } from "three";

const JOINT_NODE_NAMES: Record<JointName, string> = {
  head: "Head",
  rightArm: "RightArm",
  leftArm: "LeftArm",
  rightLeg: "RightLeg",
  leftLeg: "LeftLeg",
};

const JOINT_NAMES = Object.keys(JOINT_NODE_NAMES) as JointName[];

const IDLE_MIN_HOLD = 2.2;
const IDLE_RANDOM_HOLD = 1.2;
const SPIN_SETTLE_TIME = 3;
const SPIN_INITIAL_SPEED = 0.9;
const SPIN_SETTLED_SPEED = 0.12;

interface AnimatedModelProps {
  onHover: () => void;
  onHoverEnd: () => void;
  animStateRef: { current: AnimationState };
}

export default function AnimatedModel({
  onHover,
  onHoverEnd,
  animStateRef,
}: AnimatedModelProps) {
  const { scene } = useGLTF("/assets/images/model.glb");
  const model = useMemo(() => scene.clone(true), [scene]);

  const joints = useMemo(() => {
    const found: Partial<Record<JointName, Object3D>> = {};
    JOINT_NAMES.forEach((name) => {
      const node = model.getObjectByName(JOINT_NODE_NAMES[name]);
      if (node) found[name] = node;
    });
    return found;
  }, [model]);

  const restRotations = useMemo(() => {
    const rest: Partial<Record<JointName, JointRotation>> = {};
    JOINT_NAMES.forEach((name) => {
      const node = joints[name];
      if (node) {
        rest[name] = {
          x: node.rotation.x,
          y: node.rotation.y,
          z: node.rotation.z,
        };
      }
    });
    return rest;
  }, [joints]);

  const clipRef = useRef<ClipName>("idle");
  const clipTimeRef = useRef(0);
  const idleHoldRef = useRef(IDLE_MIN_HOLD);
  const schedulerRef = useRef(createClipScheduler());
  const spinElapsedRef = useRef(0);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);

    spinElapsedRef.current += delta;
    const spinT = Math.min(spinElapsedRef.current / SPIN_SETTLE_TIME, 1);
    const spinSpeed =
      SPIN_SETTLED_SPEED +
      (SPIN_INITIAL_SPEED - SPIN_SETTLED_SPEED) *
        (1 - easings.easeOutCubic(spinT));
    model.rotation.y += spinSpeed * delta;

    clipTimeRef.current += delta;
    let clipName = clipRef.current;
    let clip = clips[clipName];

    if (clipName === "idle") {
      if (clipTimeRef.current > idleHoldRef.current) {
        clipName = schedulerRef.current();
        clip = clips[clipName];
        clipRef.current = clipName;
        clipTimeRef.current = 0;
      }
    } else if (clipTimeRef.current > clip.duration + clip.restAfter) {
      clipName = "idle";
      clip = clips.idle;
      clipRef.current = clipName;
      clipTimeRef.current = 0;
      idleHoldRef.current = IDLE_MIN_HOLD + Math.random() * IDLE_RANDOM_HOLD;
    }

    const animState = animStateRef.current;
    animState.clip = clipName;
    animState.time = clipTimeRef.current;

    const pose = samplePose(clip, clipTimeRef.current);

    JOINT_NAMES.forEach((name) => {
      const node = joints[name];
      const rest = restRotations[name];
      if (node && rest) {
        const target = pose.joints[name];
        node.rotation.set(
          rest.x + target.x,
          rest.y + target.y,
          rest.z + target.z,
        );
      }
    });

    model.position.y = pose.root.y;
    const { scaleY } = pose.root;
    const scaleXZ = 1 / Math.sqrt(scaleY);
    model.scale.set(scaleXZ, scaleY, scaleXZ);
  });

  return (
    <group position={[0, -1.65, 0]} scale={1.6}>
      <primitive
        object={model}
        onPointerOver={onHover}
        onPointerOut={onHoverEnd}
      />
    </group>
  );
}
