import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

import { AnimationState, sampleCameraTrack } from "./modelAnimations";

interface CameraRigProps {
  animStateRef: { current: AnimationState };
}

const CAMERA_DAMP = 3.5;

export default function CameraRig({ animStateRef }: CameraRigProps) {
  const { camera } = useThree();
  const positionRef = useRef(new THREE.Vector3(0.2, -0.25, 5.7));
  const lookAtRef = useRef(new THREE.Vector3(0, 0.08, 0));

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const { clip, time } = animStateRef.current;
    const target = sampleCameraTrack(clip, time);
    const t = state.clock.elapsedTime;

    const targetX = target.position[0] + Math.sin(t * 0.8) * 0.04;
    const targetY = target.position[1] + Math.sin(t * 0.8) * 0.03;
    const targetZ = target.position[2];

    positionRef.current.set(
      THREE.MathUtils.damp(positionRef.current.x, targetX, CAMERA_DAMP, delta),
      THREE.MathUtils.damp(positionRef.current.y, targetY, CAMERA_DAMP, delta),
      THREE.MathUtils.damp(positionRef.current.z, targetZ, CAMERA_DAMP, delta),
    );
    lookAtRef.current.set(
      THREE.MathUtils.damp(
        lookAtRef.current.x,
        target.lookAt[0],
        CAMERA_DAMP,
        delta,
      ),
      THREE.MathUtils.damp(
        lookAtRef.current.y,
        target.lookAt[1],
        CAMERA_DAMP,
        delta,
      ),
      THREE.MathUtils.damp(
        lookAtRef.current.z,
        target.lookAt[2],
        CAMERA_DAMP,
        delta,
      ),
    );

    camera.position.copy(positionRef.current);
    camera.lookAt(lookAtRef.current);
  });

  return null;
}
