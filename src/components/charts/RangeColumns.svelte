<script lang="ts">
  import { chartPointer, pinnedLeft } from '../../lib/chartPointer';
  import type { Bucket, BucketSize } from '../../lib/stats';
  import { fmtMonth, fmtShortDate, fmtWeekday } from '../../lib/time';

  let { buckets, size, height = 96 }: { buckets: Bucket[]; size: BucketSize; height?: number } = $props();

  let width = $state(640);
  let hover = $state<number | null>(null);
  let touch = $state(false);
  let tipW = $state(140);

  const m = { top: 6, bottom: 22 };
  const innerH = $derived(height - m.top - m.bottom);
  const slot = $derived(buckets.length ? width / buckets.length : width);
  const colW = $derived(Math.max(3, Math.min(16, slot - 4)));
  const labelEvery = $derived(Math.max(1, Math.ceil(64 / slot)));

  function segs(b: Bucket): { key: string; y: number; h: number }[] {
    if (!b.total) return [];
    const gap = 2;
    const order = [
      ['low', b.counts.low],
      ['in', b.counts.inRange],
      ['high', b.counts.high],
    ].filter(([, n]) => (n as number) > 0) as [string, number][];
    const usable = innerH - gap * (order.length - 1);
    let yCursor = m.top + innerH;
    return order.map(([key, n]) => {
      const h = (n / b.total) * usable;
      yCursor -= h;
      const y = yCursor;
      yCursor -= gap;
      return { key, y, h };
    });
  }

  function label(b: Bucket, i: number): string {
    if (size === 'month') return fmtMonth(b.start, i === 0 || b.start.getMonth() === 0);
    return size === 'week' ? fmtShortDate(b.start) : `${fmtWeekday(b.start)} ${b.start.getDate()}`;
  }

  function title(b: Bucket): string {
    if (size === 'month') return fmtMonth(b.start, true);
    return size === 'week' ? `Week of ${fmtShortDate(b.start)}` : `${fmtWeekday(b.start)} ${fmtShortDate(b.start)}`;
  }
  /** Labels at either end line up with their column's outer edge so they stay inside the chart. */
  function tick(i: number): { x: number; anchor: 'start' | 'middle' | 'end' } {
    const cx = slot * i + slot / 2;
    if (cx < 28) return { x: Math.max(0, cx - colW / 2), anchor: 'start' };
    if (cx > width - 28) return { x: Math.min(width, cx + colW / 2), anchor: 'end' };
    return { x: cx, anchor: 'middle' };
  }

  const hovered = $derived(hover === null ? null : (buckets[hover] ?? null));

  function pick(e: PointerEvent): void {
    if (!buckets.length) return;
    touch = e.pointerType === 'touch';
    const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    hover = Math.max(0, Math.min(buckets.length - 1, Math.floor((e.clientX - rect.left) / slot)));
  }

</script>

<div class="cols" bind:clientWidth={width} style:height="{height}px">
  <svg
    {width}
    {height}
    viewBox="0 0 {width} {height}"
    role="img"
    aria-label="Time in range by {size}"
    {@attach chartPointer({ pick, clear: () => (hover = null) })}
  >
    {#each buckets as b, i (b.start.getTime())}
      {@const cx = slot * i + slot / 2}
      {#if b.total}
        {#each segs(b) as s (s.key)}
          <rect class="seg {s.key}" x={cx - colW / 2} y={s.y} width={colW} height={Math.max(1, s.h)} rx={Math.min(3, colW / 2)} />
        {/each}
      {:else}
        <rect class="none" x={cx - colW / 2} y={m.top + innerH - 2} width={colW} height={2} rx={1} />
      {/if}
      {#if i % labelEvery === 0}
        {@const t = tick(i)}
        <text class="tick" x={t.x} y={height - 6} text-anchor={t.anchor}>{label(b, i)}</text>
      {/if}
    {/each}
  </svg>
  {#if hovered}
    {@const i = hover ?? 0}
    {@const cx = slot * i + slot / 2}
    <div
      class="tip"
      class:left={cx > width * 0.6 && !touch}
      class:pinned={touch}
      bind:clientWidth={tipW}
      style:left="{touch ? pinnedLeft(cx, tipW, width) : cx}px"
      style:top="{m.top}px"
    >
      <div class="tip-title">{title(hovered)}</div>
      {#if hovered.total}
        <div class="tip-muted">{hovered.total} reading{hovered.total === 1 ? '' : 's'}</div>
        <div class="tip-row"><span class="dot in"></span>{hovered.counts.inRange} in range</div>
        {#if hovered.counts.low}<div class="tip-row"><span class="dot low"></span>{hovered.counts.low} low</div>{/if}
        {#if hovered.counts.high}<div class="tip-row"><span class="dot high"></span>{hovered.counts.high} high</div>{/if}
      {:else}
        <div class="tip-muted">No readings</div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .cols {
    position: relative;
    width: 100%;
  }
  svg {
    display: block;
    overflow: visible;
    touch-action: pan-y;
  }
  .seg.low {
    fill: var(--low);
  }
  .seg.in {
    fill: var(--in);
    opacity: 0.72;
  }
  .seg.high {
    fill: var(--high);
  }
  .none {
    fill: var(--line-strong);
  }
  .tick {
    fill: var(--ink-3);
    font-size: 11px;
  }
  .tip {
    position: absolute;
    z-index: 5;
    transform: translate(14px, 0);
    min-width: 130px;
    padding: 8px 12px 9px;
    background: var(--popover);
    border-radius: var(--radius-sm);
    box-shadow: var(--shadow-pop);
    pointer-events: none;
    font-size: 12.5px;
    line-height: 1.45;
    animation: fade-in var(--t-fast) var(--ease-out);
  }
  .tip.left {
    transform: translate(calc(-100% - 14px), 0);
  }
  .tip.pinned {
    max-width: 100%;
    transform: translateY(calc(-100% - 6px));
  }
  .tip-title {
    font-weight: 600;
  }
  .tip-muted {
    color: var(--ink-2);
  }
  .tip-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
</style>
