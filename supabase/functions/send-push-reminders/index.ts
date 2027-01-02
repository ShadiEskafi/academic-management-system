import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

interface PushSubRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

async function sendToSubscriptions(
  supabaseAdmin: ReturnType<typeof createClient>,
  subs: PushSubRow[],
  payload: { title: string; body: string; url: string; tag?: string }
) {
  let sent = 0;
  let failed = 0;
  const expiredIds: string[] = [];

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify(payload),
        { TTL: 3600 }
      );
      sent += 1;
    } catch (err) {
      failed += 1;
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        expiredIds.push(sub.id);
      }
    }
  }

  if (expiredIds.length > 0) {
    await supabaseAdmin.from("push_subscriptions").delete().in("id", expiredIds);
  }

  return { sent, failed, pruned: expiredIds.length };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }

  const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
  const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
  const vapidSubject = Deno.env.get("VAPID_SUBJECT") ?? "mailto:support@mih-war.tech";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const cronSecret = Deno.env.get("PUSH_CRON_SECRET") ?? "";

  if (!vapidPublic || !vapidPrivate) {
    return jsonResponse({
      ok: false,
      configured: false,
      message: "مفاتيح VAPID غير مهيأة بعد على الخادم.",
    });
  }

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ ok: false, configured: false, error: "Missing Supabase server env." }, 500);
  }

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

  let body: { mode?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const mode = body.mode === "dispatch" ? "dispatch" : "test";

  // ---------------------------------------------------------------------------
  // Mode 1: Authenticated user test notification
  // ---------------------------------------------------------------------------
  if (mode === "test") {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return jsonResponse({ ok: false, configured: true, error: "غير مصرح: مفقود رمز الجلسة." }, 401);
    }

    const { data: userRes, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userRes?.user) {
      return jsonResponse({ ok: false, configured: true, error: "جلسة غير صالحة." }, 401);
    }

    const { data: subs, error: subErr } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth")
      .eq("user_id", userRes.user.id);

    if (subErr) {
      return jsonResponse({ ok: false, configured: true, error: subErr.message }, 500);
    }

    if (!subs || subs.length === 0) {
      return jsonResponse({
        ok: false,
        configured: true,
        sent: 0,
        failed: 0,
        message: "لا يوجد اشتراك إشعارات مفعّل لهذا الجهاز بعد.",
      });
    }

    const result = await sendToSubscriptions(supabaseAdmin, subs as PushSubRow[], {
      title: "إشعار تجريبي من مِحْوَر",
      body: "تم ربط إشعارات جهازك بنجاح وستصلك تذكيرات الامتحانات والجلسات تلقائياً.",
      url: "/dashboard",
      tag: "mihwar-test-push",
    });

    return jsonResponse({ ok: result.sent > 0, configured: true, ...result });
  }

  // ---------------------------------------------------------------------------
  // Mode 2: Scheduled Cron Dispatch
  // ---------------------------------------------------------------------------
  const providedSecret = req.headers.get("x-cron-secret") ?? "";
  if (!cronSecret || providedSecret !== cronSecret) {
    return jsonResponse({ ok: false, error: "Unauthorized cron trigger" }, 401);
  }

  const { data: allSubs, error: allSubsErr } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth");

  if (allSubsErr || !allSubs || allSubs.length === 0) {
    return jsonResponse({ ok: true, configured: true, users: 0, sent: 0, failed: 0 });
  }

  const subsByUser = new Map<string, PushSubRow[]>();
  for (const row of allSubs as PushSubRow[]) {
    const arr = subsByUser.get(row.user_id) ?? [];
    arr.push(row);
    subsByUser.set(row.user_id, arr);
  }

  const userIds = Array.from(subsByUser.keys());
  const now = new Date();
  const todayYmd = now.toISOString().slice(0, 10);
  const tomorrowDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowYmd = tomorrowDate.toISOString().slice(0, 10);
  const in30MinIso = new Date(now.getTime() + 30 * 60 * 1000).toISOString();

  const [profilesRes, examsRes, assignsRes, sessionsRes] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id, notify_exams, notify_assignments, notify_sessions")
      .in("id", userIds),
    supabaseAdmin
      .from("exams")
      .select("id, user_id, course_id, title, exam_date, courses(title, semester_id)")
      .in("user_id", userIds)
      .gte("exam_date", todayYmd)
      .lte("exam_date", tomorrowYmd),
    supabaseAdmin
      .from("assignments")
      .select("id, user_id, course_id, title, due_date, status, courses(title, semester_id)")
      .in("user_id", userIds)
      .neq("status", "completed")
      .gte("due_date", todayYmd)
      .lte("due_date", tomorrowYmd),
    supabaseAdmin
      .from("study_sessions")
      .select("id, user_id, course_id, scheduled_start, courses(title)")
      .in("user_id", userIds)
      .eq("status", "planned")
      .gte("scheduled_start", now.toISOString())
      .lte("scheduled_start", in30MinIso),
  ]);

  const prefsMap = new Map(
    (profilesRes.data ?? []).map((p: { id: string; notify_exams: boolean; notify_assignments: boolean; notify_sessions: boolean }) => [p.id, p])
  );

  const candidates: Array<{
    user_id: string;
    kind: string;
    title: string;
    body: string;
    action_url: string;
    dedupe_key: string;
  }> = [];

  for (const e of examsRes.data ?? []) {
    const prefs = prefsMap.get(e.user_id);
    if (prefs && prefs.notify_exams === false) continue;
    const course = e.courses as { title?: string; semester_id?: string } | null;
    candidates.push({
      user_id: e.user_id,
      kind: "exam_soon",
      title: `اختبار قادم: ${e.title}`,
      body: `مساق ${course?.title ?? "مساق دراسي"} — الموعد: ${e.exam_date}`,
      action_url: course?.semester_id ? `/semesters/${course.semester_id}/courses/${e.course_id}` : "/dashboard",
      dedupe_key: `push:exam:${e.id}:${e.exam_date}`,
    });
  }

  for (const a of assignsRes.data ?? []) {
    const prefs = prefsMap.get(a.user_id);
    if (prefs && prefs.notify_assignments === false) continue;
    const course = a.courses as { title?: string; semester_id?: string } | null;
    candidates.push({
      user_id: a.user_id,
      kind: "assignment_due",
      title: `تسليم قريب: ${a.title}`,
      body: `مساق ${course?.title ?? "مساق دراسي"} — آخر موعد: ${a.due_date}`,
      action_url: course?.semester_id ? `/semesters/${course.semester_id}/courses/${a.course_id}` : "/dashboard",
      dedupe_key: `push:assign:${a.id}:${a.due_date}`,
    });
  }

  for (const s of sessionsRes.data ?? []) {
    const prefs = prefsMap.get(s.user_id);
    if (prefs && prefs.notify_sessions === false) continue;
    const course = s.courses as { title?: string } | null;
    candidates.push({
      user_id: s.user_id,
      kind: "session_reminder",
      title: `موعد جلسة مذاكرة: ${course?.title ?? "مساق دراسي"}`,
      body: "تبدأ جلستك المجدولة خلال أقل من 30 دقيقة. استعد للانطلاق!",
      action_url: "/planner",
      dedupe_key: `push:session:${s.id}`,
    });
  }

  let totalSent = 0;
  let totalFailed = 0;

  if (candidates.length > 0) {
    const { data: inserted } = await supabaseAdmin
      .from("notifications")
      .upsert(candidates, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true })
      .select("user_id, title, body, action_url, dedupe_key");

    for (const row of inserted ?? []) {
      const userSubs = subsByUser.get(row.user_id) ?? [];
      if (userSubs.length === 0) continue;
      const res = await sendToSubscriptions(supabaseAdmin, userSubs, {
        title: row.title,
        body: row.body,
        url: row.action_url || "/dashboard",
        tag: row.dedupe_key,
      });
      totalSent += res.sent;
      totalFailed += res.failed;
    }
  }

  return jsonResponse({
    ok: true,
    configured: true,
    users: userIds.length,
    candidates: candidates.length,
    sent: totalSent,
    failed: totalFailed,
  });
});
