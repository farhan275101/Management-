// Central LocalStorage Database Helper for WEAVORA

export const STORAGE_KEYS = {
  PARTIES: "weavora_parties",
  KARIGERS: "weavora_karigers",
  STOCK_IN: "stock_in_list",
  JOB_WORK: "job_work_list",
  ORDERS: "orders_list",
  BARCODES: "barcodes_list",
  CHALLANS: "challans_list",
  FINISHED_STOCK: "weavora_finished_stock"
};

/**
 * LocalStorage se data read karne ke liye
 */
export function getData(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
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

/* ================================
   FINISHED STOCK HELPERS
   ================================ */
export function getFinishedStock() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FINISHED_STOCK);
    const num = raw !== null ? Number(JSON.parse(raw)) : 0;
    return Number.isFinite(num) && num >= 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function addFinishedStock(qty) {
  const current = getFinishedStock();
  const updated = current + Math.max(0, Number(qty) || 0);
  saveData(STORAGE_KEYS.FINISHED_STOCK, updated);
  return updated;
}

export function deductFinishedStock(qty) {
  const current = getFinishedStock();
  const deduct = Math.max(0, Number(qty) || 0);
  if (deduct > current) {
    return { success: false, available: current };
  }
  const updated = current - deduct;
  saveData(STORAGE_KEYS.FINISHED_STOCK, updated);
  return { success: true, available: updated };
}

/* ================================
   STOCK IN
   ================================ */
export function getStockInList() {
  return getData(STORAGE_KEYS.STOCK_IN, []);
}

export function saveStockIn(data) {
  const list = addRecord(STORAGE_KEYS.STOCK_IN, data);
  // Direct Bulk stock seedha Finished Stock me add hota hai
  if (data.sourceType === "Direct Bulk") {
    addFinishedStock(data.qty);
  }
  return list;
}

/* ================================
   JOB WORK (OUT & IN)
   ================================ */
export function getJobWorkList() {
  return getData(STORAGE_KEYS.JOB_WORK, []);
}

export function saveJobWorkOut(data) {
  return addRecord(STORAGE_KEYS.JOB_WORK, {
    ...data,
    status: "Pending",
    receivedQty: 0,
    wastage: 0,
    completedAt: null
  });
}

export function completeJobWorkIn(id, receivedQty, wastage) {
  const list = getJobWorkList();
  const target = list.find((item) => item.id === id);
  if (!target || target.status === "Completed") return list;

  const recQty = Math.max(0, Number(receivedQty) || 0);
  const wastQty = Math.max(0, Number(wastage) || 0);

  const updated = updateRecord(STORAGE_KEYS.JOB_WORK, id, {
    status: "Completed",
    receivedQty: recQty,
    wastage: wastQty,
    completedAt: new Date().toISOString()
  });

  // Job Work complete hone par Received Qty Finished Stock me add hoti hai
  addFinishedStock(recQty);
  return updated;
}

/* ================================
   ORDERS
   ================================ */
export function getOrdersList() {
  return getData(STORAGE_KEYS.ORDERS, []);
}

export function generateNextOrderId() {
  const list = getOrdersList();
  let maxNum = 1000;
  list.forEach((item) => {
    const match = String(item.orderId || "").match(/ORD-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `ORD-${maxNum + 1}`;
}

export function saveOrder(data) {
  const qty = Math.max(1, Number(data.qty) || 1);
  return addRecord(STORAGE_KEYS.ORDERS, {
    orderId: generateNextOrderId(),
    partyId: data.partyId || "",
    partyName: data.partyName,
    brandDesign: data.brandDesign,
    qty,
    rate: Number(data.rate) || 0,
    source: data.source,
    dispatchedQty: 0,
    balanceQty: qty
  });
}

/* ================================
   BARCODING
   ================================ */
export function getBarcodesList() {
  return getData(STORAGE_KEYS.BARCODES, []);
}

export function generateNextBarcode() {
  const list = getBarcodesList();
  let maxNum = 0;
  list.forEach((item) => {
    const match = String(item.code || "").match(/WEA-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `WEA-${String(maxNum + 1).padStart(4, "0")}`;
}

export function saveBarcode(data) {
  return addRecord(STORAGE_KEYS.BARCODES, {
    code: generateNextBarcode(),
    lotNo: data.lotNo,
    brand: data.brand,
    design: data.design
  });
}

/* ================================
   CHALLAN & DISPATCH
   ================================ */
export function getChallansList() {
  return getData(STORAGE_KEYS.CHALLANS, []);
}

export function generateNextChallanNo() {
  const list = getChallansList();
  let maxNum = 1000;
  list.forEach((item) => {
    const match = String(item.challanNo || "").match(/CH-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `CH-${maxNum + 1}`;
}

export function createChallan({ orderRecordId, qty, date }) {
  const dispatchQty = Math.max(1, Number(qty) || 0);
  const orders = getOrdersList();
  const order = orders.find((o) => o.id === orderRecordId);

  if (!order) {
    return { success: false, message: "Selected order nahi mila." };
  }
  if (dispatchQty > Number(order.balanceQty)) {
    return {
      success: false,
      message: `Dispatch Qty (${dispatchQty}) Order Balance (${order.balanceQty}) se zyada nahi ho sakti.`
    };
  }

  // 1. Finished Stock check & minus
  const stockResult = deductFinishedStock(dispatchQty);
  if (!stockResult.success) {
    return {
      success: false,
      message: `Finished Stock kam hai! Available Stock: ${stockResult.available} Pcs.`
    };
  }

  // 2. Order ka Dispatched & Balance Qty update
  const newDispatched = Number(order.dispatchedQty || 0) + dispatchQty;
  const newBalance = Math.max(0, Number(order.qty) - newDispatched);

  updateRecord(STORAGE_KEYS.ORDERS, order.id, {
    dispatchedQty: newDispatched,
    balanceQty: newBalance
  });

  // 3. Challan record save
  const challanData = {
    challanNo: generateNextChallanNo(),
    date,
    orderRecordId: order.id,
    orderId: order.orderId,
    partyId: order.partyId || "",
    partyName: order.partyName,
    brandDesign: order.brandDesign,
    rate: Number(order.rate) || 0,
    qty: dispatchQty,
    amount: dispatchQty * (Number(order.rate) || 0)
  };

  addRecord(STORAGE_KEYS.CHALLANS, challanData);

  return {
    success: true,
    challan: challanData,
    remainingStock: stockResult.available
  };
}

/* ================================
   BACKUP & RESTORE (JSON)
   ================================ */
export function exportBackupData() {
  const payload = {
    app: "WEAVORA",
    exportedAt: new Date().toISOString(),
    data: {}
  };

  Object.values(STORAGE_KEYS).forEach((storageKey) => {
    const fallback = storageKey === STORAGE_KEYS.FINISHED_STOCK ? 0 : [];
    payload.data[storageKey] = getData(storageKey, fallback);
  });

  return payload;
}

export function restoreBackupData(backupObject) {
  if (!backupObject || typeof backupObject !== "object" || !backupObject.data) {
    return false;
  }

  Object.values(STORAGE_KEYS).forEach((storageKey) => {
    if (storageKey in backupObject.data) {
      saveData(storageKey, backupObject.data[storageKey]);
    }
  });

  return true;
}
