import { ImageResponse } from "next/og";
import fs from "node:fs";
import path from "node:path";

export const alt = "Tiding - Instant Grocery Delivery";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function getDarkLogoDataUri(): string {
  const logoPath = path.join(
    process.cwd(),
    "public",
    "images",
    "tiding-logo-dark.png"
  );
  const buffer = fs.readFileSync(logoPath);
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

export default async function Image() {
  const logoSrc = getDarkLogoDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "space-between",
          backgroundColor: "#081828",
          padding: "56px 76px",
          fontFamily: "system-ui, sans-serif",
          position: "relative",
        }}
      >
        {/* Ambient glow */}
        <div
          style={{
            position: "absolute",
            top: "-100px",
            right: "-100px",
            width: "520px",
            height: "520px",
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(24, 168, 24, 0.42), transparent 70%)",
          }}
        />

        {/* Header with Official Tiding Logo */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoSrc}
            alt="Tiding"
            width={280}
            height={110}
            style={{ objectFit: "contain" }}
          />
          <div
            style={{
              backgroundColor: "rgba(24, 168, 24, 0.2)",
              border: "1px solid #18A818",
              color: "#4ADE80",
              fontSize: "18px",
              fontWeight: 700,
              padding: "8px 20px",
              borderRadius: "999px",
            }}
          >
            Express Doorstep Delivery
          </div>
        </div>

        {/* Main Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            maxWidth: "920px",
          }}
        >
          <h1
            style={{
              fontSize: "54px",
              fontWeight: 800,
              color: "#FFFFFF",
              lineHeight: 1.15,
              margin: 0,
            }}
          >
            Fresh Groceries, Fruits &amp; Vegetables Delivered to Your Door
          </h1>
          <p style={{ fontSize: "24px", color: "#94A3B8", margin: 0 }}>
            Farm fresh harvests, daily milk, dairy, bakery &amp; instant pantry staples delivered fast.
          </p>
        </div>

        {/* Feature Pills Footer */}
        <div style={{ display: "flex", gap: "20px", width: "100%" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: "#111827",
              padding: "12px 24px",
              borderRadius: "12px",
              border: "1px solid #1F2937",
              color: "#FFFFFF",
              fontSize: "18px",
              fontWeight: 600,
            }}
          >
            Farm-to-Fork Fresh
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: "#111827",
              padding: "12px 24px",
              borderRadius: "12px",
              border: "1px solid #1F2937",
              color: "#FFFFFF",
              fontSize: "18px",
              fontWeight: 600,
            }}
          >
            Express Delivery
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: "#111827",
              padding: "12px 24px",
              borderRadius: "12px",
              border: "1px solid #1F2937",
              color: "#FFFFFF",
              fontSize: "18px",
              fontWeight: 600,
            }}
          >
            100% Quality Guarantee
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
