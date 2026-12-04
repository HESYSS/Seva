import type { Metadata } from "next";
import "./globals.css";
import { SettingsProvider } from "@/features/workspace/SettingsProvider";
import { NavigationProvider } from "@/features/workspace/NavigationProvider";

export const metadata: Metadata = {
  title: "Карта боя D&D",
  description: "Инструмент мастера для проведения боя",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body><NavigationProvider><SettingsProvider>{children}</SettingsProvider></NavigationProvider></body></html>;
}
