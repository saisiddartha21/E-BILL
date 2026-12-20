import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "react-hot-toast";
import { DEFAULT_LOGO_DATA_URL } from "@/lib/default-logo";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "SRI VAISHNAVI TRADERS — Billing",
  description: "Plumbing & Sanitary Billing System",
  robots: { index: false, follow: false },
  icons: { icon: DEFAULT_LOGO_DATA_URL, shortcut: DEFAULT_LOGO_DATA_URL, apple: DEFAULT_LOGO_DATA_URL },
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
