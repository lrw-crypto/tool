import { useRef, useState, type FormEvent } from "react";
import { BorrowerIdentity, formatQuantity, Modal } from "./borrow";
import { Icon } from "./icons";
import { parseQuantity, type Material } from "./types";

export type DraftItem = { code: string; quantity: string };

export function BatchBorrow({ items, materials, borrower, submit, close }: {
  items: DraftItem[];
  materials: Material[];
  borrower: string;
  submit: () => Promise<void>;
  close: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const rows = items.map((item) => ({
    ...item,
    amount: parseQuantity(item.quantity),
    material: materials.find((material) => material.code === item.code),
  }));
  const invalid = rows.some((row) => !row.amount || !row.material || row.amount > row.material.available);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || invalid || !items.length) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await submit();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return <Modal title="核對借用清單" close={() => { if (!inFlight.current) close(); }}>
    <form onSubmit={send} className="stacked-form">
      <BorrowerIdentity name={borrower} />
      <ul className="loan-items">{rows.map(({ code, amount, material }) => (
        <li key={code}>
          <div><strong>{material?.name ?? code}</strong><small>{code}</small></div>
          <span>{formatQuantity(amount ?? 0)} {material?.unit}</span>
        </li>
      ))}</ul>
      <p className="form-note"><Icon name="info" size={17} />確認送出後會預留庫存，並產生一張含所有品項的核可憑證。</p>
      {(error || invalid) && <p className="error-text" role="alert">{error || "部分材料的庫存已變更，請回選單調整數量。"}</p>}
      <div className="form-actions">
        <button type="button" className="button secondary" onClick={close} disabled={busy}>返回修改</button>
        <button type="submit" className="button primary" disabled={busy || !rows.length || invalid}><Icon name="check" size={18} />{busy ? "登記中…" : "確認送出"}</button>
      </div>
    </form>
  </Modal>;
}
