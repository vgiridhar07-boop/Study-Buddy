'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { StorybookCard } from '@/components/ui/StorybookCard';
import { VaultNoteItem, VaultPhotoItem } from '@/types/curriculum.types';
import {
  FileText,
  Camera,
  Upload,
  Plus,
  Trash2,
  Edit,
  Save,
  Download,
  Search,
  ExternalLink,
  Tag,
  CheckCircle,
  Eye,
  Columns,
  BookOpen,
} from 'lucide-react';

export const VaultFeature: React.FC = () => {
  const {
    savedNotes,
    savedPhotos,
    addNote,
    updateNote,
    deleteNote,
    addPhoto,
    deletePhoto,
    selectedState,
    boardCategory,
    classGrade,
    activeSubject,
  } = useStudyStore();

  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  const [activeTab, setActiveTab] = useState<'notes' | 'photos' | 'split' | 'doc_rag'>('notes');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNote, setSelectedNote] = useState<VaultNoteItem | null>(savedNotes[0] || null);
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  // Document RAG State
  const [uploadedDocs, setUploadedDocs] = useState<
    Array<{ id: string; fileName: string; fileSizeBytes: number; totalPages: number; uploadedAt: string }>
  >([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [docChatQuery, setDocChatQuery] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    Array<{
      role: 'user' | 'assistant';
      text: string;
      citations?: Array<{ documentTitle: string; pageNumber: number; excerpt: string }>;
    }>
  >([
    {
      role: 'assistant',
      text: 'Upload your private study notes or PDFs. I answer questions grounded solely in those materials with exact page citations.',
    },
  ]);
  const docFileInputRef = useRef<HTMLInputElement>(null);

  // Photo States
  const [selectedPhoto, setSelectedPhoto] = useState<VaultPhotoItem | null>(savedPhotos[0] || null);
  const [photoTitleInput, setPhotoTitleInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Note creation form
  const [isCreatingNewNote, setIsCreatingNewNote] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newNoteChapter, setNewNoteChapter] = useState('');

  const filteredNotes = savedNotes.filter(
    (n) =>
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.contentMarkdown.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleStartCreateNote = () => {
    setIsCreatingNewNote(true);
    setNewNoteTitle('');
    setNewNoteContent('');
    setNewNoteChapter(`${activeSubject} Chapter 1`);
  };

  const handleSaveNewNote = () => {
    if (!newNoteTitle.trim()) return;
    const newNoteObj = {
      title: newNoteTitle,
      contentMarkdown: newNoteContent,
      tags: ['Personal Note', activeSubject, classGrade],
      state: selectedState,
      boardCategory,
      classGrade,
      subject: activeSubject,
      chapter: newNoteChapter || 'General Study Note',
    };
    addNote(newNoteObj);

    fetch('/api/vault', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newNoteObj),
    }).catch((e) => console.warn('[Vault] Sync note:', e));

    setIsCreatingNewNote(false);
    setSelectedNote(savedNotes[0]);
    setRobotEmotion('celebrating');
    setRobotSpeech('Personal study note saved into your persistent Vault!');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const reader = new FileReader();

    reader.onload = (uploadEvent) => {
      const result = uploadEvent.target?.result as string;
      const photoTitle = photoTitleInput.trim() || file.name.replace(/\.[^/.]+$/, '');
      addPhoto({
        title: photoTitle,
        fileUrl: result,
        subject: activeSubject,
        chapter: `${activeSubject} Handwritten Scan`,
        notes: `Uploaded on ${new Date().toLocaleDateString()}`,
      });

      fetch('/api/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: photoTitle,
          category: 'handwritten_photos',
          imageUrl: result,
          subject: activeSubject,
          chapter: `${activeSubject} Handwritten Scan`,
          state: selectedState,
          boardCategory,
          classGrade,
        }),
      }).catch((e) => console.warn('[Vault] Photo sync note:', e));

      setPhotoTitleInput('');
      setRobotEmotion('celebrating');
      setRobotSpeech('Photo scan uploaded and indexed in your Vault gallery!');
    };

    reader.readAsDataURL(file);
  };

  const exportNote = (note: VaultNoteItem) => {
    const element = document.createElement('a');
    const file = new Blob([note.contentMarkdown], { type: 'text/markdown' });
    element.href = URL.createObjectURL(file);
    element.download = `${note.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.md`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const fetchUploadedDocs = async () => {
    try {
      const res = await fetch('/api/documents');
      if (res.ok) {
        const json = await res.json();
        setUploadedDocs(json.documents || []);
      }
    } catch {
      // Offline fallback
    }
  };

  useEffect(() => {
    if (activeTab === 'doc_rag') {
      fetchUploadedDocs();
    }
  }, [activeTab]);

  const handleDocFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    setIsUploadingDoc(true);
    setRobotEmotion('thinking');
    setRobotSpeech(`Parsing and chunking ${file.name}...`);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/documents', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        await fetchUploadedDocs();
        setRobotEmotion('celebrating');
        setRobotSpeech(`${file.name} indexed and ready for grounded questions!`);
      }
    } catch {
      // Offline
    } finally {
      setIsUploadingDoc(false);
      if (docFileInputRef.current) docFileInputRef.current.value = '';
    }
  };

  const handleDeleteDoc = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}" and all extracted chunks from your private vault?`)) return;
    try {
      const res = await fetch(`/api/documents?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        setSelectedDocIds((prev) => prev.filter((dId) => dId !== id));
        fetchUploadedDocs();
        setRobotEmotion('curious');
        setRobotSpeech(`Deleted ${name} from your locker.`);
      }
    } catch {
      // Offline
    }
  };

  const handleSendDocChat = async () => {
    if (!docChatQuery.trim() || isChatting) return;
    const query = docChatQuery.trim();
    setDocChatQuery('');
    setChatMessages((prev) => [...prev, { role: 'user', text: query }]);
    setIsChatting(true);
    setRobotEmotion('thinking');
    setRobotSpeech('Analyzing document excerpts for citations...');

    try {
      const res = await fetch('/api/ai/document-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: query,
          selectedDocIds,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const data = json.data;
        setChatMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: data.answer,
            citations: data.citations,
          },
        ]);
        setRobotEmotion('celebrating');
      } else {
        setChatMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: 'I could not find relevant sections in the selected documents.',
          },
        ]);
        setRobotEmotion('curious');
      }
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Document search service is offline. Please try again.',
        },
      ]);
    } finally {
      setIsChatting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 animate-fade-in">
      {/* Top Banner (Matte Forest Sage #4E876C) */}
      <div className="rounded-2xl border-2 border-charcoal bg-book-sage p-6 text-white shadow-tactile">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-lg border-2 border-charcoal bg-cotton px-3 py-1 text-xs font-bold text-charcoal mb-2">
              Book 2: Real Study Locker & Media Vault
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Personal Study Vault: Notes & Camera Photos
            </h1>
            <p className="text-xs sm:text-sm text-alabaster/90 mt-1">
              Store persistent markdown notes, photograph whiteboard diagrams, and review scans
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-xl border-2 border-charcoal bg-cotton px-3 py-1.5 text-xs font-bold text-charcoal">
              {savedNotes.length} Notes • {savedPhotos.length} Photo Scans
            </span>
          </div>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="storybook-card p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('notes')}
            className={`tactile-btn px-4 py-2 text-xs gap-1.5 ${
              activeTab === 'notes' ? 'bg-book-sage text-white' : 'bg-pebble text-charcoal'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Written Notes ({savedNotes.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('photos')}
            className={`tactile-btn px-4 py-2 text-xs gap-1.5 ${
              activeTab === 'photos' ? 'bg-book-sage text-white' : 'bg-pebble text-charcoal'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Photo & Camera Scans ({savedPhotos.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('split')}
            className={`tactile-btn px-4 py-2 text-xs gap-1.5 ${
              activeTab === 'split' ? 'bg-book-sage text-white' : 'bg-pebble text-charcoal'
            }`}
          >
            <Columns className="h-3.5 w-3.5" />
            <span>Side-by-Side Study Pad</span>
          </button>

          <button
            onClick={() => setActiveTab('doc_rag')}
            className={`tactile-btn px-4 py-2 text-xs gap-1.5 ${
              activeTab === 'doc_rag' ? 'bg-book-sage text-white' : 'bg-pebble text-charcoal'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Document AI Chatbot ({uploadedDocs.length})</span>
          </button>
        </div>

        {activeTab === 'notes' && (
          <button
            onClick={handleStartCreateNote}
            className="tactile-btn bg-book-harbor px-3.5 py-1.5 text-xs text-white gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>Create New Note</span>
          </button>
        )}
      </div>

      {/* TAB 1: PERSISTENT WRITTEN NOTES */}
      {activeTab === 'notes' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Notes Sidebar List */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-charcoal-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes or tags..."
                className="w-full rounded-xl border-2 border-pewter bg-cotton py-2 pl-9 pr-3 text-xs font-medium text-charcoal placeholder-charcoal-muted focus:border-charcoal focus:outline-none"
              />
            </div>

            <div className="space-y-2 max-h-[550px] overflow-y-auto pr-1">
              {filteredNotes.map((note) => {
                const isSelected = selectedNote?.id === note.id;
                return (
                  <div
                    key={note.id}
                    onClick={() => {
                      setSelectedNote(note);
                      setIsEditingNote(false);
                      setIsCreatingNewNote(false);
                    }}
                    className={`storybook-card p-3.5 cursor-pointer transition-all ${
                      isSelected ? 'border-book-sage ring-2 ring-book-sage bg-cotton' : 'bg-pebble/70'
                    }`}
                  >
                    <div className="text-xs font-bold text-charcoal leading-tight line-clamp-1">
                      {note.title}
                    </div>
                    <div className="text-[11px] text-charcoal-muted mt-1 flex items-center justify-between">
                      <span>{note.chapter}</span>
                      <span className="font-mono text-[10px]">
                        {new Date(note.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {note.tags.map((t, idx) => (
                        <span
                          key={idx}
                          className="rounded bg-stone px-1.5 py-0.5 text-[9px] font-bold text-charcoal"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Note Editor / Reader Spread */}
          <div className="md:col-span-2">
            {isCreatingNewNote ? (
              <StorybookCard className="p-6 space-y-4">
                <h3 className="text-sm font-extrabold text-charcoal">Create New Note</h3>
                <input
                  type="text"
                  value={newNoteTitle}
                  onChange={(e) => setNewNoteTitle(e.target.value)}
                  placeholder="Note Title (e.g. Gauss Law Notes)..."
                  className="w-full rounded-xl border-2 border-pewter bg-alabaster p-2.5 text-xs font-bold text-charcoal focus:border-charcoal focus:outline-none"
                />
                <input
                  type="text"
                  value={newNoteChapter}
                  onChange={(e) => setNewNoteChapter(e.target.value)}
                  placeholder="Chapter Name..."
                  className="w-full rounded-xl border-2 border-pewter bg-alabaster p-2 text-xs text-charcoal focus:border-charcoal focus:outline-none"
                />
                <textarea
                  rows={14}
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  placeholder="Type your notes in Markdown or plain text..."
                  className="w-full rounded-xl border-2 border-pewter bg-alabaster p-3 font-mono text-xs text-charcoal focus:border-charcoal focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    onClick={() => setIsCreatingNewNote(false)}
                    className="tactile-btn bg-pebble px-4 py-2 text-xs text-charcoal"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveNewNote}
                    className="tactile-btn bg-book-sage px-5 py-2 text-xs text-white"
                  >
                    Save Note to Vault
                  </button>
                </div>
              </StorybookCard>
            ) : selectedNote ? (
              <StorybookCard className="p-6 space-y-4">
                <div className="flex items-center justify-between border-b-2 border-pewter pb-3">
                  <div>
                    <h2 className="text-base font-extrabold text-charcoal">
                      {selectedNote.title}
                    </h2>
                    <div className="text-[11px] text-charcoal-muted mt-0.5">
                      {selectedNote.chapter} • {selectedNote.state} ({selectedNote.boardCategory})
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => exportNote(selectedNote)}
                      className="tactile-btn bg-cotton h-8 px-2.5 text-xs text-charcoal"
                      title="Export Markdown"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => deleteNote(selectedNote.id)}
                      className="tactile-btn bg-pebble h-8 px-2.5 text-xs text-book-clay"
                      title="Delete Note"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="storybook-sheet p-5 font-sans text-xs text-charcoal leading-relaxed whitespace-pre-wrap min-h-[350px]">
                  {selectedNote.contentMarkdown}
                </div>
              </StorybookCard>
            ) : (
              <StorybookCard className="p-12 text-center text-charcoal-muted">
                Select a note or create a new one to view.
              </StorybookCard>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PHOTO & CAMERA SNAPS VAULT */}
      {activeTab === 'photos' && (
        <div className="space-y-6">
          {/* Upload & Camera Trigger Bar */}
          <StorybookCard className="p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex-1 w-full">
              <input
                type="text"
                value={photoTitleInput}
                onChange={(e) => setPhotoTitleInput(e.target.value)}
                placeholder="Photo Label (e.g. Notebook Page 42, Derivation Board Scan)..."
                className="w-full rounded-xl border-2 border-pewter bg-alabaster px-3 py-2 text-xs font-medium text-charcoal focus:border-charcoal focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* File Browser Upload */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="tactile-btn bg-book-sage px-4 py-2 text-xs text-white gap-1.5"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Photo</span>
              </button>

              {/* Direct Camera Snap Capture */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                onClick={() => cameraInputRef.current?.click()}
                className="tactile-btn bg-book-clay px-4 py-2 text-xs text-white gap-1.5"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Camera Snap</span>
              </button>
            </div>
          </StorybookCard>

          {/* Photo Gallery Grid in Polaroid / Index-Card Frames */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {savedPhotos.map((photo) => (
              <StorybookCard key={photo.id} className="p-3.5 space-y-3">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border-2 border-charcoal bg-stone">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.fileUrl}
                    alt={photo.title}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div>
                  <div className="text-xs font-bold text-charcoal line-clamp-1">{photo.title}</div>
                  <div className="text-[10px] text-charcoal-muted mt-0.5">
                    {photo.chapter} • {new Date(photo.createdAt).toLocaleDateString()}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-pewter pt-2">
                  <span className="text-[10px] font-semibold text-charcoal-muted truncate max-w-[150px]">
                    {photo.notes}
                  </span>
                  <button
                    onClick={() => deletePhoto(photo.id)}
                    className="tactile-btn bg-pebble h-7 w-7 text-book-clay"
                    title="Delete Photo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </StorybookCard>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SIDE-BY-SIDE STUDY PAD (Photo Scan on Left, Notes on Right) */}
      {activeTab === 'split' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column: Photo Scan Reference */}
          <StorybookCard className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-pewter pb-2">
              <span className="text-xs font-bold text-charcoal">
                Handwritten Scan / Whiteboard Reference
              </span>
              <select
                onChange={(e) => {
                  const found = savedPhotos.find((p) => p.id === e.target.value);
                  if (found) setSelectedPhoto(found);
                }}
                className="rounded border border-charcoal bg-alabaster px-2 py-1 text-xs font-bold text-charcoal"
              >
                {savedPhotos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            {selectedPhoto ? (
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border-2 border-charcoal bg-stone">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedPhoto.fileUrl}
                  alt={selectedPhoto.title}
                  className="h-full w-full object-contain bg-charcoal/5"
                />
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-charcoal-muted">
                No photo selected. Upload handwritten scans in the Photo tab.
              </div>
            )}
          </StorybookCard>

          {/* Right Column: Typed Summary Notes Pad */}
          <StorybookCard className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-pewter pb-2">
              <span className="text-xs font-bold text-charcoal">
                Live Study Summary Notes Pad
              </span>
              <button
                onClick={() => {
                  addNote({
                    title: `Study Pad Note: ${selectedPhoto?.title || activeSubject}`,
                    contentMarkdown: newNoteContent,
                    tags: ['Side-by-Side Study', activeSubject],
                    state: selectedState,
                    boardCategory,
                    classGrade,
                    subject: activeSubject,
                    chapter: 'Handwritten Transcription',
                  });
                  setRobotEmotion('celebrating');
                  setRobotSpeech('Study summary notes transcribed and saved to Vault!');
                }}
                className="tactile-btn bg-book-sage px-3 py-1 text-xs text-white gap-1"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save to Vault</span>
              </button>
            </div>

            <textarea
              rows={16}
              value={newNoteContent}
              onChange={(e) => setNewNoteContent(e.target.value)}
              placeholder="Type clean summary notes, derivations, or formulas while looking at the scan on the left..."
              className="w-full rounded-xl border-2 border-pewter bg-alabaster p-3 font-mono text-xs text-charcoal focus:border-charcoal focus:outline-none"
            />
          </StorybookCard>
        </div>
      )}

      {/* Document RAG Chatbot Mode */}
      {activeTab === 'doc_rag' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Document Manager */}
          <div className="space-y-4">
            <StorybookCard className="p-4 bg-cotton space-y-3">
              <div className="flex items-center justify-between border-b-2 border-pewter pb-2">
                <span className="text-xs font-extrabold uppercase text-charcoal">
                  Private Uploaded Docs
                </span>
                <span className="text-[10px] text-charcoal-muted">
                  {uploadedDocs.length} Files
                </span>
              </div>

              {/* Upload input button */}
              <input
                ref={docFileInputRef}
                type="file"
                accept=".pdf,.txt,.md"
                onChange={handleDocFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => docFileInputRef.current?.click()}
                disabled={isUploadingDoc}
                className="tactile-btn bg-book-clay w-full h-9 px-3 text-xs text-white gap-2 justify-center"
              >
                <Upload className="h-4 w-4" />
                <span>{isUploadingDoc ? 'Parsing & Indexing...' : 'Upload PDF / Notes'}</span>
              </button>

              <p className="text-[10px] text-charcoal-muted italic">
                Files are stored privately. Text is parsed with page citations.
              </p>

              {/* Document List */}
              <div className="space-y-2 mt-2 max-h-80 overflow-y-auto">
                {uploadedDocs.map((doc) => {
                  const isChecked = selectedDocIds.includes(doc.id);
                  return (
                    <div
                      key={doc.id}
                      className={`p-3 rounded-xl border-2 transition-all flex items-start justify-between gap-2 ${
                        isChecked ? 'border-charcoal bg-stone/40' : 'border-pewter bg-pebble/40'
                      }`}
                    >
                      <label className="flex items-start gap-2 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedDocIds((prev) => [...prev, doc.id]);
                            } else {
                              setSelectedDocIds((prev) => prev.filter((id) => id !== doc.id));
                            }
                          }}
                          className="mt-0.5"
                        />
                        <div>
                          <div className="text-xs font-bold text-charcoal leading-tight">
                            {doc.fileName}
                          </div>
                          <div className="text-[10px] text-charcoal-muted mt-0.5">
                            {doc.totalPages} Pages • {Math.round(doc.fileSizeBytes / 1024)} KB
                          </div>
                        </div>
                      </label>

                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc.id, doc.fileName)}
                        className="text-charcoal-muted hover:text-rose-600 p-1 transition-colors"
                        title="Delete file and extracted chunks"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}

                {uploadedDocs.length === 0 && (
                  <div className="p-6 text-center text-charcoal-muted border border-dashed border-pewter rounded-xl text-xs">
                    No documents uploaded yet. Upload a syllabus PDF or handwritten scan notes to chat with it.
                  </div>
                )}
              </div>

              {uploadedDocs.length > 0 && (
                <div className="flex items-center justify-between text-[11px] pt-2 border-t border-pewter">
                  <span className="text-charcoal-muted">Chat Context:</span>
                  <span className="font-bold text-charcoal">
                    {selectedDocIds.length === 0
                      ? 'All Uploaded Notes'
                      : `${selectedDocIds.length} Selected`}
                  </span>
                </div>
              )}
            </StorybookCard>
          </div>

          {/* Right: Grounded Chat Interface */}
          <div className="lg:col-span-2">
            <StorybookCard className="p-5 bg-cotton flex flex-col h-[520px]">
              <div className="flex items-center justify-between border-b-2 border-pewter pb-3 mb-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-800 px-2 py-0.5 text-[10px] font-extrabold uppercase">
                    Grounded RAG Mode
                  </span>
                  <span className="text-xs font-bold text-charcoal">
                    Citations Enforced • Prompt-Injection Filtered
                  </span>
                </div>
              </div>

              {/* Chat Message Scroll Area */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {chatMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-book-clay text-white rounded-tr-none'
                          : 'bg-stone/60 text-charcoal border-2 border-pewter rounded-tl-none'
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{msg.text}</div>

                      {/* Display Citations if available */}
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-3 pt-2 border-t border-pewter/60 space-y-1">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-charcoal-muted">
                            Verified Source Citations:
                          </span>
                          {msg.citations.map((c, cIdx) => (
                            <div
                              key={cIdx}
                              className="rounded bg-cotton p-1.5 text-[10px] text-charcoal border border-pewter"
                            >
                              <strong>
                                {c.documentTitle} [Page {c.pageNumber}]
                              </strong>
                              : {c.excerpt}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {isChatting && (
                  <div className="flex items-start">
                    <div className="rounded-2xl rounded-tl-none bg-stone/40 border-2 border-pewter p-3 text-xs text-charcoal-muted italic animate-pulse">
                      Consulting private document chunks for citations...
                    </div>
                  </div>
                )}
              </div>

              {/* Question Input Bar */}
              <div className="mt-3 pt-3 border-t-2 border-pewter flex items-center gap-2">
                <input
                  type="text"
                  value={docChatQuery}
                  onChange={(e) => setDocChatQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendDocChat()}
                  placeholder={
                    uploadedDocs.length > 0
                      ? 'Ask a question grounded in your uploaded documents...'
                      : 'Upload a document on the left to start grounded questions...'
                  }
                  disabled={uploadedDocs.length === 0 || isChatting}
                  className="flex-1 rounded-xl border-2 border-pewter bg-cotton px-3.5 py-2 text-xs text-charcoal focus:border-charcoal focus:outline-none disabled:bg-stone/30"
                />
                <button
                  type="button"
                  onClick={handleSendDocChat}
                  disabled={uploadedDocs.length === 0 || isChatting || !docChatQuery.trim()}
                  className="tactile-btn bg-book-clay h-9 px-4 text-xs text-white disabled:opacity-50"
                >
                  Ask
                </button>
              </div>
            </StorybookCard>
          </div>
        </div>
      )}
    </div>
  );
};
