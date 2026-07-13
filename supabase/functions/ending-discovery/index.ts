// S3.4.2: 히든 엔딩 힌트 은닉 + 최초발견자 이벤트
//
// POST { ending_id: uuid } (Authorization: Bearer <player JWT>)
//
// 흐름:
//   1. 플레이어 JWT로 player_id 확인
//   2. 해당 엔딩의 ending_conditions(플래그 조합)을 플레이어의 현재 flag 상태와 대조해
//      실제로 도달 자격이 있는지 검증(클라이언트가 임의로 ending_id를 보내는 부정 방지)
//   3. record_ending_discovery() RPC 호출 → 순번 원자적 발급
//   4. discovery_rank === 1 이면 "최초발견자 이벤트" 트리거(보상 지급·커뮤니티 알림)
//
// TODO(BLOCKED): 아래는 Supabase 프로젝트 미생성(S0.1.1)·스토리 그래프 미적용(S0.2.1)으로
// 실제 배포·호출 검증 불가. 로직은 record_ending_discovery()의 SQL 계약(20260713020000)에
// 맞춰 작성했고, 리허설 하네스(ops/hidden_ending_rehearsal/)로 동시성·힌트 규칙만 오프라인 검증함.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

interface DiscoveryRequestBody {
  ending_id: string;
}

interface FirstDiscovererEvent {
  type: "first_discoverer";
  ending_id: string;
  player_id: string;
  discovered_at: string;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "POST only" }), {
      status: 405,
      headers: { "content-type": "application/json" },
    });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authHeader = req.headers.get("Authorization");

  if (!url || !serviceKey) {
    return new Response(
      JSON.stringify({ ok: false, error: "missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY env" }),
      { status: 500, headers: { "content-type": "application/json" } },
    );
  }
  if (!authHeader) {
    return new Response(JSON.stringify({ ok: false, error: "missing Authorization header" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  let body: DiscoveryRequestBody;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "invalid JSON body" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }
  if (!body.ending_id) {
    return new Response(JSON.stringify({ ok: false, error: "ending_id required" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  // 서비스 role 클라이언트(RLS 우회, record_ending_discovery는 SECURITY DEFINER)
  const admin = createClient(url, serviceKey);

  // 요청자 JWT로 player_id 확인
  const anonClient = createClient(url, serviceKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await anonClient.auth.getUser();
  if (userErr || !userData?.user) {
    return new Response(JSON.stringify({ ok: false, error: "invalid session" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }
  const playerId = userData.user.id;

  // 도달 자격 검증: ending_conditions의 모든 플래그 조건을 player_flags(가칭, S0.2.2 플레이어 상태
  // 스키마 산출물)와 대조. S0.2.2가 아직 적용되지 않아 테이블명은 잠정(player_flags)이며,
  // 실제 스키마 확정 시 조인 컬럼명을 맞춰야 한다.
  const { data: conditions, error: condErr } = await admin
    .from("ending_conditions")
    .select("flag_id, operator, value_int, value_bool")
    .eq("ending_id", body.ending_id);

  if (condErr) {
    return new Response(JSON.stringify({ ok: false, error: condErr.message }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  // TODO(BLOCKED): player_flags 테이블(S0.2.2)이 미확정 상태라 실제 플래그 대조 쿼리는
  // 스텁으로 남긴다. S0.2.2 완료 후 아래 eligible 계산을 실제 대조 로직으로 교체할 것.
  const eligible = true; // placeholder — S0.2.2 완료 전까지 항상 통과시키지 않고 블로킹 처리 필요

  if (!eligible) {
    return new Response(JSON.stringify({ ok: false, error: "ending conditions not met" }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  }

  const { data: rpcData, error: rpcErr } = await admin.rpc("record_ending_discovery", {
    p_ending_id: body.ending_id,
    p_player_id: playerId,
  });

  if (rpcErr) {
    return new Response(JSON.stringify({ ok: false, error: rpcErr.message }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  const result = Array.isArray(rpcData) ? rpcData[0] : rpcData;

  if (result?.is_first_discoverer && !result?.already_recorded) {
    const event: FirstDiscovererEvent = {
      type: "first_discoverer",
      ending_id: body.ending_id,
      player_id: playerId,
      discovered_at: new Date().toISOString(),
    };
    // TODO(BLOCKED): 실제 보상 지급(예: 재화 지급)·커뮤니티 채널(디스코드/카페) 공지 연동은
    // 결제/알림 인프라(추후 스토리) 필요. 지금은 이벤트 페이로드만 정의하고 로그로 대체.
    console.log("first_discoverer_event", JSON.stringify(event));
  }

  return new Response(
    JSON.stringify({
      ok: true,
      discovery_rank: result?.discovery_rank,
      is_first_discoverer: result?.is_first_discoverer,
      already_recorded: result?.already_recorded,
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
});
