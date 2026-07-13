// S0.1.1: 환경 연결 확인용 Edge Function
// 배포 후 GET https://<project>.functions.supabase.co/health 로 호출하면
// 해당 환경(dev/staging/prod)이 살아있고 DB에 연결 가능한지 확인한다.
// TODO(BLOCKED): 실제 배포는 Supabase 프로젝트(dev/staging/prod)가 생성된 뒤
// `supabase functions deploy health --project-ref <ref>` 로 진행. 프로젝트 미생성으로 로컬 작성만 완료.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (_req: Request) => {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!url || !serviceKey) {
    return new Response(
      JSON.stringify({ ok: false, error: "missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY env" }),
      { status: 500, headers: { "content-type": "application/json" } },
    );
  }

  const supabase = createClient(url, serviceKey);
  const { data, error } = await supabase.from("health_check").select("*").limit(1).maybeSingle();

  if (error) {
    return new Response(JSON.stringify({ ok: false, error: error.message }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ ok: true, env: url, health: data }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
});
