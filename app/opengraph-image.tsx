import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/src/lib/site";

export const alt = `${SITE_NAME} – Listen to Tamil Radio Online`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "72px",
          background: "linear-gradient(135deg, #ffffff 0%, #f4f8f6 50%, #e3f3ee 100%)",
          color: "#14211d",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "24px",
            marginBottom: "32px",
          }}
        >
          <div
            style={{
              width: "88px",
              height: "88px",
              borderRadius: "24px",
              background: "#d6f0ea",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "48px",
              color: "#1f7f6e",
            }}
          >
            இ
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 28, color: "#b4652a", letterSpacing: "0.2em" }}>
              {SITE_NAME.toUpperCase()}
            </div>
            <div style={{ fontSize: 22, color: "#5f6e69" }}>Tamil Internet Radio</div>
          </div>
        </div>
        <div
          style={{
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1.1,
            maxWidth: "900px",
            background: "linear-gradient(90deg, #14211d, #1f7f6e)",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          Live Tamil radio, tuned for listening.
        </div>
        <div style={{ marginTop: "28px", fontSize: 28, color: "#5f6e69", maxWidth: "820px" }}>
          Stream film hits, Carnatic, and FM stations from around the world.
        </div>
      </div>
    ),
    size,
  );
}
