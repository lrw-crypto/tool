type DemoItem = {
  code: string;
  name: string;
  unit: string;
  category: "耗材" | "非耗材";
  location: string;
  available: number;
  safetyStock?: number;
  status?: "借出中" | "逾期未還" | "維修中";
};

export const demoCatalog: DemoItem[] = [
  { code: "DEMO-C01", name: "PVC 水管 1/2 吋", unit: "公尺", category: "耗材", location: "展示架 A-01", available: 85, safetyStock: 30 },
  { code: "DEMO-C02", name: "PVC 水管 3/4 吋", unit: "公尺", category: "耗材", location: "展示架 A-02", available: 18, safetyStock: 30 },
  { code: "DEMO-C03", name: "鍍鋅鋼管 1/2 吋", unit: "公尺", category: "耗材", location: "展示架 A-03", available: 62, safetyStock: 20 },
  { code: "DEMO-C04", name: "90° 彎頭", unit: "個", category: "耗材", location: "展示架 A-04", available: 120, safetyStock: 50 },
  { code: "DEMO-C05", name: "止洩帶", unit: "捲", category: "耗材", location: "展示架 A-05", available: 8, safetyStock: 20 },
  { code: "DEMO-C06", name: "PVC 接著劑", unit: "罐", category: "耗材", location: "展示架 A-06", available: 15, safetyStock: 5 },
  { code: "DEMO-PT-001", name: "噴燈", unit: "件", category: "非耗材", location: "器材室 A-01", available: 0, status: "借出中" },
  { code: "DEMO-PT-002", name: "手動絞牙器", unit: "件", category: "非耗材", location: "器材室 A-02", available: 0, status: "逾期未還" },
  { code: "DEMO-PT-003", name: "管鉗", unit: "件", category: "非耗材", location: "器材室 A-03", available: 1 },
  { code: "DEMO-PT-004", name: "切管器", unit: "件", category: "非耗材", location: "維修區", available: 0, status: "維修中" },
];
