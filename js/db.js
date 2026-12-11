// Central LocalStorage Database Helper for WEAVORA

export const STORAGE_KEYS = {
  PARTIES: "weavora_parties",
  KARIGERS: "weavora_karigers",
  SUPPLIERS: "weavora_suppliers",
  FIRMS: "weavora_firms",
  STOCK_IN: "stock_in_list",
  JOB_WORK: "job_work_list",
  ORDERS: "orders_list",
  BARCODES: "barcodes_list",
  CHALLANS: "challans_list",
  FINISHED_STOCK: "weavora_finished_stock"
};

export function getData(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.error("Error reading from localStorage:", err);
    return fallback;
  }
}

export function saveData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error("Error saving to localStorage:", err);
    return false;
  }
}

export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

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

export function updateRecord(key, id, updatedFields) {
  const list = getData(key, []);
  const updatedList = list.map((item) =>
    item.id === id ? { ...item, ...updatedFields } : item
  );
  saveData(key, updatedList);
  return updatedList;
}

export function deleteRecord(key, id) {
  const list = getData(key, []);
  const filtered = list.filter((item) => item.id !== id);
  saveData(key, filtered);
  return filtered;
}

/* ================================
   MASTER FETCH HELPERS (Stock IN ke liye)
   ================================ */
export function getKarigarsList() {
  return getData(STORAGE_KEYS.KARIGERS, []);
}

export function getSuppliersList() {
  return getData(STORAGE_KEYS.SUPPLIERS, []);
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
   STOCK IN (LOT-001 Auto-Generate)
   ================================ */
export function getStockInList() {
  return getData(STORAGE_KEYS.STOCK_IN, []);
}

export function generateNextLotNo() {
  const list = getStockInList();
  let maxNum = 0;

  list.forEach((item) => {
    const match = String(item.lotNo || "").match(/LOT-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });

  return `LOT-${String(maxNum + 1).padStart(3, "0")}`;
}

export function saveStockIn(data) {
  const lotNo = generateNextLotNo();
  const list = addRecord(STORAGE_KEYS.STOCK_IN, {
    ...data,
    lotNo
  });

  if (data.sourceType === "Direct IN" || data.sourceType === "Direct Bulk") {
    addFinishedStock(data.qty);
  }

  return { list, lotNo, nextLotNo: generateNextLotNo() };
}

export function updateStockIn(id, updatedFields) {
  const list = getStockInList();
  const existing = list.find((i) => i.id === id);
  if (!existing) return list;

  const isOldDirect =
    existing.sourceType === "Direct IN" || existing.sourceType === "Direct Bulk";
  const isNewDirect =
    updatedFields.sourceType === "Direct IN" ||
    updatedFields.sourceType === "Direct Bulk";

  const oldDirectQty = isOldDirect ? Number(existing.qty || 0) : 0;
  const newDirectQty = isNewDirect ? Number(updatedFields.qty || 0) : 0;
  const diff = newDirectQty - oldDirectQty;

  if (diff > 0) {
    addFinishedStock(diff);
  } else if (diff < 0) {
    const current = getFinishedStock();
    saveData(STORAGE_KEYS.FINISHED_STOCK, Math.max(0, current + diff));
  }

  return updateRecord(STORAGE_KEYS.STOCK_IN, id, updatedFields);
}

export function deleteStockIn(id) {
  const list = getStockInList();
  const existing = list.find((i) => i.id === id);
  if (
    existing &&
    (existing.sourceType === "Direct IN" ||
      existing.sourceType === "Direct Bulk")
  ) {
    const current = getFinishedStock();
    saveData(
      STORAGE_KEYS.FINISHED_STOCK,
      Math.max(0, current - Number(existing.qty || 0))
    );
  }
  return deleteRecord(STORAGE_KEYS.STOCK_IN, id);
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

  const stockResult = deductFinishedStock(dispatchQty);
  if (!stockResult.success) {
    return {
      success: false,
      message: `Finished Stock kam hai! Available Stock: ${stockResult.available} Pcs.`
    };
  }

  const newDispatched = Number(order.dispatchedQty || 0) + dispatchQty;
  const newBalance = Math.max(0, Number(order.qty) - newDispatched);

  updateRecord(STORAGE_KEYS.ORDERS, order.id, {
    dispatchedQty: newDispatched,
    balanceQty: newBalance
  });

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
