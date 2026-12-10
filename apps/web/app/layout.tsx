import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, Noto_Nastaliq_Urdu } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "500", "600"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });
// Urdu explanations only: not preloaded, so English pages pay nothing for it.
const urdu = Noto_Nastaliq_Urdu({ variable: "--font-urdu", subsets: ["arabic"], weight: ["400", "600"], preload: false });

export const metadata: Metadata = {
  title: { default: "Financeify", template: "%s · Financeify" },
  description: "Evidence-based financial review for invoices, payments and credit notes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${plexMono.variable} ${urdu.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
