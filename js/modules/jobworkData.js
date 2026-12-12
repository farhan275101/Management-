import {
  getKarigarsList,
  getFirmsList,
  getStockInList,
  getJobWorkGroups,
  getWorkerMetaMap,
  getJobWorkList,
  getFinalOutList,
  getJwBillsList,
  getJwPaymentsList
} from "../db.js";

/* ================================
   FORMAT & DATE HELPERS
   ================================ */
export function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function fmtDate(dateStr = "") {
  if (!dateStr) return "-";
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    const [y, m, d] = dateStr.slice(0, 10).split("-");
    return `${d}-${m}-${y}`;
  }
  return dateStr;
}

export function formatTrail(stages = [], bucket = "unfinished") {
  const arr = Array.isArray(stages) ? stages.filter(Boolean) : [];
  if (bucket === "lott") {
    return arr.length ? `${arr.join(" -> ")} [Lott]` : "Lott / Damage";
  }
  if (bucket === "finished") {
    return arr.length ? `${arr.join(" -> ")} [Finished]` : "Finished Ready";
  }
  return arr.length ? arr.join(" -> ") : "Fresh (Kora / Godam)";
}

export function getGroupLabel(groupKey, groups = getJobWorkGroups()) {
  const found = groups.find((g) => g.key === groupKey);
  return found ? found.label : groupKey || "General";
}

export function getGroupObj(groupKey, groups = getJobWorkGroups()) {
  return (
    groups.find((g) => g.key === groupKey) || {
      key: groupKey || "cutting",
      label: groupKey || "Cutting",
      outstation: false
    }
  );
}

export function getFirmProfile(firmId = "", firmName = "") {
  const firms = getFirmsList();
  let found = null;

  if (firmId) found = firms.find((f) => f.id === firmId);
  if (!found && firmName) {
    found = firms.find(
      (f) => String(f.firmName || "").toLowerCase() === firmName.toLowerCase()
    );
  }
  if (!found && firms.length > 0) found = firms[0];

  if (!found) {
    return {
      id: "DEFAULT",
      name: "WEAVORA",
      mobile: "",
      gst: "",
      address: "Saree Wholesale Management"
    };
  }

  return {
    id: found.id,
    name: found.firmName || "WEAVORA",
    mobile: found.mobile || "",
    gst: found.gst || "",
    address: found.address || ""
  };
}

/* ================================
   STAGE-TRAIL SNAPSHOT ENGINE
   ================================ */
function makeBatchKey(bucket, lotNo, design, maker, stages = []) {
  return `${bucket}__${lotNo}__${design}__${maker}__${(stages || []).join(">")}`;
}

export function buildJobWorkSnapshot() {
  const groups = getJobWorkGroups();
  const karigars = getKarigarsList();
  const workerMeta = getWorkerMetaMap();
  const stockIn = getStockInList().slice().reverse();
  const vouchers = getJobWorkList().slice().reverse();
  const finalOuts = getFinalOutList().slice().reverse();
  const defaultGroupKey = groups[0]?.key || "cutting";

  // 1. Workers Map (Masters Karigars + assigned Work Group)
  const workerMap = new Map();
  const ensureWorker = (id, name, groupKey) => {
    const key = id || `name:${String(name || "Worker").toLowerCase()}`;
    if (!workerMap.has(key)) {
      workerMap.set(key, {
        id: key,
        code: "",
        name: name || "Worker",
        mobile: "",
        address: "",
        group: groupKey || defaultGroupKey,
        diya: 0,
        aai: 0,
        pending: 0,
        pendingMap: new Map()
      });
    }
    return workerMap.get(key);
  };

  karigars.forEach((k) => {
    const grp = workerMeta[k.id]?.group || defaultGroupKey;
    workerMap.set(k.id, {
      id: k.id,
      code: k.code || "",
      name: k.name,
      mobile: k.mobile || "",
      address: k.address || "",
      group: grp,
      diya: 0,
      aai: 0,
      pending: 0,
      pendingMap: new Map()
    });
  });

  // 2. Godam Batches Map
  const godamMap = new Map();

  const addGodamQty = (bucket, lotNo, design, maker, stages, qty, date) => {
    const q = Math.max(0, Number(qty) || 0);
    if (q <= 0) return;
    const key = makeBatchKey(bucket, lotNo, design, maker, stages);
    if (!godamMap.has(key)) {
      godamMap.set(key, {
        batchKey: key,
        bucket,
        lotNo,
        design,
        maker,
        doneStages: [...stages],
        pcs: 0,
        lastDate: date || ""
      });
    }
    const b = godamMap.get(key);
    b.pcs += q;
    if (date) b.lastDate = date;
  };

  const deductGodamQty = (bucket, lotNo, design, maker, stages, qty) => {
    const key = makeBatchKey(bucket, lotNo, design, maker, stages);
    const b = godamMap.get(key);
    if (b) {
      b.pcs = Math.max(0, b.pcs - Math.max(0, Number(qty) || 0));
    }
  };

  // 3. Seed from Stock IN
  stockIn.forEach((entry) => {
    const isDirect = String(entry.sourceType || "")
      .toLowerCase()
      .includes("direct");
    const bucket = isDirect ? "finished" : "unfinished";
    addGodamQty(
      bucket,
      entry.lotNo || "LOT-001",
      entry.design || "General Saree",
      entry.sourceName || "Supplier",
      [],
      entry.qty,
      entry.date
    );
  });

  // 4. Replay Job Work OUT / IN Vouchers
  vouchers.forEach((v) => {
    if (!v || !Array.isArray(v.items)) return;

    const w = ensureWorker(v.workerId, v.workerName, v.workGroup);
    const stageLabel = getGroupLabel(v.workGroup || w.group, groups);

    if (v.dir === "out") {
      v.items.forEach((it) => {
        const q = Math.max(0, Number(it.qty) || 0);
        if (q <= 0) return;
        const prev = Array.isArray(it.prevStages) ? it.prevStages : [];

        deductGodamQty(
          "unfinished",
          it.lotNo,
          it.design,
          it.maker,
          prev,
          q
        );

        w.diya += q;
        w.pending += q;

        const pKey = makeBatchKey("pending", it.lotNo, it.design, it.maker, prev);
        if (!w.pendingMap.has(pKey)) {
          w.pendingMap.set(pKey, {
            batchKey: pKey,
            workerId: w.id,
            workerName: w.name,
            workerGroup: w.group,
            lotNo: it.lotNo,
            design: it.design,
            maker: it.maker,
            doneStages: [...prev],
            pcs: 0,
            lastDate: v.date || ""
          });
        }
        const pObj = w.pendingMap.get(pKey);
        pObj.pcs += q;
        if (v.date) pObj.lastDate = v.date;
      });
    } else if (v.dir === "in") {
      v.items.forEach((it) => {
        const q = Math.max(0, Number(it.qty) || 0);
        if (q <= 0) return;
        const prev = Array.isArray(it.prevStages) ? it.prevStages : [];

        w.aai += q;
        w.pending = Math.max(0, w.pending - q);

        const pKey = makeBatchKey("pending", it.lotNo, it.design, it.maker, prev);
        const pObj = w.pendingMap.get(pKey);
        if (pObj) {
          pObj.pcs = Math.max(0, pObj.pcs - q);
        }

        const nextStages = [...prev, stageLabel];
        const destBucket =
          it.dest === "lott"
            ? "lott"
            : it.dest === "finished"
            ? "finished"
            : "unfinished";

        addGodamQty(
          destBucket,
          it.lotNo,
          it.design,
          it.maker,
          nextStages,
          q,
          v.date
        );
      });
    }
  });

  // 5. Replay Final Out Vouchers (Godam WIP -> Finished)
  finalOuts.forEach((fo) => {
    if (!fo || !Array.isArray(fo.items)) return;
    fo.items.forEach((it) => {
      const q = Math.max(0, Number(it.qty) || 0);
      if (q <= 0) return;
      const prev = Array.isArray(it.prevStages) ? it.prevStages : [];
      deductGodamQty("unfinished", it.lotNo, it.design, it.maker, prev, q);
      addGodamQty("finished", it.lotNo, it.design, it.maker, prev, q, fo.date);
    });
  });

  // 6. Finalize Arrays & Totals
  const workers = Array.from(workerMap.values()).map((w) => ({
    ...w,
    pendingItems: Array.from(w.pendingMap.values()).filter((p) => p.pcs > 0)
  }));

  const pendingBatches = workers.flatMap((w) => w.pendingItems);
  const godamBatches = Array.from(godamMap.values()).filter((b) => b.pcs > 0);

  // Summarize Godam by bucket + lotNo + design + maker
  const summaryMap = new Map();
  godamBatches.forEach((b) => {
    const sKey = `${b.bucket}__${b.lotNo}__${b.design}__${b.maker}`;
    if (!summaryMap.has(sKey)) {
      summaryMap.set(sKey, {
        summaryKey: sKey,
        bucket: b.bucket,
        lotNo: b.lotNo,
        design: b.design,
        maker: b.maker,
        pcs: 0,
        batches: []
      });
    }
    const sObj = summaryMap.get(sKey);
    sObj.pcs += b.pcs;
    sObj.batches.push(b);
  });

  const godamSummaries = Array.from(summaryMap.values());

  let raw = 0;
  let finished = 0;
  let lott = 0;
  godamBatches.forEach((b) => {
    if (b.bucket === "finished") finished += b.pcs;
    else if (b.bucket === "lott") lott += b.pcs;
    else raw += b.pcs;
  });

  const pending = workers.reduce((s, w) => s + w.pending, 0);

  // Bills summary
  const bills = getJwBillsList();
  let totalAmt = 0;
  let totalPaid = 0;
  let pendingCount = 0;
  let paidCount = 0;

  bills.forEach((b) => {
    const amt = Number(b.billAmt || 0);
    const paid = Number(b.paidAmt || 0);
    totalAmt += amt;
    totalPaid += paid;
    if (amt - paid > 0.01) pendingCount += 1;
    else paidCount += 1;
  });

  return {
    groups,
    workers,
    godamBatches,
    godamSummaries,
    pendingBatches,
    totals: {
      raw,
      pending,
      finished,
      lott,
      total: raw + pending + finished + lott
    },
    billsSummary: {
      totalAmt,
      totalPaid,
      pendingAmt: Math.max(0, totalAmt - totalPaid),
      pendingCount,
      paidCount
    }
  };
}

/* ================================
   PRINT MODAL HELPERS (WEAVORA LETTERHEAD)
   ================================ */
export function openPrintModal(printBtnText, sheetHtml) {
  const printArea = document.getElementById("print-area");
  if (!printArea) return;

  printArea.innerHTML = `
    <div class="print-modal-box">
      <div class="print-actions no-print">
        <button type="button" id="jwTriggerPrintBtn" class="btn-primary" style="flex:none;">
          ${esc(printBtnText)}
        </button>
        <button type="button" id="jwClosePrintBtn" class="btn-secondary">
          Close [Esc]
        </button>
      </div>
      ${sheetHtml}
    </div>
  `;

  printArea.classList.add("show");
  printArea.setAttribute("aria-hidden", "false");

  document
    .getElementById("jwTriggerPrintBtn")
    .addEventListener("click", () => window.print());

  const close = () => {
    printArea.classList.remove("show");
    printArea.setAttribute("aria-hidden", "true");
  };

  document
    .getElementById("jwClosePrintBtn")
    .addEventListener("click", close);

  printArea.onclick = (e) => {
    if (e.target === printArea) close();
  };
}

export function printJobWorkVoucher(voucher, mode = "challan") {
  const firm = getFirmProfile(voucher.firmId, voucher.firmName);
  const items = Array.isArray(voucher.items) ? voucher.items : [];
  const totalPcs = items.reduce((s, i) => s + Number(i.qty || 0), 0);
  const isOut = voucher.dir === "out";

  const challanHtml = `
    <div class="letterhead-sheet" style="margin-bottom:18px;">
      <div class="lh-header">
        <div>
          <div class="lh-brand">${esc(firm.name)}</div>
          <div class="lh-tagline">${esc(firm.address || "WEAVORA Saree Wholesale")} ${firm.gst ? `• GST: ${esc(firm.gst)}` : ""}</div>
        </div>
        <div class="lh-doc-title">
          <h2>Job Work ${isOut ? "Challan (OUT)" : "Receipt (IN)"}</h2>
          <p><strong>No:</strong> ${esc(voucher.jwNo || voucher.id.slice(-5).toUpperCase())}</p>
          <p><strong>Date:</strong> ${esc(fmtDate(voucher.date))}</p>
        </div>
      </div>

      <div class="lh-party-row">
        <div>
          <strong>Worker:</strong> ${esc(voucher.workerName)} (${esc(voucher.stageLabel || voucher.workGroup)})
        </div>
        <div>
          ${voucher.transport ? `<strong>Transport:</strong> ${esc(voucher.transport)}` : ""}
          ${voucher.lrNo ? ` &bull; <strong>L.R.:</strong> ${esc(voucher.lrNo)}` : ""}
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Sr.</th>
              <th>Lot No</th>
              <th>Karigar / Maker</th>
              <th>Design &amp; Trail</th>
              <th>Qty (Pcs)</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (it, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td><strong>${esc(it.lotNo)}</strong></td>
                <td>${esc(it.maker)}</td>
                <td>${esc(it.design)} <small style="color:var(--muted)">(${esc(formatTrail(it.prevStages))})</small></td>
                <td><strong>${esc(it.qty)} Pcs</strong></td>
              </tr>
            `
              )
              .join("")}
            <tr>
              <td colspan="4" style="text-align:right;"><strong>Total Pieces</strong></td>
              <td><strong>${totalPcs} Pcs</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="lh-footer">
        <div>${voucher.designNote ? `<strong>Note:</strong> ${esc(voucher.designNote)}` : "Subject to Surat / Market Jurisdiction."}</div>
        <div class="lh-sign">
          <div class="lh-sign-line"></div>
          <strong>For ${esc(firm.name)}</strong>
        </div>
      </div>
    </div>
  `;

  const slipHtml = `
    <div class="letterhead-sheet" style="border-style:dashed;">
      <div class="lh-header">
        <div>
          <div class="lh-brand" style="font-size:1.35rem;">PACKING SLIP — ${esc(firm.name)}</div>
          <div class="lh-tagline">To: ${esc(voucher.workerName)} &bull; ${esc(voucher.transport || "Self")}</div>
        </div>
        <div class="lh-doc-title">
          <p><strong>Ref:</strong> ${esc(voucher.jwNo || "-")}</p>
          <p><strong>Date:</strong> ${esc(fmtDate(voucher.date))}</p>
          <p><strong>L.R./Bale:</strong> ${esc(voucher.lrNo || "-")}</p>
        </div>
      </div>
      <p style="font-size:0.9rem;"><strong>Total Packing:</strong> ${totalPcs} Pcs (${items.length} Batches) &bull; ${esc(voucher.designNote || "")}</p>
    </div>
  `;

  const combined =
    mode === "slip"
      ? slipHtml
      : mode === "both"
      ? challanHtml + slipHtml
      : challanHtml;

  openPrintModal("Print Document", combined);
}

export function printWorkerStatement(worker) {
  const sheets = getJobWorkList().filter(
    (v) => v.workerId === worker.id || v.workerName === worker.name
  );

  const html = `
    <div class="letterhead-sheet">
      <div class="lh-header">
        <div>
          <div class="lh-brand">WEAVORA</div>
          <div class="lh-tagline">Job Worker Statement &amp; Pending Trail</div>
        </div>
        <div class="lh-doc-title">
          <h2>Worker Ledger</h2>
          <p><strong>Date:</strong> ${esc(fmtDate(getTodayIso()))}</p>
        </div>
      </div>

      <div class="lh-party-row">
        <div><strong>Worker:</strong> ${esc(worker.name)} (${esc(getGroupLabel(worker.group))})</div>
        <div><strong>Diya:</strong> ${worker.diya} Pcs &bull; <strong>Aai:</strong> ${worker.aai} Pcs &bull; <strong>Pending:</strong> ${worker.pending} Pcs</div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Type</th>
              <th>Batches</th>
              <th>Total Qty</th>
            </tr>
          </thead>
          <tbody>
            ${
              sheets.length
                ? sheets
                    .map((v) => {
                      const q = (v.items || []).reduce(
                        (s, i) => s + Number(i.qty || 0),
                        0
                      );
                      const detail = (v.items || [])
                        .map((i) => `${i.lotNo} (${i.design}): ${i.qty}`)
                        .join(", ");
                      return `
                        <tr>
                          <td>${esc(fmtDate(v.date))}</td>
                          <td><strong>${v.dir === "out" ? "OUT" : "IN"}</strong></td>
                          <td>${esc(detail)}</td>
                          <td><strong>${q} Pcs</strong></td>
                        </tr>
                      `;
                    })
                    .join("")
                : `<tr><td colspan="4" class="empty-state">Koi entry nahi hai.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  openPrintModal("Print Statement", html);
}

export function printBillReceipt(bill) {
  const baki = Math.max(0, Number(bill.billAmt || 0) - Number(bill.paidAmt || 0));
  const payments = getJwPaymentsList().filter((p) => p.billId === bill.id);

  const html = `
    <div class="letterhead-sheet">
      <div class="lh-header">
        <div>
          <div class="lh-brand">WEAVORA</div>
          <div class="lh-tagline">Job Work Bill &amp; Payment Receipt</div>
        </div>
        <div class="lh-doc-title">
          <h2>Bill #${esc(bill.billNo || "-")}</h2>
          <p><strong>Date:</strong> ${esc(fmtDate(bill.date))}</p>
        </div>
      </div>

      <div class="lh-party-row">
        <div><strong>Worker:</strong> ${esc(bill.workerName)}</div>
        <div><strong>Total:</strong> &#8377;${Number(bill.billAmt).toFixed(2)} &bull; <strong>Paid:</strong> &#8377;${Number(bill.paidAmt).toFixed(2)} &bull; <strong>Baki:</strong> &#8377;${baki.toFixed(2)}</div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Payment Date</th>
              <th>Mode</th>
              <th>Note</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            ${
              payments.length
                ? payments
                    .map(
                      (p) => `
                  <tr>
                    <td>${esc(fmtDate(p.date))}</td>
                    <td>${esc(p.mode || "Cash")}</td>
                    <td>${esc(p.note || "-")}</td>
                    <td><strong>&#8377; ${Number(p.amount).toFixed(2)}</strong></td>
                  </tr>
                `
                    )
                    .join("")
                : `<tr><td colspan="4" class="empty-state">Abhi koi payment entry nahi hai.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  openPrintModal("Print Receipt", html);
}
