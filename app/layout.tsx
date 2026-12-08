import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CollabDocs',
  description: 'Lightweight collaborative document editor',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
