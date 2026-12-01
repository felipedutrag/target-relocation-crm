import { requireWorkspaceUser } from "@/lib/supabase/server";
import { isWhatsAppAgent } from "@/lib/whatsapp-agents";

export async function POST(request: Request) {
  const auth = await requireWorkspaceUser();
  if (auth.errorResponse) return auth.errorResponse;
  if (!["admin", "ops"].includes(auth.member.role) || request.headers.get("x-target-action") !== "send-whatsapp") {
    return Response.json({ error: "Você não tem permissão para enviar mensagens." }, { status: 403 });
  }
  const { agent, conversation, text } = await request.json().catch(() => null) ?? {};
  if (typeof agent !== "string" || !isWhatsAppAgent(agent) ||
      typeof conversation !== "string" || !/^\d{1,32}@(s\.whatsapp\.net|lid)$/.test(conversation) ||
      typeof text !== "string" || !text.trim() || text.length > 4000) {
    return Response.json({ error: "Informe uma mensagem válida." }, { status: 400 });
  }

  const syncUrl = process.env.ANDERLEY_PROMPT_SYNC_URL;
  const secret = process.env.ANDERLEY_PROMPT_SYNC_SECRET;
  if (!syncUrl || !secret) return Response.json({ error: "Envio indisponível." }, { status: 503 });
  try {
    const url = new URL("/internal/messages", syncUrl);
    url.searchParams.set("agent", agent);
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: secret, "Content-Type": "application/json" },
      body: JSON.stringify({ conversation, text: text.trim() }),
      signal: AbortSignal.timeout(40000),
    });
    if (response.ok) return new Response(null, { status: 204 });
    if (response.status === 409) {
      return Response.json({ error: "Conecte o WhatsApp deste canal para enviar." }, { status: 409 });
    }
    if (response.status === 404) {
      return Response.json({ error: "Esta conversa não está mais disponível." }, { status: 404 });
    }
  } catch {
    // An interrupted response can occur after the WhatsApp accepted the message.
  }
  return Response.json({ error: "Não foi possível confirmar o envio. Confira o histórico antes de tentar novamente." }, { status: 502 });
}
