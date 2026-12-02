"use client";

import { useState } from "react";
import { useCrmFetch } from "@/lib/crm-cache";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Plan = {
  fingerprint: string;
  summary: { newContacts: number; merged: number; unchanged: number; conflicts: number };
  review: Array<{ row: number; reason: string }>;
};

export function ContactBackupImport({ onImported }: { onImported: () => void }) {
  const crmFetch = useCrmFetch();
  const [file, setFile] = useState<File | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState<"preview" | "apply" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function run(action: "preview" | "apply") {
    if (!file || busy || (action === "apply" && !plan)) return;
    setBusy(action);
    setError("");
    setMessage("");
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("action", action);
      if (action === "apply" && plan) body.set("fingerprint", plan.fingerprint);
      const response = await crmFetch("/api/import/contacts", {
        method: "POST", headers: { "X-Target-Action": "import-contacts" }, body,
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) setPlan(null);
        throw new Error(result.error);
      }
      if (action === "preview") {
        setPlan(result);
      } else {
        setPlan(null);
        setMessage(result.created + " contato(s) novo(s), " + result.merged + " complementado(s) e " +
          (result.skipped + result.summary.conflicts) + " encaminhado(s) para revisão.");
        onImported();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível processar o arquivo.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Importar contatos do backup</CardTitle>
        <CardDescription>Envie a exportação de Pessoas do Pipedrive em CSV, XLSX ou JSON. O CRM preserva os cadastros e preenche e-mails e telefones que estiverem vazios.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="contact-backup">Arquivo de contatos</Label>
            <Input id="contact-backup" type="file" accept=".csv,.xlsx,.xls,.json" disabled={!!busy} onChange={event => {
              setFile(event.target.files?.[0] ?? null);
              setPlan(null);
              setMessage("");
              setError("");
            }} />
          </div>
          <Button type="button" variant="outline" disabled={!file || !!busy} onClick={() => void run("preview")}>
            {busy === "preview" ? "Analisando…" : "Gerar prévia"}
          </Button>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {message && <p role="status" className="text-sm">{message}</p>}
        {plan && (
          <div className="space-y-3 rounded-lg border p-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><strong>{plan.summary.newContacts}</strong> novos</div>
              <div><strong>{plan.summary.merged}</strong> a complementar</div>
              <div><strong>{plan.summary.unchanged}</strong> sem alterações</div>
              <div><strong>{plan.summary.conflicts}</strong> para revisar</div>
            </div>
            {plan.review.length > 0 && (
              <details className="text-sm">
                <summary className="cursor-pointer">Ver conflitos e dados incompletos</summary>
                <ul className="mt-2 max-h-40 space-y-1 overflow-auto text-muted-foreground">
                  {plan.review.map(item => <li key={item.row}>Registro {item.row} · {item.reason}</li>)}
                </ul>
                {plan.summary.conflicts > plan.review.length && <p className="mt-2 text-muted-foreground">Mostrando os primeiros 30 registros para revisão.</p>}
              </details>
            )}
            <Button type="button" disabled={!!busy || !(plan.summary.newContacts + plan.summary.merged)} onClick={() => void run("apply")}>
              {busy === "apply" ? "Importando…" : "Confirmar importação"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
