import { useMemo, useSyncExternalStore } from 'react';
import { eventCompletionForStatus, eventScoreForStatus, getDescendantIds, mockEvents } from '../MockData';
import type { MockEvent } from '../MockData';

const STORAGE_KEY = 'eduscore:mock-events';
const CHANGE_EVENT = 'eduscore-mock-events-changed';
let cachedSnapshot: MockEvent[] = mockEvents;
let cachedStorageRaw: string | null = null;

function normalizeEvent(event: Partial<MockEvent> & { id?: number; date?: string }): MockEvent {
  const status = event.status;
  const score = typeof event.score === 'number'
    ? event.score
    : (typeof status === 'string' ? eventScoreForStatus(status) : 0);
  const completion = typeof event.completion === 'number'
    ? event.completion
    : (typeof status === 'string' ? eventCompletionForStatus(status) : score);

  return {
    id: typeof event.id === 'number' ? event.id : Date.now(),
    perspective: event.perspective ?? 0,
    date: event.date || new Date().toISOString(),
    title: event.title,
    description: event.description,
    files: event.files,
    status,
    score,
    completion,
  };
}

function readStoredEvents(): MockEvent[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((entry, index) => normalizeEvent({ ...(entry as Partial<MockEvent>), id: typeof (entry as Partial<MockEvent>).id === 'number' ? (entry as Partial<MockEvent>).id : Date.now() + index }));
  } catch {
    return [];
  }
}

function writeStoredEvents(events: MockEvent[]) {
  if (typeof window === 'undefined') return;

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  cachedStorageRaw = null;
  cachedSnapshot = [...mockEvents, ...events];
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function getSnapshot() {
  if (typeof window === 'undefined') {
    return mockEvents;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedStorageRaw) {
    return cachedSnapshot;
  }

  const storedEvents = readStoredEvents();
  cachedStorageRaw = raw;
  cachedSnapshot = [...mockEvents, ...storedEvents];
  return cachedSnapshot;
}

function getServerSnapshot() {
  return mockEvents;
}

function subscribe(listener: () => void) {
  if (typeof window === 'undefined') return () => undefined;

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  const handleChange = () => listener();

  window.addEventListener('storage', handleStorage);
  window.addEventListener(CHANGE_EVENT, handleChange);

  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(CHANGE_EVENT, handleChange);
  };
}

export function useLiveMockEvents() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function usePerspectiveEvents(perspectiveId: number) {
  const events = useLiveMockEvents();

  return useMemo(() => {
    const ids = new Set(getDescendantIds(perspectiveId));
    return events.filter((event) => ids.has(event.perspective));
  }, [events, perspectiveId]);
}

export function addLiveMockEvent(event: Omit<MockEvent, 'id' | 'date'> & { id?: number; date?: string }) {
  const nextEvent = normalizeEvent(event);

  if (typeof window === 'undefined') {
    return nextEvent;
  }

  const storedEvents = readStoredEvents();
  const nextId = storedEvents.reduce((max, current) => Math.max(max, current.id), mockEvents.reduce((max, current) => Math.max(max, current.id), 0)) + 1;
  const persistedEvent = normalizeEvent({ ...nextEvent, id: event.id ?? nextId });
  writeStoredEvents([...storedEvents, persistedEvent]);
  return persistedEvent;
}

export function getLiveEventsForPerspective(perspectiveId: number) {
  const ids = new Set(getDescendantIds(perspectiveId));
  return getSnapshot().filter((event) => ids.has(event.perspective));
}

export function getLivePerspectivePage(perspectiveId: number, page = 1, pageSize = 6) {
  const items = getLiveEventsForPerspective(perspectiveId);
  const total = items.length;
  const start = Math.max(0, (page - 1) * pageSize);
  return {
    items: items.slice(start, start + pageSize),
    total,
  };
}