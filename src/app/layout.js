import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display-face",
  display: "swap",
});

export const metadata = {
  title: "ListMagic Ai Listing Optimizer",
  description: "Etsy optimized listing to rank on page 1",
  robots: { index: false, follow: false }, // unlisted tool: keep it out of search engines
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#141846",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
