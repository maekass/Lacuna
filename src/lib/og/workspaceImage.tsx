import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { LACUNA_GRADIENT, LACUNA_PALETTE } from "@/lib/theme/palette";

/** Shared canvas size for every Lacuna Open Graph card. */
export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/png";

const PAPER = "#FAF7F8";
const PLUM = LACUNA_PALETTE.deepPlum;
const BLUE = LACUNA_PALETTE.cosmicBlue;

interface WorkspaceOgImageProps {
  /** Headline. Long transaction titles wrap; they are not cut off. */
  title: string;
  /** One factual line under the headline. */
  subtitle: string;
  /** Short labels along the bottom edge. */
  tags: string[];
  /** Small kicker above the headline. */
  eyebrow?: string;
}

let iconSrc: string | undefined;

/** The committed mark at `public/l-icon.png`, inlined for the card renderer. */
function lacunaIconSrc(): string {
  if (!iconSrc) {
    const file = path.join(process.cwd(), "public", "l-icon.png");
    iconSrc = `data:image/png;base64,${readFileSync(file).toString("base64")}`;
  }
  return iconSrc;
}

function titleSize(title: string): number {
  if (title.length > 64) return 40;
  if (title.length > 36) return 48;
  if (title.length > 22) return 60;
  return 72;
}

/**
 * Renders the shared Lacuna preview card.
 * Route files supply only recorded copy. The mark is the existing icon.
 */
export function renderWorkspaceOgImage({
  title,
  subtitle,
  tags,
  eyebrow = "Public research",
}: WorkspaceOgImageProps): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: PAPER,
        }}
      >
        <div
          style={{
            height: 14,
            width: "100%",
            background: LACUNA_GRADIENT,
          }}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flexGrow: 1,
            padding: "48px 64px 52px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <img
              src={lacunaIconSrc()}
              width={64}
              height={64}
              alt=""
              style={{ borderRadius: 14 }}
            />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  color: PLUM,
                  lineHeight: 1,
                }}
              >
                Lacuna
              </div>
              <div
                style={{
                  marginTop: 6,
                  fontSize: 16,
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: BLUE,
                }}
              >
                {eyebrow}
              </div>
            </div>
          </div>

          <div
            style={{ display: "flex", flexDirection: "column", width: 1070 }}
          >
            <div
              style={{
                display: "flex",
                width: 1070,
                fontSize: titleSize(title),
                fontWeight: 700,
                lineHeight: 1.08,
                color: PLUM,
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "flex",
                width: 980,
                marginTop: 18,
                fontSize: 26,
                lineHeight: 1.3,
                color: BLUE,
              }}
            >
              {subtitle}
            </div>
          </div>

          <div style={{ display: "flex", gap: 12 }}>
            {tags.map((tag) => (
              <div
                key={tag}
                style={{
                  display: "flex",
                  padding: "8px 16px",
                  borderRadius: 999,
                  background: "rgba(184, 169, 201, 0.22)",
                  border: "1px solid rgba(93, 78, 109, 0.18)",
                  fontSize: 16,
                  fontWeight: 600,
                  color: PLUM,
                }}
              >
                {tag}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
