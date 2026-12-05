import React from "react"
import type { Metadata } from "next"
import { AuthProvider } from "@/lib/auth"
import "./styles.css"

export const metadata: Metadata = {
  title: "Hype2Hand — Đồ cũ, vòng đời mới",
  description:
    "Blindbox đồ cũ tuyển chọn, sàn đồ cũ và phòng đấu giá Hype2Hand.",
  icons: { icon: "/favicon.svg" },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-white text-zinc-950 antialiased">
        <AuthProvider>
          <div id="root" tabIndex={-1}>
            {children}
          </div>
        </AuthProvider>
      </body>
    </html>
  )
}
