import type { Material } from "./types";

export function CategoryFilter({ materials, value, change }: {
  materials: Material[];
  value: string;
  change: (category: string) => void;
}) {
  const categories = [...new Set(materials.map((item) => item.category).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "zh-TW"));
  if (!categories.length) return null;
  return <select className="category-select" aria-label="材料分類" value={value} onChange={(event) => change(event.target.value)}>
    <option value="">所有分類</option>
    {categories.map((category) => <option key={category}>{category}</option>)}
  </select>;
}
