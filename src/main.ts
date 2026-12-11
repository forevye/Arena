import './styles/main.css';
import { init as initStore, getSave } from './app/store';
import { initShell, shell } from './app/shell';
import { registerScreens } from './app/screens';
import { initArt } from './art';
import { h } from './ui/dom';
import { APP_NAME_LINES } from './app/config';
import { initCloudSync } from './app/cloud';

async function boot(): Promise<void> {
  const root = document.getElementById('root')!;
  initStore();
  initShell(root);
  void initCloudSync();
  registerScreens();
  const boot = h('div', { id: 'boot' }, h('div', { class: 'logo txt-outline' }, APP_NAME_LINES[0], h('small', null, APP_NAME_LINES[1])), h('div', { class: 'bar' }, h('i')));
  shell.el.phone.appendChild(boot);
  const fill = boot.querySelector('.bar') as HTMLElement;
  await initArt(p => fill.style.setProperty('--p', p * 100 + '%'));
  shell.goto('farm');
  boot.classList.add('out'); setTimeout(() => boot.remove(), 450);
  void getSave;
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/localhost|127\.0\.0\.1/.test(location.hostname)) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* çevrimdışı önbellek olmadan da çalışır */ });
  }
}
boot().catch(e => { console.error(e); document.body.textContent = 'Oyun başlatılamadı: ' + (e as Error).message; });
