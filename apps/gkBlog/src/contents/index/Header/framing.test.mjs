import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import * as THREE from "three";

import {
  cameraTracks,
  clips,
  sampleCameraTrack,
  samplePose,
} from "./modelAnimations.ts";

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

const outerMatrix = new THREE.Matrix4().compose(
  new THREE.Vector3(0, -1.65, 0),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)),
  new THREE.Vector3(1.6, 1.6, 1.6),
);

function projectBounds(clipName, time, cameraPosition) {
  const pose = samplePose(clips[clipName], time);
  const root = pose.root;
  const scaleXZ = 1 / Math.sqrt(root.scaleY);
  const modelMatrix = outerMatrix
    .clone()
    .multiply(new THREE.Matrix4().makeTranslation(root.x, root.y, root.z))
    .multiply(
      new THREE.Matrix4().makeRotationFromEuler(
        new THREE.Euler(root.rotX, root.rotY, root.rotZ, "XYZ"),
      ),
    )
    .multiply(new THREE.Matrix4().makeScale(scaleXZ, root.scaleY, scaleXZ));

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

  const sample = cameraPosition || sampleCameraTrack(clipName, time);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(...sample.position);
  camera.lookAt(new THREE.Vector3(...sample.lookAt));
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

function worstBounds(clipName, time, cameraPosition) {
  const bounds = projectBounds(clipName, time, cameraPosition);
  return {
    bounds,
    worst: Math.max(
      Math.abs(bounds.minX),
      Math.abs(bounds.maxX),
      Math.abs(bounds.minY),
      Math.abs(bounds.maxY),
    ),
  };
}

test("every clip stays inside the 500x500 canvas with its camera track", () => {
  const failures = [];
  Object.values(clips).forEach((clip) => {
    const steps = Math.ceil(clip.duration / 0.05);
    for (let step = 0; step <= steps; step += 1) {
      const time = Math.min(step * 0.05, clip.duration);
      const { bounds, worst } = worstBounds(clip.name, time, null);
      if (worst > NDC_LIMIT) {
        failures.push({
          clip: clip.name,
          time: +time.toFixed(2),
          worst: +worst.toFixed(3),
          bounds,
        });
      }
    }
  });
  failures.sort((a, b) => b.worst - a.worst);
  assert.deepEqual(
    failures.slice(0, 8),
    [],
    JSON.stringify(failures.slice(0, 8), null, 2),
  );
});

test("camera damping transitions keep the model inside the canvas", () => {
  const CAMERA_DAMP = 3.5;
  const entryCameras = [];
  Object.values(clips).forEach((clip) => {
    const track = cameraTracks[clip.name];
    entryCameras.push(track[0]);
    entryCameras.push(track[track.length - 1]);
  });
  const failures = [];
  Object.values(clips).forEach((clip) => {
    const steps = Math.ceil(clip.duration / 0.05);
    entryCameras.forEach((from) => {
      for (let step = 0; step <= steps; step += 1) {
        const time = Math.min(step * 0.05, clip.duration);
        const target = sampleCameraTrack(clip.name, time);
        const blend = 1 - Math.exp(-CAMERA_DAMP * time);
        const position = target.position.map(
          (value, index) =>
            from.position[index] + (value - from.position[index]) * blend,
        );
        const lookAt = target.lookAt.map(
          (value, index) =>
            from.lookAt[index] + (value - from.lookAt[index]) * blend,
        );
        const { worst, bounds } = worstBounds(clip.name, time, {
          position,
          lookAt,
        });
        if (worst > NDC_LIMIT) {
          failures.push({
            clip: clip.name,
            from: from.position,
            time: +time.toFixed(2),
            worst: +worst.toFixed(3),
            bounds,
          });
        }
      }
    });
  });
  failures.sort((a, b) => b.worst - a.worst);
  assert.deepEqual(
    failures.slice(0, 8),
    [],
    JSON.stringify(failures.slice(0, 8), null, 2),
  );
});

const SCENE_POINTS = [
  [-0.95, -1.65, 0.95],
  [0.95, -1.65, 0.95],
  [-0.95, -2.03, 0.95],
  [0.95, -2.03, 0.95],
  [-0.57, -2.41, -0.19],
  [0.57, -2.41, -0.19],
  [-1.25, 0.35, -1.25],
  [-0.25, 0.35, -0.25],
  [0.15, 0.3, -4.9],
  [2.35, 2.5, -4.9],
  [-2.3, 2.4, -4.0],
  [2.6, 2.2, -3.6],
  [-1.4, 1.7, 0],
  [1.4, 1.7, 0],
  [-1.4, -1.0, 0.9],
  [1.4, -1.0, 0.9],
];

test("scenery stays inside the transparent canvas with no hard clipping", () => {
  const failures = [];
  Object.values(clips).forEach((clip) => {
    const steps = Math.ceil(clip.duration / 0.1);
    for (let step = 0; step <= steps; step += 1) {
      const time = Math.min(step * 0.1, clip.duration);
      const sample = sampleCameraTrack(clip.name, time);
      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
      camera.position.set(...sample.position);
      camera.lookAt(new THREE.Vector3(...sample.lookAt));
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      SCENE_POINTS.forEach((point) => {
        const projected = new THREE.Vector3(...point).project(camera);
        const worst = Math.max(Math.abs(projected.x), Math.abs(projected.y));
        if (worst > 0.97) {
          failures.push({
            clip: clip.name,
            time: +time.toFixed(2),
            point,
            ndc: [+projected.x.toFixed(2), +projected.y.toFixed(2)],
          });
        }
      });
    }
  });
  assert.deepEqual(
    failures.slice(0, 8),
    [],
    JSON.stringify(failures.slice(0, 8), null, 2),
  );
});
