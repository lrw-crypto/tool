"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "./icons";
import type { Loan, Material } from "./types";

const quantityFormat = new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 3 });
const dateFormat = new Intl.DateTimeFormat("zh-TW", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Taipei" });

export const formatQuantity = (value: number) => quantityFormat.format(value / 1000);
export const formatDate = (value: string) => dateFormat.format(new Date(value));
export const ticketNumber = (id: number) => "LP-" + String(id).padStart(6, "0");
export const statusLabel = { pending: "待取件", issued: "已交件", cancelled: "已取消" };

export function loanSummary(loan: Loan) {
  const items = loan.items ?? [loan];
  return items.length > 1 ? items.length + " 項材料" : loan.material_name + " · " + formatQuantity(loan.quantity) + " " + loan.unit;
}

export function LoanItems({ loan }: { loan: Loan }) {
  return <ul className="loan-items">{(loan.items ?? [loan]).map((item) => (
    <li key={item.material_code}>
      <div><strong>{item.material_name}</strong><small>{[item.material_code, item.location].filter(Boolean).join(" · ")}</small></div>
      <span>{formatQuantity(item.quantity)} {item.unit}</span>
    </li>
  ))}</ul>;
}

export function Modal({ title, close, children, wide = false }: { title: string; close: () => void; children: ReactNode; wide?: boolean }) {
  const element = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = element.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={element} className={wide ? "modal modal-wide" : "modal"} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); close(); }}>
    <div className="modal-title"><h2 id={titleId}>{title}</h2><button type="button" className="icon-button" aria-label="關閉" onClick={close}><Icon name="x" size={20} /></button></div>
    {children}
  </dialog>;
}

export function Status({ status }: { status: Loan["status"] }) {
  return <span className={"status " + status}>{statusLabel[status]}</span>;
}

export function Empty({ icon, title, detail }: { icon: string; title: string; detail?: string }) {
  return <div className="empty"><span className="empty-icon"><Icon name={icon} size={26} /></span><strong>{title}</strong>{detail && <p>{detail}</p>}</div>;
}

export function BorrowerDetails({ name }: { name: string }) {
  return <div className="borrower-chip"><Icon name="user" size={19} /><span><small>借用人</small><strong>{name}</strong></span></div>;
}

export function BorrowerName({ value, change }: { value: string; change: (name: string) => void }) {
  return <label className="borrower-name">
    借用人姓名
    <input name="borrower" value={value} maxLength={80} autoComplete="name" required
      placeholder="請填寫姓名" onChange={(event) => change(event.target.value)} />
  </label>;
}

export function BorrowForm({ material, name, submit, close }: {
  material: Material;
  name: string;
  submit: (payload: Record<string, unknown>) => Promise<Loan>;
  close: () => void;
}) {
  const [borrower, setBorrower] = useState(name);
  const [quantity, setQuantity] = useState(String(Math.min(1, material.available / 1000)));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef("");
  const inFlight = useRef(false);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    setError("");
    setBusy(true);
    inFlight.current = true;
    try {
      key.current ||= crypto.randomUUID();
      await submit({ action: "borrow", code: material.code, quantity, borrower: borrower.trim(), requestKey: key.current });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "借用資料送出失敗，請再試一次。");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function step(by: number) {
    const value = Number(quantity) || 0;
    const next = Math.min(material.available / 1000, Math.max(Math.min(1, material.available / 1000), value + by));
    setQuantity(String(Number(next.toFixed(3))));
  }

  return <form onSubmit={send} className="stacked-form">
    <div className="material-preview"><span className="mini-icon"><Icon name="box" /></span><div><strong>{material.name}</strong><small>{material.code} · 可借 {formatQuantity(material.available)} {material.unit}</small></div></div>
    <BorrowerName value={borrower} change={setBorrower} />
    <label htmlFor="loan-quantity">數量（{material.unit}）</label>
    <div className="quantity-control">
      <button type="button" className="icon-button" aria-label="減少數量" onClick={() => step(-1)}><Icon name="minus" size={18} /></button>
      <input id="loan-quantity" type="number" inputMode="decimal" min="0.001" step="0.001" max={material.available / 1000} value={quantity} onChange={(event) => setQuantity(event.target.value)} required />
      <button type="button" className="icon-button" aria-label="增加數量" onClick={() => step(1)}><Icon name="plus" size={18} /></button>
    </div>
    <p className="form-note"><Icon name="info" size={17} />送出後會保留庫存，請出示取件憑證給負責人。</p>
    {error && <p className="error-text" role="alert">{error}</p>}
    <div className="form-actions"><button className="button secondary" type="button" onClick={close} disabled={busy}>返回</button><button type="submit" className="button primary" disabled={busy || material.available <= 0 || !borrower.trim()}><Icon name="check" size={18} />{busy ? "登記中…" : "確認借用"}</button></div>
  </form>;
}

export function Receipt({ loan, home, refresh }: { loan: Loan; home: () => void; refresh: () => void }) {
  const pending = loan.status === "pending";
  const cancelled = loan.status === "cancelled";
  return <section className="receipt">
    <div className={"receipt-banner " + loan.status}>
      <div className="receipt-check"><Icon name={cancelled ? "x" : "check"} size={38} /></div>
      <h1>{pending ? "借用核可" : cancelled ? "借用已取消" : "材料已交件"}</h1>
      <p>{pending ? "請將這個畫面出示給負責人，由負責人取件。" : cancelled ? "這筆借用單已取消。" : "負責人已確認交件。"}</p>
    </div>
    <div className="receipt-body">
      <div className="receipt-number"><div><span>取件單號</span><strong>{ticketNumber(loan.id)}</strong></div><Status status={loan.status} /></div>
      <dl className="receipt-details"><div><dt>借用人</dt><dd>{loan.borrower}</dd></div><div><dt>登記時間</dt><dd>{formatDate(loan.created_at)}</dd></div></dl>
      <LoanItems loan={loan} />
      <div className="receipt-actions"><button type="button" className="button secondary" onClick={home}>回借用首頁</button>{pending && <button type="button" className="button secondary" onClick={refresh}><Icon name="refresh" size={17} />更新取件狀態</button>}</div>
    </div>
  </section>;
}
