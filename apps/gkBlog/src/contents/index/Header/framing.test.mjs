import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import * as THREE from "three";

import { cameraPresets, clips, samplePose } from "./modelAnimations.ts";

const modelPath = new URL(
  "../../../../public/assets/images/model.glb",
  import.meta.url,
);
const bytes = fs.readFileSync(modelPath);
const jsonLen = bytes.readUInt32LE(12);
const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLen).toString("utf8"));
const binStart = 20 + jsonLen + 8;

function readPositions(accessorIndex) {
  const accessor = gltf.accessors[accessorIndex];
  const view = gltf.bufferViews[accessor.bufferView];
  const stride = view.byteStride || 12;
  const base = binStart + (view.byteOffset || 0) + (accessor.byteOffset || 0);
  const points = [];
  for (let i = 0; i < accessor.count; i += 1) {
    const offset = base + i * stride;
    points.push(
      new THREE.Vector3(
        bytes.readFloatLE(offset),
        bytes.readFloatLE(offset + 4),
        bytes.readFloatLE(offset + 8),
      ),
    );
  }
  return points;
}

const meshVertices = {};
gltf.nodes.forEach((node, index) => {
  if (node.mesh === undefined) return;
  const points = [];
  gltf.meshes[node.mesh].primitives.forEach((primitive) => {
    points.push(...readPositions(primitive.attributes.POSITION));
  });
  meshVertices[index] = points;
});

const rootIndex = gltf.scenes[0].nodes[0];
const jointByNodeName = {
  Head: "head",
  RightArm: "rightArm",
  LeftArm: "leftArm",
  RightLeg: "rightLeg",
  LeftLeg: "leftLeg",
};

const sphere = new THREE.Sphere();
const outerMatrix = new THREE.Matrix4().compose(
  new THREE.Vector3(0, -1.65, 0),
  new THREE.Quaternion(),
  new THREE.Vector3(1.6, 1.6, 1.6),
);

function projectBounds(clipName, time, spinAngle, cameraOverride) {
  const pose = samplePose(clips[clipName], time);
  const { scaleY } = pose.root;
  const scaleXZ = 1 / Math.sqrt(scaleY);
  const modelMatrix = outerMatrix
    .clone()
    .multiply(new THREE.Matrix4().makeRotationY(spinAngle))
    .multiply(new THREE.Matrix4().makeTranslation(0, pose.root.y, 0))
    .multiply(new THREE.Matrix4().makeScale(scaleXZ, scaleY, scaleXZ));

  const points = [];
  const visit = (nodeIndex, parentMatrix) => {
    const node = gltf.nodes[nodeIndex];
    const translation = new THREE.Vector3(...(node.translation || [0, 0, 0]));
    let rotation = node.rotation
      ? new THREE.Quaternion(...node.rotation)
      : new THREE.Quaternion();
    const jointName = jointByNodeName[node.name];
    if (jointName) {
      const rest = new THREE.Euler().setFromQuaternion(rotation, "XYZ");
      const delta = pose.joints[jointName];
      rotation = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          rest.x + delta.x,
          rest.y + delta.y,
          rest.z + delta.z,
          "XYZ",
        ),
      );
    }
    const local = new THREE.Matrix4().compose(
      translation,
      rotation,
      new THREE.Vector3(...(node.scale || [1, 1, 1])),
    );
    const matrix = new THREE.Matrix4().multiplyMatrices(parentMatrix, local);
    if (meshVertices[nodeIndex]) {
      meshVertices[nodeIndex].forEach((point) => {
        points.push(
          point.clone().applyMatrix4(matrix).applyMatrix4(modelMatrix),
        );
      });
    }
    (node.children || []).forEach((child) => visit(child, matrix));
  };
  visit(rootIndex, new THREE.Matrix4());

  const preset = cameraOverride || cameraPresets[clipName];
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(...preset.position);
  camera.lookAt(new THREE.Vector3(...preset.lookAt));
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  points.forEach((point) => {
    const projected = point.clone().project(camera);
    minX = Math.min(minX, projected.x);
    maxX = Math.max(maxX, projected.x);
    minY = Math.min(minY, projected.y);
    maxY = Math.max(maxY, projected.y);
  });
  return { minX, maxX, minY, maxY };
}

const NDC_LIMIT = 0.95;

test("every clip stays inside the 500x500 canvas for any spin angle", () => {
  const spins = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => (n * Math.PI) / 4);
  const failures = [];
  Object.values(clips).forEach((clip) => {
    const preset = cameraPresets[clip.name];
    const points = [];
    const steps = Math.floor(clip.duration / 0.1);
    for (let step = 0; step <= steps; step += 1) {
      const time = Math.min(step * 0.1, clip.duration);
      spins.forEach((spin) => {
        const bounds = projectBounds(clip.name, time, spin);
        const worst = Math.max(
          Math.abs(bounds.minX),
          Math.abs(bounds.maxX),
          Math.abs(bounds.minY),
          Math.abs(bounds.maxY),
        );
        if (worst > NDC_LIMIT) {
          points.push({
            time: +time.toFixed(2),
            spin: +spin.toFixed(2),
            worst,
          });
        }
      });
    }
    if (points.length > 0) {
      failures.push({
        clip: clip.name,
        preset,
        worst: points.sort((a, b) => b.worst - a.worst)[0],
      });
    }
  });
  assert.deepEqual(failures, [], JSON.stringify(failures, null, 2));
});

test("camera damping transitions keep the model inside the canvas", () => {
  const CAMERA_DAMP = 2.5;
  const spins = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => (n * Math.PI) / 4);
  const failures = [];
  Object.values(clips).forEach((clip) => {
    const target = cameraPresets[clip.name];
    Object.values(cameraPresets).forEach((from) => {
      const steps = Math.floor(clip.duration / 0.1);
      for (let step = 0; step <= steps; step += 1) {
        const time = Math.min(step * 0.1, clip.duration);
        const blend = 1 - Math.exp(-CAMERA_DAMP * time);
        const position = target.position.map(
          (value, index) =>
            from.position[index] + (value - from.position[index]) * blend,
        );
        const lookAt = target.lookAt.map(
          (value, index) =>
            from.lookAt[index] + (value - from.lookAt[index]) * blend,
        );
        spins.forEach((spin) => {
          const bounds = projectBounds(clip.name, time, spin, {
            position,
            lookAt,
          });
          const worst = Math.max(
            Math.abs(bounds.minX),
            Math.abs(bounds.maxX),
            Math.abs(bounds.minY),
            Math.abs(bounds.maxY),
          );
          if (worst > NDC_LIMIT) {
            failures.push({
              clip: clip.name,
              from: from.position,
              time: +time.toFixed(2),
              spin: +spin.toFixed(2),
              worst,
            });
          }
        });
      }
    });
  });
  assert.deepEqual(
    failures.slice(0, 10),
    [],
    JSON.stringify(failures.slice(0, 10), null, 2),
  );
});
