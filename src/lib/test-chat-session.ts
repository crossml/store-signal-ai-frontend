// The Test AI chat's id for this browser tab (the backend makes it). The chat itself is kept by the
// backend for a short while; the tab only remembers which chat is its own, so
// the next question after a reload can have the backend clear it.
// sessionStorage ends with the tab or the browser.

/** What the tab remembers about its Test AI chat. */
export type StoredTestChat = {
  sessionId: string;
  /** When the backend clears the chat if it is left alone; null until it has a message. */
  expiresAt: string | null;
};

const storageKey = (storeCode: string) => `knowledgeTestAiChat:${storeCode}`;

/** The chat this tab has for the store, if any. */
export function readTestChat(storeCode: string): StoredTestChat | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(storageKey(storeCode));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<StoredTestChat>;
    return typeof value.sessionId === "string"
      ? { sessionId: value.sessionId, expiresAt: value.expiresAt ?? null }
      : null;
  } catch {
    return null;
  }
}

/** Remembers the chat for the store. Storage may be blocked, so a failure is ignored. */
export function saveTestChat(storeCode: string, chat: StoredTestChat) {
  try {
    window.sessionStorage.setItem(storageKey(storeCode), JSON.stringify(chat));
  } catch {
    // The chat still works for this page; it just can't be cleared after a reload.
  }
}

/** Forgets the chat for the store. */
export function forgetTestChat(storeCode: string) {
  try {
    window.sessionStorage.removeItem(storageKey(storeCode));
  } catch {
    // Nothing to forget.
  }
}

/** Whether the time the backend clears a chat has passed. */
export function isTestChatExpired(expiresAt: string | null): boolean {
  return expiresAt !== null && Date.parse(expiresAt) <= Date.now();
}
