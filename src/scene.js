import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {VRButton} from 'three/addons/webxr/VRButton.js';
import {XRControllerModelFactory} from 'three/addons/webxr/XRControllerModelFactory.js';

export function mount(
  container,
  {assetBase = new URL(/* @vite-ignore */ './public/', import.meta.url)} = {},
) {
  if (!(container instanceof HTMLElement)) {
    throw new TypeError('mount() requires a container element.');
  }

  const assetRoot = new URL(assetBase, document.baseURI);
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);

  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
  camera.position.set(2, 3, 5);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.xr.enabled = true;
  renderer.domElement.className = 'threejs-canvas';
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D scene');
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.listenToKeyEvents(window);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.screenSpacePanning = false;
  controls.minDistance = 1;
  controls.maxDistance = 10;

  const vrButton = VRButton.createButton(renderer);
  container.appendChild(vrButton);

  let controller1;
  let controller2;
  let raycaster;
  let envMap;
  let disposed = false;
  const intersected = [];

  controller1 = renderer.xr.getController(0);
  controller1.addEventListener('selectstart', onSelectStart);
  controller1.addEventListener('selectend', onSelectEnd);
  scene.add(controller1);

  controller2 = renderer.xr.getController(1);
  controller2.addEventListener('selectstart', onSelectStart);
  controller2.addEventListener('selectend', onSelectEnd);
  scene.add(controller2);

  const controllerModelFactory = new XRControllerModelFactory();
  const controllerGrip1 = renderer.xr.getControllerGrip(0);
  controllerGrip1.add(
    controllerModelFactory.createControllerModel(controllerGrip1),
  );
  scene.add(controllerGrip1);

  const controllerGrip2 = renderer.xr.getControllerGrip(1);
  scene.add(controllerGrip2);

  const lineGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -1),
  ]);
  const line = new THREE.Line(lineGeometry);
  line.name = 'line';
  line.scale.z = 5;
  controller1.add(line.clone());
  controller2.add(line.clone());

  raycaster = new THREE.Raycaster();

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  renderer.setAnimationLoop(animate);
  void loadHDR();
  void loadModel('models/gundy/scene.gltf', (model) => {
    model.scale.setScalar(0.0003);
    model.rotation.y = THREE.MathUtils.degToRad(180);
    model.rotation.x = THREE.MathUtils.degToRad(-30);
    model.position.set(0, 0.01, 0);
    controllerGrip2.add(model);
  });
  void loadModel('models/world/Interactables.glb', (model) => {
    registerInteractableRoots(model);
    group.add(model);
  });
  void loadModel('models/world/Non-interactables.glb', (model) => {
    scene.add(model);
  });

  return dispose;

  async function loadHDR() {
    const url = new URL('hdr/passendorf_snow_4k.hdr', assetRoot).href;
    try {
      const loadedEnvMap = await new HDRLoader().loadAsync(url);
      if (disposed) {
        loadedEnvMap.dispose();
        return;
      }

      envMap = loadedEnvMap;
      envMap.mapping = THREE.EquirectangularReflectionMapping;
      scene.environment = envMap;
      scene.background = envMap;
    } catch (error) {
      console.error('HDR loading failed:', url, error);
    }
  }

  async function loadModel(path, onLoad) {
    const url = new URL(path, assetRoot).href;
    try {
      const gltf = await new GLTFLoader().loadAsync(url);
      if (disposed) {
        disposeObject(gltf.scene);
        return;
      }

      onLoad(gltf.scene);
    } catch (error) {
      console.error('Model loading failed:', url, error);
    }
  }

  function onSelectStart(event) {
    const controller = event.target;
    const intersections = getIntersections(controller);

    if (intersections.length > 0) {
      const hitObject = intersections[0].object;
      const object = hitObject.userData.grabRoot || hitObject;
      hitObject.material.emissive.b = 1;
      controller.attach(object);
      controller.userData.selected = object;
      controller.userData.selectedHit = hitObject;
    }

    controller.userData.targetRayMode = event.data.targetRayMode;
  }

  function onSelectEnd(event) {
    const controller = event.target;

    if (controller.userData.selected !== undefined) {
      const object = controller.userData.selected;
      controller.userData.selectedHit.material.emissive.b = 0;
      group.attach(object);
      controller.userData.selected = undefined;
      controller.userData.selectedHit = undefined;
    }
  }

  function getIntersections(controller) {
    controller.updateMatrixWorld();
    raycaster.setFromXRController(controller);
    return raycaster.intersectObjects(group.children, true);
  }

  function intersectObjects(controller) {
    if (controller.userData.targetRayMode === 'screen') return;
    if (controller.userData.selected !== undefined) return;

    const lineObject = controller.getObjectByName('line');
    const intersections = getIntersections(controller);

    if (intersections.length > 0) {
      const object = intersections[0].object;
      object.material.emissive.r = 1;
      intersected.push(object);
      lineObject.scale.z = intersections[0].distance;
    } else {
      lineObject.scale.z = 5;
    }
  }

  function cleanIntersected() {
    while (intersected.length) {
      const object = intersected.pop();
      object.material.emissive.r = 0;
    }
  }

  function registerInteractableRoots(model) {
    model.traverse((object) => {
      if (!object.isMesh) return;

      let root = object;
      while (root.parent && root.parent !== model) {
        root = root.parent;
      }

      object.userData.grabRoot = root;
    });
  }

  function animate() {
    cleanIntersected();
    intersectObjects(controller1);
    intersectObjects(controller2);
    controls.update();
    renderer.render(scene, camera);
  }

  function resize() {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;

    resizeObserver.disconnect();
    renderer.setAnimationLoop(null);
    controls.dispose();
    controller1.removeEventListener('selectstart', onSelectStart);
    controller1.removeEventListener('selectend', onSelectEnd);
    controller2.removeEventListener('selectstart', onSelectStart);
    controller2.removeEventListener('selectend', onSelectEnd);
    vrButton.remove();
    disposeObject(scene);
    envMap?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }
}

function disposeObject(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((object) => {
    if (!object.isMesh) return;
    if (object.geometry) geometries.add(object.geometry);

    const objectMaterials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    for (const material of objectMaterials) {
      if (!material) continue;
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) textures.add(value);
      }
    }
  });

  for (const geometry of geometries) geometry.dispose();
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
}
