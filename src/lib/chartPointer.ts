import type { Attachment } from 'svelte/attachments';

export interface ChartPointer {
  pick: (e: PointerEvent) => void;
  clear: () => void;
}

/** How far a finger must move sideways before a touch counts as a drag along the chart. */
const SLOP = 8;

/**
 * Pointer handling shared by the charts. A mouse or pen picks the point under it as it moves. A finger picks one on a
 * tap or a sideways drag, so a vertical swipe still scrolls, and the point stays until a press anywhere else.
 */
export function chartPointer(on: ChartPointer): Attachment<SVGSVGElement> {
  return (node) => {
    let start: { x: number; y: number } | null = null;
    let dragging = false;

    const down = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch') return on.pick(e);
      start = { x: e.clientX, y: e.clientY };
      dragging = false;
    };
    const move = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch') return on.pick(e);
      if (!start) return;
      if (!dragging) {
        const dx = Math.abs(e.clientX - start.x);
        if (dx < SLOP || dx < Math.abs(e.clientY - start.y)) return;
        dragging = true;
      }
      on.pick(e);
    };
    const up = (e: PointerEvent): void => {
      if (e.pointerType === 'touch' && start && !dragging) on.pick(e);
      start = null;
    };
    const cancel = (): void => {
      start = null;
      on.clear();
    };
    const leave = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch') on.clear();
    };
    const outside = (e: PointerEvent): void => {
      if (!node.contains(e.target as Node)) on.clear();
    };

    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', cancel);
    node.addEventListener('pointerleave', leave);
    document.addEventListener('pointerdown', outside);
    return () => {
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', cancel);
      node.removeEventListener('pointerleave', leave);
      document.removeEventListener('pointerdown', outside);
    };
  };
}

/** Left edge for a tooltip of width `tipW` centred over `x`, kept inside a chart `width` wide. */
export function pinnedLeft(x: number, tipW: number, width: number): number {
  return Math.max(0, Math.min(width - tipW, x - tipW / 2));
}
