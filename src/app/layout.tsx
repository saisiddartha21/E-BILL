import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "react-hot-toast";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "SRI VAISHNAVI TRADERS — Billing",
  description: "Plumbing & Sanitary Billing System",
  icons: { icon: "/logo.jpg", shortcut: "/logo.jpg", apple: "/logo.jpg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={inter.variable}>
        {children}
        <Toaster position="top-right" toastOptions={{
          style: { borderRadius: "12px", border: "1px solid #e2e8f0", boxShadow: "0 12px 32px -12px rgba(15,23,42,.25)", fontSize: "14px", fontWeight: 500 },
          success: { iconTheme: { primary: "#059669", secondary: "#fff" } },
          error: { iconTheme: { primary: "#e11d48", secondary: "#fff" } },
        }} />
      </body>
    </html>
  );
}
