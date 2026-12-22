"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { prefersReducedMotion } from "@/components/a11y/A11yProvider";
import { CATEGORY_STYLE, KINDS, type Category, type Org } from "@/lib/communityData";
import { seeded } from "@/lib/seeded";
import { buildCrown, buildShape } from "./buildings";
import { CROWN_SPOT, DISTRICTS, PAD_HEIGHT, PLATFORM, POND_SPOT, RAIL_Z, SITES, TREES } from "./layout";

/**
 * Mini Charlotte: a small model city where every building is a real organization on the hub.
 *
 * - The buildings of the chosen category stand tall in full colour; the rest wait, low and pale.
 * - Tap a building to meet the organization. Tap a district to switch category.
 * - Drag sideways to spin the city. Vertical swipes still scroll the page on phones.
 *
 * The canvas is hidden from screen readers and is never the only way to do something: the list
 * under the city (see CityExplorer) offers the same organizations as ordinary buttons.
 *
 * Performance: drawing stops while the city is off screen, and shadows are only redrawn while
 * buildings are moving. With "Reduce motion" on, buildings jump straight to their final size and
 * a frame is drawn only when something changes.
 */

type Props = {
  category: Category;
  selected: string | null;
  onPickOrg: (org: Org) => void;
  onPickCategory: (category: Category) => void;
  className?: string;
};

type Controls = { show: (category: Category, selected: string | null) => void };

const REST_SCALE = 0.62; // height of buildings outside the chosen category
const BASE_ANGLE = 0.62; // starting camera angle around the city, in radians
const TILT = 0.6; // how far the camera looks down, in radians
const SPRING = 130;
const DAMPING = 11.5;
const DRAG_THRESHOLD = 6; // px: anything shorter counts as a tap

/** A soft-edged dark square, used under buildings so they look planted on the ground. */
function contactShadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.filter = "blur(12px)";
  g.fillStyle = "#4a3f38";
  g.fillRect(26, 26, 76, 76);
  return new THREE.CanvasTexture(c);
}

/** A wide, soft ellipse that sits under the whole model. */
function groundShadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const fade = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  fade.addColorStop(0, "rgba(92,74,54,0.5)");
  fade.addColorStop(0.5, "rgba(92,74,54,0.24)");
  fade.addColorStop(1, "rgba(92,74,54,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export default function MiniCharlotte({ category, selected, onPickOrg, onPickCategory, className = "" }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const controls = useRef<Controls | null>(null);
  const latest = useRef({ category, selected, onPickOrg, onPickCategory });
  const [unavailable, setUnavailable] = useState(false);

  // hand every change from the page to the running scene without rebuilding it
  useEffect(() => {
    latest.current = { category, selected, onPickOrg, onPickCategory };
    controls.current?.show(category, selected);
  }, [category, selected, onPickOrg, onPickCategory]);

  useEffect(() => {
    const mount = mountRef.current;
    const label = labelRef.current;
    if (!mount || !label) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setUnavailable(true); // no WebGL: the list below does the whole job
      return;
    }

    const reduceMotion = prefersReducedMotion();
    const small = window.innerWidth < 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true; // the first frame needs a shadow map to read from
    const canvas = renderer.domElement;
    // pan-y: sideways drags spin the city, vertical swipes keep scrolling the page
    Object.assign(canvas.style, { width: "100%", height: "100%", display: "block", touchAction: "pan-y", cursor: "grab" });
    mount.prepend(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, 1, 1, 160);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(d: T) => (disposables.push(d), d);

    /* ---------- morning light ---------- */
    const pmrem = track(new THREE.PMREMGenerator(renderer));
    const env = track(pmrem.fromScene(new RoomEnvironment(), 0.04));
    scene.environment = env.texture;
    scene.environmentIntensity = 0.42;
    scene.add(new THREE.HemisphereLight(0xfff6e8, 0xd9cdbb, 0.9));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.5);
    sun.position.set(-7, 12, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 32 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    scene.add(sun);

    /* ---------- the model base, streets and pavements ---------- */
    const { width, depth, thickness } = PLATFORM;
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(track(geometry), material);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };
    const matte = (color: THREE.ColorRepresentation, roughness = 0.85) => track(new THREE.MeshStandardMaterial({ color, roughness }));

    add(new RoundedBoxGeometry(width, thickness, depth, 4, 0.16), matte("#d8cfc0"), 0, -thickness / 2, 0);
    add(new RoundedBoxGeometry(width + 0.3, 0.26, depth + 0.3, 4, 0.12), matte("#1e2140", 0.6), 0, -thickness - 0.1, 0);
    const groundMat = track(new THREE.MeshBasicMaterial({ map: track(groundShadowTexture()), transparent: true, depthWrite: false }));
    add(new THREE.PlaneGeometry(width * 1.5, depth * 1.5).rotateX(-Math.PI / 2), groundMat, 0.2, -1.0, 0.2).receiveShadow = false;

    const pads = DISTRICTS.map((district) => {
      const material = matte("#f6f0e6");
      const [w, d] = district.size;
      const mesh = add(new RoundedBoxGeometry(w, PAD_HEIGHT * 2, d, 3, 0.09), material, district.center[0], 0, district.center[1]);
      mesh.userData.category = district.category;
      const calm = new THREE.Color(district.category === "Classes" ? "#cfe0bd" : "#f6f0e6");
      const active = calm.clone().lerp(new THREE.Color(CATEGORY_STYLE[district.category].building), 0.3);
      return { mesh, material, calm, active, category: district.category };
    });

    // lawns under the trees and the pond in the central park
    const lawnMat = matte("#c3d9ae");
    DISTRICTS.forEach(({ greens }) =>
      greens.forEach(([x, z]) => add(new RoundedBoxGeometry(1.56, 0.05, 1.56, 2, 0.02), lawnMat, x, PAD_HEIGHT + 0.012, z))
    );
    const water = track(new THREE.MeshStandardMaterial({ color: "#7fc4d6", roughness: 0.12, metalness: 0.1 }));
    add(new THREE.CylinderGeometry(0.78, 0.78, 0.04, 48).scale(1.25, 1, 0.78), matte("#efe7d8"), POND_SPOT[0], PAD_HEIGHT + 0.01, POND_SPOT[1]);
    add(new THREE.CylinderGeometry(0.7, 0.7, 0.05, 48).scale(1.25, 1, 0.78), water, POND_SPOT[0], PAD_HEIGHT + 0.012, POND_SPOT[1]);

    // dashed centre line on the street without the rail, plus the two rails
    const dashes: THREE.BufferGeometry[] = [];
    for (let x = -6.3; x < 6.6; x += 0.7) dashes.push(new THREE.PlaneGeometry(0.34, 0.045).rotateX(-Math.PI / 2).translate(x, 0.004, -RAIL_Z));
    add(mergeGeometries(dashes)!, track(new THREE.MeshBasicMaterial({ color: "#fffaf0" })));
    dashes.forEach((g) => g.dispose());
    const railMat = matte("#8f8a86", 0.5);
    [-0.13, 0.13].forEach((o) => add(new THREE.BoxGeometry(width - 0.5, 0.02, 0.03), railMat, 0, 0.01, RAIL_Z + o));

    /* ---------- trees ---------- */
    const trunks = new THREE.InstancedMesh(track(new THREE.CylinderGeometry(0.03, 0.045, 0.24, 7).translate(0, 0.12, 0)), matte("#8a6a4f"), TREES.length);
    const crowns = new THREE.InstancedMesh(track(new THREE.IcosahedronGeometry(0.23, 3).scale(1, 1.12, 1).translate(0, 0.42, 0)), matte("#ffffff"), TREES.length);
    const greens = ["#7fb583", "#93c28a", "#6aa57a", "#a9cc8e"].map((c) => new THREE.Color(c));
    const place = new THREE.Object3D();
    TREES.forEach(([x, z], i) => {
      place.position.set(x, PAD_HEIGHT, z);
      place.scale.setScalar(0.8 + seeded(`tree-${i}`) * 0.5);
      place.updateMatrix();
      trunks.setMatrixAt(i, place.matrix);
      crowns.setMatrixAt(i, place.matrix);
      crowns.setColorAt(i, greens[i % greens.length]);
    });
    crowns.castShadow = true;
    crowns.receiveShadow = true;
    scene.add(trunks, crowns);
    disposables.push(trunks, crowns);

    /* ---------- the crown of the Queen City ---------- */
    const stone = matte("#fffaf0");
    add(new THREE.CylinderGeometry(0.86, 0.92, 0.08, 48), stone, CROWN_SPOT[0], PAD_HEIGHT + 0.03, CROWN_SPOT[1]);
    add(new THREE.CylinderGeometry(0.34, 0.42, 0.36, 32), stone, CROWN_SPOT[0], PAD_HEIGHT + 0.22, CROWN_SPOT[1]).castShadow = true;
    const gold = track(new THREE.MeshStandardMaterial({ color: "#ffc53d", metalness: 0.45, roughness: 0.3, envMapIntensity: 2, emissive: "#a86a00", emissiveIntensity: 0.25, side: THREE.DoubleSide }));
    const crown = add(buildCrown(), gold, CROWN_SPOT[0], PAD_HEIGHT + 0.44, CROWN_SPOT[1]);
    crown.castShadow = true;

    /* ---------- light rail ---------- */
    const train = new THREE.Group();
    const carGeo = track(new RoundedBoxGeometry(0.98, 0.32, 0.34, 3, 0.08));
    const glassGeo = track(new RoundedBoxGeometry(0.86, 0.12, 0.35, 2, 0.03));
    const stripeGeo = track(new THREE.BoxGeometry(0.985, 0.04, 0.345));
    const carMat = matte("#ffffff", 0.4);
    const glassMat = matte("#2b3152", 0.25);
    const stripeMat = matte("#22a594", 0.5);
    [-1.03, 0, 1.03].forEach((x) => {
      const car = new THREE.Mesh(carGeo, carMat);
      const glass = new THREE.Mesh(glassGeo, glassMat);
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      car.position.set(x, 0.2, 0);
      glass.position.set(x, 0.255, 0);
      stripe.position.set(x, 0.12, 0);
      train.add(car, glass, stripe);
    });
    train.position.set(-4.4, 0, RAIL_Z);
    scene.add(train);

    /* ---------- buildings ---------- */
    const contact = track(
      new THREE.MeshBasicMaterial({ map: track(contactShadowTexture()), transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    const contactGeo = track(new THREE.PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2));
    const trimMat = matte("#fffaf0", 0.7);
    const darkGlass = new THREE.Color("#a9b1c4");
    const litGlass = new THREE.Color("#ffe6a6");
    const paper = new THREE.Color("#efe6d8");
    const hitGeo = track(new THREE.BoxGeometry(1.4, 1, 1.4).translate(0, 0.5, 0));

    const buildings = SITES.map(({ org, x, z, height }) => {
      const group = new THREE.Group();
      group.position.set(x, PAD_HEIGHT, z);
      const shape = buildShape(org, height);
      const full = new THREE.Color(CATEGORY_STYLE[org.category].building);
      full.offsetHSL(0, 0, (seeded(org.name, 7) - 0.5) * 0.07); // neighbours differ slightly in shade
      const wallMat = track(new THREE.MeshStandardMaterial({ roughness: 0.72 }));
      const glassMat = track(new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: "#ffb545", emissiveIntensity: 0 }));
      const walls = new THREE.Mesh(track(shape.walls), wallMat);
      const trim = new THREE.Mesh(track(shape.trim), trimMat);
      const windows = new THREE.Mesh(track(shape.windows), glassMat);
      [walls, trim].forEach((m) => {
        m.castShadow = true;
        m.receiveShadow = true;
      });
      const hit = new THREE.Mesh(hitGeo);
      hit.scale.y = height;
      hit.visible = false; // still found by the raycaster
      group.add(walls, trim, windows, hit);
      scene.add(group);

      const shadow = new THREE.Mesh(contactGeo, contact);
      shadow.position.set(x, PAD_HEIGHT + 0.004, z);
      scene.add(shadow);

      const building = {
        org, group, hit, height, wallMat, glassMat, shadow, full,
        pale: paper.clone().lerp(full, 0.46),
        glow: 0, // 0 = resting, 1 = in the chosen category
        scale: reduceMotion ? REST_SCALE : 0,
        speed: 0,
        delay: 0.15 + Math.hypot(x - CROWN_SPOT[0], z) * 0.09, // the city grows outward from the crown
      };
      hit.userData.building = building;
      return building;
    });
    type Building = (typeof buildings)[number];

    /* ---------- map pin over the chosen building ---------- */
    const pin = new THREE.Group();
    const pinMat = matte("#1e2140", 0.35);
    const pinHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 28, 20).translate(0, 0.52, 0)), pinMat);
    const pinTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.172, 0.44, 28).rotateX(Math.PI).translate(0, 0.22, 0)), pinMat);
    const pinDot = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 20, 14).translate(0, 0.62, 0)), stone);
    pinDot.scale.setScalar(1.06);
    pin.add(pinHead, pinTip, pinDot);
    pin.visible = false;
    scene.add(pin);

    /* ---------- state ---------- */
    let active: Category = latest.current.category;
    let chosen: Building | null = null;
    let hovered: Building | null = null;
    let userAngle = 0;
    let spin = 0; // leftover speed after a drag, radians per second
    let clockTime = 0;
    let appeared = reduceMotion;
    let labelFor: Building | null = null;
    const focus = new THREE.Vector3();
    const focusGoal = new THREE.Vector3();
    let zoom = 1;

    const isNarrow = () => camera.aspect < 1.15;

    const updateFocusGoal = () => {
      const district = DISTRICTS.find((d) => d.category === active)!;
      // phones look closely at one district; wide screens keep the whole city in view
      const pull = isNarrow() ? 0.72 : 0.16;
      focusGoal.set(district.center[0] * pull, isNarrow() ? 0.9 : -0.35, district.center[1] * pull);
    };

    const placeCamera = () => {
      const angle = BASE_ANGLE + userAngle + (reduceMotion ? 0 : Math.sin(clockTime * 0.22) * 0.07);
      const halfV = THREE.MathUtils.degToRad(camera.fov / 2);
      const halfH = Math.atan(Math.tan(halfV) * camera.aspect);
      const spanW = isNarrow() ? 12.5 : 22;
      const spanH = 15.8;
      const distance = Math.max(spanW / 2 / Math.tan(halfH), isNarrow() ? 0 : spanH / 2 / Math.tan(halfV)) * zoom;
      camera.position.set(
        focus.x + Math.sin(angle) * Math.cos(TILT) * distance,
        focus.y + Math.sin(TILT) * distance,
        focus.z + Math.cos(angle) * Math.cos(TILT) * distance
      );
      camera.lookAt(focus);
    };

    const anchor = new THREE.Vector3();
    const placeLabel = () => {
      const target = hovered ?? chosen;
      if (target !== labelFor) {
        labelFor = target;
        if (target) {
          label.querySelector("[data-name]")!.textContent = target.org.name;
          label.querySelector("[data-kind]")!.textContent = target.org.kind === "class" ? "Class" : KINDS[target.org.kind].label;
        }
      }
      if (!target) {
        label.style.opacity = "0";
        return;
      }
      const top = target.height * target.scale + (target === chosen ? 1.05 : 0.3);
      anchor.set(target.group.position.x, target.group.position.y + top, target.group.position.z).project(camera);
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      const half = label.offsetWidth / 2 + 8;
      const x = THREE.MathUtils.clamp((anchor.x * 0.5 + 0.5) * w, half, w - half);
      const y = Math.max((-anchor.y * 0.5 + 0.5) * h, label.offsetHeight + 8);
      label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      label.style.opacity = "1";
    };

    const targetScale = (b: Building) => {
      if (b.org.category !== active) return b === hovered ? REST_SCALE + 0.08 : REST_SCALE;
      return b === chosen ? 1.1 : b === hovered ? 1.06 : 1;
    };

    /** Move everything one step closer to where it should be. `instant` skips the animation. */
    const step = (dt: number, instant: boolean) => {
      const ease = instant ? 1 : 1 - Math.exp(-dt * 7);
      let moving = instant;
      for (const b of buildings) {
        const goal = targetScale(b);
        if (instant) {
          b.scale = goal;
          b.speed = 0;
        } else if (b.delay > 0) {
          b.delay -= dt;
          moving = true;
        } else {
          b.speed += ((goal - b.scale) * SPRING - b.speed * DAMPING) * dt;
          b.scale += b.speed * dt;
          if (Math.abs(b.speed) > 0.002 || Math.abs(goal - b.scale) > 0.001) moving = true;
        }
        const s = Math.max(b.scale, 0.001);
        const girth = Math.min(1, s / REST_SCALE) * (b === chosen ? 1.05 : 1);
        b.group.scale.set(girth, s, girth);
        b.shadow.scale.setScalar(girth);

        b.glow += ((b.org.category === active ? 1 : 0) - b.glow) * ease;
        b.wallMat.color.lerpColors(b.pale, b.full, b.glow);
        b.wallMat.emissive.copy(b.full).multiplyScalar(b === hovered ? 0.22 : 0);
        b.glassMat.color.lerpColors(darkGlass, litGlass, b.glow);
        b.glassMat.emissiveIntensity = b.glow * 0.45;
      }
      for (const pad of pads) pad.material.color.lerp(pad.category === active ? pad.active : pad.calm, ease);
      focus.lerp(focusGoal, instant ? 1 : 1 - Math.exp(-dt * 2.6));
      if (moving) renderer.shadowMap.needsUpdate = true;
    };

    const draw = () => {
      if (chosen) {
        pin.visible = true;
        const bob = reduceMotion ? 0 : Math.sin(clockTime * 2.4) * 0.05;
        pin.position.set(chosen.group.position.x, PAD_HEIGHT + chosen.height * chosen.scale + 0.16 + bob, chosen.group.position.z);
      } else pin.visible = false;
      placeCamera();
      renderer.render(scene, camera);
      placeLabel();
    };

    /* ---------- loop ---------- */
    let raf = 0;
    let last = 0;
    let visible = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // after a long pause (the tab was in the background) carry on rather than jump ahead
      const dt = Math.min((now - last) / 1000, 0.5);
      last = now;
      clockTime += dt;
      if (!dragging) {
        userAngle += spin * dt;
        spin *= Math.exp(-dt * 2.8);
      }
      // the train eases between the two ends of the line and waits a moment at each
      const lap = (clockTime / 15) % 2;
      const along = THREE.MathUtils.smootherstep(lap < 1 ? lap : 2 - lap, 0.08, 0.92);
      train.position.x = -5.2 + along * 10.4;
      crown.rotation.y = clockTime * 0.35;
      // the springs need small steps to stay stable, so a slow device takes several per picture:
      // it shows fewer frames, but the city still builds itself in the same time
      const steps = Math.ceil(dt / 0.04);
      for (let i = 0; i < steps; i++) step(dt / steps, false);
      draw();
    };
    const start = () => {
      if (reduceMotion || raf || !visible || !appeared || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    /** Reduced motion: no loop, just one finished frame whenever something changes. */
    const drawStill = () => {
      if (!reduceMotion) return;
      step(0, true);
      draw();
    };

    /* ---------- pointer: tap, hover and drag ---------- */
    const raycaster = new THREE.Raycaster();
    const point = new THREE.Vector2();
    const targets = [...buildings.map((b) => b.hit), ...pads.map((p) => p.mesh)];
    const under = (e: PointerEvent): { building?: Building; category?: Category } => {
      const r = canvas.getBoundingClientRect();
      point.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(point, camera);
      const first = raycaster.intersectObjects(targets, false)[0];
      return first ? (first.object.userData as { building?: Building; category?: Category }) : {};
    };

    let dragging = false;
    let pressed: { id: number; x: number; lastX: number; lastT: number; y: number } | null = null;
    const setHover = (b: Building | null) => {
      if (hovered === b) return;
      hovered = b;
      drawStill();
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || pressed) return;
      pressed = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastT: e.timeStamp };
      spin = 0;
    };
    const onMove = (e: PointerEvent) => {
      if (!pressed) {
        if (e.pointerType === "mouse") {
          const { building, category: ground } = under(e);
          setHover(building ?? null);
          canvas.style.cursor = building || (ground && ground !== active) ? "pointer" : "grab";
        }
        return;
      }
      if (e.pointerId !== pressed.id) return;
      if (!dragging && Math.abs(e.clientX - pressed.x) > DRAG_THRESHOLD) {
        dragging = true;
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = "grabbing";
        setHover(null);
      }
      if (dragging) {
        const turn = -(e.clientX - pressed.lastX) * 0.0045;
        userAngle += turn;
        const dt = Math.max((e.timeStamp - pressed.lastT) / 1000, 0.008);
        spin = THREE.MathUtils.clamp(spin * 0.6 + (turn / dt) * 0.4, -2.5, 2.5);
        pressed.lastX = e.clientX;
        pressed.lastT = e.timeStamp;
        drawStill();
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!pressed || e.pointerId !== pressed.id) return;
      const tapped = !dragging && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) <= DRAG_THRESHOLD;
      if (dragging && e.timeStamp - pressed.lastT > 80) spin = 0; // held still before letting go
      pressed = null;
      dragging = false;
      canvas.style.cursor = "grab";
      if (!tapped) return;
      const { building, category: ground } = under(e);
      if (building) latest.current.onPickOrg(building.org);
      else if (ground && ground !== active) latest.current.onPickCategory(ground);
    };
    const onCancel = () => {
      pressed = null;
      dragging = false;
      spin = 0;
    };
    const onLeave = () => {
      if (!pressed) setHover(null);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    canvas.addEventListener("pointerleave", onLeave);

    /* ---------- connect to the page ---------- */
    controls.current = {
      show(nextCategory, nextSelected) {
        active = nextCategory;
        chosen = buildings.find((b) => b.org.name === nextSelected) ?? null;
        updateFocusGoal();
        drawStill();
      },
    };

    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      zoom = 1;
      updateFocusGoal();
      if (reduceMotion) drawStill();
      else if (!raf) draw();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();
    focus.copy(focusGoal);
    controls.current.show(latest.current.category, latest.current.selected);

    // the first time a good part of the city is in view, it builds itself
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (entry.intersectionRatio > 0.25) appeared = true;
        if (visible) start();
        else stop();
      },
      { threshold: [0, 0.26] }
    );
    io.observe(mount);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      controls.current = null;
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  if (unavailable) return null;

  return (
    <div ref={mountRef} aria-hidden="true" className={`relative select-none ${className}`}>
      <div
        ref={labelRef}
        className="pointer-events-none absolute left-0 top-0 max-w-[15rem] rounded-xl bg-white px-3.5 py-2 text-center opacity-0 shadow-[0_10px_24px_-10px_rgba(30,33,64,0.6)] transition-opacity duration-150"
      >
        <span data-name className="block text-sm font-bold leading-snug text-black" />
        <span data-kind className="block text-xs font-medium text-black/80" />
      </div>
    </div>
  );
}
