import type { AstroIntegration } from 'astro';

export interface MidiMixerOptions {
  /**
   * Sample songs to use in place of midi-mixer's own: [title, path relative to the site root],
   * such as ['My song', './my-song.mid']. The files go in the site's public/ folder.
   */
  songs?: ReadonlyArray<readonly [title: string, path: string]>;
}

/** Adds midi-mixer's pages, styles, icons and offline support to an Astro site. */
export default function midiMixer(options?: MidiMixerOptions): AstroIntegration;

export const stampServiceWorker: AstroIntegration;
