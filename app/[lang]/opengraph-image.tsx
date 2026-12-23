import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Voom";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The picture shown when a link to the site is shared on WhatsApp, Facebook, X or in Google: the logo on the brand's night background. */
export default async function Image() {
  const logo = await readFile(join(process.cwd(), "public", "logo-white.svg"));
  const src = `data:image/svg+xml;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "radial-gradient(circle at 78% 12%, #4b2f8f 0%, #1a1433 38%, #0f0d1c 70%)" }}>
        <img src={src} width={820} height={151} alt="" />
        <div style={{ marginTop: 44, fontSize: 34, letterSpacing: 6, color: "rgba(255,255,255,0.6)" }}>VOOMRENTAL.COM</div>
      </div>
    ),
    size,
  );
}
