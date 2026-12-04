import type { Metadata } from 'next';
import './globals.css';
import { VoiceAgentProvider } from '@/contexts/VoiceAgentContext';

export const metadata: Metadata = {
  title: 'SmartEdu 3D - Open Floating Books & AI Study Robot World',
  description: 'Child-friendly 3D Open Floating Books Study Room, AI Robot Tutor, and Official Government Textbook PDFs for CBSE, ICSE, and State Boards',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-alabaster text-charcoal font-sans antialiased selection:bg-book-amber/30 selection:text-charcoal">
        <VoiceAgentProvider>
          <div className="relative min-h-screen w-full bg-alabaster flex flex-col items-center">
            {children}
          </div>
        </VoiceAgentProvider>
      </body>
    </html>
  );
}
