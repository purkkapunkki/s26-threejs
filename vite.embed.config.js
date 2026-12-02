export default {
  base: './',
  publicDir: false,
  build: {
    outDir: './dist/embed',
    emptyOutDir: true,
    lib: {
      entry: 'src/scene.js',
      formats: ['es'],
      fileName: 'three-scene',
    },
  },
};
