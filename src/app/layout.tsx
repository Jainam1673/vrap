import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VRAP — Vendor Risk Assessment Portal",
  description: "Academic MVP for evidence-led third-party cyber risk and resilience review.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
