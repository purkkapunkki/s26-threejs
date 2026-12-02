import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RapierPhysics} from 'three/addons/physics/RapierPhysics.js';
import {RapierHelper} from 'three/addons/helpers/RapierHelper.js';

let scene, camera, renderer, controls;
let physics, physicsHelper;

init();

async function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x202028);

  camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    100,
  );
  camera.position.set(5, 4, 8);

  renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  document.body.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1, 0);
  controls.update();

  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.5));
  const light = new THREE.DirectionalLight(0xffffff, 3);
  light.position.set(5, 10, 7);
  light.castShadow = true;
  scene.add(light);

  // 1. Alustetaan fysiikkamoottori.
  physics = await RapierPhysics();

  // 2. Luodaan staattinen lattia.
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.2, 10),
    new THREE.MeshStandardMaterial({color: 0x808080}),
  );
  floor.position.y = -0.1;
  floor.receiveShadow = true;
  scene.add(floor);
  physics.addMesh(floor, 0);

  // 3. Luodaan dynaamisia kuutioita.
  for (let i = 0; i < 10; i++) {
    addBox(
      new THREE.Vector3(
        (Math.random() - 0.5) * 3,
        2 + i * 0.6,
        (Math.random() - 0.5) * 3,
      ),
    );
  }

  // 4. Lisätään kimmoisa pallo.
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 32, 16),
    new THREE.MeshStandardMaterial({color: 0xffaa00}),
  );
  ball.position.set(2, 5, 0);
  ball.castShadow = true;
  scene.add(ball);
  physics.addMesh(ball, 1, 0.8);

  // 5. Näytetään fysiikan törmäysmuodot.
  physicsHelper = new RapierHelper(physics.world);
  scene.add(physicsHelper);

  window.addEventListener('resize', onWindowResize);
  renderer.setAnimationLoop(animate);
}

function addBox(position) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    new THREE.MeshStandardMaterial({
      color: Math.floor(Math.random() * 0xffffff),
    }),
  );
  mesh.position.copy(position);
  mesh.castShadow = true;
  scene.add(mesh);

  // Massa 1, kimmoisuus 0.2.
  physics.addMesh(mesh, 1, 0.2);
}

function animate() {
  physicsHelper.update();
  controls.update();
  renderer.render(scene, camera);
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
