// La collection et le bilan se lisent aussi en portrait. Le scanner garde son mode paysage.
let scannerFullscreenOwned = false;
const landscapeButton = document.getElementById("enterLandscape");
landscapeButton.addEventListener("click", async () => {
  if (document.body?.dataset?.view && document.body.dataset.view !== 'scanner') return;
  const help = document.getElementById("orientationHelp");
  landscapeButton.disabled = true;
  let enteredFullscreen = false;
  try {
    if (!screen.orientation?.lock) throw Error("unsupported");
    try { await screen.orientation.lock("landscape"); }
    catch (_) {
      if (!document.documentElement.requestFullscreen) throw Error("unsupported");
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen(); enteredFullscreen = true; scannerFullscreenOwned = true;
      }
      await screen.orientation.lock("landscape");
    }
    help.textContent = "Mode paysage activé.";
  } catch (_) {
    if (enteredFullscreen && document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch (_) {} scannerFullscreenOwned = false;
    }
    help.textContent = "Ce navigateur demande une rotation manuelle : active la rotation automatique puis tourne ton téléphone à l’horizontale.";
  } finally { landscapeButton.disabled = false; }
});
if (typeof window !== 'undefined') window.addEventListener('atelier:viewchange', async event => {
  if (event.detail?.view === 'scanner') return;
  try { screen.orientation?.unlock?.(); } catch (_) {}
  if (scannerFullscreenOwned && document.fullscreenElement) { try { await document.exitFullscreen(); } catch (_) {} }
  scannerFullscreenOwned = false;
});
