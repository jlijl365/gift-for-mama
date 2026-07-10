// 照片存 IndexedDB（体积更大，且是妈妈自己设备上持久保存）
const SEEN_KEY = 'momGift.hasOpened';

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
    const req = tx.objectStore(STORE).add({ dataUrl, addedAt: Date.now() });
    let newId;
    req.onsuccess = () => { newId = req.result; };
    tx.oncomplete = () => resolve(newId);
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

export async function deletePhotoById(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// 打包进代码的照片没法真的从已发布的网站里删除，只能记住"这张我不想看到了"
const HIDDEN_BUNDLED_KEY = 'momGift.hiddenBundledPhotos';
export function hideBundledPhoto(url) {
  const hidden = getHiddenBundledPhotos();
  hidden.add(url);
  localStorage.setItem(HIDDEN_BUNDLED_KEY, JSON.stringify([...hidden]));
}
export function getHiddenBundledPhotos() {
  try {
    const raw = localStorage.getItem(HIDDEN_BUNDLED_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
