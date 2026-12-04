import React from 'react';
import { StorybookHeader } from '@/components/ui/StorybookHeader';
import { OfficialPortalGateway } from '@/components/books/OfficialPortalGateway';

export default function DownloadOfficialBooksPage() {
  return (
    <main className="min-h-screen w-full bg-[#F7F4EB] font-sans">
      <StorybookHeader />
      <OfficialPortalGateway />
    </main>
  );
}
