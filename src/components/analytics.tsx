import Script from "next/script";
import { GaPageViews } from "@/components/ga-page-views";
import { GA_SANITIZE_SNIPPET } from "@/lib/tracking";

export function Analytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim();
  if (!gaId || !/^G-[A-Z0-9]+$/.test(gaId)) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
        strategy="afterInteractive"
      />
      {/*
        Every hit reports a sanitized page address: a guest's own photo link becomes
        "/gallery/photo" (see gaPagePath in src/lib/tracking.ts), so it never reaches Google.
        This first config sends the initial page_view; <GaPageViews /> sends the rest.
      */}
      <Script id="ga-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          ${GA_SANITIZE_SNIPPET}
          var viboContext = viboGaContext();
          gtag('js', new Date());
          gtag('set', viboContext);
          gtag('config', '${gaId}', viboContext);
        `}
      </Script>
      <GaPageViews />
    </>
  );
}
