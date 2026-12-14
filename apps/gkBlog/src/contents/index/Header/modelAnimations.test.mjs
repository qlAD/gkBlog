import assert from "node:assert/strict";
import test from "node:test";

import {
  cameraPresets,
  clips,
  createClipScheduler,
  easings,
  samplePose,
} from "./modelAnimations.ts";

test("easings clamp input and hit boundaries", () => {
  for (const easing of Object.values(easings)) {
    assert.equal(easing(-1), easing(0));
    assert.equal(easing(2), easing(1));
  }
  assert.equal(easings.linear(0.25), 0.25);
  assert.equal(easings.easeInOutCubic(0.5), 0.5);
  assert.ok(Math.abs(easings.easeOutCubic(0.5) - 0.875) < 1e-9);
  assert.equal(easings.easeInCubic(0.5), 0.125);
  assert.ok(easings.easeOutBack(0.7) > 1);
  assert.ok(Math.abs(easings.easeOutElastic(1) - 1) < 1e-9);
});

test("all clips have sorted in-range keyframes", () => {
  const names = [
    "idle",
    "lookAround",
    "wave",
    "jog",
    "jump",
    "dance",
    "stretch",
  ];
  for (const name of names) {
    const clip = clips[name];
    assert.ok(clip, `missing clip ${name}`);
    assert.equal(clip.name, name);
    assert.ok(clip.keys.length >= 2, `${name} needs keyframes`);
    let last = -Infinity;
    for (const key of clip.keys) {
      assert.ok(key.time >= last, `${name} keys must be sorted`);
      assert.ok(key.time >= 0 && key.time <= clip.duration);
      last = key.time;
    }
  }
  assert.equal(clips.idle.loop, true);
  for (const name of names.filter((n) => n !== "idle")) {
    assert.equal(clips[name].loop, false);
  }
  for (const name of names) {
    assert.ok(cameraPresets[name], `missing camera preset ${name}`);
  }
});

test("samplePose loops idle and interpolates joints", () => {
  const start = samplePose(clips.idle, 0);
  const wrapped = samplePose(clips.idle, clips.idle.duration);
  assert.deepEqual(wrapped.joints, start.joints);
  assert.equal(wrapped.root.scaleY, 1);
  assert.equal(start.joints.head.z, 0);

  const clip = {
    name: "wave",
    duration: 2,
    loop: false,
    restAfter: 0,
    keys: [
      { time: 0, pose: {} },
      {
        time: 1,
        pose: {
          joints: { head: { y: 1 } },
          root: { y: 2, scaleY: 1.5 },
        },
        easing: "linear",
      },
      { time: 2, pose: { joints: { head: { y: 3 } }, root: { y: 0 } } },
    ],
  };
  const mid = samplePose(clip, 0.5);
  assert.ok(Math.abs(mid.joints.head.y - 0.5) < 1e-9);
  assert.ok(Math.abs(mid.root.y - 1) < 1e-9);
  assert.ok(Math.abs(mid.root.scaleY - 1.25) < 1e-9);
  assert.equal(mid.joints.leftArm.x, 0);

  const end = samplePose(clip, 5);
  assert.equal(end.joints.head.y, 3);
  assert.equal(end.root.scaleY, 1);
});

test("scheduler covers all performance clips without immediate repeats", () => {
  let seed = 12345;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const next = createClipScheduler(random);
  const sequence = Array.from({ length: 24 }, () => next());
  assert.ok(!sequence.includes("idle"));
  for (let i = 1; i < sequence.length; i++) {
    assert.notEqual(sequence[i], sequence[i - 1], `repeat at ${i}`);
  }
  for (let i = 0; i < sequence.length; i += 6) {
    const bag = new Set(sequence.slice(i, i + 6));
    assert.equal(bag.size, 6, "every bag contains all 6 clips");
  }
});
