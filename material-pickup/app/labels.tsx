import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Empty, Modal } from "./borrow";
import { CategoryFilter } from "./catalog";
import { Icon } from "./icons";
import type { Material } from "./types";

type LabelRequest = { title: string; code?: string; copies: number };
type LabelImage = LabelRequest & { image: string };
const entranceLabels: LabelRequest[] = [{ title: "材料借用入口", copies: 1 }];

function labelUrl(origin: string, code?: string) {
  const liveSite = "https://material-pickup-dc80a76.just-ash-9902.chatgpt.site";
  const link = new URL(origin === liveSite ? "https://lrw-crypto.github.io/tool/" : "/", origin);
  if (code) link.searchParams.set("material", code);
  else if (origin === liveSite) link.searchParams.set("entry", "borrow");
  return link.href;
}

function LabelGrid({ images, printed = false }: { images: LabelImage[]; printed?: boolean }) {
  return <ul className="qr-label-grid">{images.flatMap(({ title, code, copies, image }) =>
    Array.from({ length: copies }, (_, index) => (
      <li className={code ? "qr-label" : "qr-label entrance-qr"} key={(code ?? "entrance") + "-" + index}>
        <img src={image} alt={printed ? "" : title + "的 QR Code"} width="136" height="136" />
        <strong>{title}</strong>
        <span>{code ?? "掃碼開啟借用系統"}</span>
      </li>
    )))}</ul>;
}

function LabelPreview({ requests, close }: { requests: LabelRequest[]; close: () => void }) {
  const [images, setImages] = useState<LabelImage[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function prepare() {
      try {
        const qr = await import("qrcode");
        const images = await Promise.all(requests.map(async (request) => ({
          ...request,
          image: await qr.toDataURL(labelUrl(window.location.origin, request.code), {
            width: 340, margin: 4, errorCorrectionLevel: "M",
          }),
        })));
        if (active) setImages(images);
      } catch {
        if (active) setError("QR Code 無法產生，請重新開啟標籤。");
      }
    }
    void prepare();
    return () => { active = false; };
  }, [requests]);

  return <Modal title="QR 標籤預覽" close={close} wide>
    {images.length ? <>
      <LabelGrid images={images} />
      {createPortal(<div className="print-label-sheet" aria-hidden="true"><LabelGrid images={images} printed /></div>, document.body)}
    </> : <p className={error ? "error-text" : "label-help"} role="status">{error || "正在產生 QR Code…"}</p>}
    <div className="form-actions label-actions">
      <button type="button" className="button primary" disabled={!images.length} onClick={() => window.print()}><Icon name="print" size={18} />列印標籤</button>
    </div>
  </Modal>;
}

export function MaterialLabel({ material, close }: { material: Material; close: () => void }) {
  const [requests] = useState<LabelRequest[]>([{ title: material.name, code: material.code, copies: 1 }]);
  return <LabelPreview requests={requests} close={close} />;
}

export function EntranceLabel({ close }: { close: () => void }) {
  return <LabelPreview requests={entranceLabels} close={close} />;
}

export function BatchLabels({ materials }: { materials: Material[] }) {
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [copies, setCopies] = useState("1");
  const [entrance, setEntrance] = useState(false);
  const [preview, setPreview] = useState<LabelRequest[] | null>(null);
  const filtered = materials.filter((item) => !category || item.category === category);
  const chosen = materials.filter((item) => selected.has(item.code));
  const allSelected = filtered.length > 0 && filtered.every((item) => selected.has(item.code));
  const countPerItem = Number(copies);
  const copiesValid = Number.isInteger(countPerItem) && countPerItem >= 1 && countPerItem <= 20;
  const labelCount = chosen.length * countPerItem + Number(entrance);

  function select(items: Material[], checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const item of items) {
        if (checked) next.add(item.code);
        else next.delete(item.code);
      }
      return next;
    });
  }

  function showPreview() {
    const items: LabelRequest[] = chosen.map((item) => ({ title: item.name, code: item.code, copies: countPerItem }));
    if (entrance) items.unshift(...entranceLabels);
    setPreview(items);
  }

  return <section className="panel">
    <div className="panel-heading">
      <div><h2>批量列印 QR 標籤</h2><p>選擇材料並設定每項的印製份數。</p></div>
      <CategoryFilter materials={materials} value={category} change={setCategory} />
    </div>
    {filtered.length ? <div className="label-selector">
      <label className="label-choice select-visible"><input type="checkbox" checked={allSelected} onChange={(event) => select(filtered, event.target.checked)} />全選目前分類</label>
      {filtered.map((item) => <label className="label-choice" key={item.code}>
        <input type="checkbox" checked={selected.has(item.code)} onChange={(event) => select([item], event.target.checked)} />
        <span><strong>{item.name}</strong><small>{[item.code, item.category].filter(Boolean).join(" · ")}</small></span>
      </label>)}
    </div> : <Empty icon="box" title="目前沒有可選的材料" />}
    <div className="label-options">
      <label className="copy-count">每項印製份數<input type="number" min="1" max="20" value={copies} onChange={(event) => setCopies(event.target.value)} /></label>
      <label className="label-choice"><input type="checkbox" checked={entrance} onChange={(event) => setEntrance(event.target.checked)} />加印借用入口 QR Code</label>
      {(!copiesValid || labelCount > 200) && <p className="error-text" role="alert">每項可印 1 至 20 張，每次最多 200 張。</p>}
      <div className="label-footer">
        <span>已選 {chosen.length} 項材料{copiesValid ? " · " + labelCount + " 張標籤" : ""}</span>
        <button type="button" className="button primary" disabled={!copiesValid || !labelCount || labelCount > 200} onClick={showPreview}><Icon name="print" size={18} />預覽標籤</button>
      </div>
    </div>
    {preview && <LabelPreview requests={preview} close={() => setPreview(null)} />}
  </section>;
}
