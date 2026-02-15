import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RAYNET Clyde Valley — Operations Control",
  description: "Dispatch centre and resource management for RAYNET Glasgow & Clyde Valley",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
