import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/* ============================================================
   GLOBALS
   ============================================================ */
let scene, camera, renderer;
let terrain, water, pollenParticles;
let crops = [], leaves = [], tractor, cattle = [];
let mouseX = 0, mouseY = 0;
let smoothMouseX = 0, smoothMouseY = 0;
let scrollProgress = 0;
const clock = new THREE.Clock();

const PATH = [
  { p: [0, 18, 40], t: [0, 2, 0] },
  { p: [8, 14, 25], t: [-5, 1, -10] },
  { p: [-10, 10, 5], t: [5, 0, -25] },
  { p: [6, 8, -15], t: [0, 2, -40] },
  { p: [0, 12, -40], t: [0, 3, -70] },
];

/* ============================================================
   TERRAIN HEIGHT
   ============================================================ */
function terrainHeight(x, z) {
  let h = 0;
  h += Math.sin(x * 0.03 + 0.5) * Math.cos(z * 0.025) * 4;
  h += Math.sin(x * 0.06 + 1.7) * Math.cos(z * 0.05 + 0.9) * 2;
  h += Math.sin(x * 0.12 + 3.1) * Math.cos(z * 0.1 + 2.1) * 0.8;
  return h;
}

/* ============================================================
   INIT
   ============================================================ */
function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87CEEB);
  scene.fog = new THREE.Fog(0x87CEEB, 80, 250);

  camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 500);
  camera.position.set(...PATH[0].p);

  const canvas = document.getElementById('webgl');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  createLights();
  createSky();
  createTerrain();
  createWater();
  createCropRows();
  createFarmer();
  createTractor();
  createCattle();
  createPollen();
  createFloatingLeaves();
  createTrees();

  addEventListener('resize', onResize);
  addEventListener('mousemove', onMouseMove);

  setupScroll();
  setupUIAnimations();
  simulateLoading();
  animate();
}

/* ============================================================
   LIGHTS — bright daytime sun
   ============================================================ */
function createLights() {
  scene.add(new THREE.AmbientLight(0xfff5e6, 0.8));

  const sun = new THREE.DirectionalLight(0xfffacd, 1.8);
  sun.position.set(40, 60, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.far = 200;
  sun.shadow.camera.left = -80;
  sun.shadow.camera.right = 80;
  sun.shadow.camera.top = 80;
  sun.shadow.camera.bottom = -80;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0x87CEEB, 0.4);
  fill.position.set(-30, 20, -20);
  scene.add(fill);

  const warm = new THREE.HemisphereLight(0x87CEEB, 0x3a7a2a, 0.6);
  scene.add(warm);
}

/* ============================================================
   SKY — gradient dome with clouds
   ============================================================ */
function createSky() {
  const geo = new THREE.SphereGeometry(200, 32, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x1e90ff) },
      uMid: { value: new THREE.Color(0x87CEEB) },
      uBot: { value: new THREE.Color(0xffe4b5) },
    },
    vertexShader: `varying vec3 vWP;void main(){vWP=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform vec3 uTop,uMid,uBot;varying vec3 vWP;void main(){float h=normalize(vWP).y;vec3 c=mix(uBot,uMid,smoothstep(-0.05,0.15,h));c=mix(c,uTop,smoothstep(0.15,0.6,h));gl_FragColor=vec4(c,1.0);}`,
  });
  scene.add(new THREE.Mesh(geo, mat));

  // Clouds — flat white ellipses
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false });
  for (let i = 0; i < 20; i++) {
    const cg = new THREE.SphereGeometry(1, 8, 6);
    cg.scale(3 + Math.random() * 5, 0.6, 1.5 + Math.random() * 2);
    const cloud = new THREE.Mesh(cg, cloudMat.clone());
    cloud.material.opacity = 0.4 + Math.random() * 0.35;
    cloud.position.set((Math.random() - 0.5) * 300, 50 + Math.random() * 40, (Math.random() - 0.5) * 300);
    scene.add(cloud);
  }
}

/* ============================================================
   TERRAIN — bright green farmland
   ============================================================ */
function createTerrain() {
  const geo = new THREE.PlaneGeometry(300, 300, 200, 200);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = terrainHeight(x, z);
    pos.setY(i, y);

    // Crop row stripe pattern
    const stripe = Math.sin(x * 0.8) * 0.5 + 0.5;
    const t = THREE.MathUtils.smoothstep(y, -3, 5);
    const soil = new THREE.Color(0x5a3a1a);
    const crop = new THREE.Color(0x4a9e2a);
    const gold = new THREE.Color(0xc8a832);
    const c = new THREE.Color();
    if (t < 0.4) c.lerpColors(soil, crop, t * 2.5);
    else c.lerpColors(crop, gold, (t - 0.4) * 1.67);
    // Blend stripe for row effect
    const rowColor = new THREE.Color(0x3d8821);
    c.lerp(rowColor, stripe * 0.3);

    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, metalness: 0.0, flatShading: false,
  }));
  terrain.receiveShadow = true;
  scene.add(terrain);
}

/* ============================================================
   WATER — winding river with animated flow shader
   ============================================================ */
function createWater() {
  // River as a long subdivided plane for wave animation
  const riverLength = 300, riverWidth = 14, segX = 200, segZ = 8;
  const geo = new THREE.PlaneGeometry(riverLength, riverWidth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  // Curve the river slightly by offsetting Z based on X
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    // Gentle S-curve
    const zOffset = Math.sin(x * 0.02) * 8;
    pos.setZ(i, pos.getZ(i) + zOffset);
    // Match terrain height slightly above ground
    const ht = terrainHeight(x, pos.getZ(i));
    pos.setY(i, Math.max(ht + 0.1, 0.1));
  }
  geo.computeVertexNormals();

  // Custom shader for animated water flow
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x1a7ab8) },
      uColorDeep: { value: new THREE.Color(0x0a3b59) },
      uOpacity: { value: 0.85 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        // Gentle wave displacement
        float wave = sin(p.x * 0.3 + uTime * 2.0) * 0.15
                   + sin(p.x * 0.7 + uTime * 3.0) * 0.08
                   + sin(p.z * 1.5 + uTime * 1.5) * 0.05;
        p.y += wave;
        vWave = wave;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uColorDeep;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        // Flowing pattern using UV offset
        float flow = vUv.x * 12.0 - uTime * 1.5;
        // Ripple lines
        float ripple1 = sin(flow) * 0.5 + 0.5;
        float ripple2 = sin(flow * 2.3 + 1.5) * 0.5 + 0.5;
        float ripple3 = sin(vUv.y * 8.0 + uTime * 0.8) * 0.5 + 0.5;
        float pattern = ripple1 * 0.4 + ripple2 * 0.3 + ripple3 * 0.3;
        // Color mix
        vec3 col = mix(uColorDeep, uColor, pattern);
        // Specular highlight shimmer
        float spec = pow(max(sin(flow * 3.0 + uTime * 2.0) * 0.5 + 0.5, 0.0), 8.0);
        col += vec3(1.0, 1.0, 0.95) * spec * 0.4;
        // Edge fade for natural blending
        float edgeFade = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        gl_FragColor = vec4(col, uOpacity * edgeFade * (0.7 + vWave * 0.8));
      }
    `,
  });

  water = new THREE.Mesh(geo, waterMat);
  water.receiveShadow = true;
  scene.add(water);

  // River banks — thicker, lighter sandy/dirt strips along edges to define the river well
  const bankMat = new THREE.MeshStandardMaterial({ color: 0xaa8c5a, roughness: 0.95 });
  for (let side = -1; side <= 1; side += 2) {
    const bankGeo = new THREE.PlaneGeometry(riverLength, 3, segX, 1);
    bankGeo.rotateX(-Math.PI / 2);
    const bPos = bankGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const x = bPos.getX(i);
      const zOff = Math.sin(x * 0.02) * 8 + side * (riverWidth / 2 + 0.5);
      bPos.setZ(i, zOff);
      const ht = terrainHeight(x, zOff);
      bPos.setY(i, ht + 0.2);
    }
    bankGeo.computeVertexNormals();
    const bank = new THREE.Mesh(bankGeo, bankMat);
    bank.receiveShadow = true;
    scene.add(bank);
  }
}

/* ============================================================
   CROPS — instanced rows of wheat/rice plants
   ============================================================ */
function createCropRows() {
  const stalkGeo = new THREE.CylinderGeometry(0.03, 0.06, 1, 4);
  const headGeo = new THREE.SphereGeometry(0.12, 5, 4);
  headGeo.scale(1, 2, 1);
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x7aaa30, roughness: 0.8 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xd4aa30, roughness: 0.7 });

  for (let row = -60; row < 60; row += 3) {
    for (let col = -80; col < -5; col += 2.5) {
      if (Math.random() > 0.7) continue;
      const x = row + (Math.random() - 0.5) * 0.8;
      const z = col + (Math.random() - 0.5) * 0.8;
      const y = terrainHeight(x, z);
      const h = 1.2 + Math.random() * 1.5;

      const group = new THREE.Group();
      const stalk = new THREE.Mesh(stalkGeo.clone(), stalkMat);
      stalk.scale.y = h;
      stalk.position.y = h * 0.5;
      group.add(stalk);

      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = h + 0.15;
      group.add(head);

      group.position.set(x, y, z);
      group.userData = { swayPhase: Math.random() * Math.PI * 2, swaySpeed: 0.5 + Math.random() * 0.5 };
      scene.add(group);
      crops.push(group);
    }
  }

  // Second field (right side, after river)
  for (let row = -60; row < 60; row += 3) {
    for (let col = 15; col < 80; col += 2.5) {
      if (Math.random() > 0.7) continue;
      const x = row + (Math.random() - 0.5) * 0.8;
      const z = col + (Math.random() - 0.5) * 0.8;
      const y = terrainHeight(x, z);
      const h = 1.0 + Math.random() * 1.2;
      const group = new THREE.Group();
      const s = new THREE.Mesh(stalkGeo.clone(), new THREE.MeshStandardMaterial({ color: 0x2d8a2d, roughness: 0.8 }));
      s.scale.y = h; s.position.y = h * 0.5;
      group.add(s);
      // Rice-like drooping head
      const rHead = new THREE.Mesh(headGeo, new THREE.MeshStandardMaterial({ color: 0x88bb44, roughness: 0.7 }));
      rHead.position.y = h + 0.1; rHead.rotation.z = 0.3;
      group.add(rHead);
      group.position.set(x, y, z);
      group.userData = { swayPhase: Math.random() * Math.PI * 2, swaySpeed: 0.4 + Math.random() * 0.4 };
      scene.add(group);
      crops.push(group);
    }
  }
}

/* ============================================================
   FARMER — simple figure standing in the field
   ============================================================ */
function createFarmer() {
  const farmer = new THREE.Group();
  // Body
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.25, 1.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.9 })
  );
  body.position.y = 1.6;
  farmer.add(body);
  // Head
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xd2a679, roughness: 0.8 })
  );
  head.position.y = 2.55;
  farmer.add(head);
  // Hat
  const brim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 0.05, 12),
    new THREE.MeshStandardMaterial({ color: 0xc8a84e, roughness: 0.85 })
  );
  brim.position.y = 2.75;
  farmer.add(brim);
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.35, 0.3, 8),
    new THREE.MeshStandardMaterial({ color: 0xc8a84e, roughness: 0.85 })
  );
  top.position.y = 2.9;
  farmer.add(top);
  // Legs
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3a5c3a, roughness: 0.9 });
  const legGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.9, 6);
  const l1 = new THREE.Mesh(legGeo, legMat); l1.position.set(-0.12, 0.45, 0); farmer.add(l1);
  const l2 = new THREE.Mesh(legGeo, legMat); l2.position.set(0.12, 0.45, 0); farmer.add(l2);
  // Tool (hoe)
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 2, 4),
    new THREE.MeshStandardMaterial({ color: 0x8B6914 })
  );
  stick.position.set(0.5, 1.6, 0); stick.rotation.z = -0.4;
  farmer.add(stick);

  const fx = 8, fz = -20;
  farmer.position.set(fx, terrainHeight(fx, fz), fz);
  farmer.castShadow = true;
  scene.add(farmer);
}

/* ============================================================
   TRACTOR — simple low-poly vehicle driving across the field
   ============================================================ */
function createTractor() {
  tractor = new THREE.Group();
  
  // Body (red engine block)
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 1.2), bodyMat);
  body.position.set(0, 1.2, 0);
  body.castShadow = true;
  tractor.add(body);
  
  // Cab (grey/glass)
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1.2, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x8899aa, roughness: 0.2, transparent: true, opacity: 0.8 })
  );
  cab.position.set(-0.5, 2.4, 0);
  cab.castShadow = true;
  tractor.add(cab);
  
  // Roof (white/red)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 1.3), bodyMat);
  roof.position.set(-0.5, 3.05, 0);
  roof.castShadow = true;
  tractor.add(roof);

  // Exhaust pipe
  const exhaust = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1, 8),
    new THREE.MeshStandardMaterial({ color: 0x333333 })
  );
  exhaust.position.set(0.6, 2.2, 0.3);
  tractor.add(exhaust);

  // Wheels
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 });
  const backWheelGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.4, 16);
  backWheelGeo.rotateX(Math.PI / 2);
  const frontWheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16);
  frontWheelGeo.rotateX(Math.PI / 2);

  const wBL = new THREE.Mesh(backWheelGeo, tireMat); wBL.position.set(-0.6, 0.8, 0.7); tractor.add(wBL);
  const wBR = new THREE.Mesh(backWheelGeo, tireMat); wBR.position.set(-0.6, 0.8, -0.7); tractor.add(wBR);
  const wFL = new THREE.Mesh(frontWheelGeo, tireMat); wFL.position.set(0.8, 0.5, 0.6); tractor.add(wFL);
  const wFR = new THREE.Mesh(frontWheelGeo, tireMat); wFR.position.set(0.8, 0.5, -0.6); tractor.add(wFR);

  // Store wheels for rotation and setup animation state
  tractor.userData = { wheels: [wBL, wBR, wFL, wFR], t: 0 };
  tractor.scale.set(0.8, 0.8, 0.8);
  
  // Initial position
  tractor.position.set(-50, 0, -15);
  scene.add(tractor);
}

/* ============================================================
   CATTLE — simple low-poly cows grazing
   ============================================================ */
function createCattle() {
  const positions = [
    [-15, 12], [-10, 14], [-12, 18], [25, -25], [28, -20]
  ];
  
  const cowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const spotMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });

  positions.forEach(([x, z]) => {
    const cow = new THREE.Group();
    
    // Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.7), cowMat);
    body.position.y = 0.8;
    body.castShadow = true;
    cow.add(body);
    
    // Spot
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), spotMat);
    spot.rotation.y = Math.PI / 2;
    spot.position.set(0.71, 0.8, 0.1);
    cow.add(spot);

    // Head
    const headGroup = new THREE.Group();
    headGroup.position.set(-0.8, 1.0, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.5), headMat);
    headGroup.add(head);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.4), new THREE.MeshStandardMaterial({ color: 0xffcccc }));
    snout.position.set(-0.3, -0.15, 0);
    headGroup.add(snout);
    cow.add(headGroup);
    
    // Legs
    const legGeo = new THREE.BoxGeometry(0.2, 0.6, 0.2);
    const fl = new THREE.Mesh(legGeo, legMat); fl.position.set(-0.5, 0.3, 0.25); fl.castShadow = true; cow.add(fl);
    const fr = new THREE.Mesh(legGeo, legMat); fr.position.set(-0.5, 0.3, -0.25); fr.castShadow = true; cow.add(fr);
    const bl = new THREE.Mesh(legGeo, legMat); bl.position.set(0.5, 0.3, 0.25); bl.castShadow = true; cow.add(bl);
    const br = new THREE.Mesh(legGeo, legMat); br.position.set(0.5, 0.3, -0.25); br.castShadow = true; cow.add(br);

    const y = terrainHeight(x, z);
    cow.position.set(x, y, z);
    cow.rotation.y = Math.random() * Math.PI * 2;
    
    cow.userData = { head: headGroup, baseRotY: cow.rotation.y, grazePhase: Math.random() * 10 };
    scene.add(cow);
    cattle.push(cow);
  });
}

/* ============================================================
   POLLEN / SEEDS — floating golden particles
   ============================================================ */
function createPollen() {
  const count = 1500;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 200;
    pos[i * 3 + 1] = Math.random() * 30 + 2;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 200;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,240,180,0.9)'); g.addColorStop(1, 'transparent');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);

  pollenParticles = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.4, map: new THREE.CanvasTexture(canvas),
    transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(pollenParticles);
}

/* ============================================================
   FLOATING LEAVES
   ============================================================ */
function createFloatingLeaves() {
  const colors = [0x4a9e2a, 0x6aaa3a, 0x88bb44];
  for (let i = 0; i < 25; i++) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.quadraticCurveTo(0.12, 0.25, 0, 0.5); s.quadraticCurveTo(-0.12, 0.25, 0, 0);
    const geo = new THREE.ShapeGeometry(s);
    const sc = 0.3 + Math.random() * 0.5;
    geo.scale(sc, sc, sc);
    const leaf = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color: colors[i % 3], side: THREE.DoubleSide, transparent: true, opacity: 0.8
    }));
    const x = (Math.random() - 0.5) * 80, z = (Math.random() - 0.5) * 100;
    leaf.position.set(x, terrainHeight(x, z) + 3 + Math.random() * 10, z);
    leaf.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    leaf.userData = { baseY: leaf.position.y, baseX: x, speed: 0.2 + Math.random() * 0.3, phase: Math.random() * 6.28 };
    scene.add(leaf);
    leaves.push(leaf);
  }
}

/* ============================================================
   TREES — simple low-poly trees along edges
   ============================================================ */
function createTrees() {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7a2d, roughness: 0.8 });
  const positions = [
    [-40, -60], [-35, -70], [-50, -50], [40, -65], [45, -55], [50, -75],
    [-55, -30], [55, -35], [-45, 30], [50, 25], [-50, 50], [48, 55],
  ];
  positions.forEach(([x, z]) => {
    const y = terrainHeight(x, z);
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 4, 6), trunkMat);
    trunk.position.y = 2; trunk.castShadow = true;
    tree.add(trunk);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(2.5, 8, 6), leafMat);
    crown.position.y = 5.5; crown.castShadow = true;
    tree.add(crown);
    tree.position.set(x, y, z);
    scene.add(tree);
  });
}

/* ============================================================
   CAMERA PATH
   ============================================================ */
function updateCamera(progress) {
  const n = PATH.length - 1;
  const scaled = progress * n;
  const i = Math.min(Math.floor(scaled), n - 1);
  const t = scaled - i;
  const st = t * t * (3 - 2 * t);
  const p0 = PATH[i].p, p1 = PATH[i + 1].p, t0 = PATH[i].t, t1 = PATH[i + 1].t;
  camera.position.set(
    THREE.MathUtils.lerp(p0[0], p1[0], st),
    THREE.MathUtils.lerp(p0[1], p1[1], st),
    THREE.MathUtils.lerp(p0[2], p1[2], st)
  );
  camera.lookAt(new THREE.Vector3(
    THREE.MathUtils.lerp(t0[0], t1[0], st),
    THREE.MathUtils.lerp(t0[1], t1[1], st),
    THREE.MathUtils.lerp(t0[2], t1[2], st)
  ));
  camera.position.x += smoothMouseX * 1.2;
  camera.position.y += smoothMouseY * 0.6;
}

/* ============================================================
   SCROLL
   ============================================================ */
function setupScroll() {
  ScrollTrigger.create({ trigger: '#content', start: 'top top', end: 'bottom bottom', scrub: 0.8,
    onUpdate: (self) => { scrollProgress = self.progress; }
  });
  ScrollTrigger.create({ trigger: '#content', start: 'top top', end: 'bottom bottom', scrub: 0,
    onUpdate: (self) => { document.getElementById('scroll-fill').style.width = (self.progress * 100) + '%'; }
  });
}

/* ============================================================
   UI ANIMATIONS
   ============================================================ */
function setupUIAnimations() {
  const heroTL = gsap.timeline({ delay: 2.5 });
  heroTL
    .to('.hero-tag', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' })
    .to('.hero-title', { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, '-=0.5')
    .to('.hero-sub', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, '-=0.6')
    .to('.hero-stats', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, '-=0.5')
    .to('.scroll-hint', { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, '-=0.3');
  gsap.to('#nav', { delay: 3, className: '+=visible', duration: 0 });

  const visTL = gsap.timeline({ scrollTrigger: { trigger: '#vision', start: 'top 75%', end: 'top 20%', scrub: 1 } });
  visTL.to('#vision .sec-tag', { opacity: 1, y: 0, duration: 1 })
    .to('#vision .sec-title', { opacity: 1, y: 0, duration: 1 }, '-=0.7')
    .to('#vision .sec-desc', { opacity: 1, y: 0, duration: 1 }, '-=0.7');
  document.querySelectorAll('.v-card').forEach((card, i) => {
    gsap.to(card, { opacity: 1, y: 0, duration: 1, scrollTrigger: { trigger: card, start: 'top 85%', end: 'top 50%', scrub: 1 }, delay: i * 0.1 });
  });

  const featTL = gsap.timeline({ scrollTrigger: { trigger: '#features', start: 'top 75%', end: 'top 25%', scrub: 1 } });
  featTL.to('#features .sec-tag', { opacity: 1, y: 0, duration: 1 }).to('#features .sec-title', { opacity: 1, y: 0, duration: 1 }, '-=0.7');
  document.querySelectorAll('.f-card').forEach((card) => {
    gsap.to(card, { opacity: 1, y: 0, duration: 1, scrollTrigger: { trigger: card, start: 'top 88%', end: 'top 55%', scrub: 1 } });
  });

  const techTL = gsap.timeline({ scrollTrigger: { trigger: '#technology', start: 'top 75%', end: 'top 25%', scrub: 1 } });
  techTL.to('#technology .sec-tag', { opacity: 1, y: 0, duration: 1 }).to('#technology .sec-title', { opacity: 1, y: 0, duration: 1 }, '-=0.7');
  document.querySelectorAll('.t-step').forEach((step) => {
    gsap.to(step, { opacity: 1, x: 0, duration: 1, scrollTrigger: { trigger: step, start: 'top 85%', end: 'top 55%', scrub: 1 } });
  });

  const ctaTL = gsap.timeline({ scrollTrigger: { trigger: '#contact', start: 'top 70%', end: 'top 30%', scrub: 1 } });
  ctaTL.to('#contact .sec-tag', { opacity: 1, y: 0, duration: 1 })
    .to('#contact .sec-title', { opacity: 1, y: 0, duration: 1 }, '-=0.7')
    .to('#contact .sec-desc', { opacity: 1, y: 0, duration: 1 }, '-=0.7')
    .to('.cta-actions', { opacity: 1, y: 0, duration: 1 }, '-=0.5')
    .to('.cta-footer', { opacity: 1, y: 0, duration: 0.8 }, '-=0.5');
}

/* ============================================================
   LOADER
   ============================================================ */
function simulateLoading() {
  const bar = document.getElementById('loader-bar');
  let p = 0;
  const iv = setInterval(() => {
    p += Math.random() * 15 + 5;
    if (p >= 100) { p = 100; clearInterval(iv); bar.style.width = '100%'; setTimeout(() => document.getElementById('loader').classList.add('hidden'), 400); }
    bar.style.width = p + '%';
  }, 200);
}

/* ============================================================
   EVENTS
   ============================================================ */
function onResize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
function onMouseMove(e) {
  mouseX = (e.clientX / innerWidth - 0.5) * 2;
  mouseY = (e.clientY / innerHeight - 0.5) * 2;
}

/* ============================================================
   ANIMATE
   ============================================================ */
function animate() {
  requestAnimationFrame(animate);
  const time = clock.getElapsedTime();
  smoothMouseX += (mouseX - smoothMouseX) * 0.05;
  smoothMouseY += (mouseY - smoothMouseY) * 0.05;
  updateCamera(scrollProgress);

  // Water flow & shimmer
  if (water && water.material.uniforms) {
    water.material.uniforms.uTime.value = time;
  } else if (water) {
    water.material.opacity = 0.6 + Math.sin(time * 2) * 0.1;
  }

  // Pollen drift
  if (pollenParticles) {
    pollenParticles.rotation.y = time * 0.008;
    pollenParticles.position.y = Math.sin(time * 0.15) * 0.3;
  }

  // Crop sway
  crops.forEach(c => {
    c.rotation.z = Math.sin(time * c.userData.swaySpeed + c.userData.swayPhase) * 0.04;
    c.rotation.x = Math.sin(time * c.userData.swaySpeed * 0.6 + c.userData.swayPhase) * 0.02;
  });

  // Leaves drift
  leaves.forEach(l => {
    l.position.y = l.userData.baseY + Math.sin(time * l.userData.speed + l.userData.phase) * 1;
    l.position.x = l.userData.baseX + Math.sin(time * 0.15 + l.userData.phase) * 2;
    l.rotation.x += 0.006; l.rotation.z += 0.009;
  });

  // Tractor animation - very slow
  if (tractor) {
    tractor.userData.t += 0.0004;
    const pathDistance = 140;
    // Drive from left to right (x: -70 to 70), loop back
    const x = -70 + (tractor.userData.t * pathDistance) % pathDistance;
    const z = -12; // drive just behind the crops
    
    // Sample height for current and next position to align pitch
    const y = terrainHeight(x, z);
    const nextY = terrainHeight(x + 1.0, z);
    
    tractor.position.set(x, y, z);
    tractor.rotation.z = Math.atan2(y - nextY, 1.0); // pitch to follow terrain

    // Rotate wheels (wheel radius is approx 0.8 for back wheels)
    const wheelSpeed = -0.01;
    tractor.userData.wheels.forEach(w => {
      w.rotation.x += wheelSpeed;
    });
  }

  // Cattle grazing animation
  cattle.forEach(cow => {
    // Slowly nod head to simulate grazing
    cow.userData.head.rotation.z = Math.sin(time * 0.5 + cow.userData.grazePhase) * 0.2 - 0.2;
    // Tiny subtle body idle movement
    cow.rotation.z = Math.sin(time * 1.2 + cow.userData.grazePhase) * 0.02;
  });

  renderer.render(scene, camera);
}

init();
