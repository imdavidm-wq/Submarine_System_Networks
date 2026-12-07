import { kNmToNmm } from './core/units';

const app = document.querySelector<HTMLElement>('#app');
if (app) app.textContent = `5 kN·m = ${kNmToNmm(5).toLocaleString('en-GB')} N·mm`;
