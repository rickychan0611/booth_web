"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { trackGaPageView } from "@/lib/tracking";

/**
 * Sends a GA page_view (with the sanitized page address) on each client-side navigation.
 * The first page view comes from the inline GA config in <Analytics />, so it is skipped here.
 */
export function GaPageViews() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (lastPath.current === null) {
      lastPath.current = pathname;
      return;
    }
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    trackGaPageView();
  }, [pathname]);

  return null;
}
