// Lưu tạm các đoạn ghi âm Speaking vào IndexedDB để không mất bài khi F5, đóng tab, treo máy hoặc mất mạng.
const DB_NAME = 'exam-recording-backup';
const STORE = 'chunks';

type ChunkRow = { id?: number; attemptId: number; questionId: number; session: number; seq: number; blob: Blob; mimeType: string };

const openDb = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
  const req = indexedDB.open(DB_NAME, 1);
  req.onupgradeneeded = () => {
    const store = req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    store.createIndex('byQuestion', ['attemptId', 'questionId']);
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

const done = (tx: IDBTransaction) => new Promise<void>((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error);
});

export async function saveChunk(attemptId: number, questionId: number, session: number, seq: number, blob: Blob, mimeType: string) {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).add({ attemptId, questionId, session, seq, blob, mimeType } as ChunkRow);
    await done(tx);
    db.close();
  } catch { /* Sao lưu là tùy chọn, không được làm hỏng luồng thi. */ }
}

export type OrphanRecording = { session: number; blob: Blob; chunks: number };

/** Trả về các bản ghi dở dang, mỗi lần bấm ghi âm (session) là một bản ghi riêng, cũ → mới. */
export async function loadChunks(attemptId: number, questionId: number): Promise<OrphanRecording[]> {
  try {
    const db = await openDb();
    const rows: ChunkRow[] = await new Promise((resolve, reject) => {
      const req = db.transaction(STORE).objectStore(STORE).index('byQuestion').getAll([attemptId, questionId]);
      req.onsuccess = () => resolve(req.result as ChunkRow[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const bySession = new Map<number, ChunkRow[]>();
    rows.forEach(row => bySession.set(row.session, [...(bySession.get(row.session) || []), row]));
    return [...bySession.entries()].sort((x, y) => x[0] - y[0]).map(([session, list]) => {
      list.sort((x, y) => x.seq - y.seq);
      return { session, chunks: list.length, blob: new Blob(list.map(r => r.blob), { type: list[0].mimeType || 'audio/webm' }) };
    });
  } catch { return []; }
}

export async function clearChunks(attemptId: number, questionId: number, session?: number) {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    const index = tx.objectStore(STORE).index('byQuestion');
    const req = index.openCursor(IDBKeyRange.only([attemptId, questionId]));
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return;
      if (session === undefined || (cursor.value as ChunkRow).session === session) cursor.delete();
      cursor.continue();
    };
    await done(tx);
    db.close();
  } catch { /* ignore */ }
}
