// 愿望便条存 localStorage；照片存 IndexedDB（体积更大，且是妈妈自己设备上持久保存）
const WISH_KEY = 'momGift.wish';
const SEEN_KEY = 'momGift.hasOpened';

export function saveWish(text) {
  localStorage.setItem(WISH_KEY, text);
}
export function getWish() {
  return localStorage.getItem(WISH_KEY) || '';
}

export function markOpened() {
  localStorage.setItem(SEEN_KEY, '1');
}
export function hasOpenedBefore() {
  return localStorage.getItem(SEEN_KEY) === '1';
}

const DB_NAME = 'momGiftDB';
const STORE = 'photos';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function addPhoto(dataUrl) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).add({ dataUrl, addedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllPhotos() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
