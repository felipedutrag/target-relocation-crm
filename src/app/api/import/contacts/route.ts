import * as XLSX from "xlsx";
import { requireWorkspaceUser } from "@/lib/supabase/server";
import { parseCsvRecords } from "@/lib/parsers";
import { importPlanFingerprint, planContactImport } from "@/lib/contact-import";

const contactColumns = "id,name,primary_email,primary_phone";
const maxSize = 8 * 1024 * 1024;
const maxRows = 10000;

type Row = Record<string, unknown>;

async function readRows(file: File): Promise<Row[]> {
  if (/\.csv$/i.test(file.name)) {
    const csv = await file.text();
    const header = csv.split(/\r?\n/, 1)[0];
    return parseCsvRecords(csv, header.includes(";") && !header.includes(",") ? ";" : ",");
  }
  if (/\.(xlsx|xls)$/i.test(file.name)) {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", sheetRows: maxRows + 2 });
    const sheet = workbook.SheetNames.find(name => /^(pessoas|persons|people|contatos|contacts)$/i.test(name.trim()))
      ?? (workbook.SheetNames.length === 1 ? workbook.SheetNames[0] : null);
    if (!sheet) throw new Error("Use a aba Pessoas ou Contatos no XLSX.");
    return XLSX.utils.sheet_to_json<Row>(workbook.Sheets[sheet], { raw: false });
  }
  if (/\.json$/i.test(file.name)) {
    const json = await file.text().then(text => JSON.parse(text.replace(/^\uFEFF/, "")));
    const rows = Array.isArray(json) ? json : json?.persons ?? json?.people ?? json?.contacts ?? json?.data;
    if (Array.isArray(rows) && rows.every(row => row && typeof row === "object" && !Array.isArray(row))) return rows;
  }
  throw new Error("Escolha uma exportação de pessoas em CSV, XLSX ou JSON.");
}

export async function POST(request: Request) {
  const auth = await requireWorkspaceUser();
  if (auth.errorResponse) return auth.errorResponse;
  if (!["admin", "ops"].includes(auth.member.role) || request.headers.get("x-target-action") !== "import-contacts") {
    return Response.json({ error: "A importação de contatos exige perfil Admin ou Ops." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || 0) > maxSize + 32768) {
    return Response.json({ error: "O arquivo deve ter até 8 MB." }, { status: 413 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const action = form?.get("action");
  if (!(file instanceof File) || !file.size || file.size > maxSize || !["preview", "apply"].includes(String(action))) {
    return Response.json({ error: "Selecione um arquivo de até 8 MB." }, { status: 400 });
  }
  let rows: Row[];
  try {
    rows = await readRows(file);
  } catch (error) {
    return Response.json({ error: error instanceof SyntaxError ? "JSON inválido." : "Não foi possível ler a exportação de contatos." }, { status: 400 });
  }
  if (!rows.length || rows.length > maxRows) {
    return Response.json({ error: "O arquivo deve conter entre 1 e 10.000 contatos." }, { status: 400 });
  }

  const { supabase } = auth;
  const contacts: Parameters<typeof planContactImport>[1] = [];
  for (let offset = 0;; offset += 500) {
    const { data, error } = await supabase.from("persons").select(contactColumns).order("id").range(offset, offset + 499);
    if (error) return Response.json({ error: "Não foi possível consultar os contatos atuais." }, { status: 503 });
    contacts.push(...(data ?? []));
    if (!data || data.length < 500) break;
  }

  const plan = planContactImport(rows, contacts);
  const fingerprint = importPlanFingerprint(plan);
  const summary = {
    newContacts: plan.inserts.length, merged: plan.updates.length,
    unchanged: plan.unchanged, conflicts: plan.conflicts.length,
  };
  if (action === "preview") {
    return Response.json({ fingerprint, summary, review: plan.conflicts.slice(0, 30) },
      { headers: { "Cache-Control": "private, no-store" } });
  }
  if (form?.get("fingerprint") !== fingerprint) {
    return Response.json({ error: "A prévia mudou desde a análise. Gere outra prévia antes de importar." }, { status: 409 });
  }

  const now = new Date().toISOString();
  let created = 0;
  let merged = 0;
  let skipped = 0;
  for (let offset = 0; offset < plan.inserts.length; offset += 100) {
    const batch = plan.inserts.slice(offset, offset + 100);
    const { data, error } = await supabase.from("persons")
      .upsert(batch.map(row => ({
        ...row, add_time: now, update_time: now,
        owner_name: auth.member.crm_owner_name ?? auth.member.full_name,
      })), { onConflict: "id", ignoreDuplicates: true })
      .select("id");
    if (error) console.error("Contact import insert failed", error.code);
    created += data?.length ?? 0;
    skipped += batch.length - (data?.length ?? 0);
  }
  for (let offset = 0; offset < plan.updates.length; offset += 10) {
    const results = await Promise.all(plan.updates.slice(offset, offset + 10).map(async ({ id, changes }) => {
      const values = Object.fromEntries(changes.map(({ field, to }) => [field, to]));
      let query = supabase.from("persons").update({ ...values, update_time: now }).eq("id", id);
      for (const { field, from } of changes) query = from === null ? query.is(field, null) : query.eq(field, from);
      const { data, error } = await query.select("id").maybeSingle();
      if (error) console.error("Contact import update failed", error.code);
      return Boolean(data && !error);
    }));
    merged += results.filter(Boolean).length;
    skipped += results.filter(result => !result).length;
  }
  return Response.json({ summary, created, merged, skipped });
}
