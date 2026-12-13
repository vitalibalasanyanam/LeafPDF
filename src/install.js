// Only included in the hosted edition. Let the browser handle installation.
const installButton = $('install');
let pendingInstall;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  pendingInstall = event;
  installButton.hidden = false;
});
installButton.onclick = async () => {
  if (!pendingInstall) return;
  const prompt = pendingInstall;
  pendingInstall = null;
  installButton.hidden = true;
  await prompt.prompt();
};
window.addEventListener('appinstalled', () => {
  pendingInstall = null;
  installButton.hidden = true;
});
if (isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
    .then(() => navigator.serviceWorker.ready)
    .then(() => { document.body.dataset.offlineReady = 'true'; })
    .catch(() => notice('Offline installation unavailable. Use the standalone HTML file.'));
}
