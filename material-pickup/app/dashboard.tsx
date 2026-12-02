"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BatchBorrow, type DraftItem } from "./batch-borrow";
import { BorrowForm, Empty, formatDate, loanSummary, Modal, Receipt, Status, ticketNumber } from "./borrow";
import { BorrowMenu } from "./borrow-menu";
import { demoCatalog } from "./demo-catalog";
import { DemoStock, isDemoMaterial } from "./demo-stock";
import { Icon } from "./icons";
import { Manage } from "./manage";
import { materialCodePattern, MAX_LOAN_ITEMS, parseQuantity, type Inventory, type Loan } from "./types";

type View = "home" | "history" | "demo" | "manage";
type Route = { view: View; material: string; receipt: number };
const start: Route = { view: "home", material: "", receipt: 0 };
const links: { id: View; label: string; icon: string }[] = [
  { id: "home", label: "材料借用", icon: "clipboard" },
  { id: "history", label: "我的紀錄", icon: "time" },
  { id: "demo", label: "展示庫存", icon: "box" },
  { id: "manage", label: "負責人管理", icon: "manage" },
];

function readRoute(): Route {
  const params = new URLSearchParams(window.location.search);
  const view = params.get("view");
  const receipt = Number(params.get("receipt"));
  const material = (params.get("material") ?? "").trim().toUpperCase();
  return {
    view: view === "manage" || view === "history" || view === "demo" ? view : "home",
    material: materialCodePattern.test(material) ? material : "",
    receipt: Number.isSafeInteger(receipt) && receipt > 0 ? receipt : 0,
  };
}

async function api<T>(payload?: Record<string, unknown>, receipt = 0): Promise<T> {
  const response = await fetch("/api/inventory" + (receipt ? "?receipt=" + receipt : ""),
    payload ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) } : { cache: "no-store" });
  const data = await response.json().catch(() => ({})) as { message?: string };
  if (!response.ok) throw new Error(data.message || "系統暫時無法連線，請稍後重試。");
  return data as T;
}

export function Dashboard() {
  const [route, setRoute] = useState(start);
  const [data, setData] = useState<Inventory | null>(null);
  const [addedLoan, setAddedLoan] = useState<Loan | null>(null);
  const [error, setError] = useState("");
  const [setupError, setSetupError] = useState("");
  const [settingUp, setSettingUp] = useState(false);
  const [batch, setBatch] = useState<DraftItem[]>([]);
  const [borrower, setBorrower] = useState("");
  const [reviewBatch, setReviewBatch] = useState(false);
  const [batchMessage, setBatchMessage] = useState("");
  const batchRequestKey = useRef("");
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const readSequence = useRef(0);
  const lastAppliedRead = useRef(0);

  useEffect(() => {
    const update = () => { setRoute(readRoute()); setReviewBatch(false); };
    update();
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);

  const refresh = useCallback(async () => {
    const read = ++readSequence.current;
    try {
      const result = await api<Inventory>(undefined, route.receipt);
      if (read < lastAppliedRead.current) return;
      lastAppliedRead.current = read;
      setData(result);
      setLastSynced(new Date());
      setError("");
    } catch (reason) {
      if (read < lastAppliedRead.current) return;
      lastAppliedRead.current = read;
      setError((reason as Error).message);
    }
  }, [route.receipt]);

  useEffect(() => {
    void refresh();
    const update = () => { void refresh(); };
    window.addEventListener("focus", update);
    return () => window.removeEventListener("focus", update);
  }, [refresh]);

  const manager = data?.manager;
  useEffect(() => {
    if (route.view !== "manage" || !manager) return;
    let polling = false;
    async function update() {
      if (polling || document.visibilityState !== "visible") return;
      polling = true;
      try { await refresh(); }
      finally { polling = false; }
    }
    const interval = window.setInterval(() => { void update(); }, 3000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, [manager, refresh, route.view]);

  function go(view: View, extra: Partial<Pick<Route, "material" | "receipt">> = {}, replace = false) {
    const next = { ...start, view, ...extra };
    const query = new URLSearchParams();
    if (view !== "home") query.set("view", view);
    if (next.material) query.set("material", next.material);
    if (next.receipt) query.set("receipt", String(next.receipt));
    const encoded = query.toString();
    const url = "/" + (encoded ? "?" + encoded : "");
    if (window.location.pathname + window.location.search !== url) {
      if (replace) window.history.replaceState({}, "", url);
      else window.history.pushState({}, "", url);
    }
    setRoute(next);
    setReviewBatch(false);
    if (!next.material) window.scrollTo(0, 0);
  }

  async function borrow(payload: Record<string, unknown>) {
    const { loan } = await api<{ loan: Loan }>(payload);
    setAddedLoan(loan);
    setBorrower("");
    go("history", { receipt: loan.id }, true);
    void refresh();
    return loan;
  }

  async function borrowBatch() {
    batchRequestKey.current ||= crypto.randomUUID();
    try {
      await borrow({ action: "borrow", items: batch, borrower: borrower.trim(), requestKey: batchRequestKey.current });
      batchRequestKey.current = "";
      setBatch([]);
      setBatchMessage("");
    } catch (reason) {
      void refresh();
      throw reason;
    }
  }

  function toggleBatch(code: string) {
    if (batch.some((line) => line.code === code)) {
      if (batch.length === 1) batchRequestKey.current = "";
      setBatch((current) => current.filter((line) => line.code !== code));
      setBatchMessage("");
      return;
    }
    const item = data?.materials.find((material) => material.code === code);
    if (!item?.available) return;
    if (batch.length >= MAX_LOAN_ITEMS) {
      setBatchMessage("每張借用單最多 " + MAX_LOAN_ITEMS + " 項材料");
      return;
    }
    setBatch((current) => current.some((line) => line.code === code) || current.length >= MAX_LOAN_ITEMS ? current : [
      ...current, { code, quantity: String(Math.min(1, item.available / 1000)) },
    ]);
    setBatchMessage("");
  }

  function changeQuantity(code: string, quantity: string) {
    setBatch((current) => current.map((item) => item.code === code ? { code, quantity } : item));
    setBatchMessage("");
  }

  function review() {
    if (!borrower.trim()) {
      setBatchMessage("請先填寫借用人姓名。");
      document.querySelector<HTMLInputElement>(".borrow-title .borrower-name input")?.focus();
      return;
    }
    const hasInvalidQuantity = batch.some((item) => {
      const available = data?.materials.find((material) => material.code === item.code)?.available ?? 0;
      const quantity = parseQuantity(item.quantity);
      return !quantity || quantity > available;
    });
    if (hasInvalidQuantity) {
      setBatchMessage("請回到已選材料，確認數量大於零且未超過可借庫存。");
      return;
    }
    if (batch.length) setReviewBatch(true);
  }

  async function change(payload: Record<string, unknown>) {
    await api(payload);
    await refresh();
  }

  async function setup() {
    setSettingUp(true);
    setSetupError("");
    try { await change({ action: "setup" }); }
    catch (reason) { setSetupError((reason as Error).message); }
    finally { setSettingUp(false); }
  }

  const material = data?.materials.find((entry) => entry.code === route.material);
  const demoStatus = demoCatalog.find((item) => item.code === route.material)?.status;
  const receipt = route.receipt ? data?.loans.find((loan) => loan.id === route.receipt) ?? (addedLoan?.id === route.receipt ? addedLoan : undefined) : undefined;
  const home = () => go("home");
  const navLinks = links.filter((link) => {
    if (link.id === "manage") return data?.manager || data?.canSetUp || route.view === "manage";
    if (link.id === "demo") return data?.materials.some(isDemoMaterial);
    return true;
  });

  return <div className="app-shell">
    <aside className="sidebar">
      <button className="brand" onClick={home}><span className="brand-mark"><Icon name="box" size={24} /></span><span><strong>材料管理</strong><small>借用與庫存</small></span></button>
      <nav className="side-nav" aria-label="主要導覽">
        {navLinks.map((link) => <button className={route.view === link.id ? "selected" : ""} key={link.id} onClick={() => go(link.id)} aria-current={route.view === link.id ? "page" : undefined}><Icon name={link.icon} size={21} /><span>{link.label}</span></button>)}
      </nav>
      {route.view === "manage" && data?.manager && data.user && <div className="side-account"><span className="avatar"><Icon name="user" size={18} /></span><span><strong>{data.user.name}</strong><small>負責人</small></span></div>}
    </aside>
    <main className="shell-main">
      <header className="top-bar"><span className="mobile-mark"><Icon name="box" size={19} /></span><span>{links.find((link) => link.id === route.view)?.label}</span>{route.view === "manage" && data?.manager && data.user && <span className="top-account"><Icon name="user" size={16} />{data.user.name}</span>}</header>
      <div className={"content" + (data && route.view === "home" && !route.receipt && batch.length ? " content-with-checkout" : "")}>
        {!data && <div className="panel initial" aria-live="polite">
          {error ? <><Empty icon="info" title="暫時無法載入" detail={error} /><button className="button secondary" onClick={() => void refresh()}>重新載入</button></> : <Empty icon="box" title="正在載入材料…" />}
        </div>}
        {data && error && <p className="notice" role="alert">{error}</p>}
        {data && route.receipt > 0 && (receipt ? <Receipt loan={receipt} home={home} refresh={() => void refresh()} /> : <section className="panel initial"><Empty icon="clipboard" title="找不到這張取件憑證" /><button className="button secondary" onClick={() => go("history")}>查看我的紀錄</button></section>)}
        {data && route.receipt === 0 && route.view === "home" && <BorrowMenu data={data} items={batch} notice={batchMessage}
          borrower={borrower} changeBorrower={(name) => { setBorrower(name); setBatchMessage(""); }}
          toggle={toggleBatch} changeQuantity={changeQuantity} review={review}
          showReceipt={(id) => go("history", { receipt: id })} />}
        {data && route.receipt === 0 && route.view === "history" && <>
          <header className="page-title"><h1>我的借用紀錄</h1><p>可在原借用瀏覽器查看取件憑證和交件狀態。</p></header>
          <section className="panel">
            {data.loans.length ? <div className="management-list">{data.loans.map((loan) => <article className="management-row" key={loan.id}><div className="row-main"><strong>{ticketNumber(loan.id)} <Status status={loan.status} /></strong><span>{loanSummary(loan)}</span><small>{formatDate(loan.created_at)}</small></div><button className="button secondary" onClick={() => go("history", { receipt: loan.id })}>查看憑證</button></article>)}</div> : <Empty icon="time" title="目前沒有借用紀錄" detail="完成第一次借用後，就能在這裡查看取件憑證。" />}
          </section>
        </>}
        {data && route.receipt === 0 && route.view === "demo" && <DemoStock materials={data.materials} borrow={(code) => go("demo", { material: code })} />}
        {data && route.receipt === 0 && route.view === "manage" && (data.manager ? <Manage data={data} change={change} lastSynced={lastSynced} /> : <section className="panel initial">
          <Empty icon="shield" title={data.canSetUp ? "啟用負責人管理" : "此頁面需要負責人權限"} detail={data.canSetUp ? "啟用後，這個帳號可新增材料、列印標籤與確認交件。" : !data.user ? "負責人登入後可查看取件單與庫存。" : undefined} />
          {!data.user && <a className="button primary" href="/signin-with-chatgpt?return_to=%2F%3Fview%3Dmanage" target="_top">登入管理端</a>}
          {data.canSetUp && <button className="button primary" disabled={settingUp} onClick={() => void setup()}>{settingUp ? "啟用中…" : "啟用管理端"}</button>}
          {setupError && <p className="error-text" role="alert">{setupError}</p>}
        </section>)}
      </div>
    </main>
    {reviewBatch && data && <BatchBorrow items={batch} materials={data.materials} borrower={borrower.trim()}
      submit={borrowBatch} close={() => setReviewBatch(false)} />}
    {data && route.material && <Modal title="確認材料借用" close={() => go(route.view, {}, true)}>
      {material ? material.available > 0 ? <BorrowForm key={material.code} material={material} name={borrower} submit={borrow} close={() => go(route.view, {}, true)} /> : <Empty icon="box" title={material.name + " " + (demoStatus || "暫無庫存")} detail={demoStatus ? "這是配管科展示器材的模擬狀態。" : "請向負責人確認庫存。"} /> : <Empty icon="search" title="找不到這個材料" detail={"請向負責人確認材料代碼 " + route.material + "。"} />}
    </Modal>}
  </div>;
}
