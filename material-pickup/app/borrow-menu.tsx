import { useState } from "react";
import type { DraftItem } from "./batch-borrow";
import { BorrowerName, Empty, formatQuantity, loanSummary, Status, ticketNumber } from "./borrow";
import { CategoryFilter } from "./catalog";
import { Icon } from "./icons";
import { parseQuantity, type Inventory } from "./types";

export function BorrowMenu({ data, items, borrower, changeBorrower, notice, toggle, changeQuantity, review, showReceipt }: {
  data: Inventory;
  items: DraftItem[];
  borrower: string;
  changeBorrower: (name: string) => void;
  notice: string;
  toggle: (code: string) => void;
  changeQuantity: (code: string, quantity: string) => void;
  review: () => void;
  showReceipt: (id: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const keyword = search.trim().toLowerCase();
  const materials = data.materials.filter((item) => (!category || item.category === category)
    && [item.name, item.code].some((value) => value.toLowerCase().includes(keyword)));
  const recent = data.loans[0];

  return <>
    <header className="page-title borrow-title">
      <div><h1>選擇借用材料</h1><p>填寫姓名、選擇材料與數量，再核對借用清單。</p></div>
      <BorrowerName value={borrower} change={changeBorrower} />
    </header>
    <div className="borrow-layout">
      <section className="panel browse-panel">
        <div className="panel-heading">
          <h2>材料選單</h2>
          <div className="catalog-controls">
            <CategoryFilter materials={data.materials} value={category} change={setCategory} />
            <label className="search"><Icon name="search" size={18} /><input placeholder="搜尋材料名稱或代碼" aria-label="搜尋材料" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          </div>
        </div>
        {materials.length ? <div className="materials-list">{materials.map((material) => {
          const item = items.find((line) => line.code === material.code);
          const quantity = parseQuantity(item?.quantity);
          const invalid = Boolean(item && (!quantity || quantity > material.available));
          return <article className={"material-row menu-row" + (item ? " menu-selected" : "")} key={material.code}>
            <span className="mini-icon"><Icon name="box" size={21} /></span>
            <div className="material-info">
              <strong>{material.name}</strong>
              <small>{[material.code, material.category].filter(Boolean).join(" · ")}</small>
              <span className="menu-stock">{material.available ? "可借 " + formatQuantity(material.available) + " " + material.unit : "目前無可借庫存"}</span>
            </div>
            {item && <label className="menu-quantity">
              <span>數量（{material.unit}）</span>
              <input aria-label={material.name + "借用數量"} type="number" inputMode="decimal" min="0.001" step="0.001"
                max={material.available / 1000} value={item.quantity} aria-invalid={invalid} onChange={(event) => changeQuantity(material.code, event.target.value)} />
            </label>}
            <button type="button" className="button secondary menu-select" aria-label={item ? "取消選取 " + material.name : "選取 " + material.name}
              aria-pressed={Boolean(item)} disabled={!item && material.available <= 0} onClick={() => toggle(material.code)}>
              <Icon name={item ? "check" : "plus"} size={17} />{item ? "已選" : "選取"}
            </button>
            {invalid && <p className="error-text menu-quantity-error">數量須大於零且在可借庫存內，最多到小數第三位。</p>}
          </article>;
        })}</div> : <Empty icon="box" title={keyword || category ? "查無符合的材料" : "目前沒有材料"} />}
      </section>
      <aside className="borrow-side">
        <section className="panel checkout-card">
          <div className="pickup-header"><span className="mini-icon"><Icon name="clipboard" size={22} /></span><div><h2>已選清單</h2><p>{items.length} 項材料</p></div></div>
          {items.length ? <ul className="checkout-lines">{items.map((item) => {
            const material = data.materials.find((entry) => entry.code === item.code);
            return <li key={item.code}><span>{material?.name ?? item.code}</span><strong>{item.quantity || "—"} {material?.unit}</strong></li>;
          })}</ul> : <p className="checkout-empty">從材料選單選取要借的品項。</p>}
          <div className={"checkout-action" + (items.length ? " checkout-action-active" : "")}>
            {notice && <p className="error-text" role="alert">{notice}</p>}
            <span className="checkout-mobile-count">已選 {items.length} 項</span>
            <button className="button primary" disabled={!items.length} onClick={review}><Icon name="clipboard" size={18} />核對借用清單</button>
          </div>
        </section>
        {recent && <section className="panel pickup-card" aria-label="最近一筆借用">
          <div className="pickup-header"><span className="mini-icon"><Icon name="time" size={22} /></span><div><h2>最近一筆借用</h2><p>{loanSummary(recent)}</p></div></div>
          <div className="pickup-summary"><Status status={recent.status} /><strong>{ticketNumber(recent.id)}</strong></div>
          <button className="button secondary" onClick={() => showReceipt(recent.id)}>出示憑證</button>
        </section>}
      </aside>
    </div>
  </>;
}
