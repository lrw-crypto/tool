"use client";

import { useState, type FormEvent } from "react";
import { Empty, formatDate, formatQuantity, LoanItems, loanSummary, Modal, Status, ticketNumber } from "./borrow";
import { CategoryFilter } from "./catalog";
import { Icon } from "./icons";
import { BatchLabels, EntranceLabel, MaterialLabel } from "./labels";
import type { Inventory, Loan, Material } from "./types";

function MaterialForm({ material, close, save }: {
  material: Material | null;
  close: () => void;
  save: (values: Record<string, unknown>) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await save({
        ...Object.fromEntries(form),
        action: "material",
        edit: Boolean(material),
        ...(material?.stock !== undefined ? { expectedStock: String(material.stock / 1000) } : {}),
      });
      close();
    }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  return <Modal title={material ? "編輯材料" : "新增材料"} close={() => { if (!busy) close(); }}>
    <form className="stacked-form" onSubmit={submit}>
      <div className="form-columns"><label>材料代碼<input name="code" placeholder="MAT-001" defaultValue={material?.code} readOnly={Boolean(material)} maxLength={30} required /></label><label>單位<input name="unit" placeholder="盒、片、公斤" defaultValue={material?.unit} maxLength={12} required /></label></div>
      <label>材料名稱<input name="name" placeholder="輸入材料名稱" defaultValue={material?.name} maxLength={80} required /></label>
      <div className="form-columns">
        <label>存放位置<input name="location" placeholder="例如 A 區・第 2 層" defaultValue={material?.location} maxLength={80} required /></label>
        <label>分類（選填）<input name="category" placeholder="例如 木工材料" defaultValue={material?.category} maxLength={40} /></label>
      </div>
      <label>現有庫存<input name="stock" type="number" min="0" max="999999.999" step="0.001" inputMode="decimal" defaultValue={(material?.stock ?? 0) / 1000} required /></label>
      {error && <p className="error-text" role="alert">{error}</p>}
      <div className="form-actions"><button type="button" className="button secondary" onClick={close} disabled={busy}>返回</button><button className="button primary" disabled={busy}><Icon name="check" size={18} />{busy ? "儲存中…" : "儲存材料"}</button></div>
    </form>
  </Modal>;
}

const syncTime = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", timeStyle: "medium" });

export function Manage({ data, change, lastSynced }: {
  data: Inventory;
  change: (payload: Record<string, unknown>) => Promise<void>;
  lastSynced: Date | null;
}) {
  const [section, setSection] = useState<"queue" | "materials" | "labels">("materials");
  const [filter, setFilter] = useState("");
  const [materialCategory, setMaterialCategory] = useState("");
  const [action, setAction] = useState<{ loan: Loan; kind: "issue" | "cancel" | "view" } | null>(null);
  const [edit, setEdit] = useState<Material | "new" | null>(null);
  const [label, setLabel] = useState<Material | "entrance" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (!action || action.kind === "view" || busy) return;
    setBusy(true);
    setError("");
    try { await change({ action: action.kind, id: action.loan.id }); setAction(null); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }

  const keyword = filter.trim().toLowerCase();
  const matched = data.queue.filter((loan) => [
    ticketNumber(loan.id), loan.borrower, ...(loan.items ?? [loan]).flatMap((item) => [item.material_name, item.material_code]),
  ].some((field) => field.toLowerCase().includes(keyword)));
  const materials = data.materials.filter((item) => !materialCategory || item.category === materialCategory);
  const pending = data.queue.filter((loan) => loan.status === "pending").length;
  return <>
    <header className="page-title demo-heading">
      <div><h1>負責人管理</h1><p>庫存與取件單約每 3 秒自動更新。{lastSynced && <span className="inventory-sync">最近更新 <time dateTime={lastSynced.toISOString()}>{syncTime.format(lastSynced)}</time></span>}</p></div>
      <button type="button" className="button secondary" onClick={() => setLabel("entrance")}><Icon name="qr" size={18} />借用入口 QR Code</button>
    </header>
    <div className="tabs" role="group" aria-label="管理功能">
      <button aria-pressed={section === "materials"} onClick={() => setSection("materials")}>庫存與借出</button>
      <button aria-pressed={section === "queue"} onClick={() => setSection("queue")}>取件管理 <span>{pending}</span></button>
      <button aria-pressed={section === "labels"} onClick={() => setSection("labels")}>材料標籤</button>
    </div>
    {section === "queue" ? <section className="panel">
      <div className="panel-heading"><div><h2>取件單</h2><p>依取件單號核對借用者出示的憑證。</p></div><label className="search"><Icon name="search" size={18} /><input aria-label="查找取件單" placeholder="搜尋單號、借用人或材料" value={filter} onChange={(event) => setFilter(event.target.value)} /></label></div>
      {matched.length ? <div className="management-list">{matched.map((loan) => <article className="management-row" key={loan.id}>
        <div className="row-main"><strong>{ticketNumber(loan.id)} <Status status={loan.status} /></strong><span>{loan.borrower} · {loanSummary(loan)}</span><small>{formatDate(loan.created_at)}</small></div>
        {loan.status === "pending" && <div className="row-actions"><button type="button" className="button quiet" onClick={() => { setError(""); setAction({ loan, kind: "cancel" }); }}>取消單據</button><button type="button" className="button primary" onClick={() => { setError(""); setAction({ loan, kind: "issue" }); }}><Icon name="check" size={17} />確認交件</button></div>}
        {loan.status !== "pending" && <button className="button secondary" onClick={() => setAction({ loan, kind: "view" })}>查看明細</button>}
      </article>)}</div> : <Empty icon="clipboard" title={filter ? "查無符合的取件單" : "目前沒有取件單"} detail={filter ? undefined : "借用者完成借用登記後，取件單會顯示在這裡。"} />}
    </section> : section === "labels" ? <BatchLabels materials={data.materials} /> : <section className="panel">
      <div className="panel-heading">
        <div><h2>庫存與借出</h2><p>核可後會預留數量，交件後計入已交件累計。</p></div>
        <div className="catalog-controls"><CategoryFilter materials={data.materials} value={materialCategory} change={setMaterialCategory} /><button className="button primary" onClick={() => setEdit("new")}><Icon name="plus" size={18} />新增材料</button></div>
      </div>
      {materials.length ? <div className="management-list">{materials.map((material) => {
        const stock = material.stock ?? material.available;
        return <article className="management-row inventory-row" key={material.code}>
          <div className="row-main">
            <strong>{material.name}</strong>
            <small>{[material.code, material.category, material.location].filter(Boolean).join(" · ")}</small>
          </div>
          <dl className="inventory-counts">
            <div><dt>剩餘可借</dt><dd>{formatQuantity(material.available)} <small>{material.unit}</small></dd></div>
            <div><dt>待交件</dt><dd>{formatQuantity(stock - material.available)} <small>{material.unit}</small></dd></div>
            <div><dt>已交件累計</dt><dd>{material.issued?.length ? material.issued.map(({ quantity, unit }) => (
              <span key={unit}>{formatQuantity(quantity)} <small>{unit}</small></span>
            )) : <>0 <small>{material.unit}</small></>}</dd></div>
          </dl>
          <div className="row-actions"><button className="button secondary" onClick={() => setLabel(material)} aria-label={material.name + "的 QR Code"}><Icon name="qr" size={17} />QR Code</button><button className="button secondary" aria-label={"編輯" + material.name} onClick={() => setEdit(material)}><Icon name="edit" size={17} />編輯</button></div>
        </article>;
      })}</div> : <Empty icon="box" title={materialCategory ? "這個分類沒有材料" : "尚未建立材料"} detail={materialCategory ? undefined : "先新增材料的名稱、單位、庫存與存放位置。"} />}
    </section>}
    {edit && <MaterialForm material={edit === "new" ? null : edit} close={() => setEdit(null)} save={change} />}
    {label === "entrance" ? <EntranceLabel close={() => setLabel(null)} /> : label && <MaterialLabel material={label} close={() => setLabel(null)} />}
    {action && <Modal title={action.kind === "issue" ? "確認交件" : action.kind === "cancel" ? "取消借用單" : "取件明細"} close={() => { if (!busy) setAction(null); }}>
      <div className="stacked-form">
        <p className="action-description">{ticketNumber(action.loan.id)} · {action.loan.borrower} <Status status={action.loan.status} /></p>
        <LoanItems loan={action.loan} />
        {action.kind !== "view" && <>
          <p className="form-note"><Icon name={action.kind === "issue" ? "pin" : "info"} size={18} />{action.kind === "issue" ? "依明細取件，交給借用人後再確認。" : "取消後，預留數量會回到可借庫存。"}</p>
          {error && <p className="error-text" role="alert">{error}</p>}
          <div className="form-actions">
            <button className="button secondary" onClick={() => setAction(null)} disabled={busy}>返回</button>
            <button className={"button " + (action.kind === "issue" ? "primary" : "danger")} onClick={() => void confirm()} disabled={busy}>{busy ? "處理中…" : action.kind === "issue" ? "已交件" : "確認取消"}</button>
          </div>
        </>}
      </div>
    </Modal>}
  </>;
}
