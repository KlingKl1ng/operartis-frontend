import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Container, Placement } from './types';

export type CameraView = '3d' | 'side' | 'top';

interface Scene3DProps {
  container: Container;
  boxes: Placement[];
  /** How many boxes of the loading order are on board. */
  shown: number;
  colourOf: (itemId: string) => string;
  selected: string | null;
  onSelect: (itemId: string | null) => void;
  /** Moving boxes by hand: a click picks one box, by its place in ``boxes``. */
  onPick?: (index: number | null) => void;
  picked?: number | null;
  describe: (itemId: string) => { title: string; detail: string };
  view: CameraView;
  dark: boolean;
  unavailable: string;
}

const M = 1 / 1000; // the plan is in millimetres, the scene in metres
const GAP = 0.004;  // keeps neighbouring boxes apart to the eye

interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  vehicle: THREE.Group;
  goods: THREE.Group;
  draw: () => void;
}

const material = (colour: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.75, metalness: 0.05, ...more });

function block(group: THREE.Group, size: [number, number, number], at: [number, number, number], mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...at);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function wheels(group: THREE.Group, x: number, width: number, ground: number, count = 1) {
  const tyre = material('#1e293b', { roughness: 0.9 });
  const hub = material('#cbd5e1', { metalness: 0.5, roughness: 0.4 });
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
  const [l, w, h] = [container.length_cm / 100, container.width_cm / 100, container.height_cm / 100];
  const boxed = container.kind === 'container';
  const wall = material(boxed ? '#f59e0b' : dark ? '#64748b' : '#e2e8f0', { side: THREE.BackSide, transparent: true, opacity: dark ? 0.4 : 0.55, depthWrite: false });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), [
    new THREE.MeshBasicMaterial({ visible: false }), // the doors stay open
    wall, new THREE.MeshBasicMaterial({ visible: false }), new THREE.MeshBasicMaterial({ visible: false }), wall, wall,
  ]);
  shell.position.set(l / 2, h / 2, w / 2);
  group.add(shell);

  const floor = block(group, [l, 0.06, w], [l / 2, -0.035, w / 2], material(dark ? '#57493a' : '#d6b98c', { roughness: 0.95 }));
  floor.castShadow = false;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(l, h, w)), new THREE.LineBasicMaterial({ color: boxed ? '#b45309' : dark ? '#94a3b8' : '#64748b' }));
  edges.position.copy(shell.position);
  group.add(edges);

  if (boxed) {
    // The ribs of the steel walls, on the two side walls and the front wall.
    const points: number[] = [];
    for (let x = 0.15; x < l; x += 0.3) for (const z of [0.002, w - 0.002]) points.push(x, 0, z, x, h, z);
    for (let z = 0.2; z < w; z += 0.3) points.push(0.002, 0, z, 0.002, h, z);
    const ribs = new THREE.BufferGeometry();
    ribs.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    group.add(new THREE.LineSegments(ribs, new THREE.LineBasicMaterial({ color: '#b45309', transparent: true, opacity: 0.22 })));
    for (const z of [0, w]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(w / 2, h, 0.05), material('#f59e0b', { transparent: true, opacity: 0.8 }));
      door.position.set(l + w / 4, h / 2, z === 0 ? -0.03 : w + 0.03);
      group.add(door);
    }
    return group;
  }

  const ground = -1.15;
  const frame = material('#334155');
  const paint = material('#f8fafc', { roughness: 0.4 });
  const glass = material('#1e293b', { roughness: 0.15, metalness: 0.4 });
  for (const z of [w * 0.3, w * 0.7]) block(group, [l, 0.18, 0.1], [l / 2, -0.17, z], frame);
  const cab = (front: number, high: number, deep: number) => {
    block(group, [deep, high, w * 0.96], [front + deep / 2, ground + 0.45 + high / 2, w / 2], paint);
    block(group, [0.03, high * 0.36, w * 0.84], [front - 0.01, ground + 0.45 + high * 0.68, w / 2], glass);
    for (const z of [w * 0.02 - 0.01, w * 0.98 + 0.01]) block(group, [deep * 0.45, high * 0.3, 0.02], [front + deep * 0.38, ground + 0.45 + high * 0.7, z], glass);
    block(group, [0.08, 0.3, w * 0.94], [front - 0.02, ground + 0.5, w / 2], frame);
    for (const z of [w * 0.14, w * 0.86]) block(group, [0.04, 0.14, 0.3], [front - 0.05, ground + 0.75, z], material('#fef3c7', { emissive: '#fde68a', emissiveIntensity: 0.5 }));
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

export default function Scene3D({ container, boxes, shown, colourOf, selected, onSelect, onPick, picked = null, describe, view, dark, unavailable }: Scene3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const [failed, setFailed] = useState(false);
  const [tip, setTip] = useState<{ x: number; y: number; id: string } | null>(null);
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
    const vehicle = new THREE.Group();
    const goods = new THREE.Group();
    scene.add(vehicle, goods);
    let asked = 0;
    const draw = () => {
      if (asked) return;
      asked = requestAnimationFrame(() => { asked = 0; renderer.render(scene, camera); });
    };
    controls.addEventListener('change', draw);
    stage.current = { renderer, scene, camera, controls, vehicle, goods, draw };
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
    const down = (event: PointerEvent) => { pressed = [event.clientX, event.clientY]; setTip(null); };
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
    const leave = () => setTip(null);
    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(asked);
      resize.disconnect();
      controls.dispose();
      clear(vehicle);
      clear(goods);
      renderer.dispose();
      canvas.remove();
      stage.current = null;
    };
  }, []);

  // Vehicle and light.
  useEffect(() => {
    const now = stage.current;
    if (!now) return;
    clear(now.vehicle);
    now.vehicle.add(buildVehicle(container, dark));
    const [l, w] = [container.length_cm / 100, container.width_cm / 100];
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: dark ? 0.45 : 0.16 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = container.kind === 'container' ? -0.07 : -1.15;
    ground.receiveShadow = true;
    ground.name = 'ground';
    now.vehicle.add(ground, new THREE.HemisphereLight('#ffffff', dark ? '#1e293b' : '#cbd5e1', dark ? 1.6 : 2.2));
    const sun = new THREE.DirectionalLight('#ffffff', dark ? 1.8 : 2.2);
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
      const outline = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#0f172a', transparent: true, opacity: 0.35 }));
      outline.frustumCulled = false;
      now.goods.add(mesh, outline);
    }
    now.draw();
  }, [boxes]);

  useEffect(() => {
    const now = stage.current;
    const mesh = now?.goods.children[0] as THREE.InstancedMesh | undefined;
    if (!now || !mesh) return;
    const colour = new THREE.Color();
    const faded = new THREE.Color(dark ? '#334155' : '#e2e8f0');
    boxes.forEach((box, index) => {
      colour.set(colourOf(box.item_id));
      if (picked !== null ? index !== picked : selected && box.item_id !== selected) colour.lerp(faded, picked !== null ? 0.7 : 0.85);
      mesh.setColorAt(index, colour);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    now.draw();
  }, [boxes, colourOf, selected, picked, dark]);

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

  if (failed) return <div className="cnt-scene is-message">{unavailable}</div>;
  const text = tip ? describe(tip.id) : null;
  return (
    <div className="cnt-scene" ref={host}>
      {tip && text && (
        <div className="cnt-tip" style={{ left: tip.x, top: tip.y }}><strong>{text.title}</strong><span>{text.detail}</span></div>
      )}
    </div>
  );
}
