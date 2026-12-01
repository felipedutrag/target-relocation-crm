import { requireWorkspaceUser } from "@/lib/supabase/server";

export async function PATCH(request: Request) {
  const auth = await requireWorkspaceUser();
  if (auth.errorResponse) return auth.errorResponse;
  if (!["admin", "ops"].includes(auth.member.role) || request.headers.get("x-target-action") !== "edit-stage") {
    return Response.json({ error: "A edição de etapas exige perfil Admin ou Ops." }, { status: 403 });
  }
  const { id, pipelineId, name, probability } = await request.json().catch(() => null) ?? {};
  if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(pipelineId) || pipelineId < 1 ||
      typeof name !== "string" || !name.trim() || name.trim().length > 100 ||
      !Number.isInteger(probability) || probability < 0 || probability > 100) {
    return Response.json({ error: "Informe um nome e uma probabilidade de 0 a 100%." }, { status: 400 });
  }

  const { data, error } = await auth.supabase.from("stages")
    .update({ name: name.trim(), deal_probability: probability })
    .eq("id", id)
    .eq("pipeline_id", pipelineId)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    console.error("Could not update pipeline stage", error?.code);
    return Response.json({ error: "Não foi possível salvar esta etapa." }, { status: 409 });
  }
  return new Response(null, { status: 204 });
}
