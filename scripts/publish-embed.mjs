import {cp, copyFile, mkdir, rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const destinationArgument =
  process.env.THREEJS_EMBED_DESTINATION ?? process.argv[2];

if (!destinationArgument) {
  throw new Error(
    'Set THREEJS_EMBED_DESTINATION or provide a destination argument.',
  );
}

const destination = path.resolve(projectRoot, destinationArgument);
const publicDestination = path.join(destination, 'public');

await mkdir(destination, {recursive: true});
await rm(publicDestination, {recursive: true, force: true});
await cp(path.join(projectRoot, 'public'), publicDestination, {
  recursive: true,
  force: true,
});

await copyFile(
  path.join(projectRoot, 'dist/embed/three-scene.js'),
  path.join(destination, 'three-scene.js'),
);
await rm(path.join(destination, 'hdr'), {recursive: true, force: true});
await rm(path.join(destination, 'models'), {recursive: true, force: true});

console.log(`Published Three.js embed files to ${destination}`);
