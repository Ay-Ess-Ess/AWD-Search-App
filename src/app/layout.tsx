import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/app/providers";
import { getMessages } from "@/i18n";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const { appName, appDescription } = getMessages().common;

export const metadata: Metadata = {
  title: { template: `%s · ${appName}`, default: appName },
  description: appDescription,
  // A private tool: search engines must not list it.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the script below may add `data-theme` before React starts.
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-bg text-fg">
        <Providers>
          {/* Base UI needs the app in its own stacking context so popups always sit above it. */}
          <div className="isolate">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
