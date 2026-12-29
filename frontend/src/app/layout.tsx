import type { Metadata, Viewport } from "next";
import { InstallAppBanner } from "@/components/install-app-banner";
import { OfflineBanner } from "@/components/offline-banner";
import { PwaRegister } from "@/components/pwa-register";
import { AuthProvider } from "@/features/auth/auth-context";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nababer Bag Model High School",
  description: "Academic, attendance, examination, and result management system for Nababer Bag Model High School.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <OfflineBanner />
        <PwaRegister />
        <AuthProvider>
          {children}
          <InstallAppBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
