import { materialCodePattern, MAX_LOAN_ITEMS, parseQuantity, type Loan, type LoanLine, type Material } from "../app/types";

export type InventoryEnvironment = { DB?: D1Database; MANAGER_EMAIL?: string };

function getUser(request: Request) {
  const userId = request.headers.get("oai-authenticated-user-id");
  const email = request.headers.get("oai-authenticated-user-email");
  if (!userId || !email) return null;
  let displayName = request.headers.get("oai-authenticated-user-full-name") || email;
  if (request.headers.get("oai-authenticated-user-full-name-encoding") === "percent-encoded-utf-8") {
    try { displayName = decodeURIComponent(displayName); } catch { displayName = email; }
  }
  return { userId, email, displayName: displayName.trim() || email };
}

const guestCookie = "__Host-material-guest";

function guestToken(request: Request) {
  const prefix = guestCookie + "=";
  const token = request.headers.get("cookie")?.split(";")
    .map((entry) => entry.trim()).find((entry) => entry.startsWith(prefix))?.slice(prefix.length);
  return token && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(token) ? token : null;
}

function matchesManagerEmail(user: ReturnType<typeof getUser>, configuredEmail?: string) {
  const email = configuredEmail?.trim().toLowerCase();
  return !!email && user?.email.trim().toLowerCase() === email;
}

function reply(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return Response.json(data, { status, headers });
}

function problem(message: string, status = 400) {
  return reply({ message }, status);
}

function field(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  const clean = value.trim();
  return clean.length <= max ? clean : "";
}

type StoredTicket = Omit<Loan, "items"> & { items_json: string };
type StoredMaterial = Omit<Material, "issued"> & { issued_json?: string };

const sameTicket = "(line.id = ticket.id OR (line.borrower_id = ticket.borrower_id AND line.batch_key = ticket.request_key))";

function ticketColumns(manager = false) {
  return `
    ticket.id, ticket.borrower, ticket.material_code, ticket.material_name,
    ticket.unit, ticket.quantity, ticket.status, ticket.created_at, ticket.resolved_at,
    (SELECT json_group_array(json(row_json)) FROM (
      SELECT json_object(
        'material_code', line.material_code, 'material_name', line.material_name,
        'quantity', line.quantity, 'unit', line.unit
        ${manager ? ", 'location', (SELECT location FROM materials WHERE code = line.material_code)" : ""}
      ) AS row_json
      FROM loans AS line WHERE ${sameTicket} ORDER BY line.id
    )) AS items_json
  `;
}

function readTicket({ items_json, ...ticket }: StoredTicket): Loan {
  const items: LoanLine[] = JSON.parse(items_json);
  const location = items[0]?.location;
  return { ...ticket, items, ...(location ? { location } : {}) };
}

function requestedItems(body: Record<string, unknown>) {
  const raw = body.items === undefined ? [{ code: body.code, quantity: body.quantity }] : body.items;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_LOAN_ITEMS) return null;
  const items = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") return null;
    const code = field(entry.code, 30);
    const quantity = parseQuantity(entry.quantity);
    if (!materialCodePattern.test(code) || !quantity || seen.has(code)) return null;
    items.push({ code, quantity });
    seen.add(code);
  }
  return items;
}

export async function getInventory(request: Request, { DB: db, MANAGER_EMAIL }: InventoryEnvironment) {
  const user = getUser(request);
  if (!db) return problem("資料庫尚未連線，請稍後重試。", 503);
  const previousToken = guestToken(request);
  const token = previousToken ?? crypto.randomUUID();
  const guestId = "guest:" + token;
  const accountId = user?.userId ?? null;
  const cookie = previousToken ? undefined : guestCookie + "=" + token + "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000";
  const owner = await db.prepare("SELECT value FROM settings WHERE key = 'manager'").first<string>("value");
  const manager = !!user && owner === user.userId;
  const [materials, loans, queue] = await Promise.all([
    db.prepare(`
      SELECT code, name, unit, category, ${manager ? `location, stock,
        (SELECT json_group_array(json_object('quantity', total, 'unit', issued_unit)) FROM (
          SELECT SUM(line.quantity) AS total, line.unit AS issued_unit
          FROM loans AS line WHERE line.material_code = materials.code AND line.status = 'issued'
          GROUP BY line.unit ORDER BY line.unit
        )) AS issued_json,` : ""}
        stock - COALESCE((SELECT SUM(quantity) FROM loans
          WHERE material_code = materials.code AND status = 'pending'), 0) AS available
      FROM materials ORDER BY code
    `).all<StoredMaterial>(),
    db.prepare(`
      SELECT ${ticketColumns()} FROM loans AS ticket
      WHERE ticket.borrower_id IN (?, ?) AND ticket.batch_key IS NULL
      ORDER BY ticket.id DESC LIMIT 100
    `).bind(guestId, accountId).all<StoredTicket>(),
    manager ? db.prepare(`
      SELECT ${ticketColumns(true)} FROM loans AS ticket
      WHERE ticket.batch_key IS NULL
        AND (ticket.status = 'pending' OR ticket.id IN (
          SELECT id FROM loans WHERE batch_key IS NULL ORDER BY id DESC LIMIT 100
        ))
      ORDER BY CASE WHEN ticket.status = 'pending' THEN 0 ELSE 1 END, ticket.id DESC
    `).all<StoredTicket>() : Promise.resolve({ results: [] }),
  ]);
  const receiptId = Number(new URL(request.url).searchParams.get("receipt"));
  if (Number.isSafeInteger(receiptId) && receiptId > 0 && !loans.results.some((loan) => loan.id === receiptId)) {
    const receipt = await db.prepare(`
      SELECT ${ticketColumns()} FROM loans AS ticket
      WHERE ticket.id = ? AND ticket.borrower_id IN (?, ?) AND ticket.batch_key IS NULL
    `).bind(receiptId, guestId, accountId).first<StoredTicket>();
    if (receipt) loans.results.push(receipt);
  }
  return reply({
    user: user ? { name: user.displayName, email: user.email } : null,
    manager,
    canSetUp: !owner && matchesManagerEmail(user, MANAGER_EMAIL),
    materials: materials.results.map(({ issued_json, ...material }) => ({
      ...material,
      ...(issued_json !== undefined ? { issued: JSON.parse(issued_json) } : {}),
    })),
    loans: loans.results.map(readTicket),
    queue: queue.results.map(readTicket),
  }, 200, cookie);
}

export async function updateInventory(request: Request, { DB: db, MANAGER_EMAIL }: InventoryEnvironment) {
  const user = getUser(request);
  if (!db) return problem("資料庫尚未連線，請稍後重試。", 503);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return problem("請重新整理頁面後再試。", 415);
  }
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error();
    body = parsed as Record<string, unknown>;
  } catch {
    return problem("表單格式有誤，請重新整理頁面。");
  }

  if (body.action === "borrow") {
    const token = guestToken(request);
    const borrowerId = token ? "guest:" + token : user?.userId;
    if (!borrowerId) return problem("請重新開啟借用頁後再送出。", 409);
    const borrower = token ? field(body.borrower, 80) : user?.displayName;
    if (!borrower) return problem("請填寫借用人姓名。");
    const requestKey = field(body.requestKey, 36);
    const items = requestedItems(body);
    if (!items || !/^[0-9a-f-]{36}$/.test(requestKey)) {
      return problem("請確認所選材料和借用數量。");
    }
    // The unsuffixed request key identifies the ticket. Other rows retain the
    // same stock reservation behavior and reference that key within this user.
    await db.prepare(`
      WITH requested AS (
        SELECT CAST(key AS INTEGER) AS position, json_extract(value, '$.code') AS code,
          json_extract(value, '$.quantity') AS quantity
        FROM json_each(?)
      ), submission (request_key, borrower_id, borrower, created_at) AS (VALUES (?, ?, ?, ?))
      INSERT INTO loans (request_key, batch_key, borrower_id, borrower, material_code, material_name, unit, quantity, created_at)
      SELECT CASE WHEN requested.position = 0 THEN submission.request_key
                  ELSE submission.request_key || ':' || requested.position END,
        CASE WHEN requested.position > 0 THEN submission.request_key END,
        submission.borrower_id, submission.borrower, materials.code,
        materials.name, materials.unit, requested.quantity, submission.created_at
      FROM requested JOIN materials ON materials.code = requested.code CROSS JOIN submission
      WHERE NOT EXISTS (
        SELECT 1 FROM requested AS wanted LEFT JOIN materials AS candidate ON wanted.code = candidate.code
        WHERE candidate.code IS NULL OR candidate.stock - COALESCE((
          SELECT SUM(quantity) FROM loans WHERE material_code = candidate.code AND status = 'pending'
        ), 0) < wanted.quantity
      ) AND NOT EXISTS (
        SELECT 1 FROM loans WHERE borrower_id = submission.borrower_id AND request_key = submission.request_key
      )
      ORDER BY requested.position
      ON CONFLICT (borrower_id, request_key) DO NOTHING
    `).bind(JSON.stringify(items), requestKey, borrowerId, borrower, new Date().toISOString()).run();
    const loan = await db.prepare(`
      SELECT ${ticketColumns()} FROM loans AS ticket
      WHERE ticket.borrower_id = ? AND ticket.request_key = ? AND ticket.batch_key IS NULL
    `).bind(borrowerId, requestKey).first<StoredTicket>();
    if (loan) return reply({ loan: readTicket(loan) });
    if (items.length === 1 && !await db.prepare("SELECT code FROM materials WHERE code = ?").bind(items[0].code).first()) {
      return problem("找不到這個材料代碼。", 404);
    }
    return problem("可借庫存不足或材料已變更，請確認各項數量後再送出。", 409);
  }

  if (!user) return problem("請登入負責人帳號。", 401);
  let manager = await db.prepare("SELECT value FROM settings WHERE key = 'manager'").first<string>("value");
  if (body.action === "setup" && !manager && matchesManagerEmail(user, MANAGER_EMAIL)) {
    await db.prepare("INSERT INTO settings (key, value) VALUES ('manager', ?) ON CONFLICT DO NOTHING").bind(user.userId).run();
    manager = await db.prepare("SELECT value FROM settings WHERE key = 'manager'").first<string>("value");
  }
  if (manager !== user.userId) return problem("此操作需要負責人權限。", 403);
  if (body.action === "setup") return reply({ ok: true });

  if (body.action === "material") {
    const code = field(body.code, 30).toUpperCase();
    const name = field(body.name, 80);
    const unit = field(body.unit, 12);
    const location = field(body.location, 80);
    const category = field(body.category, 40);
    const stock = parseQuantity(body.stock);
    if (!materialCodePattern.test(code) || !name || !unit || !location || stock === null) {
      return problem("請填寫材料代碼、品名、單位、存放位置與現有庫存。");
    }
    if (body.category !== undefined && (typeof body.category !== "string" || body.category.trim().length > 40)) {
      return problem("分類最多 40 個字。");
    }
    if (body.edit === true) {
      const expectedStock = body.expectedStock === undefined ? null : parseQuantity(body.expectedStock);
      if (body.expectedStock !== undefined && expectedStock === null) return problem("請重新開啟材料編輯畫面。");
      const result = await db.prepare(`
        UPDATE materials SET name = ?, unit = ?, location = ?, stock = ?, category = COALESCE(?, category)
        WHERE code = ?
          AND (? IS NULL OR stock = ?)
          AND ? >= COALESCE((SELECT SUM(quantity) FROM loans WHERE material_code = ? AND status = 'pending'), 0)
          AND (unit = ? OR NOT EXISTS (SELECT 1 FROM loans WHERE material_code = ? AND status = 'pending'))
      `).bind(name, unit, location, stock, body.category === undefined ? null : category,
        code, expectedStock, expectedStock, stock, code, unit, code).run();
      if (result.meta.changes === 0 && expectedStock !== null) {
        const currentStock = await db.prepare("SELECT stock FROM materials WHERE code = ?").bind(code).first<number>("stock");
        if (currentStock !== null && currentStock !== expectedStock) return problem("現有庫存剛有更新，請重新開啟編輯畫面。", 409);
      }
      if (result.meta.changes === 0) return problem("請確認材料仍存在。待取件的材料須保留原單位及足夠庫存。", 409);
    } else {
      const result = await db.prepare(`
        INSERT INTO materials (code, name, unit, location, stock, category) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (code) DO NOTHING
      `).bind(code, name, unit, location, stock, category).run();
      if (result.meta.changes === 0) return problem("這個材料代碼已存在。", 409);
    }
    return reply({ ok: true });
  }

  if (body.action === "issue" || body.action === "cancel") {
    const id = body.id;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1) return problem("借用單號格式有誤。");
    const status = body.action === "issue" ? "issued" : "cancelled";
    const pendingLines = `
      FROM loans AS ticket JOIN loans AS line ON ${sameTicket}
      WHERE ticket.id = ? AND ticket.batch_key IS NULL AND ticket.status = 'pending'
    `;
    const updateLoan = db.prepare(`
      UPDATE loans SET status = ?, resolved_at = ?
      WHERE id IN (SELECT line.id ${pendingLines})
    `).bind(status, new Date().toISOString(), id);
    if (status === "issued") {
      await db.batch([
        db.prepare(`
          WITH picked AS (
            SELECT line.material_code, SUM(line.quantity) AS quantity
            ${pendingLines} GROUP BY line.material_code
          )
          UPDATE materials SET stock = stock - (SELECT quantity FROM picked WHERE material_code = materials.code)
          WHERE code IN (SELECT material_code FROM picked)
        `).bind(id),
        updateLoan,
      ]);
    } else {
      await updateLoan.run();
    }
    const state = await db.prepare("SELECT status FROM loans WHERE id = ? AND batch_key IS NULL").bind(id).first<string>("status");
    if (!state) return problem("找不到這筆借用單。", 404);
    if (state !== status) return problem("這筆借用單已由其他操作更新，請重新整理。", 409);
    return reply({ ok: true });
  }

  return problem("無法辨識這個操作。");
}
