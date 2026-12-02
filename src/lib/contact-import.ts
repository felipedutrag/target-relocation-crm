import { createHash } from "node:crypto";

type Contact = { id: number; name: string; primary_email: string | null; primary_phone: string | null };
const fields = ["primary_email", "primary_phone"] as const;
type ContactField = typeof fields[number];
type Change = { field: ContactField; from: string | null; to: string };
export type ContactPlan = {
  inserts: Contact[];
  updates: Array<{ id: number; changes: Change[] }>;
  unchanged: number;
  conflicts: Array<{ row: number; reason: string }>;
};

function normalizeEmail(value: unknown) {
  const email = String(value ?? "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

function normalizePhone(value: unknown) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return "55" + digits;
  return digits.length >= 12 && digits.length <= 15 ? digits : "";
}

function normalizeKey(key: string) {
  return key.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]/g, "");
}

function lookup(row: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const item = row[key];
    if (Array.isArray(item)) {
      const entries = item.filter(entry => entry && typeof entry === "object" && typeof entry.value === "string");
      const primary = entries.find(entry => entry.primary === true) ?? entries[0];
      if (primary?.value.trim()) return primary.value.trim() as string;
    }
    if ((typeof item === "string" || typeof item === "number") && String(item).trim()) return String(item).trim();
  }
  return "";
}

function keysFor(person: Contact) {
  const email = normalizeEmail(person.primary_email);
  const phone = normalizePhone(person.primary_phone);
  return ["id:" + person.id, ...(email ? ["email:" + email] : []), ...(phone ? ["phone:" + phone] : [])];
}

export function planContactImport(rows: Record<string, unknown>[], contacts: Contact[]): ContactPlan {
  const originals = new Map(contacts.map(contact => [contact.id, { ...contact }]));
  const byId = new Map(contacts.map(contact => [contact.id, { ...contact }]));
  const index = new Map<string, Set<number>>();
  function indexContact(person: Contact) {
    for (const key of keysFor(person)) {
      const ids = index.get(key) ?? new Set<number>();
      ids.add(person.id);
      index.set(key, ids);
    }
  }
  for (const contact of byId.values()) indexContact(contact);

  const plan: ContactPlan = { inserts: [], updates: [], unchanged: 0, conflicts: [] };
  for (const [offset, source] of rows.entries()) {
    const row = Object.fromEntries(Object.entries(source).map(([key, value]) => [normalizeKey(key), value]));
    const idText = lookup(row, ["personid", "pessoaid", "contatoid", "id"]);
    const sourceId = Number(idText);
    const validId = Number.isSafeInteger(sourceId) && sourceId > 0 ? sourceId : null;
    const name = lookup(row, ["personname", "pessoanome", "contatonome", "nome", "name"]);
    const email = normalizeEmail(lookup(row, ["primaryemail", "pessoaemail", "pessoaemailtrabalho", "contatoemail", "email", "emailtrabalho", "emails"]));
    const phone = normalizePhone(lookup(row, ["primaryphone", "pessoatelefone", "pessoatelefonetrabalho", "pessoatelefonemovel", "contatotelefone", "telefone", "celular", "phone", "phones"]));
    const reason = (message: string) => plan.conflicts.push({ row: offset + 1, reason: message });
    if (!name || name.length > 300 || (!validId && !email && !phone) || email.length > 320) {
      reason("Informe nome e pelo menos um ID de pessoa, e-mail ou telefone válido.");
      continue;
    }
    // Deterministic ID makes retrying the same input safe without a new sequence.
    const hash = createHash("sha256").update("contact-import:" + (email || phone)).digest("hex");
    const id = validId ?? -Number.parseInt(hash.slice(0, 13), 16);
    const incoming = { id, name, primary_email: email || null, primary_phone: phone ? "+" + phone : null };
    const matches = new Set(keysFor(incoming).flatMap(key => [...(index.get(key) ?? [])]));
    if (matches.size > 1) {
      reason("ID, e-mail ou telefone apontam para contatos diferentes.");
      continue;
    }
    const foundId = matches.values().next().value;
    const target = foundId === undefined ? undefined : byId.get(foundId);
    if (!target) {
      byId.set(id, incoming);
      indexContact(incoming);
      continue;
    }
    const identityMatches = (email && normalizeEmail(target.primary_email) === email) ||
      (phone && normalizePhone(target.primary_phone) === phone);
    if (!identityMatches && normalizeKey(target.name) !== normalizeKey(name)) {
      reason("O ID já existe com outro nome e sem e-mail ou telefone correspondente.");
      continue;
    }
    const disagree = (target.primary_email && email && normalizeEmail(target.primary_email) !== email) ||
      (target.primary_phone && phone && normalizePhone(target.primary_phone) !== phone);
    if (disagree) {
      reason("O e-mail ou telefone informado diverge do cadastro atual.");
      continue;
    }
    let changed = false;
    for (const field of fields) {
      const value = incoming[field];
      if (!target[field]?.trim() && value) {
        target[field] = value;
        changed = true;
      }
    }
    if (!changed) plan.unchanged++;
    indexContact(target);
  }

  for (const [id, contact] of byId) {
    const original = originals.get(id);
    if (!original) {
      plan.inserts.push(contact);
      continue;
    }
    const changes = fields.flatMap(field => {
      const to = contact[field];
      return to && original[field] !== to ? [{ field, from: original[field], to }] : [];
    });
    if (changes.length) plan.updates.push({ id, changes });
  }
  return plan;
}

export function importPlanFingerprint(plan: ContactPlan) {
  return createHash("sha256").update(JSON.stringify(plan)).digest("hex");
}
