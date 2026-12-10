
const $ = id => document.getElementById(id);

let scene, camera, renderer;
let wheel, rotor, motor, inverter, battery;
let paused = false;
let angle = 0;
let zoom = 1;
let elapsed = 0;
let lastTime = 0;

// ---------------- 3D LAB INITIALIZATION ----------------

function initLab() {
  const container = $("scene");

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x061326, 18, 45);

  camera = new THREE.PerspectiveCamera(
    42,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );

  camera.position.set(0, 5.5, 14);
  camera.lookAt(0, 1.5, 0);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;

  container.appendChild(renderer.domElement);

  // Lighting
  scene.add(new THREE.HemisphereLight(0x8acfff, 0x07101f, 1.5));

  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(-5, 9, 8);
  scene.add(light);

  const blueLight = new THREE.PointLight(0x00bfff, 3, 20);
  blueLight.position.set(0, 4, 2);
  scene.add(blueLight);

  // Floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 50),
    new THREE.MeshStandardMaterial({
      color: 0x071326,
      roughness: 0.8
    })
  );

  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.12;
  scene.add(floor);

  const grid = new THREE.GridHelper(40, 40, 0x07507c, 0x102b48);
  grid.position.y = -0.1;
  scene.add(grid);

  // Test bench
  makeBox(0, 0, -0.2, 13, 0.25, 3.3, 0x08101d);

  [-5.5, 5.5].forEach(x => {
    [-1.1, 1.1].forEach(z => {
      makeBox(x, -0.75, z, 0.25, 1.5, 0.28, 0x050b15);
    });
  });

  // Vertical supports
  [-5.1, 5.1].forEach(x => {
    makeBox(x, 2.3, -0.1, 0.06, 4.5, 0.08, 0x0878b9);
  });

  // Wheel assembly
  wheel = new THREE.Group();
  wheel.position.set(-3.5, 1.4, 0.2);
  scene.add(wheel);

  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.19, 16, 64),
    new THREE.MeshStandardMaterial({
      color: 0x101923,
      roughness: 0.9
    })
  );

  tire.rotation.y = Math.PI / 2;
  wheel.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.12, 48),
    new THREE.MeshStandardMaterial({
      color: 0x28617c,
      metalness: 0.9,
      roughness: 0.25
    })
  );

  rim.rotation.x = Math.PI / 2;
  wheel.add(rim);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.22, 32),
    new THREE.MeshStandardMaterial({
      color: 0x09baff,
      metalness: 0.8
    })
  );

  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);

  // Wheel spokes
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;

    const spoke = makeBoxMesh(0.07, 0.86, 0.07, 0x2585a8);

    spoke.position.set(
      Math.cos(a) * 0.32,
      Math.sin(a) * 0.32,
      0
    );

    spoke.rotation.z = a;
    wheel.add(spoke);
  }

  // Brake rotor
  rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.43, 0.43, 0.075, 48),
    new THREE.MeshStandardMaterial({
      color: 0x899eaa,
      metalness: 0.9,
      roughness: 0.25
    })
  );

  rotor.rotation.x = Math.PI / 2;
  rotor.position.z = 0.12;
  wheel.add(rotor);

  // Hydraulic caliper
  const caliper = makeBoxMesh(0.36, 0.55, 0.34, 0xe19b27);
  caliper.position.set(0.46, 0.1, 0.16);
  wheel.add(caliper);

  // Connecting shaft
  makeCylinder(-1.3, 1.35, 0.2, 0.34, 1.55, 0x17617d);

  // PMSM motor assembly
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.43, 0.17, 36),
      new THREE.MeshStandardMaterial({
        color: i % 2 ? 0x12526d : 0x1d7893,
        metalness: 0.8,
        roughness: 0.3
      })
    );

    ring.rotation.x = Math.PI / 2;
    ring.position.set(-0.55 + i * 0.31, 1.35, 0.2);
    scene.add(ring);
  }

  motor = makeBox(0.85, 1.35, 0.2, 1.15, 0.9, 0.75, 0x071b2b);

  // Inverter
  inverter = makeBox(2.9, 1.25, 0.2, 1.45, 0.85, 0.85, 0x08182a);

  // Battery pack
  battery = makeBox(4.65, 1.25, 0.2, 1.7, 1.05, 1, 0x081b25);

  for (let i = 0; i < 7; i++) {
    makeBox(4 + i * 0.21, 1.29, 0.73, 0.12, 0.55, 0.12, 0x00b77b);
  }

  // Dashboard screens
  makeScreen(-3.1, 3.55, "TORQUE SPLIT WAVEFORM", 0);
  makeScreen(0, 3.55, "BATTERY SOC & REGEN POWER", 1);
  makeScreen(3.1, 3.55, "ROAD FRICTION / μ", 2);

  // Energy transfer cable
  const points = [
    [-2.5, 0.8, 0.8],
    [-2.1, 0.45, 0.8],
    [-1.7, 0.8, 0.8],
    [-1.3, 0.45, 0.8],
    [-0.9, 0.8, 0.8],
    [-0.5, 0.45, 0.8],
    [0, 0.8, 0.8],
    [0.5, 0.45, 0.8],
    [1, 0.8, 0.8],
    [1.5, 0.45, 0.8],
    [2, 0.8, 0.8],
    [2.5, 0.45, 0.8],
    [3, 0.8, 0.8]
  ].map(p => new THREE.Vector3(...p));

  const curve = new THREE.CatmullRomCurve3(points);

  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 80, 0.035, 8, false),
    new THREE.MeshStandardMaterial({
      color: 0x05aaff,
      emissive: 0x006b9c
    })
  );

  scene.add(cable);

  // Green cable indicators
  for (let i = 0; i < 13; i++) {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 12),
      new THREE.MeshStandardMaterial({
        color: 0x00e58a,
        emissive: 0x00a85c
      })
    );

    dot.position.copy(curve.getPoint(i / 12));
    scene.add(dot);
  }

  // Mouse camera controls
  let dragging = false;
  let lastX = 0;

  renderer.domElement.addEventListener("pointerdown", e => {
    dragging = true;
    lastX = e.clientX;
  });

  renderer.domElement.addEventListener("pointermove", e => {
    if (!dragging) return;

    angle += (e.clientX - lastX) * 0.006;
    lastX = e.clientX;
    updateCamera();
  });

  window.addEventListener("pointerup", () => dragging = false);

  renderer.domElement.addEventListener("wheel", e => {
    zoom = Math.max(0.65, Math.min(1.5, zoom + (e.deltaY > 0 ? -0.06 : 0.06)));
    updateCamera();
  }, { passive: true });

  window.addEventListener("resize", resizeLab);

  animate();
}

// ---------------- 3D OBJECT FUNCTIONS ----------------

function makeBox(x, y, z, w, h, d, color) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({
      color,
      metalness: 0.45,
      roughness: 0.4
    })
  );

  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}

function makeBoxMesh(w, h, d, color) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, metalness: 0.65 })
  );

  return mesh;
}

function makeCylinder(x, y, z, radius, length, color) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, 32),
    new THREE.MeshStandardMaterial({
      color,
      metalness: 0.7
    })
  );

  mesh.position.set(x, y, z);
  mesh.rotation.z = Math.PI / 2;
  scene.add(mesh);
  return mesh;
}

// ---------------- 3D GRAPH SCREENS ----------------

function makeScreen(x, y, title, type) {
  const frame = makeBox(x, y, -0.8, 2.35, 1.5, 0.14, 0x06101f);

  const canvas = document.createElement("canvas");
  canvas.width = 500;
  canvas.height = 260;

  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#061324";
  ctx.fillRect(0, 0, 500, 260);

  ctx.strokeStyle = "#17304a";

  for (let i = 0; i < 500; i += 50) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 260);
    ctx.stroke();
  }

  for (let i = 0; i < 260; i += 40) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(500, i);
    ctx.stroke();
  }

  ctx.fillStyle = type === 1 ? "#00df91" : "#09baff";
  ctx.font = "bold 14px Arial";
  ctx.fillText(title, 15, 22);

  ctx.strokeStyle = type === 1 ? "#00dc86" : "#168bc5";
  ctx.lineWidth = 4;
  ctx.beginPath();

  for (let xPos = 0; xPos < 500; xPos++) {
    const t = xPos / 500;

    let yPos;

    if (type === 0) {
      yPos = 190 - 120 * Math.sin(t * 2.6) *
        Math.exp(-Math.pow((t - 0.48) * 2, 2));
    } else if (type === 1) {
      yPos = t < 0.72 ? 75 : 75 + (t - 0.72) * 450;
    } else {
      yPos = 180 - 95 * Math.sin(t * 3.4) *
        Math.exp(-Math.pow((t - 0.35) * 2.5, 2));
    }

    if (xPos === 0) ctx.moveTo(xPos, yPos);
    else ctx.lineTo(xPos, yPos);
  }

  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);

  const display = new THREE.Mesh(
    new THREE.PlaneGeometry(2.17, 1.31),
    new THREE.MeshBasicMaterial({ map: texture })
  );

  display.position.set(x, y, -0.70);
  scene.add(display);
}

// ---------------- CAMERA CONTROLS ----------------

function updateCamera() {
  const radius = 14 / zoom;

  camera.position.set(
    Math.sin(angle) * radius,
    5.5,
    Math.cos(angle) * radius
  );

  camera.lookAt(0, 1.5, 0);
}

function resizeLab() {
  const container = $("scene");

  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(
    container.clientWidth,
    container.clientHeight
  );
}

// ---------------- ANIMATION ----------------

function animate(time = 0) {
  requestAnimationFrame(animate);

  const delta = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;

  if (!paused) {
    elapsed += delta;

    const braking = Number($("braking").value) / 100;

    wheel.rotation.z -= delta * (0.2 + braking * 1.8);
    rotor.rotation.z = wheel.rotation.z;
  }

  renderer.render(scene, camera);
}

// ---------------- EXPERIMENT PARAMETERS ----------------

function updateValues() {
  const speed = Number($("speed").value);
  const braking = Number($("braking").value);
  const soc = Number($("soc").value);
  const friction = Number($("friction").value) / 100;

  $("speedVal").textContent = speed + " km/h";
  $("brakingVal").textContent = braking + " %";
  $("socVal").textContent = soc + " %";
  $("frictionVal").textContent = friction.toFixed(2);

  const vehicle = $("vehicle").value.split(",");
  const motorPower = Number(vehicle[1]);

  const regenPower =
    (speed / 140) * (braking / 100) * motorPower * 0.55;

  $("telemetryText").textContent =
    `Live Telemetry • ${speed} km/h • ${regenPower.toFixed(1)} kW • μ ${friction.toFixed(2)}`;
}

["speed", "braking", "soc", "friction"].forEach(id => {
  $(id).addEventListener("input", updateValues);
});

$("vehicle").addEventListener("change", updateValues);

// Road conditions
$("cycle").addEventListener("change", () => {
  const cycle = $("cycle").value;

  if (cycle === "MONSOON") {
    $("friction").value = 42;
  } else if (cycle === "GHATS") {
    $("friction").value = 68;
  } else if (cycle === "CITY") {
    $("friction").value = 65;
  } else {
    $("friction").value = 72;
  }

  updateValues();
});

// ---------------- PAUSE AND RESET ----------------

$("pauseBtn").addEventListener("click", () => {
  paused = !paused;

  $("pauseBtn").textContent = paused
    ? "▶ Resume Braking"
    : "Ⅱ Pause Braking";

  $("telemetryText").textContent = paused
    ? "Simulation Paused"
    : "Simulation Resumed • Live Telemetry";
});

$("resetBtn").addEventListener("click", () => {
  $("speed").value = 72;
  $("braking").value = 65;
  $("soc").value = 68;
  $("friction").value = 72;

  paused = false;
  elapsed = 0;

  $("pauseBtn").textContent = "Ⅱ Pause Braking";

  $("energyResult").textContent = "— Wh";
  $("torqueResult").textContent = "— Nm";
  $("mechanicalResult").textContent = "— %";

  updateValues();

  $("telemetryText").textContent = "Lab Reset • System Ready";
});

// ---------------- CAMERA BUTTONS ----------------

$("zoomIn").addEventListener("click", () => {
  zoom = Math.min(1.5, zoom + 0.12);
  updateCamera();
});

$("zoomOut").addEventListener("click", () => {
  zoom = Math.max(0.65, zoom - 0.12);
  updateCamera();
});

$("rotateLeft").addEventListener("click", () => {
  angle -= 0.22;
  updateCamera();
});

$("rotateRight").addEventListener("click", () => {
  angle += 0.22;
  updateCamera();
});

// ---------------- ENERGY OPTIMIZATION ----------------

$("optimizeBtn").addEventListener("click", () => {
  const speed = Number($("speed").value);
  const braking = Number($("braking").value) / 100;
  const soc = Number($("soc").value);
  const friction = Number($("friction").value) / 100;

  const [mass, motorPower] = $("vehicle").value
    .split(",").map(Number);

  // Simplified regenerative braking model
  let regenShare = Math.min(
    0.72,
    Math.max(0.12, braking * 0.82 * (friction / 0.85))
  );

  if (soc >= 95) regenShare *= 0.5;

  const kineticEnergy =
    0.5 * mass * Math.pow(speed / 3.6, 2);

  const recoveredEnergy =
    kineticEnergy * regenShare * 0.72 / 3600;

  const torque =
    (motorPower * 9550 / (Math.max(speed, 12) * 0.55))
    * regenShare;

  const mechanicalShare = (1 - regenShare) * 100;

  $("energyResult").textContent =
    recoveredEnergy.toFixed(1) + " Wh";

  $("torqueResult").textContent =
    torque.toFixed(1) + " Nm";

  $("mechanicalResult").textContent =
    mechanicalShare.toFixed(1) + " %";

  $("telemetryText").textContent =
    `Optimization Complete • Recovered Energy ${recoveredEnergy.toFixed(1)} Wh`;
});

// ---------------- WEBXR VR MODE ----------------

$("vrBtn").addEventListener("click", async () => {
  if (!navigator.xr) {
    $("telemetryText").textContent =
      "WebXR is not supported by this browser";
    return;
  }

  try {
    const supported =
      await navigator.xr.isSessionSupported("immersive-vr");

    if (!supported) {
      $("telemetryText").textContent =
        "Immersive VR is not supported on this device";
      return;
    }

    renderer.xr.enabled = true;

    const session = await navigator.xr.requestSession("immersive-vr");

    await renderer.xr.setSession(session);

    $("telemetryText").textContent =
      "VR Session Active";

    session.addEventListener("end", () => {
      $("telemetryText").textContent = "VR Session Ended";
    });

  } catch (error) {
    $("telemetryText").textContent =
      "Unable to start VR: " + error.message;
  }
});

// ---------------- START LAB ----------------

initLab();
updateValues();
