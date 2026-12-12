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
   STOCK RECONCILIATION
   ================================ */
export function reconcileStock() {
  const stockInList = getStockInList();
  const challanList = getChallansList();
  const finalOutList = getFinalOutList();

  const totalIn = stockInList
    .filter(s => s.sourceType === "Direct IN" || s.sourceType === "Direct Bulk")
    .reduce((s, item) => s + (Number(item.qty) || 0), 0);

  const totalOut = challanList.reduce((s, item) => s + (Number(item.qty) || 0), 0);

  const totalProduced = finalOutList.reduce((s, item) => s + (Number(item.totalQty) || 0), 0);

  const computedStock = (totalIn + totalProduced) - totalOut;
  saveData(STORAGE_KEYS.FINISHED_STOCK, Math.max(0, computedStock));
  return computedStock;
}

/* ================================
   FINISHED STOCK HELPERS
   ================================ */
export function getFinishedStock() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FINISHED_STOCK);
    return raw !== null ? Number(JSON.parse(raw)) : 0;
  } catch {
    return 0;
  }
}

export function setFinishedStock(qty) {
  saveData(STORAGE_KEYS.FINISHED_STOCK, Math.max(0, Number(qty) || 0));
}

export function addFinishedStock(qty) {
  reconcileStock();
}

export function adjustFinishedStock(delta) {
  reconcileStock();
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
   STOCK IN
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
  addRecord(STORAGE_KEYS.STOCK_IN, { ...data, lotNo });
  reconcileStock();
  return { lotNo };
}

export function deleteStockIn(id) {
  deleteRecord(STORAGE_KEYS.STOCK_IN, id);
  reconcileStock();
}

export function updateStockIn(id, updatedFields) {
  updateRecord(STORAGE_KEYS.STOCK_IN, id, updatedFields);
  reconcileStock();
}

/* ================================
   JOB WORK & STAGES
   ================================ */
export function getJobWorkGroups() {
  const defaultGroups = [
    { key: "cutting", label: "Cutting & Folding", outstation: false },
    { key: "embroidery", label: "Embroidery / Machine", outstation: false },
    { key: "handwork", label: "Handwork / Stone / Khatli", outstation: false },
    { key: "stitching", label: "Stitching / Tailoring", outstation: false },
    { key: "finishing", label: "Finishing & Pressing", outstation: false }
  ];
  return getData(STORAGE_KEYS.JW_GROUPS, defaultGroups);
}

export function saveJobWorkGroup(group) {
  const groups = getJobWorkGroups();
  const slug = group.label.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const existingIdx = groups.findIndex((g) => g.key === slug);

  if (existingIdx >= 0) {
    groups[existingIdx] = { ...groups[existingIdx], ...group, key: slug };
  } else {
    groups.push({ ...group, key: slug });
  }

  saveData(STORAGE_KEYS.JW_GROUPS, groups);
  return groups;
}

export function deleteJobWorkGroup(key) {
  const groups = getJobWorkGroups().filter((g) => g.key !== key);
  saveData(STORAGE_KEYS.JW_GROUPS, groups);
  return groups;
}

export function getJwWorkersList() {
  return getData(STORAGE_KEYS.JW_WORKERS, []);
}

export function generateNextJwWorkerCode() {
  const workers = getJwWorkersList();
  let maxNum = 0;
  workers.forEach((w) => {
    const match = String(w.code || "").match(/W-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `W-${String(maxNum + 1).padStart(3, "0")}`;
}

export function saveJwWorker(data, id = null) {
  const workers = getJwWorkersList();
  const dup = workers.find(
    (w) =>
      w.id !== id &&
      String(w.mobile || "").trim() === String(data.mobile || "").trim() &&
      data.mobile
  );

  if (dup) {
    return {
      success: false,
      message: `Mobile number ${data.mobile} already exists (${dup.name})!`
    };
  }

  if (id) {
    updateRecord(STORAGE_KEYS.JW_WORKERS, id, data);
    return { success: true, mode: "updated" };
  } else {
    const code = generateNextJwWorkerCode();
    addRecord(STORAGE_KEYS.JW_WORKERS, { ...data, code });
    return { success: true, mode: "created", code };
  }
}

export function deleteJwWorker(id) {
  deleteRecord(STORAGE_KEYS.JW_WORKERS, id);
}

export function getJobWorkList() {
  return getData(STORAGE_KEYS.JOB_WORK, []);
}

export function generateNextJwChallanNo() {
  const list = getJobWorkList();
  let maxNum = 100;
  list.forEach((item) => {
    const match = String(item.jwNo || "").match(/JWC-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `JWC-${maxNum + 1}`;
}

export function saveJobWorkVoucher(voucher) {
  addRecord(STORAGE_KEYS.JOB_WORK, {
    ...voucher,
    timestamp: Date.now()
  });
  reconcileStock();
}

export function getFinalOutList() {
  return getData(STORAGE_KEYS.JW_FINAL_OUT, []);
}

export function saveFinalOutVoucher(entry) {
  addRecord(STORAGE_KEYS.JW_FINAL_OUT, {
    ...entry,
    timestamp: Date.now()
  });
  reconcileStock();
}

export function deleteFinalOutVoucher(id) {
  deleteRecord(STORAGE_KEYS.JW_FINAL_OUT, id);
  reconcileStock();
}

export function getJwBillsList() {
  return getData(STORAGE_KEYS.JW_BILLS, []);
}

export function saveJwBill(billData) {
  const bill = addRecord(STORAGE_KEYS.JW_BILLS, {
    ...billData,
    timestamp: Date.now()
  });
  if (billData.paidAmt > 0) {
    saveJwPayment({
      billId: bill[0].id,
      date: billData.date,
      amount: billData.paidAmt,
      mode: "Cash",
      note: "Initial Down Payment"
    });
  }
  return bill;
}

export function getJwPaymentsList() {
  return getData(STORAGE_KEYS.JW_PAYMENTS, []);
}

export function saveJwPayment(payData) {
  addRecord(STORAGE_KEYS.JW_PAYMENTS, {
    ...payData,
    timestamp: Date.now()
  });
  const bills = getJwBillsList();
  const bill = bills.find((b) => b.id === payData.billId);
  if (bill) {
    const newPaid = Number(bill.paidAmt || 0) + Number(payData.amount || 0);
    updateRecord(STORAGE_KEYS.JW_BILLS, bill.id, { paidAmt: newPaid });
  }
}

export function deleteJwPayment(payId, billId) {
  const pays = getJwPaymentsList();
  const pay = pays.find((p) => p.id === payId);
  if (pay) {
    deleteRecord(STORAGE_KEYS.JW_PAYMENTS, payId);
    const bills = getJwBillsList();
    const bill = bills.find((b) => b.id === billId);
    if (bill) {
      const newPaid = Math.max(0, Number(bill.paidAmt || 0) - Number(pay.amount || 0));
      updateRecord(STORAGE_KEYS.JW_BILLS, bill.id, { paidAmt: newPaid });
    }
  }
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

export function saveOrderBill(billData) {
  const { items, ...meta } = billData;
  const assignedOrderId = meta.orderId || generateNextOrderId();

  items.forEach((it) => {
    addRecord(STORAGE_KEYS.ORDERS, {
      orderId: assignedOrderId,
      ...meta,
      brandDesign: String(it.design).trim(),
      qty: Number(it.qty) || 0,
      rate: Number(it.rate) || 0,
      amount: (Number(it.qty) || 0) * (Number(it.rate) || 0),
      balanceQty: Number(it.qty) || 0,
      dispatchedQty: 0
    });
  });
  return { success: true, orderId: assignedOrderId };
}

/* ================================
   CHALLAN & DISPATCH
   ================================ */
export function getChallansList() {
  return getData(STORAGE_KEYS.CHALLANS, []);
}

export function generateNextChallanNo() {
  const list = getChallansList();
  let maxNum = 100;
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

  if (!order || dispatchQty > Number(order.balanceQty)) {
    return { success: false, message: "Invalid Stock/Order Balance." };
  }

  updateRecord(STORAGE_KEYS.ORDERS, order.id, {
    dispatchedQty: Number(order.dispatchedQty || 0) + dispatchQty,
    balanceQty: Math.max(0, Number(order.balanceQty) - dispatchQty)
  });

  const challanNo = generateNextChallanNo();
  const rate = Number(order.rate || 0);
  const amount = dispatchQty * rate;

  const list = addRecord(STORAGE_KEYS.CHALLANS, {
    challanNo,
    date,
    orderRecordId: order.id,
    orderId: order.orderId,
    partyName: order.partyName,
    brandDesign: order.brandDesign,
    qty: dispatchQty,
    rate,
    amount
  });

  reconcileStock();
  return { success: true, challan: list[0] };
}

/* ================================
   BARCODES
   ================================ */
export function getBarcodesList() {
  return getData(STORAGE_KEYS.BARCODES, []);
}

export function generateNextBarcode() {
  const list = getBarcodesList();
  let maxNum = 0;
  list.forEach((item) => {
    const match = String(item.code || "").match(/BC-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `BC-${String(maxNum + 1).padStart(3, "0")}`;
}

export function saveBarcode(data) {
  const code = generateNextBarcode();
  const list = addRecord(STORAGE_KEYS.BARCODES, { ...data, code });
  return list;
}

/* ================================
   BACKUP & RESTORE
   ================================ */
export function exportBackupData() {
  const data = {};
  Object.values(STORAGE_KEYS).forEach((storageKey) => {
    data[storageKey] = getData(
      storageKey,
      storageKey === STORAGE_KEYS.FINISHED_STOCK ? 0 : []
    );
  });

  return {
    app: "WEAVORA",
    version: 1,
    exportedAt: new Date().toISOString(),
    data
  };
}

export function restoreBackupData(parsed) {
  if (!parsed || typeof parsed !== "object") return false;

  const payload =
    parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
  const validKeys = new Set(Object.values(STORAGE_KEYS));

  let restoredCount = 0;
  Object.entries(payload).forEach(([key, value]) => {
    if (validKeys.has(key)) {
      saveData(key, value);
      restoredCount++;
    }
  });

  if (restoredCount === 0) return false;
  reconcileStock();
  return true;
}
