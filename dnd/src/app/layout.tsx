import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Карта боя D&D",
  description: "Инструмент мастера для проведения боя",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body>{children}</body></html>;
}
