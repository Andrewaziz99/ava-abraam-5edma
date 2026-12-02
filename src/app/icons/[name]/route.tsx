import { ImageResponse } from "next/og";

// PWA icons generated at build time (CR-003): indigo tile with a Latin "5" (no Arabic font needed).
// Names: 192, 512, 180 (apple-touch) = rounded "any" icons; "maskable" = full-bleed, mark inside the safe zone.
const SIZES: Record<string, { size: number; maskable: boolean }> = {
  "180": { size: 180, maskable: true }, // iOS applies its own mask: full-bleed avoids black corners
  "192": { size: 192, maskable: false },
  "512": { size: 512, maskable: false },
  maskable: { size: 512, maskable: true },
};

export const dynamic = "force-static";

export function generateStaticParams() {
  return Object.keys(SIZES).map((name) => ({ name }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const spec = SIZES[name];
  if (!spec) return new Response("Not found", { status: 404 });

  const { size, maskable } = spec;
  // Maskable: keep the mark within the central ~60% (safe zone is 80% diameter circle).
  const fontSize = Math.round(size * (maskable ? 0.5 : 0.62));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#4338CA",
          borderRadius: maskable ? 0 : Math.round(size * 0.22),
          color: "#ffffff",
          fontSize,
          fontWeight: 700,
        }}
      >
        5
      </div>
    ),
    { width: size, height: size },
  );
}
