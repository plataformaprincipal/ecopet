import { ImageResponse } from "next/og";

export const alt = "EccoPet: tudo para a vida do seu pet, em um só lugar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Imagem de compartilhamento (og:image / twitter:image) em 1200×630. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #0F8A5F 0%, #0B6B4A 60%, #08402D 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: -2 }}>EccoPet</div>
        <div style={{ marginTop: 24, fontSize: 44, fontWeight: 600, lineHeight: 1.2, maxWidth: 900 }}>
          Tudo para a vida do seu pet, em um só lugar
        </div>
        <div style={{ marginTop: 36, fontSize: 28, opacity: 0.85 }}>
          Marketplace · Serviços · Saúde · Adoção · IA
        </div>
      </div>
    ),
    size,
  );
}
