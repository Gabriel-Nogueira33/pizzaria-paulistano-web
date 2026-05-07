import type { Metadata } from "next";
import { Inter, Space_Grotesk, Playfair_Display } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
});

export const metadata: Metadata = {
  title: "Pizzaria Paulistano & Sorveteria",
  description: "Tradição paulistana com um toque de modernidade. Pizze artesanais e gelatos premium.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${spaceGrotesk.variable} ${playfair.variable}`}>
      <body className="antialiased font-sans bg-[#FFFDFB] text-[#2D1B14]">
        {children}
      </body>
    </html>
  );
}
