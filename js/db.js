// Central LocalStorage Database Helper for WEAVORA

export const STORAGE_KEYS = {
  PARTIES: "weavora_parties",
  KARIGERS: "weavora_karigers",
  SUPPLIERS: "weavora_suppliers",
  FIRMS: "weavora_firms",
  STOCK_IN: "stock_in_list",
  JOB_WORK: "job_work_list",
  JW_GROUPS: "weavora_jw_groups",
  JW_WORKERS: "weavora_jw_workers",
  JW_FINAL_OUT: "weavora_jw_final_out",
  JW_BILLS: "weavora_jw_bills",
  JW_PAYMENTS: "weavora_jw_payments",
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
   MASTER FETCH HELPERS
   ================================ */
export function getPartiesList() {
  return getData(STORAGE_KEYS.PARTIES, []);
}
export const getParties = getPartiesList;

export function getKarigarsList() {
  return getData(STORAGE_KEYS.KARIGERS, []);
}

export function getSuppliersList() {
  return getData(STORAGE_KEYS.SUPPLIERS, []);
}

export function getFirmsList() {
  return getData(STORAGE_KEYS.FIRMS, []);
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

export function adjustFinishedStock(delta) {
  const current = getFinishedStock();
  const updated = Math.max(0, current + (Number(delta) || 0));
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

  if (diff !== 0) {
    adjustFinishedStock(diff);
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
    adjustFinishedStock(-Number(existing.qty || 0));
  }
  return deleteRecord(STORAGE_KEYS.STOCK_IN, id);
}

/* ================================
   SEPARATE JOB WORK GROUPS & WORKERS
   ================================ */
export const DEFAULT_JW_GROUPS = [
  { key: "cutting", label: "Cutting", outstation: false },
  { key: "embroidery", label: "Embroidery", outstation: false },
  { key: "stone", label: "Stone / Diamond", outstation: true },
  { key: "calender", label: "Calender", outstation: false },
  { key: "jhalar", label: "Jhalar", outstation: false },
  { key: "finishing", label: "Finishing & Packing", outstation: false }
];

export function getJobWorkGroups() {
  const saved = getData(STORAGE_KEYS.JW_GROUPS, null);
  if (Array.isArray(saved) && saved.length > 0) return saved;
  saveData(STORAGE_KEYS.JW_GROUPS, DEFAULT_JW_GROUPS);
  return DEFAULT_JW_GROUPS;
}

export function saveJobWorkGroup(groupObj) {
  const list = getJobWorkGroups();
  const key = String(groupObj.key || groupObj.label || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_");
  if (!key) return list;

  const exists = list.some((g) => g.key === key);
  const updated = exists
    ? list.map((g) => (g.key === key ? { ...g, ...groupObj, key } : g))
    : [
        ...list,
        {
          key,
          label: groupObj.label.trim(),
          outstation: Boolean(groupObj.outstation)
        }
      ];
  saveData(STORAGE_KEYS.JW_GROUPS, updated);
  return updated;
}

export function deleteJobWorkGroup(key) {
  const list = getJobWorkGroups().filter((g) => g.key !== key);
  saveData(STORAGE_KEYS.JW_GROUPS, list);
  return list;
}

export function getJwWorkersList() {
  return getData(STORAGE_KEYS.JW_WORKERS, []);
}

export function generateNextJwWorkerCode() {
  const list = getJwWorkersList();
  let maxNum = 0;
  list.forEach((item) => {
    const match = String(item.code || "").match(/^W-(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `W-${String(maxNum + 1).padStart(3, "0")}`;
}

export function saveJwWorker(payload, editId = null) {
  const list = getJwWorkersList();
  const cleanMob = String(payload.mobile || "").replace(/\s+/g, "").trim();

  if (cleanMob) {
    const dup = list.some(
      (item) =>
        String(item.mobile || "").replace(/\s+/g, "").trim() === cleanMob &&
        item.id !== editId
    );
    if (dup) {
      return { success: false, message: "Yeh Mobile No pehle se maujood hai!" };
    }
  }

  if (editId) {
    const updated = list.map((item) =>
      item.id === editId ? { ...item, ...payload } : item
    );
    saveData(STORAGE_KEYS.JW_WORKERS, updated);
    return { success: true, mode: "updated" };
  }

  const newWorker = {
    id: generateId(),
    code: generateNextJwWorkerCode(),
    createdAt: new Date().toISOString(),
    ...payload
  };
  list.unshift(newWorker);
  saveData(STORAGE_KEYS.JW_WORKERS, list);
  return { success: true, mode: "created", code: newWorker.code };
}

export function deleteJwWorker(id) {
  return deleteRecord(STORAGE_KEYS.JW_WORKERS, id);
}

/* ================================
   JOB WORK VOUCHERS, FINAL OUT & BILLS
   ================================ */
export function getJobWorkList() {
  return getData(STORAGE_KEYS.JOB_WORK, []);
}

export function generateNextJwChallanNo() {
  const list = getJobWorkList();
  let maxNum = 100;
  list.forEach((item) => {
    const match = String(item.jwNo || "").match(/JW-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `JW-${maxNum + 1}`;
}

export function saveJobWorkVoucher(voucher) {
  return addRecord(STORAGE_KEYS.JOB_WORK, {
    ...voucher,
    timestamp: Date.now()
  });
}

export function getFinalOutList() {
  return getData(STORAGE_KEYS.JW_FINAL_OUT, []);
}

export function saveFinalOutVoucher(entry) {
  const list = addRecord(STORAGE_KEYS.JW_FINAL_OUT, {
    ...entry,
    timestamp: Date.now()
  });
  addFinishedStock(entry.totalQty || 0);
  return list;
}

export function deleteFinalOutVoucher(id) {
  const list = getFinalOutList();
  const target = list.find((item) => item.id === id);
  if (target) {
    adjustFinishedStock(-Number(target.totalQty || 0));
  }
  return deleteRecord(STORAGE_KEYS.JW_FINAL_OUT, id);
}

export function getJwBillsList() {
  return getData(STORAGE_KEYS.JW_BILLS, []);
}

export function saveJwBill(bill) {
  return addRecord(STORAGE_KEYS.JW_BILLS, {
    ...bill,
    billAmt: Number(bill.billAmt) || 0,
    paidAmt: Number(bill.paidAmt) || 0
  });
}

export function getJwPaymentsList() {
  return getData(STORAGE_KEYS.JW_PAYMENTS, []);
}

export function saveJwPayment(payment) {
  const list = addRecord(STORAGE_KEYS.JW_PAYMENTS, {
    ...payment,
    amount: Number(payment.amount) || 0
  });

  if (payment.billId) {
    const bills = getJwBillsList();
    const target = bills.find((b) => b.id === payment.billId);
    if (target) {
      updateRecord(STORAGE_KEYS.JW_BILLS, target.id, {
        paidAmt: Number(target.paidAmt || 0) + Number(payment.amount || 0)
      });
    }
  }
  return list;
}

export function deleteJwPayment(paymentId, billId) {
  const payments = getJwPaymentsList();
  const target = payments.find((p) => p.id === paymentId);
  if (target && billId) {
    const bills = getJwBillsList();
    const bill = bills.find((b) => b.id === billId);
    if (bill) {
      updateRecord(STORAGE_KEYS.JW_BILLS, bill.id, {
        paidAmt: Math.max(0, Number(bill.paidAmt || 0) - Number(target.amount || 0))
      });
    }
  }
  return deleteRecord(STORAGE_KEYS.JW_PAYMENTS, paymentId);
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

export function saveOrderBill(billData) {
  const {
    orderId,
    partyId = "",
    partyName,
    date = "",
    transport = "",
    brand = "",
    items = []
  } = billData;

  const validItems = items.filter(
    (it) => it.design && String(it.design).trim() && Number(it.qty) > 0
  );
  if (validItems.length === 0) {
    return {
      success: false,
      message: "Kam se kam ek valid item (Design & Qty) daalein!"
    };
  }

  const assignedOrderId = orderId || generateNextOrderId();
  const createdRecords = [];

  const allItemsSnapshot = validItems.map((x, idx) => ({
    srNo: idx + 1,
    design: String(x.design || "").trim(),
    qty: Number(x.qty) || 0,
    rate: Number(x.rate) || 0,
    amount: (Number(x.qty) || 0) * (Number(x.rate) || 0),
    remarks: String(x.remarks || "").trim()
  }));

  validItems.forEach((it, idx) => {
    const qty = Math.max(1, Number(it.qty) || 1);
    const rate = Number(it.rate) || 0;
    const rec = {
      orderId: assignedOrderId,
      date: date || new Date().toISOString().slice(0, 10),
      partyId,
      partyName: String(partyName || "").trim(),
      brand: String(brand || "").trim(),
      transport: String(transport || "").trim(),
      brandDesign: String(it.design).trim(),
      qty,
      rate,
      amount: qty * rate,
      remarks: String(it.remarks || "").trim(),
      dispatchedQty: 0,
      balanceQty: qty,
      itemIndex: idx,
      totalItemsInBill: validItems.length,
      allItems: allItemsSnapshot
    };
    addRecord(STORAGE_KEYS.ORDERS, rec);
    createdRecords.push(rec);
  });

  return {
    success: true,
    orderId: assignedOrderId,
    records: createdRecords,
    nextOrderId: generateNextOrderId()
  };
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
