import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';

export const metadata: Metadata = {
  title: 'Cerebrium — Investment Research Workstation',
  description: 'Daily Market Pulse, HILT Monitor, and 11-School Investment Council',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#090b0f] text-[#f3f5f8]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
