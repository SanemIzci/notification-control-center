import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Notification Control Center | NCC",
  description:
    "Production-grade asynchronous notification pipeline — Kafka ingestion → BullMQ processing → Multi-provider delivery. Real-time monitoring dashboard.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} font-sans bg-[#030712] text-gray-100 min-h-screen antialiased`}>
        {/* Top Navigation */}
        <nav className="border-b border-white/5 bg-gray-950/80 backdrop-blur-md sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-14">
              {/* Logo */}
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
                  <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
                  </svg>
                </div>
                <div>
                  <span className="font-semibold text-white text-sm tracking-tight">Notification Control Center</span>
                  <span className="ml-2 text-[10px] text-gray-600 font-mono">v1.0</span>
                </div>
              </div>

              {/* Right side */}
              <div className="flex items-center gap-3">
                {/* Stack badges */}
                <div className="hidden sm:flex items-center gap-1.5">
                  {["Kafka", "BullMQ", "Prisma"].map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded text-[10px] font-medium bg-white/5 text-gray-500 border border-white/5">
                      {t}
                    </span>
                  ))}
                </div>
                {/* Live indicator */}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" />
                  </span>
                  Live
                </span>
              </div>
            </div>
          </div>
        </nav>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-white/5 mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
            <span className="text-xs text-gray-700">Notification Control Center — Event-Driven Architecture Demo</span>
            <span className="text-xs text-gray-700 font-mono">NestJS · Kafka · BullMQ · Next.js · PostgreSQL</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
