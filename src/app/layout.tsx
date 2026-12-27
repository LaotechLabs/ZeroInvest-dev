import type { Metadata } from 'next';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: 'ZeroInvest — Calm Wealth. Zero Compromise.',
  description:
    'Beat markets passively through vetted partners. Secure your foundation first in The Vault, then move upwards into Steady Cruise and Growth Turbo.',
  icons: {
    icon: '/logos/zeroinvest-app-icon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
