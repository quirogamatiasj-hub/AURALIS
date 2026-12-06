"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { BANDS } from "@/lib/player";
import { useReducedMotion } from "./motion";

interface SonicCoreProps {
  getBands: () => Float32Array | null;
  getProgress: () => { current: number; duration: number };
  playing: boolean;
  className?: string;
}

const EMBER = new THREE.Color("#ff5a2c");
const AMBER = new THREE.Color("#ffc24b");
const MINT = new THREE.Color("#57e6c2");

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vDisp;

  float hash(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash(i);
    float n100 = hash(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 pos = position;
    float n = noise(pos * 1.9 + vec3(0.0, uTime * 0.35, uTime * 0.2));
    float ripple = sin(pos.y * 7.0 + uTime * 2.2) * 0.5 + 0.5;
    float disp = (n - 0.5) * (0.34 + uBass * 0.85) + ripple * uMid * 0.16;
    disp += uTreble * 0.05 * sin(pos.x * 22.0 + uTime * 4.0);
    vec3 displaced = pos + normal * disp;
    vDisp = disp;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(displaced, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform float uLevel;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vDisp;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fresnel = pow(1.0 - clamp(dot(normalize(vNormal), viewDir), 0.0, 1.0), 2.4);
    float heat = clamp(vDisp * 2.1 + 0.35, 0.0, 1.0);
    vec3 color = mix(uColorA, uColorB, heat);
    color = mix(color, uColorC, fresnel * 0.9);
    color += uLevel * 0.22 * uColorB;
    float scan = 0.5 + 0.5 * sin(vWorld.y * 26.0 - uTime * 3.0);
    color += scan * 0.035 * uColorC;
    gl_FragColor = vec4(color, 1.0);
  }
`;

function makeSprite() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,194,75,0.75)");
  gradient.addColorStop(1, "rgba(255,90,44,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function SonicCore({ getBands, getProgress, playing, className = "" }: SonicCoreProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const stateRef = useRef({ playing, getBands, getProgress });
  stateRef.current = { playing, getBands, getProgress };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let width = mount.clientWidth || 640;
    let height = mount.clientHeight || 640;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x08080a, 0.055);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.15, 7.2);

    const world = new THREE.Group();
    scene.add(world);

    /* ---- reactive core ---- */
    const coreUniforms = {
      uTime: { value: 0 },
      uBass: { value: 0 },
      uMid: { value: 0 },
      uTreble: { value: 0 },
      uLevel: { value: 0 },
      uColorA: { value: new THREE.Color("#3a0d05") },
      uColorB: { value: EMBER.clone() },
      uColorC: { value: AMBER.clone() },
    };
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.28, 4),
      new THREE.ShaderMaterial({
        uniforms: coreUniforms,
        vertexShader,
        fragmentShader,
      }),
    );
    world.add(core);

    /* ---- wire shell ---- */
    const shell = new THREE.LineSegments(
      new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(2.15, 1)),
      new THREE.LineBasicMaterial({
        color: MINT,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    world.add(shell);

    /* ---- orbital rings ---- */
    const ringGroup = new THREE.Group();
    const ringColors = [EMBER, AMBER, MINT];
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.6 + i * 0.34, 0.012 + i * 0.004, 8, 180),
        new THREE.MeshBasicMaterial({
          color: ringColors[i],
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      ring.rotation.set(Math.PI / 2.2 + i * 0.35, i * 0.6, i * 0.2);
      rings.push(ring);
      ringGroup.add(ring);
    }
    world.add(ringGroup);

    /* ---- 96 band circular equaliser ---- */
    const barGeo = new THREE.BoxGeometry(0.055, 1, 0.055);
    barGeo.translate(0, 0.5, 0);
    const barMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bars = new THREE.InstancedMesh(barGeo, barMat, BANDS);
    bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    bars.frustumCulled = false;
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    for (let i = 0; i < BANDS; i++) {
      const t = i / (BANDS - 1);
      tmpColor.copy(EMBER).lerp(AMBER, Math.min(1, t * 1.7)).lerp(MINT, Math.max(0, t - 0.62) * 2.4);
      bars.setColorAt(i, tmpColor);
    }
    if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
    const barRing = new THREE.Group();
    barRing.rotation.x = -0.42;
    barRing.add(bars);
    world.add(barRing);

    /* ---- particle halo ---- */
    const particleCount = 1400;
    const positions = new Float32Array(particleCount * 3);
    const seeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const radius = 3.1 + Math.random() * 3.4;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi) * 0.75;
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
      seeds[i] = Math.random();
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const sprite = makeSprite();
    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({
        size: 0.085,
        map: sprite,
        color: 0xffd9a8,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      }),
    );
    scene.add(particles);

    /* ---- pointer parallax ---- */
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointer = (event: PointerEvent) => {
      pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    /* ---- resize ---- */
    const resize = () => {
      if (!mount) return;
      width = mount.clientWidth || width;
      height = mount.clientHeight || height;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    /* ---- visibility gating ---- */
    let visible = true;
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 },
    );
    io.observe(mount);

    /* ---- smooth analysis values ---- */
    const smooth = { bass: 0, mid: 0, treble: 0, level: 0 };
    const fallback = new Float32Array(BANDS);
    const clock = new THREE.Clock();
    let raf = 0;
    let elapsed = 0;

    const analyse = (time: number) => {
      const bands = stateRef.current.getBands();
      let source: Float32Array = bands ?? fallback;
      let sum = 0;
      if (source) {
        for (let i = 0; i < source.length; i++) sum += source[i];
      }
      const silent = !source || sum < 0.6;
      if (silent) {
        // procedural spectrum keeps the sculpture alive when there is no audio signal
        const intensity = stateRef.current.playing ? 1 : 0.32;
        for (let i = 0; i < BANDS; i++) {
          const t = i / BANDS;
          const wave =
            Math.abs(Math.sin(time * (1.1 + t * 2.3) + i * 0.35)) * 0.55 +
            Math.abs(Math.sin(time * 0.6 + i * 0.11)) * 0.35 +
            Math.abs(Math.sin(time * 2.7 + i * 0.9)) * 0.18;
          fallback[i] = wave * intensity * (1 - t * 0.45);
        }
        source = fallback;
      }

      let bass = 0;
      let mid = 0;
      let treble = 0;
      const bassEnd = Math.max(2, Math.floor(BANDS * 0.09));
      const midEnd = Math.max(bassEnd + 2, Math.floor(BANDS * 0.4));
      for (let i = 0; i < BANDS; i++) {
        const v = source[i];
        if (i < bassEnd) bass += v;
        else if (i < midEnd) mid += v;
        else treble += v;
      }
      bass /= bassEnd;
      mid /= midEnd - bassEnd;
      treble /= BANDS - midEnd;
      const level = (bass * 0.6 + mid * 0.3 + treble * 0.1) * (silent ? 0.75 : 1);

      const k = 0.16;
      smooth.bass += (bass - smooth.bass) * k;
      smooth.mid += (mid - smooth.mid) * k;
      smooth.treble += (treble - smooth.treble) * (k * 1.6);
      smooth.level += (level - smooth.level) * k;
      return { source, smoothLevel: level };
    };

    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      elapsed += delta;
      const time = elapsed;

      const { source } = analyse(time);
      const { progress } = (() => {
        const p = stateRef.current.getProgress();
        const dur = p.duration > 0 ? p.duration : 1;
        return { progress: Math.min(1, p.current / dur) };
      })();

      coreUniforms.uTime.value = time;
      coreUniforms.uBass.value = smooth.bass;
      coreUniforms.uMid.value = smooth.mid;
      coreUniforms.uTreble.value = smooth.treble;
      coreUniforms.uLevel.value = smooth.level;

      core.rotation.y += delta * (0.18 + smooth.level * 0.5);
      core.rotation.x += delta * 0.06;
      const pulse = 1 + smooth.bass * 0.14;
      core.scale.setScalar(pulse);

      shell.rotation.y -= delta * 0.12;
      shell.rotation.z += delta * 0.05;
      const shellScale = 1 + smooth.mid * 0.1;
      shell.scale.setScalar(shellScale);
      (shell.material as THREE.LineBasicMaterial).opacity = 0.16 + smooth.level * 0.4;

      rings.forEach((ring, i) => {
        ring.rotation.z += delta * (0.12 + i * 0.06) * (i % 2 === 0 ? 1 : -1);
        ring.rotation.y += delta * 0.05;
        const s = 1 + smooth.bass * 0.05 * (i + 1);
        ring.scale.setScalar(s);
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.3 + smooth.treble * 0.7;
      });

      const radius = 2.95;
      for (let i = 0; i < BANDS; i++) {
        const angle = (i / BANDS) * Math.PI * 2;
        const value = source[i] ?? 0;
        const h = 0.08 + Math.pow(value, 1.35) * 1.9;
        dummy.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
        dummy.rotation.set(0, -angle, 0);
        dummy.scale.set(1 + value * 0.9, h, 1 + value * 0.9);
        dummy.updateMatrix();
        bars.setMatrixAt(i, dummy.matrix);
      }
      bars.instanceMatrix.needsUpdate = true;
      barRing.rotation.y += delta * 0.22;
      barMat.opacity = 0.55 + smooth.level * 0.45;

      particles.rotation.y += delta * 0.035;
      particles.rotation.x = Math.sin(time * 0.12) * 0.12;
      const pMat = particles.material as THREE.PointsMaterial;
      pMat.size = 0.07 + smooth.bass * 0.09;
      pMat.opacity = 0.45 + smooth.treble * 0.55;

      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      world.rotation.y = pointer.x * 0.35 + progress * Math.PI * 0.5;
      world.rotation.x = -pointer.y * 0.22;
      camera.position.x = pointer.x * 0.6;
      camera.position.y = 0.15 - pointer.y * 0.4;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };

    resize();
    if (reduced) {
      analyse(0);
      renderer.render(scene, camera);
    } else {
      frame();
    }

    const onVisibility = () => {
      if (!document.hidden && reduced) renderer.render(scene, camera);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      observer.disconnect();
      io.disconnect();
      core.geometry.dispose();
      (core.material as THREE.Material).dispose();
      shell.geometry.dispose();
      (shell.material as THREE.Material).dispose();
      rings.forEach((ring) => {
        ring.geometry.dispose();
        (ring.material as THREE.Material).dispose();
      });
      barGeo.dispose();
      barMat.dispose();
      particleGeo.dispose();
      (particles.material as THREE.Material).dispose();
      sprite?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, [reduced]);

  return <div ref={mountRef} className={className} aria-hidden="true" />;
}
