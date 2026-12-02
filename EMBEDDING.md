# Embedding this Three.js scene

The scene is exposed from `src/scene.js` as `mount(container, options)`. It
renders into the supplied element and returns a function that stops rendering
and releases the scene resources. The standalone app continues to use the same
scene through `src/main.js`.

## Publish the embed files

From the `s26-threejs` project directory, run:

```powershell
$env:THREEJS_EMBED_DESTINATION = '..\vk6 final\threejs'
try {
  npm.cmd run publish:embed
  if ($LASTEXITCODE -ne 0) { throw 'Publishing the embed failed.' }
} finally {
  Remove-Item Env:THREEJS_EMBED_DESTINATION -ErrorAction SilentlyContinue
}
```

The script builds the scene bundle and mirrors the complete `public/` folder
into `threejs/public/`. It replaces that generated asset folder on each run, so
removed source assets do not linger in the host. The destination folder is an
output artifact; make changes in this project and republish rather than editing
the copied bundle.

## Use in a host page

Add a container and load a small module that calls `mount()`:

```html
<div id="threejs-scene"></div>
<script type="module" src="threejs/embed.js"></script>
```

`embed.js` imports `mount` from `three-scene.js`. The bundle loads assets from
`threejs/public/` by default. Give the container an explicit height; the
renderer observes its size and adjusts the camera and canvas when it changes.

Serve the host page over HTTP (for example, with VS Code Live Server) rather
than opening it as a `file://` URL, since browsers restrict JavaScript modules
loaded from local files.
