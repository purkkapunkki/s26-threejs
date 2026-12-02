import './style.css';
import {mount} from './scene.js';

const app = document.querySelector('#app');

if (!app) {
  throw new Error('Could not find the #app element.');
}

mount(app, {
  assetBase: new URL(import.meta.env.BASE_URL, document.baseURI),
});
