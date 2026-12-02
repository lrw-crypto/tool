import { useState } from "react";
import { Empty, formatQuantity } from "./borrow";
import { demoCatalog } from "./demo-catalog";
import { Icon } from "./icons";
import { EntranceLabel } from "./labels";
import type { Material } from "./types";

export function isDemoMaterial(material: Material) {
  return material.code.startsWith("DEMO-");
}

export function DemoStock({ materials, borrow }: {
  materials: Material[];
  borrow: (code: string) => void;
}) {
  const [entryLabel, setEntryLabel] = useState(false);
  const demo = materials.filter(isDemoMaterial);
  const categories = [...new Set(demo.map((item) => item.category))];

  return <>
    <header className="page-title demo-heading">
      <div><h1>配管科展示庫存</h1><p>耗材的數量和非耗材的器材狀態皆為模擬資料。</p></div>
      <button className="button primary" onClick={() => setEntryLabel(true)}>
        <Icon name="qr" size={19} />借用入口 QR Code
      </button>
    </header>
    {demo.length ? <div className="demo-groups">
      {categories.map((category) => (
        <section key={category} className="panel">
          <div className="panel-heading"><h2>{category || "未分類"}</h2></div>
          <div className="materials-list">
            {demo.filter((item) => item.category === category).map((item) => {
              const sample = demoCatalog.find((entry) => entry.code === item.code);
              const safetyStock = sample?.safetyStock;
              const belowSafety = safetyStock !== undefined && item.available < safetyStock * 1000;
              const status = (!item.available ? sample?.status : undefined) ?? (belowSafety ? "需要補貨" : "");
              return <article className="material-row demo-row" key={item.code}>
                <div className="material-info">
                  <strong>{item.name}</strong>
                  <small>{item.code}</small>
                  {safetyStock !== undefined && <small>安全庫存 {safetyStock} {item.unit}</small>}
                </div>
                <div className="material-stock">
                  <span>{item.category === "耗材" ? "可領用" : "可借"} <strong>{formatQuantity(item.available)}</strong> {item.unit}</span>
                  {status && <span className="demo-stock-status">{status}</span>}
                </div>
                <button className="button secondary" disabled={!item.available} onClick={() => borrow(item.code)}
                  aria-label={(item.category === "耗材" ? "試領用 " : "試借用 ") + item.name}>
                  {item.category === "耗材" ? "試領用" : "試借用"}
                </button>
              </article>;
            })}
          </div>
        </section>
      ))}
    </div> : <section className="panel"><Empty icon="box" title="目前沒有展示材料" /></section>}
    {entryLabel && <EntranceLabel close={() => setEntryLabel(false)} />}
  </>;
}
