import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SkillTrajectory | Career intelligence",
  description: "Evidence-driven career decisions for technology professionals.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
