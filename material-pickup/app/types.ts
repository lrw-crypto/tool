export type Material = {
  code: string;
  name: string;
  unit: string;
  category: string;
  location?: string;
  stock?: number;
  available: number;
  issued?: { quantity: number; unit: string }[];
};

export const MAX_LOAN_ITEMS = 30;
export const materialCodePattern = /^[A-Z0-9][A-Z0-9_-]{0,29}$/;

export function parseQuantity(value: unknown) {
  if (typeof value !== "string" || !/^\d{1,6}(?:\.\d{1,3})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 1000 + Number(fraction.padEnd(3, "0"));
}

export type LoanLine = {
  material_code: string;
  material_name: string;
  unit: string;
  quantity: number;
  location?: string;
};

export type Loan = LoanLine & {
  id: number;
  borrower: string;
  items: LoanLine[];
  status: "pending" | "issued" | "cancelled";
  created_at: string;
  resolved_at: string | null;
};

export type Inventory = {
  user: { name: string; email: string } | null;
  manager: boolean;
  canSetUp: boolean;
  materials: Material[];
  loans: Loan[];
  queue: Loan[];
};
