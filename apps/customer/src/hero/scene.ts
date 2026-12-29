import * as T from "three";
import { burger, chowmein, drink, pizza } from "./dishes";

/** Draws the four dishes. `progress` returns 0..3 from the page scroll. Returns a cleanup function. */
export function startScene(canvas: HTMLCanvasElement, progress: () => number) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(35, 1, 0.1, 100);
  scene.add(new T.HemisphereLight(0xffffff, 0x664422, 2.2));
  const sun = new T.DirectionalLight(0xfff2dd, 2.2);
  sun.position.set(4, 6, 5);
  scene.add(sun);
  const dishes = [burger(), pizza(), drink(), chowmein()];
  const holders = dishes.map((d) => new T.Group().add(d));
  scene.add(...holders);

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Step back on narrow screens so the dish still fits.
    const distance = Math.max(11, 8.5 / camera.aspect);
    camera.position.set(0, distance * 0.28, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  let at = progress(), frame = 0, pointer = 0;
  const move = (e: PointerEvent) => (pointer = e.clientX / innerWidth - 0.5);
  addEventListener("pointermove", move);
  const draw = (time: number) => {
    at += (progress() - at) * 0.08;
    holders.forEach((holder, i) => {
      const off = i - at;
      holder.visible = Math.abs(off) < 0.99;
      holder.position.set(off * 7, Math.sin(time / 900) * 0.12 - Math.abs(off) * 1.5, 0);
      holder.rotation.set(0, time / 3500 + off * Math.PI * 1.5 + pointer, off * -0.4);
      holder.scale.setScalar((1 - Math.min(Math.abs(off), 1) * 0.5) * (dishes[i].userData.scale ?? 1));
    });
    dishes[0].userData.open(Math.min(1, Math.abs(at) * 2.5));
    renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    removeEventListener("pointermove", move);
    observer.disconnect();
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        (o.material as T.Material).dispose();
      }
    });
    renderer.dispose();
  };
}
