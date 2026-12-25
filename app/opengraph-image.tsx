import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { site } from "@/lib/data";

export const alt = `${site.name}. ${site.headline[1]}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The link preview: the name over a still of the homepage's 3D world (Owly's cloud of ads).
 * Link previews are often shown a few hundred pixels wide, so the name is the only big thing on it.
 */
export default async function OpengraphImage() {
  const [redaction, departure, backdrop] = await Promise.all([
    readFile(join(process.cwd(), "app/fonts/Redaction35-Regular.woff")),
    readFile(join(process.cwd(), "app/fonts/DepartureMono-Regular.woff")),
    readFile(join(process.cwd(), "assets/og-backdrop.jpg")),
  ]);
  const role = site.headline[1].replace(/\.$/, "");

  return new ImageResponse(
    (
      <div style={{ position: "relative", display: "flex", width: "100%", height: "100%", background: "#141414" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`data:image/jpeg;base64,${backdrop.toString("base64")}`}
          width={size.width}
          height={size.height}
          alt=""
          style={{ position: "absolute", left: 0, top: 0 }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: size.width,
            height: size.height,
            background: "linear-gradient(90deg, rgba(20,20,20,0.88) 0%, rgba(20,20,20,0.7) 38%, rgba(20,20,20,0) 62%)",
          }}
        />
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            padding: "0 0 60px 64px",
            color: "#f4efe7",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", fontFamily: "Redaction", fontSize: 140, lineHeight: 0.92, letterSpacing: "-0.02em" }}>
            {site.name.split(" ").map((word) => (
              <div key={word} style={{ display: "flex" }}>
                {word}
              </div>
            ))}
          </div>
          {/* Departure Mono is drawn on an 11px grid: 33px is exactly three times that. */}
          <div style={{ display: "flex", marginTop: 40, fontFamily: "Departure", fontSize: 33, color: "#7ff3f6" }}>{role}</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Redaction", data: redaction, weight: 400, style: "normal" },
        { name: "Departure", data: departure, weight: 400, style: "normal" },
      ],
    },
  );
}
