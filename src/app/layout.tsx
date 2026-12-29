import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#FF7900",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: "BASUNDI TEA CAFE — POS & Cafe Management System",
  description:
    "Premium Liquid Glass Point of Sale, Billing, Inventory, Staff & Analytics System for Basundi Tea Cafe.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Basundi POS",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#080808] font-sans text-white antialiased">
        <div className="liquid-ambient no-print" aria-hidden="true">
          <div className="liquid-orb-1" />
          <div className="liquid-orb-2" />
        </div>
        <div className="relative z-10 min-h-screen">{children}</div>
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js').catch(()=>{});});}`,
          }}
        />
      </body>
    </html>
  );
}
