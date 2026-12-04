import React from 'react';
import { StorybookHeader } from '@/components/ui/StorybookHeader';
import { BookLibraryClient } from '@/components/books/BookLibraryClient';

export default function BooksLibraryPage() {
  return (
    <main className="min-h-screen w-full bg-[#F7F4EB] font-sans">
      <StorybookHeader />
      <BookLibraryClient />
    </main>
  );
}
