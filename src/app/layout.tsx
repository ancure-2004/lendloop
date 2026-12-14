import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LendLoop",
  description: "Borrow and lend tools with your neighbors.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-white text-neutral-900">{children}</body>
    </html>
  );
}
