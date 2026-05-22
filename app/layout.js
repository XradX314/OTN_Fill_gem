export const metadata = { title: "AutoOT — Tecniprax", description: "OCR inteligente de órdenes de trabajo" }

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  )
}
