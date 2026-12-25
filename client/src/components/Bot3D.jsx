import { useRef } from 'react';
import * as THREE from 'three';
import { useThree } from './useThree.js';

/** 3D robot guide. mood: idle | thinking | talking */
export default function Bot3D({ mood }) {
  const state = useRef(mood);
  state.current = mood;
  const { ref, failed } = useThree(({ scene, camera }) => {
    camera.position.set(0, 0.2, 5.2);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x334466, 2.4));
    const mat = (color, emissive = '#000000') => new THREE.MeshStandardMaterial({ color, emissive, roughness: 0.35, metalness: 0.2 });
    const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const bot = new THREE.Group();
    const head = new THREE.Group();
    add(head, new THREE.SphereGeometry(1, 32, 24), mat('#eef2fa'));
    add(head, new THREE.SphereGeometry(0.82, 32, 24), mat('#14203a'), 0, 0, 0.3).scale.set(1, 0.75, 1);
    const eyes = [-0.3, 0.3].map((x) => add(head, new THREE.SphereGeometry(0.13, 16, 12), mat('#4ff5e6', '#2bd9cc'), x, 0.12, 1.08));
    const mouth = add(head, new THREE.BoxGeometry(0.4, 0.06, 0.05), mat('#4ff5e6', '#2bd9cc'), 0, -0.24, 1.1);
    add(head, new THREE.CylinderGeometry(0.03, 0.03, 0.4), mat('#8893ab'), 0, 1.15);
    const tip = add(head, new THREE.SphereGeometry(0.12, 16, 12), mat('#c2185b', '#c2185b'), 0, 1.42);
    head.position.y = 0.35;
    bot.add(head);
    add(bot, new THREE.CapsuleGeometry(0.5, 0.3, 8, 20), mat('#0f9d9a'), 0, -1.05);
    scene.add(bot);
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return {
      frame(t) {
        const m = state.current;
        bot.position.y = calm ? 0 : Math.sin(t * 2) * 0.08;
        head.rotation.y = calm ? 0 : Math.sin(t * (m === 'thinking' ? 5 : 0.8)) * (m === 'thinking' ? 0.45 : 0.25);
        head.rotation.z = m === 'thinking' ? 0.18 : 0;
        const blink = t % 3.5 > 3.35 ? 0.1 : 1;
        eyes.forEach((e) => (e.scale.y = blink));
        mouth.scale.y = m === 'talking' ? 1 + Math.abs(Math.sin(t * 14)) * 3 : 1;
        tip.scale.setScalar(m === 'idle' ? 1 : 1 + Math.abs(Math.sin(t * 8)) * 0.6);
      },
    };
  });
  return <div ref={ref} className="bot3d" data-mood={mood} aria-hidden="true">{failed && '🤖'}</div>;
}
