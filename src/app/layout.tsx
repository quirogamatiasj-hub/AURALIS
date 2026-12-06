import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Manrope, Syne } from "next/font/google";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  weight: ["600", "700", "800"],
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["400", "500", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://auralis.app"),
  applicationName: "AURALIS",
  title: "AURALIS · Radio inmersiva con visualización 3D",
  description:
    "AURALIS es una app de música con streaming real (Audius + Deezer), reproducción continua, visualizador 3D reactivo al audio, comentarios, calificaciones por estrellas, me gusta, biblioteca guardada e historial. Instalable en Android.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "AURALIS",
  },
  formatDetection: { telephone: false },
  other: {
    "msapplication-TileColor": "#08080a",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    title: "AURALIS · Radio inmersiva 3D",
    description:
      "Streaming real, visualizador 3D reactivo, comentarios, calificaciones y biblioteca. Lista para instalar en Android.",
    type: "website",
    siteName: "AURALIS",
    images: [
      {
        url: "/icons/og-1200x630.jpg",
        width: 1200,
        height: 630,
        alt: "Auriculares negros sobre un libro abierto: el icono de AURALIS",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AURALIS · Radio inmersiva 3D",
    description:
      "Streaming real, visualizador 3D reactivo, comentarios, calificaciones y biblioteca.",
    images: ["/icons/og-1200x630.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#08080a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es"
      className={`${syne.variable} ${manrope.variable} ${jetbrains.variable}`}
    >
      <body className="bg-ink font-body text-bone antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
