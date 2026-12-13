// Names that don't fit on one line (songs in the playlist, tracks in the mixer, the song in
// the top bar) end in "…" and scroll to show the rest, as in music apps: while the pointer is
// over the row or it has keyboard focus, for a few passes after a tap on a touch screen, and
// all the time for the selected song. Only the part that is cut off scrolls, out and back
// with a pause at each end. With Reduce Motion on nothing moves; the full name is the tooltip.
//
// Markup: <span class="marquee"><span class="marquee-text">Name</span></span> inside a host
// (anything matching `hosts`). The host's marquees run together.

const hosts = '.song-row, .strip tr, .transport .song';
const speed = 30; // pixels a second
const still = matchMedia('(prefers-reduced-motion: reduce)');
const timers = new WeakMap<Element, number>();

/** Starts (or stops) the scroll of every cut-off name in a host. */
function run(host: Element, on: boolean) {
  for (const box of host.querySelectorAll<HTMLElement>('.marquee')) {
    // The text is inline (so "…" works) until it scrolls, so measure what the box cuts off.
    const overflow = box.scrollWidth - box.clientWidth;
    const moving = on && !still.matches && overflow > 1;
    box.classList.toggle('marquee-on', moving);
    if (moving) {
      box.style.setProperty('--marquee-shift', -overflow + 'px');
      // Pauses take 40% of each pass, so the moving part travels at about `speed`.
      box.style.setProperty('--marquee-time', Math.max(3, overflow / speed / .6) + 's');
    }
  }
}

/** Whether a host's names scroll: while it is pointed at, focused or tapped, and always for the selected song. */
const wanted = (host: Element) => host.classList.contains('marquee-host-on') || !!host.querySelector('.song.active');

/** Re-measures every name. Call after names, the selection or widths change. */
export function refreshMarquees(): void {
  for (const host of document.querySelectorAll(hosts)) run(host, wanted(host));
}

function setHost(host: Element, on: boolean) {
  host.classList.toggle('marquee-host-on', on);
  run(host, wanted(host));
}

export function initMarquees(): void {
  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch') return;
    const host = (event.target as Element).closest?.(hosts);
    if (host && !host.contains(event.relatedTarget as Node)) setHost(host, true);
  });
  document.addEventListener('pointerout', event => {
    if (event.pointerType === 'touch') return;
    const host = (event.target as Element).closest?.(hosts);
    if (host && !host.contains(event.relatedTarget as Node) && !host.contains(document.activeElement)) setHost(host, false);
  });
  document.addEventListener('focusin', event => {
    const host = (event.target as Element).closest?.(hosts);
    if (host) setHost(host, true);
  });
  document.addEventListener('focusout', event => {
    const host = (event.target as Element).closest?.(hosts);
    if (host && !host.contains(event.relatedTarget as Node) && !host.matches(':hover')) setHost(host, false);
  });
  // Touch: a tap shows the whole name for a few passes.
  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    const host = (event.target as Element).closest?.(hosts);
    if (!host) return;
    setHost(host, true);
    clearTimeout(timers.get(host));
    timers.set(host, window.setTimeout(() => setHost(host, false), 9000));
  }, {passive: true});
  still.addEventListener('change', refreshMarquees);
  // Widths change with the window and the sidebar.
  let frame = 0;
  new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(refreshMarquees); }).observe(document.body);
  refreshMarquees();
}
