// Script-tag build: window.GhostFields (also window.GhostField), and every [data-ghost-field] input and
// [data-ghost-fields] container is enhanced when the page loads.
import GhostField from './index.js';

window.GhostFields = GhostField;
window.GhostField = GhostField;
const start = () => GhostField.init();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
