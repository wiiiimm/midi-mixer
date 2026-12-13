// Keeps the top bar and sidebar clear of the system's own controls. The page draws under the
// status bar (viewport-fit=cover, black-translucent) and studio.css pads it by the top safe area.
// Some iPadOS 26 home-screen web apps report a top inset of 0 even though the status bar, menu
// bar (File, Edit, View…) and window controls sit over the page, so there a fallback is used.
//
// Tuning on a device: open the app with ?insets to show what was measured, and ?safeTop=40 to
// try a top inset of 40px (remembered in this browser; ?safeTop= with no value forgets it).

/** Room for the iPad's status bar and menu bar when iPadOS reports no top inset. */
const iPadFallback = 32;

export function initSafeArea(): void {
  const root = document.documentElement, params = new URLSearchParams(location.search);
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as {standalone?: boolean}).standalone === true;
  // iPads have asked for desktop sites, and so say Macintosh, since iPadOS 13.
  const iPad = /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (params.has('safeTop')) {
    const value = params.get('safeTop');
    try {
      if (value) localStorage.setItem('safeTop', String(Number(value) || 0)); else localStorage.removeItem('safeTop');
    } catch { /* not remembered */ }
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
  document.body.append(probe);
  let readout: HTMLElement | undefined;
  if (params.has('insets')) {
    readout = document.createElement('div');
    readout.className = 'safe-area-readout';
    document.body.append(readout);
  }

  function apply() {
    const reported = probe.getBoundingClientRect().height;
    let chosen: number | null = null;
    try { chosen = localStorage.getItem('safeTop') === null ? null : Number(localStorage.getItem('safeTop')); } catch { /* none */ }
    const fallback = chosen ?? (standalone && iPad && reported < 1 ? iPadFallback : 0);
    root.style.setProperty('--safe-top-fallback', fallback + 'px');
    if (readout) {
      readout.textContent = 'safe-area-inset-top: ' + reported + 'px · fallback: ' + fallback + 'px' + (chosen === null ? '' : ' (set by ?safeTop)') +
        '\nhome-screen app: ' + (standalone ? 'yes' : 'no') + ' · iPad: ' + (iPad ? 'yes' : 'no') + ' · window: ' + innerWidth + '×' + innerHeight;
    }
  }
  apply();
  addEventListener('resize', apply);
}
