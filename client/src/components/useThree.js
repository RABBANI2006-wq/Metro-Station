import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/** Creates renderer + loop for a container, pauses when off-screen, and frees GPU memory on unmount. */
export function useThree(setup) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = ref.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFailed(true); return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
    const api = setup({ scene, camera, el, canvas: renderer.domElement });

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const sizes = new ResizeObserver(resize);
    sizes.observe(el);
    resize();

    let visible = true;
    const views = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    views.observe(el);

    const timer = new THREE.Timer();
    renderer.setAnimationLoop(() => {
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.1);
      if (!visible) return;
      api.frame(timer.getElapsed(), dt);
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      sizes.disconnect();
      views.disconnect();
      api.dispose?.();
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);
  return { ref, failed };
}
