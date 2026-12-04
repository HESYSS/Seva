import type { Metadata } from "next";
import "./globals.css";
import { SettingsProvider } from "@/features/workspace/SettingsProvider";

export const metadata: Metadata = {
  title: "Карта боя D&D",
  description: "Инструмент мастера для проведения боя",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body><SettingsProvider>{children}</SettingsProvider></body></html>;
}
