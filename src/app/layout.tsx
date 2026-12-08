import type { Metadata } from "next";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { MotionProvider } from "@/components/motion";
import { IS_ADMIN_PORTAL } from "@/lib/portal";
import "../index.css";

export const metadata: Metadata = {
  title: IS_ADMIN_PORTAL
    ? "GAWA Admin Portal"
    : "GAWA - Empowering Future Careers",
  description: IS_ADMIN_PORTAL
    ? "Dedicated administration, verification, moderation, and support console for GAWA."
    : "Connects Filipino students and emerging talent with paid, skill-based projects while helping businesses find talent, manage work, and build professional portfolios.",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.png",
    apple: "/logo-mark.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <MotionProvider>
          <AuthProvider>{children}</AuthProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
