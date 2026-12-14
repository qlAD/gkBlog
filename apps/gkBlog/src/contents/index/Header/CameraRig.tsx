import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

import { AnimationState, cameraPresets } from "./modelAnimations";

interface CameraRigProps {
  animStateRef: { current: AnimationState };
}

const CAMERA_DAMP = 2.5;

export default function CameraRig({ animStateRef }: CameraRigProps) {
  const { camera } = useThree();
  const positionRef = useRef(new THREE.Vector3(0, 0, 4));
  const lookAtRef = useRef(new THREE.Vector3(0, 0, 0));

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const preset = cameraPresets[animStateRef.current.clip];
    const t = state.clock.elapsedTime;

    const targetX = preset.position[0] + Math.sin(t * 0.8) * 0.04;
    const targetY = preset.position[1] + Math.sin(t * 0.8) * 0.03;
    const targetZ = preset.position[2];

    positionRef.current.set(
      THREE.MathUtils.damp(positionRef.current.x, targetX, CAMERA_DAMP, delta),
      THREE.MathUtils.damp(positionRef.current.y, targetY, CAMERA_DAMP, delta),
      THREE.MathUtils.damp(positionRef.current.z, targetZ, CAMERA_DAMP, delta),
    );
    lookAtRef.current.set(
      THREE.MathUtils.damp(
        lookAtRef.current.x,
        preset.lookAt[0],
        CAMERA_DAMP,
        delta,
      ),
      THREE.MathUtils.damp(
        lookAtRef.current.y,
        preset.lookAt[1],
        CAMERA_DAMP,
        delta,
      ),
      THREE.MathUtils.damp(
        lookAtRef.current.z,
        preset.lookAt[2],
        CAMERA_DAMP,
        delta,
      ),
    );

    camera.position.copy(positionRef.current);
    camera.lookAt(lookAtRef.current);
  });

  return null;
}
