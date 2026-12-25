import * as THREE from 'three';
import { useRef } from 'react';
import { useThree } from './useThree.js';
import { byCode, lineById } from '../../../shared/metro.js';

export const level = (n) => (n >= 75 ? '#e5484d' : n >= 45 ? '#f5a524' : '#2fbf71');

function board(text, bg, w = 6) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 64;
  do g.font = `700 ${size--}px system-ui, sans-serif`; while (g.measureText(text).width > 980);
  g.fillText(text, 512, 68);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), new THREE.MeshBasicMaterial({ map: texture }));
}

function box(parent, size, color, pos, extra) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra }));
  m.position.set(...pos);
  parent.add(m);
  return m;
}

/** A six-car style train (four cars drawn) with sliding doors. */
function buildTrain(color) {
  const train = new THREE.Group();
  const doors = [];
  for (let car = 0; car < 4; car++) {
    const x = (car - 1.5) * 6.2;
    box(train, [6, 1.7, 1.9], '#d9dee8', [x, 1.35, 0], { metalness: 0.5, roughness: 0.35 });
    box(train, [5.6, 0.6, 1.93], '#101828', [x, 1.65, 0], { metalness: 0.6, roughness: 0.15 });
    box(train, [6.02, 0.22, 1.95], color, [x, 0.95, 0]);
    box(train, [5, 0.35, 1.5], '#2a303d', [x, 0.32, 0]);
    for (const dx of [-1.6, 1.6]) {
      for (const half of [-1, 1]) {
        const door = box(train, [0.44, 1.35, 1.98], '#aab3c5', [x + dx + half * 0.23, 1.2, 0]);
        doors.push({ door, home: x + dx + half * 0.23, half });
      }
    }
  }
  return { train, doors };
}

export default function Station3D({ code, snapshot }) {
  const live = useRef(snapshot);
  live.current = snapshot;
  const station = byCode(code);

  const { ref, failed } = useThree(({ scene, camera, canvas }) => {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const under = station.underground;
    const color = lineById(station.lines[0]).color;
    scene.background = new THREE.Color(under ? '#0b0d12' : '#9cc4ee');
    scene.fog = new THREE.Fog(scene.background, 45, 110);
    scene.add(new THREE.HemisphereLight(0xeef4ff, under ? 0x222222 : 0x6b7a55, under ? 2.1 : 2.2));
    const sun = new THREE.DirectionalLight(0xfff2dc, under ? 0.5 : 1.8);
    sun.position.set(12, 22, 14);
    scene.add(sun);

    // track bed, sleepers and rails for both directions
    box(scene, [80, 0.4, 5.6], '#565b66', [0, -0.3, 0]);
    for (const z of [-1.25, 1.25]) {
      for (let x = -39; x <= 39; x += 1.1) box(scene, [0.28, 0.08, 1.9], '#3a3d45', [x, -0.06, z]);
      for (const r of [-0.55, 0.55]) box(scene, [80, 0.12, 0.09], '#c9ced8', [0, 0.04, z + r], { metalness: 0.8, roughness: 0.3 });
    }

    // two side platforms with tactile strip, benches and screen-door posts
    const length = 30;
    for (const side of [-1, 1]) {
      box(scene, [length, 0.8, 3.4], '#b9bec9', [0, 0.1, side * 4.1]);
      box(scene, [length, 0.04, 0.35], '#ffcc00', [0, 0.53, side * 2.75]);
      box(scene, [length, 0.05, 0.12], '#ffffff', [0, 0.53, side * 2.48]);
      for (let x = -12; x <= 12; x += 6) box(scene, [1.6, 0.12, 0.5], '#46536b', [x, 0.9, side * 5.35]);
      for (let x = -14; x <= 14; x += 4) box(scene, [0.22, 3.6, 0.22], '#8d97ab', [x, 2.3, side * 5.6], { metalness: 0.6 });
    }

    if (under) {
      // underground box station: walls, ceiling and light strips
      box(scene, [length + 4, 6, 0.4], '#c9ccd3', [0, 2.6, -6.2]);
      box(scene, [length + 4, 0.35, 0.5], color, [0, 3.1, -5.95]);
      for (const z of [-4.2, 0, 4.2]) box(scene, [length, 0.08, 0.25], '#ffffff', [0, 5.4, z], { emissive: '#ffffff', emissiveIntensity: 1 });
    } else {
      // elevated or at-grade station: canopy roof, parapets, concrete piers and city skyline
      for (const side of [-1, 1]) {
        // the roof nearest the default camera is see-through so the platform stays visible
        const roof = box(scene, [length + 1, 0.14, 3.4], '#e7eaf0', [0, 4.35, side * 4.7], side > 0 ? { transparent: true, opacity: 0.18, depthWrite: false } : { metalness: 0.4 });
        roof.rotation.x = side * 0.16;
        if (side < 0) box(scene, [length + 1, 0.18, 0.2], color, [0, 4.05, side * 3.05]);
        box(scene, [length, 1.1, 0.2], '#9aa1ae', [0, 1, side * 5.85]);
      }
      box(scene, [length + 8, 0.8, 11.8], '#8f95a1', [0, -0.9, 0]);
      for (let x = -15; x <= 15; x += 10) box(scene, [1.5, 7, 2.6], '#a7acb7', [x, -4.8, 0]);
      box(scene, [140, 0.2, 90], '#5f7a52', [0, -8.4, 0]);
      for (let i = 0; i < 46; i++) {
        const h = 4 + ((i * 37) % 11);
        box(scene, [3, h, 3], ['#b7a99a', '#8fa0b5', '#c4b9ad', '#7d8794'][i % 4], [-60 + ((i * 53) % 120), -8.4 + h / 2, -16 - ((i * 29) % 26)]);
      }
    }

    // stairs, escalator steps and lift shaft at the far platform
    for (let i = 0; i < 10; i++) {
      box(scene, [0.5, 0.18, 1.1], '#7b8499', [-13.5 + i * 0.45, 0.6 + i * 0.2, -4.9]);
    }
    const steps = Array.from({ length: 10 }, () => box(scene, [0.45, 0.12, 0.9], '#2f3646', [0, 0, -4.9]));
    const lift = box(scene, [1.7, 3.6, 1.4], '#9fd8ff', [13, 2.3, -5], { transparent: true, opacity: 0.35 });
    const cab = box(scene, [1.4, 1.4, 1.1], '#dfe6f2', [13, 1.3, -5]);

    // name boards in the line colour
    for (const x of [-7, 7]) {
      const sign = board(station.name, color);
      sign.position.set(x, 3.3, -5.45);
      scene.add(sign);
    }

    // commuters: body + head, count follows live occupancy
    const MAX = 120;
    const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.16, 0.5, 3, 8), new THREE.MeshStandardMaterial(), MAX);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: '#c98f6b' }), MAX);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const spots = Array.from({ length: MAX }, (_, i) => ({
      x: -12.5 + ((i * 0.618034) % 1) * 25, // golden-ratio spacing avoids clumps
      z: (i % 2 ? 1 : -1) * (3 + ((i * 0.414214) % 1) * 2),
    }));
    spots.forEach((p, i) => bodies.setColorAt(i, tint.set(['#3b6ea8', '#a8403b', '#4f7d4a', '#6b5b95', '#c07f2c', '#2f3b52'][i % 6])));
    scene.add(bodies, heads);

    const trains = [-1.25, 1.25].map((z, i) => {
      const t = buildTrain(color);
      t.train.position.z = z;
      scene.add(t.train);
      return { ...t, offset: i * 9, dir: i ? -1 : 1 };
    });

    // pointer + wheel: orbit and zoom
    let angle = 0.35, height = 0.26, dist = 23, drag = null;
    const down = (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); };
    const move = (e) => {
      if (!drag) return;
      angle = THREE.MathUtils.clamp(angle - (e.clientX - drag.x) * 0.006, -1.2, 1.2);
      height = THREE.MathUtils.clamp(height + (e.clientY - drag.y) * 0.004, 0.08, under ? 0.28 : 1.1);
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => { drag = null; };
    const wheel = (e) => { e.preventDefault(); dist = THREE.MathUtils.clamp(dist + e.deltaY * 0.02, 11, 42); };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    if (under) height = 0.2;

    return {
      frame(time) {
        const far = camera.aspect < 1 ? 1.35 : 1;
        camera.position.set(Math.sin(angle) * dist * far, Math.sin(height) * dist * far + 1.5, Math.cos(angle) * Math.cos(height) * dist * far);
        camera.lookAt(0, 1.2, -1);

        const data = live.current?.stations.find((s) => s.code === code);
        const count = data ? Math.round(data.occupancy * 1.2) : 0;
        bodies.count = heads.count = count;
        for (let i = 0; i < count; i++) {
          const p = spots[i];
          const sway = calm ? 0 : Math.sin(time * 1.3 + i) * 0.08;
          dummy.position.set(p.x + sway, 0.93, p.z);
          dummy.updateMatrix();
          bodies.setMatrixAt(i, dummy.matrix);
          dummy.position.y = 1.47;
          dummy.updateMatrix();
          heads.setMatrixAt(i, dummy.matrix);
        }
        bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;

        // 18 s cycle: brake in, doors open, doors close, accelerate out
        for (const t of trains) {
          const c = calm ? 7 : (time + t.offset) % 18;
          const x = c < 5 ? -55 * (1 - c / 5) ** 2 : c < 11 ? 0 : c < 16 ? 55 * ((c - 11) / 5) ** 2 : 80;
          t.train.position.x = x * t.dir;
          const open = THREE.MathUtils.clamp(Math.min(c - 5.4, 10.6 - c) * 2, 0, 1);
          t.doors.forEach((d) => { d.door.position.x = d.home + d.half * open * 0.42; });
        }

        steps.forEach((s, i) => {
          const k = ((calm ? 0 : time * 0.6) + i) % 10;
          s.position.set(8 + k * 0.4, 0.6 + k * 0.2, -4.9);
          s.visible = data?.escalatorOk !== false || i % 2 === 0;
        });
        cab.position.y = data?.liftOk === false || calm ? 1.3 : 2.3 + Math.sin(time * 0.7);
        lift.material.color.set(data?.liftOk === false ? '#ff6b6b' : '#9fd8ff');
      },
      dispose() {
        canvas.removeEventListener('pointerdown', down);
        canvas.removeEventListener('pointermove', move);
        canvas.removeEventListener('pointerup', up);
        canvas.removeEventListener('wheel', wheel);
      },
    };
  });

  return (
    <div ref={ref} className="scene" role="img" aria-label={`3D view of ${station.name} metro station with live crowd and trains`}>
      {failed && <p>3D view needs WebGL. The line map below shows the same live data.</p>}
    </div>
  );
}
