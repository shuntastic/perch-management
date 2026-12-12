import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';

let registered = false;

/** Registers GSAP plugins once, and only in a browser. */
export function registerGsap(): void {
  if (registered || typeof window === 'undefined') return;
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
  registered = true;
}

registerGsap();

export { gsap, ScrollTrigger };
