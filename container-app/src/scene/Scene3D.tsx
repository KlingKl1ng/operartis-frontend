// The load in 3D, drawn with three.js. The plan is in millimetres, the scene in metres.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Maximize, Minus, Plus } from 'lucide-react';
import type { Container, Placement } from '../domain/types';
import type { Translator } from '../i18n';

export type CameraView = '3d' | 'side' | 'top';

interface Scene3DProps {
  t: Translator;
  container: Container;
  boxes: Placement[];
  /** How many boxes of the loading order are on board. */
  shown: number;
  colorOf: (itemId: string) => string;
  selected: string | null;
  onSelect: (itemId: string | null) => void;
  /** Moving boxes by hand: a click picks one box, by its place in ``boxes``. */
  onPick?: (index: number | null) => void;
  picked?: number | null;
  describe: (itemId: string) => { title: string; detail: string };
  view: CameraView;
  dark: boolean;
}

const M = 1 / 1000;
const GAP = 0.004; // keeps neighbouring boxes apart to the eye

/** The vehicle is graphite and grey: color belongs to the goods. */
const LOOK = {
  light: { wall: '#c3c9cc', wallShows: 0.5, floor: '#d3d7d9', edge: '#5d6266', door: '#b4bbbf', cab: '#2a2e31', glass: '#8a9094', frame: '#4a4f53', sky: '#ffffff', earth: '#d5dadc', shine: 2.3, sun: 2, shade: 0.15, faded: '#dfe2e4' },
  dark: { wall: '#59616a', wallShows: 0.42, floor: '#3a4046', edge: '#a7aeb2', door: '#4a5157', cab: '#8a9298', glass: '#25292d', frame: '#5d646a', sky: '#ffffff', earth: '#2b3035', shine: 1.9, sun: 1.7, shade: 0.4, faded: '#383e43' },
};
const GOLD = '#f7ae1d';

interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  vehicle: THREE.Group;
  goods: THREE.Group;
  /** Around the box that is moved by hand. */
  frame: THREE.Mesh;
  draw: () => void;
}

const material = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...more });

function block(group: THREE.Group, size: [number, number, number], at: [number, number, number], mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...at);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function wheels(group: THREE.Group, x: number, width: number, ground: number, count = 1) {
  const tyre = material('#1c1f22', { roughness: 0.9 });
  const hub = material('#a7aeb2', { metalness: 0.4, roughness: 0.5 });
  for (let n = 0; n < count; n += 1) {
    const at = x + (n - (count - 1) / 2) * 1.2;
    for (const z of [0.16, width - 0.16]) {
      for (const [radius, depth, mat] of [[0.5, 0.3, tyre], [0.24, 0.32, hub]] as const) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 28), mat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(at, ground + 0.5, z);
        wheel.castShadow = true;
        group.add(wheel);
      }
    }
  }
}

/** The container or truck around the goods. Its walls show from the inside only, so the viewer always looks in. */
function buildVehicle(container: Container, dark: boolean): THREE.Group {
  const group = new THREE.Group();
  const look = LOOK[dark ? 'dark' : 'light'];
  const [l, w, h] = [container.length_cm / 100, container.width_cm / 100, container.height_cm / 100];
  const boxed = container.kind === 'container';
  const wall = material(look.wall, { side: THREE.BackSide, transparent: true, opacity: look.wallShows, depthWrite: false });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), [
    new THREE.MeshBasicMaterial({ visible: false }), // the doors stay open
    wall, new THREE.MeshBasicMaterial({ visible: false }), new THREE.MeshBasicMaterial({ visible: false }), wall, wall,
  ]);
  shell.position.set(l / 2, h / 2, w / 2);
  group.add(shell);

  const floor = block(group, [l, 0.06, w], [l / 2, -0.035, w / 2], material(look.floor, { roughness: 0.95 }));
  floor.castShadow = false;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(l, h, w)), new THREE.LineBasicMaterial({ color: look.edge }));
  edges.position.copy(shell.position);
  group.add(edges);

  if (boxed) {
    // The ribs of the steel walls, on the two side walls and the front wall.
    const points: number[] = [];
    for (let x = 0.15; x < l; x += 0.3) for (const z of [0.002, w - 0.002]) points.push(x, 0, z, x, h, z);
    for (let z = 0.2; z < w; z += 0.3) points.push(0.002, 0, z, 0.002, h, z);
    const ribs = new THREE.BufferGeometry();
    ribs.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    group.add(new THREE.LineSegments(ribs, new THREE.LineBasicMaterial({ color: look.edge, transparent: true, opacity: 0.2 })));
    for (const z of [0, w]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(w / 2, h, 0.05), material(look.door, { transparent: true, opacity: 0.75 }));
      door.position.set(l + w / 4, h / 2, z === 0 ? -0.03 : w + 0.03);
      group.add(door);
    }
    return group;
  }

  const ground = -1.15;
  const frame = material(look.frame);
  const paint = material(look.cab, { roughness: 0.55 });
  const glass = material(look.glass, { roughness: 0.25, metalness: 0.3 });
  for (const z of [w * 0.3, w * 0.7]) block(group, [l, 0.18, 0.1], [l / 2, -0.17, z], frame);
  const cab = (front: number, high: number, deep: number) => {
    block(group, [deep, high, w * 0.96], [front + deep / 2, ground + 0.45 + high / 2, w / 2], paint);
    block(group, [0.03, high * 0.36, w * 0.84], [front - 0.01, ground + 0.45 + high * 0.68, w / 2], glass);
    for (const z of [w * 0.02 - 0.01, w * 0.98 + 0.01]) block(group, [deep * 0.45, high * 0.3, 0.02], [front + deep * 0.38, ground + 0.45 + high * 0.7, z], glass);
    block(group, [0.08, 0.3, w * 0.94], [front - 0.02, ground + 0.5, w / 2], frame);
    for (const z of [w * 0.14, w * 0.86]) block(group, [0.04, 0.14, 0.3], [front - 0.05, ground + 0.75, z], material('#f1f3f4', { emissive: '#f1f3f4', emissiveIntensity: 0.35 }));
  };
  const axles = container.axles?.groups || [];
  const place = (key: string, fallback: number) => (axles.find((axle) => axle.key === key)?.position_cm ?? fallback) / 100;
  if (container.kind === 'truck') {
    cab(-2.15, 2.5, 1.95);
    block(group, [2.2, 0.18, w * 0.5], [-1.0, -0.3, w / 2], frame);
    wheels(group, place('front', -110), w, ground);
    wheels(group, place('rear', l * 60), w, ground);
  } else {
    const steer = place('steer', -120);
    const drive = place('drive', 220);
    cab(steer - 1.35, 2.9, 2.2);
    block(group, [drive - steer + 1.4, 0.22, w * 0.42], [(drive + steer) / 2 + 0.2, -0.48, w / 2], frame);
    wheels(group, steer, w, ground);
    wheels(group, drive, w, ground);
    wheels(group, place('trailer', l * 70), w, ground, 3);
  }
  return group;
}

function clear(group: THREE.Group) {
  group.traverse((part) => {
    const mesh = part as THREE.Mesh;
    mesh.geometry?.dispose();
    for (const mat of [mesh.material].flat()) mat?.dispose();
  });
  group.clear();
}

export default function Scene3D({ t, container, boxes, shown, colorOf, selected, onSelect, onPick, picked = null, describe, view, dark }: Scene3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const [failed, setFailed] = useState(false);
  const [tip, setTip] = useState<{ x: number; y: number; id: string } | null>(null);
  /** Someone turns the wheel over a picture that has not been clicked: the page scrolls on, and a word says how to zoom. */
  const [wheeled, setWheeled] = useState(false);
  const latest = useRef({ boxes, onSelect, onPick });
  latest.current = { boxes, onSelect, onPick };
  const refit = useRef<() => void>(() => {});

  // The scene is drawn only when something changes, so an idle page costs nothing.
  useEffect(() => {
    const element = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.minDistance = 2;
    controls.maxDistance = 90;
    // The wheel scrolls the page until the picture is clicked.
    controls.enableZoom = false;
    // On a phone a finger moving up or down scrolls the page; sideways turns the picture, two fingers zoom.
    renderer.domElement.style.touchAction = 'pan-y';
    const vehicle = new THREE.Group();
    const goods = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: GOLD, side: THREE.BackSide }));
    frame.visible = false;
    scene.add(vehicle, goods, frame);
    let asked = 0;
    const draw = () => {
      if (asked) return;
      asked = requestAnimationFrame(() => { asked = 0; renderer.render(scene, camera); });
    };
    controls.addEventListener('change', draw);
    stage.current = { renderer, scene, camera, controls, vehicle, goods, frame, draw };
    const resize = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = element;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      refit.current();
      draw();
    });
    resize.observe(element);

    const ray = new THREE.Raycaster();
    const hitIndex = (event: PointerEvent): number | null => {
      const mesh = goods.children[0] as THREE.InstancedMesh | undefined;
      if (!mesh) return null;
      const area = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((event.clientX - area.left) / area.width) * 2 - 1, -((event.clientY - area.top) / area.height) * 2 + 1), camera);
      return ray.intersectObject(mesh)[0]?.instanceId ?? null;
    };
    const hit = (event: PointerEvent): string | null => {
      const index = hitIndex(event);
      return index === null ? null : latest.current.boxes[index]?.item_id ?? null;
    };
    let pressed: [number, number] | null = null;
    const down = (event: PointerEvent) => { pressed = [event.clientX, event.clientY]; controls.enableZoom = true; setTip(null); setWheeled(false); };
    const up = (event: PointerEvent) => {
      if (pressed && Math.hypot(event.clientX - pressed[0], event.clientY - pressed[1]) < 5) {
        const { onPick: pick, onSelect: select } = latest.current;
        if (pick) pick(hitIndex(event)); else select(hit(event));
      }
      pressed = null;
    };
    const move = (event: PointerEvent) => {
      if (pressed || event.pointerType === 'touch') return;
      const id = hit(event);
      const area = element.getBoundingClientRect();
      setTip(id ? { id, x: event.clientX - area.left, y: event.clientY - area.top } : null);
    };
    const leave = () => { controls.enableZoom = false; pressed = null; setTip(null); };
    let hint = 0;
    // Before the controls see it: two fingers on a trackpad always zoom, a wheel only after a click.
    const wheel = (event: WheelEvent) => {
      setTip(null);
      if (event.ctrlKey) { controls.enableZoom = true; return; }
      if (controls.enableZoom) return;
      setWheeled(true);
      window.clearTimeout(hint);
      hint = window.setTimeout(() => setWheeled(false), 1400);
    };
    const canvas = renderer.domElement;
    element.addEventListener('wheel', wheel, { capture: true, passive: true });
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(asked);
      window.clearTimeout(hint);
      element.removeEventListener('wheel', wheel, { capture: true });
      resize.disconnect();
      controls.dispose();
      clear(vehicle);
      clear(goods);
      frame.geometry.dispose();
      (frame.material as THREE.Material).dispose();
      renderer.dispose();
      canvas.remove();
      stage.current = null;
    };
  }, []);

  // Vehicle and light.
  useEffect(() => {
    const now = stage.current;
    if (!now) return;
    const look = LOOK[dark ? 'dark' : 'light'];
    clear(now.vehicle);
    now.vehicle.add(buildVehicle(container, dark));
    const [l, w] = [container.length_cm / 100, container.width_cm / 100];
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: look.shade }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = container.kind === 'container' ? -0.07 : -1.15;
    ground.receiveShadow = true;
    ground.name = 'ground';
    now.vehicle.add(ground, new THREE.HemisphereLight(look.sky, look.earth, look.shine));
    const sun = new THREE.DirectionalLight('#ffffff', look.sun);
    sun.position.set(l * 0.75, 14, w + 9);
    sun.target.position.set(l / 2, 0, w / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const reach = Math.max(8, l * 0.7);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 50 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    now.vehicle.add(sun, sun.target);
    now.draw();
  }, [container, dark]);

  // From above, the long shadow beside the vehicle would look like part of the load.
  useEffect(() => {
    const now = stage.current;
    const ground = now?.vehicle.getObjectByName('ground');
    if (!now || !ground) return;
    ground.visible = view !== 'top';
    now.draw();
  }, [view, container, dark]);

  // Goods: one instanced mesh in loading order, so showing the first n boxes is a single number.
  useEffect(() => {
    const now = stage.current;
    if (!now) return;
    clear(now.goods);
    if (boxes.length) {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material('#ffffff', { roughness: 0.85 }), boxes.length);
      const corners = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)).getAttribute('position');
      const lines = new Float32Array(boxes.length * corners.count * 3);
      const place = new THREE.Matrix4();
      boxes.forEach((box, index) => {
        const [sx, sy, sz] = [box.l * M - GAP, box.h * M - GAP, box.w * M - GAP];
        const [x, y, z] = [(box.x + box.l / 2) * M, (box.z + box.h / 2) * M, (box.y + box.w / 2) * M];
        mesh.setMatrixAt(index, place.makeScale(sx, sy, sz).setPosition(x, y, z));
        for (let c = 0; c < corners.count; c += 1) lines.set([corners.getX(c) * sx + x, corners.getY(c) * sy + y, corners.getZ(c) * sz + z], (index * corners.count + c) * 3);
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(lines, 3));
      const outline = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#131517', transparent: true, opacity: 0.38 }));
      outline.frustumCulled = false;
      now.goods.add(mesh, outline);
    }
    now.draw();
  }, [boxes]);

  useEffect(() => {
    const now = stage.current;
    const mesh = now?.goods.children[0] as THREE.InstancedMesh | undefined;
    if (!now || !mesh) return;
    const color = new THREE.Color();
    const faded = new THREE.Color(LOOK[dark ? 'dark' : 'light'].faded);
    boxes.forEach((box, index) => {
      color.set(colorOf(box.item_id));
      if (picked !== null ? index !== picked : selected && box.item_id !== selected) color.lerp(faded, picked !== null ? 0.7 : 0.85);
      mesh.setColorAt(index, color);
    });
    const held = picked === null ? undefined : boxes[picked];
    now.frame.visible = held !== undefined;
    if (held) {
      now.frame.scale.set(held.l * M + 0.05, held.h * M + 0.05, held.w * M + 0.05);
      now.frame.position.set((held.x + held.l / 2) * M, (held.z + held.h / 2) * M, (held.y + held.w / 2) * M);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    now.draw();
  }, [boxes, colorOf, selected, picked, dark]);

  useEffect(() => {
    const now = stage.current;
    const [mesh, outline] = (now?.goods.children || []) as [THREE.InstancedMesh?, THREE.LineSegments?];
    if (!now || !mesh || !outline) return;
    mesh.count = shown;
    outline.geometry.setDrawRange(0, shown * 24);
    now.draw();
  }, [boxes, shown]);

  // Camera places: the whole vehicle always fits, whatever the shape of the window.
  useEffect(() => {
    const now = stage.current;
    if (!now) return;
    const [l, w, h] = [container.length_cm / 100, container.width_cm / 100, container.height_cm / 100];
    const nose = container.kind === 'container' ? 0 : 2.7;
    const tail = container.kind === 'container' ? w / 2 : 0; // the open doors
    const fit = () => {
      const { camera, controls } = now;
      const wide = (l + nose + tail + 2) / 2 / Math.tan((camera.fov * Math.PI) / 360) / Math.max(camera.aspect, 0.3);
      const middle = new THREE.Vector3((l + tail - nose) / 2, view === 'top' ? 0 : h * 0.35, w / 2);
      const away = { '3d': [0.5, 0.48, 0.95], side: [0, 0.02, 1], top: [0, 1, 0.001] }[view];
      const legs = container.kind === 'container' ? 0.4 : 1.6;
      const high = { '3d': h + legs + l * 0.2 + w * 0.4, side: h + legs + 0.8, top: w + 1 }[view];
      const distance = Math.max(wide, high / 2 / Math.tan((camera.fov * Math.PI) / 360)) + (view === 'top' ? h : w / 2);
      controls.target.copy(middle);
      camera.position.copy(middle).add(new THREE.Vector3(...(away as [number, number, number])).normalize().multiplyScalar(distance));
      controls.update();
      now.draw();
    };
    refit.current = fit; // also after every change of the window's size
    fit();
  }, [view, container]);

  /** Closer to what the picture shows, or further away. */
  const zoom = (factor: number) => {
    const now = stage.current;
    if (!now) return;
    const { camera, controls } = now;
    const away = camera.position.clone().sub(controls.target);
    away.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, away.length() * factor)));
    camera.position.copy(controls.target).add(away);
    controls.update();
    now.draw();
  };

  if (failed) return <p className="scene-word">{t('desk.no_3d')}</p>;
  const text = tip ? describe(tip.id) : null;
  const wide = host.current?.clientWidth ?? 0;
  return (
    <div className="scene" ref={host}>
      <div className="scene-tools">
        <button type="button" className="square" aria-label={t('desk.closer')} title={t('desk.closer')} onClick={() => zoom(0.8)}><Plus size={20} /></button>
        <button type="button" className="square" aria-label={t('desk.further')} title={t('desk.further')} onClick={() => zoom(1.25)}><Minus size={20} /></button>
        <button type="button" className="square" aria-label={t('desk.whole')} title={t('desk.whole')} onClick={() => refit.current()}><Maximize size={19} /></button>
      </div>
      {wheeled && <p className="scene-hint" aria-hidden="true">{t('desk.wheel')}</p>}
      {tip && text && (
        <div className={`scene-tip ${tip.y < 110 ? 'is-under' : ''}`} style={{ left: Math.max(150, Math.min(wide - 150, tip.x)), top: tip.y }}><strong>{text.title}</strong><p>{text.detail}</p></div>
      )}
    </div>
  );
}
