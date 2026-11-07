import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kind Kitchen — One clear step at a time",
  description:
    "Simple recipes, spoken instructions, and a little more independence.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
