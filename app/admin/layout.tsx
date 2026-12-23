import type { Metadata, Viewport } from "next";
import AdminShell from "./AdminShell";

// Installable web app for studio owners ("GentleBook aufs Handy"). The manifest is linked only
// here, not in the root layout, so customers on booking pages are never offered to install the
// admin app.
export const metadata: Metadata = {
  manifest: "/admin.webmanifest",
  appleWebApp: {
    capable: true,
    title: "GentleBook",
    statusBarStyle: "default",
  },
  icons: {
    apple: [{ url: "/pwa/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#F6F5FA",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
