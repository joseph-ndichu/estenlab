// ---------------------------------------------------------------------------
// lib/smoothWheel.ts - gentle mouse-wheel scrolling for the page.
//
// A mouse wheel normally jumps the page a fixed step per notch. Here each
// notch sets a target and the page glides towards it, slowing steadily to a
// soft halt (each frame covers a fixed share of the distance left).
//
// Left alone (the browser's own scrolling is already smooth or expected):
//   * touch screens and trackpads (small, continuous movements)
//   * Ctrl/Cmd + wheel (zoom) and Shift + wheel (sideways)
//   * anything inside its own scrolling box (the PDF reader, menus)
//   * visitors who asked their system for reduced motion
// Any other scroll (keyboard, scrollbar, a link jump, a new page) cancels
// the glide at once, so the page never fights the visitor.
// ---------------------------------------------------------------------------

const EASE = 0.14; // share of the remaining distance covered each frame
const NOTCH = 50; // smaller wheel steps are trackpad movement: left native

let target: number | null = null;
let last = 0;
let frame = 0;

function stop() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  target = null;
}

function maxScroll(): number {
  return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
}

// Is there an element under the pointer that scrolls this way by itself?
function insideScroller(start: EventTarget | null, deltaY: number): boolean {
  for (let node = start instanceof Element ? start : null; node && node !== document.body; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) {
      const canMove = deltaY < 0 ? node.scrollTop > 0 : node.scrollTop + node.clientHeight < node.scrollHeight - 1;
      if (canMove) return true;
    }
  }
  return false;
}

function step() {
  if (target === null) return stop();
  // Someone else moved the page (keyboard, scrollbar, navigation): let go.
  if (Math.abs(window.scrollY - last) > 2) return stop();
  const remaining = target - window.scrollY;
  if (Math.abs(remaining) < 0.5) {
    window.scrollTo(0, target);
    return stop();
  }
  last = window.scrollY + remaining * EASE;
  window.scrollTo(0, last);
  last = window.scrollY; // what the browser actually applied (rounding)
  frame = requestAnimationFrame(step);
}

function onWheel(event: WheelEvent) {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.deltaX) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const deltaY = event.deltaMode === 1 ? event.deltaY * 40 : event.deltaMode === 0 ? event.deltaY : 0;
  if (Math.abs(deltaY) < NOTCH) return;
  if (insideScroller(event.target, deltaY)) return;

  event.preventDefault();
  if (target === null) last = window.scrollY;
  target = Math.min(maxScroll(), Math.max(0, (target ?? window.scrollY) + deltaY));
  if (!frame) frame = requestAnimationFrame(step);
}

export function startSmoothWheel(): void {
  window.addEventListener("wheel", onWheel, { passive: false });
  // A tap, click or key press always takes over straight away.
  for (const type of ["pointerdown", "keydown", "touchstart"]) window.addEventListener(type, stop, { passive: true });
}
