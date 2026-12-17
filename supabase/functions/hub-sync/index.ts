// Edge Function dedicada ao sincronizador HUB <-> Minhas Tasks (FASE 1).
//
// Acesso: NAO usa a sessao da usuaria. Autentica por segredo compartilhado
// (header x-hub-sync-secret == env HUB_SYNC_SECRET) e usa o service_role
// apenas para ler/escrever hub_items do usuario indicado por
// HUB_SYNC_USER_EMAIL (padrao: pamellacarol04@gmail.com).
//
// Escopo minimo, por desenho:
//   - Somente kinds "task" e "block" (tarefas e compromissos do Planner).
//   - Todas as queries sao filtradas por user_id resolvido via Admin API.
//   - Delete somente via op explicita do apply, apos confirmacao da usuaria
//     na fila de exclusoes do sincronizador (kind + hub_id + user_id).
//   - Sem HUB_SYNC_SECRET configurado, tudo falha fechado (500).
//   - Campos de escrita passam por whitelist (ROW_FIELDS).
//
// Acoes (POST JSON):
//   { "action": "ping" }                       -> { ok, user_id, email }
//   { "action": "export", "kinds": [...] }     -> { exported_at, count, items }
//   { "action": "apply", "ops": [...] }        -> { results: [...] }
//     op create: { op, kind: "task"|"block", row }
//     op update: { op, kind, hub_id, row }
//     op delete: { op, kind, hub_id }
//
// Deploy (feito fora daqui, pelo agente principal / Pâmella):
//   supabase link --project-ref oqdamiwsojxzijskehnn
//   supabase functions deploy hub-sync
//   supabase secrets set HUB_SYNC_SECRET=<segredo> HUB_SYNC_USER_EMAIL=pamellacarol04@gmail.com
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const syncSecret = Deno.env.get("HUB_SYNC_SECRET") || "";
const syncUserEmail =
  Deno.env.get("HUB_SYNC_USER_EMAIL") || "pamellacarol04@gmail.com";
const siteOrigin = "https://pamellacarol04-svg.github.io";

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false },
});

const EXPORT_COLS =
  "id,kind,title,body,day,at,at2,amount,num,status,cat,url,position,parent_id,data,created_at,updated_at";
const ROW_FIELDS = [
  "title",
  "body",
  "day",
  "at",
  "at2",
  "amount",
  "num",
  "status",
  "cat",
  "url",
  "position",
  "parent_id",
  "data",
] as const;
const ALLOWED_KINDS = ["task", "block"] as const;
type Kind = (typeof ALLOWED_KINDS)[number];

const corsHeaders = {
  "Access-Control-Allow-Origin": siteOrigin,
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-hub-sync-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  Vary: "Origin",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const originAllowed = (origin: string | null) =>
  !origin || origin === siteOrigin;

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function requireSecret(request: Request): void {
  if (!syncSecret) {
    throw new Error(
      "HUB_SYNC_SECRET nao configurado no Supabase; sincronizador desativado.",
    );
  }
  const provided = request.headers.get("x-hub-sync-secret") || "";
  if (!timingSafeEqual(provided, syncSecret)) {
    throw Object.assign(new Error("Segredo do sincronizador invalido."), {
      status: 401,
    });
  }
}

async function resolveUserId(): Promise<string> {
  // getUserByEmail nao existe na versao do supabase-js resolvida pelo
  // runtime da Edge Function; listar usuarios e filtrar pelo e-mail.
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 100,
    });
    if (error) throw error;
    const found = (data.users || []).find((u) => u.email === syncUserEmail);
    if (found) return found.id;
    if ((data.users || []).length < 100) break;
  }
  throw new Error(
    `Usuario do sincronizador nao encontrado (${syncUserEmail}).`,
  );
}

function cleanRow(
  kind: Kind,
  raw: Record<string, unknown>,
): Record<string, unknown> {
  const row: Record<string, unknown> = { kind };
  for (const field of ROW_FIELDS) {
    if (field in raw) row[field] = raw[field];
  }
  if (typeof row.data !== "object" || row.data === null) row.data = {};
  return row;
}

async function doExport(
  userId: string,
  kinds: string[],
): Promise<Record<string, unknown>> {
  const wanted = kinds.filter((k): k is Kind =>
    (ALLOWED_KINDS as readonly string[]).includes(k),
  );
  const { data, error } = await admin
    .from("hub_items")
    .select(EXPORT_COLS)
    .eq("user_id", userId)
    .in("kind", wanted.length ? wanted : [...ALLOWED_KINDS])
    .order("created_at", { ascending: true });
  if (error) throw error;
  const live = (data || []).filter(
    (item: { data?: Record<string, unknown> | null }) =>
      !(item.data || {}).archived,
  );
  return {
    exported_at: new Date().toISOString(),
    count: live.length,
    items: live,
  };
}

async function doApply(
  userId: string,
  ops: unknown,
): Promise<Record<string, unknown>> {
  if (!Array.isArray(ops) || ops.length === 0 || ops.length > 100) {
    throw new Error("apply exige uma lista de 1 a 100 operacoes.");
  }
  const results: Record<string, unknown>[] = [];
  for (const raw of ops) {
    const op = raw as Record<string, unknown>;
    const kind = op.kind as string;
    if (
      (op.op !== "create" && op.op !== "update" && op.op !== "delete") ||
      !(ALLOWED_KINDS as readonly string[]).includes(kind) ||
      (op.op !== "delete" &&
        (typeof op.row !== "object" || op.row === null))
    ) {
      throw new Error(
        "Operacao invalida no apply (so create/update/delete de task/block).",
      );
    }
    if (op.op === "delete") {
      if (typeof op.hub_id !== "string" || !op.hub_id) {
        throw new Error("delete exige hub_id.");
      }
      const { data, error } = await admin
        .from("hub_items")
        .delete()
        .eq("id", op.hub_id)
        .eq("user_id", userId)
        .eq("kind", kind)
        .select("id,title")
        .single();
      if (error) throw error;
      results.push({
        op: "delete",
        kind,
        hub_id: data.id,
        title: data.title,
      });
      continue;
    }
    const row = cleanRow(kind as Kind, op.row as Record<string, unknown>);
    if (op.op === "create") {
      const { data, error } = await admin
        .from("hub_items")
        .insert({ ...row, user_id: userId })
        .select("id")
        .single();
      if (error) throw error;
      results.push({ op: "create", kind, hub_id: data.id, title: row.title });
    } else {
      if (typeof op.hub_id !== "string" || !op.hub_id) {
        throw new Error("update exige hub_id.");
      }
      const { data, error } = await admin
        .from("hub_items")
        .update(row)
        .eq("id", op.hub_id)
        .eq("user_id", userId)
        .select("id")
        .single();
      if (error) throw error;
      results.push({
        op: "update",
        kind,
        hub_id: data.id,
        title: row.title,
      });
    }
  }
  return { results };
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (!originAllowed(origin)) {
    return json({ error: "Origem nao autorizada." }, 403);
  }
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ error: "Metodo nao permitido." }, 405);
  }
  try {
    requireSecret(request);
    const userId = await resolveUserId();
    const body = await request.json().catch(() => ({}));
    const action = body.action as string;
    if (action === "ping") {
      return json({ ok: true, user_id: userId, email: syncUserEmail });
    }
    if (action === "export") {
      const kinds = Array.isArray(body.kinds) ? body.kinds : ["task", "block"];
      return json(await doExport(userId, kinds));
    }
    if (action === "apply") {
      return json(await doApply(userId, body.ops));
    }
    return json({ error: "Acao invalida." }, 400);
  } catch (error) {
    const status =
      (error as { status?: number }).status ||
      (error instanceof Error && error.message.includes("invalido") ? 401 : 400);
    console.error(error instanceof Error ? error.message : error);
    return json(
      { error: error instanceof Error ? error.message : "Erro inesperado." },
      status,
    );
  }
});
