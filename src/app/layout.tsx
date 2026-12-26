import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Hairstyle Advisor — On-Device Face Shape & Style Engine",
  description:
    "Analyze your face shape with 468 on-device facial landmarks and get geometry-backed hairstyle recommendations plus a copyable barber card. No photos leave your device.",
  manifest: "./manifest.json",
  applicationName: "AI Hairstyle Advisor",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Hairstyle Advisor" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0f17",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=JSON.parse(localStorage.getItem('ai-hairstyle-advisor-v1')||'{}');if(s.state&&s.state.theme==='dark')document.documentElement.classList.add('dark')}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
