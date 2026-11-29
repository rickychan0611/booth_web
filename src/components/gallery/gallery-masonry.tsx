"use client";

import { Children, useLayoutEffect, useRef, type ReactNode } from "react";

export function GalleryMasonry({ children }: { children: ReactNode }) {
  const gridRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    function updateLayout() {
      if (!grid) return;
      const gap = Number.parseFloat(getComputedStyle(grid).columnGap) || 0;
      const items = Array.from(grid.children) as HTMLElement[];
      // Measure before writing styles so every card uses its natural height.
      const spans = items.map((item) => Math.ceil((item.firstElementChild?.getBoundingClientRect().height ?? 0) + gap));
      items.forEach((item, index) => {
        item.style.gridRowEnd = `span ${Math.max(1, spans[index])}`;
      });
    }

    updateLayout();
    const observer = new ResizeObserver(updateLayout);
    observer.observe(grid);
    for (const item of grid.children) {
      if (item.firstElementChild) observer.observe(item.firstElementChild);
    }
    return () => observer.disconnect();
  }, [children]);

  return (
    <section
      ref={gridRef}
      aria-label="Event photos"
      className="grid auto-rows-[1px] grid-cols-1 items-start gap-x-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-6"
    >
      {Children.map(children, (child) => <div className="min-w-0">{child}</div>)}
    </section>
  );
}
