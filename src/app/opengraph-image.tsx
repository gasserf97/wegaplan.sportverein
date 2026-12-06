import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { headers } from "next/headers";
import {
  isPlatformHost,
  normalizeHostHeader,
} from "@/lib/host";
import { MARKETING_BRAND, MARKETING_TAGLINE } from "@/lib/marketing";

export const runtime = "nodejs";
export const alt = `${MARKETING_BRAND} – Vereinssoftware für Sportvereine`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const headerList = await headers();
  const host = normalizeHostHeader(
    headerList.get("x-club-host") ||
      headerList.get("x-forwarded-host") ||
      headerList.get("host") ||
      "",
  );
  const platform = !host || isPlatformHost(host);

  if (!platform) {
    const clubLabel = host.split(".")[0] || "Verein";
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "64px",
            background: "#f8f8f8",
            color: "#1a1a1a",
            fontFamily: "sans-serif",
          }}
        >
          <div
            style={{
              fontSize: 28,
              color: "#e40000",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
            }}
          >
            Sportverein
          </div>
          <div style={{ marginTop: 24, fontSize: 72, fontWeight: 700 }}>
            {clubLabel}
          </div>
        </div>
      ),
      { ...size },
    );
  }

  const logoData = await readFile(
    join(process.cwd(), "public/wegaclub-logo-on-dark.png"),
  );
  const logoSrc = `data:image/png;base64,${logoData.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "linear-gradient(145deg, #05080a 0%, #08181c 48%, #1a2e08 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 28,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            opacity: 0.8,
          }}
        >
          Vereinssoftware
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoSrc} alt="" width={640} height={152} />
          <div
            style={{
              fontSize: 34,
              maxWidth: 900,
              lineHeight: 1.35,
              opacity: 0.9,
            }}
          >
            {MARKETING_TAGLINE}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 24, opacity: 0.75 }}>
          www.wegaclub.com
        </div>
      </div>
    ),
    { ...size },
  );
}
