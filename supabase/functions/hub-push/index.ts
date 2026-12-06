import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

const admin = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  { auth: { persistSession: false, autoRefreshToken: false } });
const cors = { "Access-Control-Allow-Origin": "https://pamellacarol04-svg.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };
const reply = (body: object, status = 200) => Response.json(body, { status, headers: cors });

function validSubscription(s) {
  if (!s || typeof s.endpoint !== "string" || s.endpoint.length > 4096) return false;
  let u;
  try { u = new URL(s.endpoint); } catch { return false; }
  const trusted = ["web.push.apple.com","fcm.googleapis.com","updates.push.services.mozilla.com","notify.windows.com"];
  return u.protocol === "https:" && !u.username && !u.password && !u.port &&
    trusted.some(h => h === u.hostname || u.hostname.endsWith("." + h)) &&
    /^[A-Za-z0-9_-]{87}$/.test(s.keys?.p256dh || "") && /^[A-Za-z0-9_-]{22}$/.test(s.keys?.auth || "");
}

async function config() {
  const row = (await admin.from("hub_push_config").select("*").eq("id",1).single().throwOnError()).data;
  if (row.public_key) return row;
  const keys = webpush.generateVAPIDKeys();
  await admin.from("hub_push_config").update({public_key:keys.publicKey,private_key:keys.privateKey})
    .eq("id",1).is("public_key",null).throwOnError();
  return (await admin.from("hub_push_config").select("*").eq("id",1).single().throwOnError()).data;
}

async function dispatch(cfg) {
  const { data: jobs } = await admin.rpc("hub_claim_reminders").throwOnError();
  let failed = 0;
  for (const job of jobs) {
    try {
      await webpush.sendNotification(job.subscription, JSON.stringify({
        category:job.category, body:job.body, tag:job.event_key
      }), { TTL: 300, timeout: 5000, vapidDetails: {
        subject:"https://pamellacarol04-svg.github.io/hub/", publicKey:cfg.public_key, privateKey:cfg.private_key
      }});
      await admin.from("hub_push_deliveries").update({sent:true}).eq("device_id",job.device_id)
        .eq("event_key",job.event_key).throwOnError();
    } catch (err) {
      if ([404,410].includes(err.statusCode)) {
        await admin.from("hub_push_devices").delete().eq("id",job.device_id).throwOnError();
      } else { failed++; }
    }
  }
  return reply({failed}, failed ? 503 : 200);
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null,{headers:cors});
  if (req.method !== "POST") return reply({},405);
  try {
    const {action,subscription} = await req.json();
    if (action === "dispatch") {
      const credential = req.headers.get("x-hub-cron");
      if (!credential) return reply({},401);
      const cfg = await config();
      if (credential !== cfg.cron_token) return reply({},403);
      return await dispatch(cfg);
    }
    const bearer = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if (!bearer) return reply({},401);
    const { data:{user}, error } = await admin.auth.getUser(bearer);
    if (error || !user) return reply({},401);
    if (action === "key") return reply({publicKey:(await config()).public_key});
    if (action === "unsubscribe" && typeof subscription?.endpoint === "string") {
      await admin.from("hub_push_devices").delete().eq("user_id",user.id)
        .eq("endpoint",subscription.endpoint).throwOnError();
      return reply({enabled:false});
    }
    if (action !== "subscribe" || !validSubscription(subscription)) return reply({},400);
    const { endpoint,keys } = subscription;
    const devices = () => admin.from("hub_push_devices");
    await devices().upsert({user_id:user.id,endpoint,subscription:{endpoint,keys}},
      {onConflict:"endpoint",ignoreDuplicates:true}).throwOnError();
    const {data} = await devices().select("id").eq("endpoint",endpoint).eq("user_id",user.id).maybeSingle().throwOnError();
    return data ? reply({enabled:true}) : reply({error:"Inscrição vinculada a outra conta."},409);
  } catch {
    return reply({error:"Não foi possível processar o lembrete."},500);
  }
});
