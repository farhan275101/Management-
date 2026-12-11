// Central LocalStorage Database Helper for WEAVORA

export const STORAGE_KEYS = {
  PARTIES: "weavora_parties",
  KARIGERS: "weavora_karigers",
  STOCK_IN: "stock_in_list"
};

/**
 * LocalStorage se data read karne ke liye
 */
export function getData(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.error("Error reading from localStorage:", err);
    return fallback;
  }
}

/**
 * LocalStorage me data save karne ke liye
 */
export function saveData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error("Error saving to localStorage:", err);
    return false;
  }
}

/**
 * Unique ID generate karne ke liye
 */
export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/**
 * Naya record add karne ke liye
 */
export function addRecord(key, record) {
  const list = getData(key, []);
  const newItem = {
    id: generateId(),
    createdAt: new Date().toISOString(),
    ...record
  };
  list.unshift(newItem);
  saveData(key, list);
  return list;
}

/**
 * Existing record update karne ke liye
 */
export function updateRecord(key, id, updatedFields) {
  const list = getData(key, []);
  const updatedList = list.map((item) =>
    item.id === id ? { ...item, ...updatedFields } : item
  );
  saveData(key, updatedList);
  return updatedList;
}

/**
 * Record delete karne ke liye
 */
export function deleteRecord(key, id) {
  const list = getData(key, []);
  const filtered = list.filter((item) => item.id !== id);
  saveData(key, filtered);
  return filtered;
}

/**
 * Stock IN ki list get karne ke liye
 */
export function getStockInList() {
  return getData(STORAGE_KEYS.STOCK_IN, []);
}

/**
 * Stock IN entry ko localStorage ke stock_in_list array me save karne ke liye
 */
export function saveStockIn(data) {
  return addRecord(STORAGE_KEYS.STOCK_IN, data);
}
