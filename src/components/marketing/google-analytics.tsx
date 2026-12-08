import Script from "next/script";

/** GA4 Measurement ID (Google Ads / Analytics Tag). */
export const GA_MEASUREMENT_ID = "G-PPVRFNG63Z";

/**
 * Google-Tag nur auf der Betreiber-Domain (Marketing).
 * ID `G-…` läuft über gtag.js (nicht GTM-Container `GTM-…`).
 */
export function GoogleAnalytics() {
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="wegaclub-google-analytics" strategy="afterInteractive">
        {`
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}');
        `.trim()}
      </Script>
    </>
  );
}
