// ==============================================================================
// SmartEdu In-Browser Syllabus Memory Store (Zustand RAM + IndexedDB Cache)
// 100% Zero-Latency In-Memory Access with Dual Browser Persistence
// ==============================================================================

import { create } from 'zustand';
import {
  StudentSyllabusProfile,
  CompleteSyllabusPayload,
  SyllabusSubjectNode,
  SyllabusChapterNode,
  SyllabusTopicNode,
  SyllabusSubtopicNode,
  FlatSearchItem,
  HydrationStatus,
} from '@/types/syllabusMemory.types';
import { getSyllabusKey } from '@/services/curriculumIngestionEngine';

// IndexedDB Configuration
const IDB_NAME = 'study_buddy_syllabus_db';
const IDB_VERSION = 1;
const IDB_STORE_NAME = 'full_syllabi';
const IDB_PROGRESS_STORE = 'completed_nodes';

// IndexedDB Helper Functions
function openSyllabusDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported'));
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = (e: IDBVersionChangeEvent) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME, { keyPath: 'syllabusKey' });
      }
      if (!db.objectStoreNames.contains(IDPROGRESS_STORE)) {
        db.createObjectStore(IDPROGRESS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const IDPROGRESS_STORE = 'completed_nodes';

async function idbGetSyllabus(key: string): Promise<CompleteSyllabusPayload | null> {
  try {
    const db = await openSyllabusDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ? req.result.payload : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbSaveSyllabus(key: string, payload: CompleteSyllabusPayload): Promise<void> {
  try {
    const db = await openSyllabusDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      store.put({ syllabusKey: key, payload, savedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Fail silently in restricted sandbox
  }
}

async function idbGetCompletedNodes(key: string): Promise<Record<string, boolean>> {
  try {
    const db = await openSyllabusDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDPROGRESS_STORE, 'readonly');
      const store = tx.objectStore(IDPROGRESS_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ? req.result.completedMap : {});
      req.onerror = () => resolve({});
    });
  } catch {
    return {};
  }
}

async function idbSaveCompletedNodes(key: string, completedMap: Record<string, boolean>): Promise<void> {
  try {
    const db = await openSyllabusDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDPROGRESS_STORE, 'readwrite');
      const store = tx.objectStore(IDPROGRESS_STORE);
      store.put({ id: key, completedMap, updatedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Fail silently
  }
}

// Index builder for O(1) Lookups & Instant Search
function buildMemoryIndices(payload: CompleteSyllabusPayload) {
  const subjectsById: Record<string, SyllabusSubjectNode> = {};
  const chaptersById: Record<string, SyllabusChapterNode> = {};
  const topicsById: Record<string, SyllabusTopicNode> = {};
  const subtopicsById: Record<string, SyllabusSubtopicNode> = {};
  const flatSearchIndex: FlatSearchItem[] = [];

  for (const sub of payload.subjects) {
    subjectsById[sub.id] = sub;
    flatSearchIndex.push({
      id: sub.id,
      type: 'subject',
      subjectId: sub.id,
      subjectName: sub.subjectName,
      title: sub.subjectName,
      code: sub.subjectCode,
      keywords: `${sub.subjectName} ${sub.subjectCode} ${sub.category}`.toLowerCase(),
    });

    for (const ch of sub.chapters) {
      chaptersById[ch.id] = ch;
      flatSearchIndex.push({
        id: ch.id,
        type: 'chapter',
        subjectId: sub.id,
        subjectName: sub.subjectName,
        chapterId: ch.id,
        chapterTitle: ch.title,
        title: ch.title,
        code: `Ch ${ch.chapterNumber}`,
        keywords: `${ch.title} ${ch.unitTitle} ${ch.learningObjectives.join(' ')}`.toLowerCase(),
      });

      for (const t of ch.topics) {
        topicsById[t.id] = t;
        flatSearchIndex.push({
          id: t.id,
          type: 'topic',
          subjectId: sub.id,
          subjectName: sub.subjectName,
          chapterId: ch.id,
          chapterTitle: ch.title,
          topicId: t.id,
          title: t.title,
          code: t.code,
          keywords: `${t.title} ${t.summary} ${t.questionBankTags.join(' ')}`.toLowerCase(),
        });

        for (const st of t.subtopics) {
          subtopicsById[st.id] = st;
          flatSearchIndex.push({
            id: st.id,
            type: 'subtopic',
            subjectId: sub.id,
            subjectName: sub.subjectName,
            chapterId: ch.id,
            chapterTitle: ch.title,
            topicId: t.id,
            title: st.title,
            code: st.code,
            keywords: `${st.title} ${st.detailedPoints.join(' ')} ${st.keyFormulasOrConcepts.join(' ')}`.toLowerCase(),
          });
        }
      }
    }
  }

  // Calculate approximate memory size in bytes
  const memorySizeBytes = new TextEncoder().encode(JSON.stringify(payload)).length;

  return {
    subjectsById,
    chaptersById,
    topicsById,
    subtopicsById,
    flatSearchIndex,
    memorySizeBytes,
  };
}

// Window Diagnostic Attacher
function attachWindowDiagnostics(store: SyllabusMemoryStore) {
  if (typeof window !== 'undefined') {
    (window as any).__STUDY_BUDDY_SYLLABUS__ = {
      getSummary: () => {
        const state = store.getState();
        if (!state.fullSyllabus) return 'No syllabus loaded in memory.';
        return {
          syllabusKey: state.fullSyllabus.syllabusKey,
          status: state.hydrationState,
          subjects: Object.keys(state.subjectsById).length,
          chapters: Object.keys(state.chaptersById).length,
          topics: Object.keys(state.topicsById).length,
          subtopics: Object.keys(state.subtopicsById).length,
          ramMemorySizeKB: Math.round(state.memorySizeBytes / 1024),
          completedNodes: Object.keys(state.completedNodeIds).filter((k) => state.completedNodeIds[k]).length,
          lastHydratedAt: state.lastHydratedAt,
          sourceUrls: state.fullSyllabus.sourceUrls,
        };
      },
      getStore: () => store.getState(),
      getFullPayload: () => store.getState().fullSyllabus,
      search: (q: string) => store.getState().searchSyllabus(q),
    };
  }
}

// Store Interface
export interface SyllabusMemoryState {
  fullSyllabus: CompleteSyllabusPayload | null;
  activeProfile: StudentSyllabusProfile | null;
  subjectsById: Record<string, SyllabusSubjectNode>;
  chaptersById: Record<string, SyllabusChapterNode>;
  topicsById: Record<string, SyllabusTopicNode>;
  subtopicsById: Record<string, SyllabusSubtopicNode>;
  flatSearchIndex: FlatSearchItem[];
  completedNodeIds: Record<string, boolean>;
  hydrationState: HydrationStatus;
  memorySizeBytes: number;
  lastHydratedAt: string | null;
  errorMessage: string | null;

  // Actions
  hydrateFullSyllabusInBrowser: (
    profile: StudentSyllabusProfile,
    forceRefresh?: boolean
  ) => Promise<void>;
  toggleNodeCompletion: (nodeId: string) => void;
  markNodesCompleted: (nodeIds: string[]) => void;
  getSubject: (id: string) => SyllabusSubjectNode | undefined;
  getChapter: (id: string) => SyllabusChapterNode | undefined;
  getTopic: (id: string) => SyllabusTopicNode | undefined;
  getSubtopic: (id: string) => SyllabusSubtopicNode | undefined;
  searchSyllabus: (query: string) => FlatSearchItem[];
}

export type SyllabusMemoryStore = ReturnType<typeof createSyllabusMemoryStore>;

function createSyllabusMemoryStore() {
  return create<SyllabusMemoryState>((set, get) => ({
    fullSyllabus: null,
    activeProfile: null,
    subjectsById: {},
    chaptersById: {},
    topicsById: {},
    subtopicsById: {},
    flatSearchIndex: [],
    completedNodeIds: {},
    hydrationState: 'idle',
    memorySizeBytes: 0,
    lastHydratedAt: null,
    errorMessage: null,

    hydrateFullSyllabusInBrowser: async (profile, forceRefresh = false) => {
      const syllabusKey = getSyllabusKey(profile);
      set({ activeProfile: profile, errorMessage: null });

      // Step 1: Rapid IndexedDB Cache Hydration (< 50ms)
      if (!forceRefresh) {
        const cached = await idbGetSyllabus(syllabusKey);
        const savedProgress = await idbGetCompletedNodes(syllabusKey);

        if (cached && cached.subjects && cached.subjects.length > 0) {
          const indices = buildMemoryIndices(cached);
          set({
            fullSyllabus: cached,
            ...indices,
            completedNodeIds: savedProgress,
            hydrationState: 'ready',
            lastHydratedAt: new Date().toISOString(),
          });

          // Non-blocking background diff check against backend
          setTimeout(async () => {
            try {
              const res = await fetch('/api/syllabus/fetch-full', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(profile),
              });
              if (res.ok) {
                const json = await res.json();
                if (json.data && json.data.contentHash !== cached.contentHash) {
                  const newIndices = buildMemoryIndices(json.data);
                  await idbSaveSyllabus(syllabusKey, json.data);
                  set({
                    fullSyllabus: json.data,
                    ...newIndices,
                    lastHydratedAt: new Date().toISOString(),
                  });
                }
              }
            } catch {
              // Ignore background diff check failure
            }
          }, 500);

          return;
        }
      }

      // Step 2: Fetch Complete Web Syllabus from Server API
      set({ hydrationState: 'fetching_web' });

      try {
        const res = await fetch('/api/syllabus/fetch-full', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...profile, forceWebRefresh: forceRefresh }),
        });

        if (!res.ok) {
          throw new Error(`Syllabus ingestion returned status ${res.status}`);
        }

        const json = await res.json();
        const payload: CompleteSyllabusPayload = json.data;

        if (!payload || !payload.subjects) {
          throw new Error('Invalid syllabus payload received');
        }

        set({ hydrationState: 'hydrating_memory' });
        const indices = buildMemoryIndices(payload);
        const savedProgress = await idbGetCompletedNodes(syllabusKey);

        // Update RAM State
        set({
          fullSyllabus: payload,
          ...indices,
          completedNodeIds: savedProgress,
          hydrationState: 'ready',
          lastHydratedAt: new Date().toISOString(),
        });

        // Persist to IndexedDB
        await idbSaveSyllabus(syllabusKey, payload);
      } catch (err: any) {
        console.error('[SyllabusMemoryStore] Hydration Error:', err);
        set({
          hydrationState: 'error',
          errorMessage: err.message || 'Failed to hydrate syllabus into browser memory',
        });
      }
    },

    toggleNodeCompletion: (nodeId: string) => {
      const state = get();
      const current = !!state.completedNodeIds[nodeId];
      const updated = {
        ...state.completedNodeIds,
        [nodeId]: !current,
      };

      set({ completedNodeIds: updated });

      if (state.fullSyllabus) {
        idbSaveCompletedNodes(state.fullSyllabus.syllabusKey, updated);
      }
    },

    markNodesCompleted: (nodeIds: string[]) => {
      const state = get();
      const updated = { ...state.completedNodeIds };
      for (const id of nodeIds) {
        updated[id] = true;
      }
      set({ completedNodeIds: updated });
      if (state.fullSyllabus) {
        idbSaveCompletedNodes(state.fullSyllabus.syllabusKey, updated);
      }
    },

    getSubject: (id: string) => get().subjectsById[id],
    getChapter: (id: string) => get().chaptersById[id],
    getTopic: (id: string) => get().topicsById[id],
    getSubtopic: (id: string) => get().subtopicsById[id],

    searchSyllabus: (query: string) => {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      const index = get().flatSearchIndex;
      return index.filter((item) => item.keywords.includes(q)).slice(0, 100);
    },
  }));
}

export const useSyllabusMemoryStore = createSyllabusMemoryStore();

// Attach diagnostics on client boot
if (typeof window !== 'undefined') {
  attachWindowDiagnostics(useSyllabusMemoryStore);
}
