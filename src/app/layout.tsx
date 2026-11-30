import type { Metadata } from 'next'
import '@fontsource/press-start-2p'
import 'nes.css/css/nes.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'Insightseer',
  description: 'See which of your GitHub repositories people actually care about.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer className="notice disclaimer">Beta version. A student and hobby project with no uptime or continuity guarantees. Data may be deleted and features changed without notice.</footer>
      </body>
    </html>
  )
}
