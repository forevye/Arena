import test from 'node:test';
import assert from 'node:assert/strict';
import { fitArenaCamera } from '../src/art/arena';
import { makeArenaCamera } from '../src/iso/camera';
import { ARENA } from '../shared/rules/data';

test('battle camera: arena saha ve iki kale kısa/dar ekranlarda görünür alana sığar', () => {
  for (const [w, h] of [[320, 220], [320, 390], [360, 520], [390, 680], [480, 500], [300, 820]]) {
    const cam = makeArenaCamera();
    fitArenaCamera(cam, w, h);
    assert.ok(Number.isFinite(cam.scale) && cam.scale > 0, `${w}x${h}: scale`);
    const corners = [[0, 0], [ARENA.w, 0], [0, ARENA.h], [ARENA.w, ARENA.h]] as const;
    for (const [x, y] of corners) {
      const p = cam.project(x, y);
      assert.ok(p.x >= -0.1 && p.x <= w + 0.1, `${w}x${h}: x=${p.x}`);
      assert.ok(p.y >= -0.1 && p.y <= h + 0.1, `${w}x${h}: y=${p.y}`);
    }
    const topPeak = cam.project(ARENA.castle.x, ARENA.castle.y, 4.75);
    const bottomPeak = cam.project(ARENA.castle.x, ARENA.h - ARENA.castle.y, 4.75);
    assert.ok(topPeak.y > 0 && topPeak.y < h, `${w}x${h}: top tower peak`);
    assert.ok(bottomPeak.y > 0 && bottomPeak.y < h, `${w}x${h}: bottom tower peak`);
  }
});
