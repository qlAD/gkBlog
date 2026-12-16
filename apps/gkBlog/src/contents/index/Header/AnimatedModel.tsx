/* eslint-disable react/no-unknown-property */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";

import {
  AnimationState,
  ClipName,
  clips,
  createClipScheduler,
  JointName,
  JointRotation,
  samplePose,
} from "./modelAnimations";

import type { Mesh, MeshStandardMaterial, Object3D } from "three";

const JOINT_NODE_NAMES: Record<JointName, string> = {
  head: "Head",
  rightArm: "RightArm",
  leftArm: "LeftArm",
  rightLeg: "RightLeg",
  leftLeg: "LeftLeg",
};

const JOINT_NAMES = Object.keys(JOINT_NODE_NAMES) as JointName[];

const IDLE_MIN_HOLD = 0.7;
const IDLE_RANDOM_HOLD = 0.7;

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
  const model = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.traverse((child) => {
      if ((child as Mesh).isMesh) {
        const mesh = child as Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        materials.forEach((material) => {
          const standard = material as MeshStandardMaterial;
          if (standard.isMeshStandardMaterial) {
            standard.roughness = 0.72;
            standard.metalness = 0.05;
            standard.needsUpdate = true;
          }
        });
      }
    });
    return cloned;
  }, [scene]);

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

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);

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

    const { root } = pose;
    model.position.set(root.x, root.y, root.z);
    model.rotation.set(root.rotX, root.rotY, root.rotZ);
    const scaleXZ = 1 / Math.sqrt(root.scaleY);
    model.scale.set(scaleXZ, root.scaleY, scaleXZ);
  });

  return (
    <group position={[0, -1.65, 0]} rotation={[0, Math.PI, 0]} scale={1.6}>
      <primitive
        object={model}
        onPointerOver={onHover}
        onPointerOut={onHoverEnd}
      />
    </group>
  );
}
