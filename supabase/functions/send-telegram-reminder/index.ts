// @ts-nocheck
// Supabase Edge Function: send-telegram-reminder
// Deploy:
//   supabase secrets set TELEGRAM_BOT_TOKEN=<your_bot_token>
//   supabase functions deploy send-telegram-reminder
//
// Supports two modes:
// 1) Direct send from authenticated client:
//    POST { chat_id, text, parse_mode?: "HTML" }
// 2) Scheduled cron execution (e.g. Supabase Cron every 5 minutes):
//    POST { action: "run_scheduled" } with header x-cron-secret matching CRON_SECRET

const TELEGRAM_BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN');
const CRON_SECRET = Deno.env.get('CRON_SECRET');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function sendTelegramHtml(chatId: string, text: string, parseMode = 'HTML') {
  if (!TELEGRAM_BOT_TOKEN) {
    throw new Error('TELEGRAM_BOT_TOKEN belum disetel pada Supabase Secrets.');
  }
  const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: parseMode,
      disable_web_page_preview: true,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.description || `Telegram API error (${res.status})`);
  }
  return data.result;
}

function getLocalClock(timezone: string) {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone || 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    dayOfWeek: weekdayMap[parts.weekday] ?? now.getDay(),
    minutesNow: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    // Mode 2: Scheduled cron trigger
    if (body?.action === 'run_scheduled') {
      if (CRON_SECRET && req.headers.get('x-cron-secret') !== CRON_SECRET) {
        return jsonResponse({ error: 'Unauthorized cron secret' }, 401);
      }

      const { createClient } = await import('npm:@supabase/supabase-js@2');
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
      );

      const { data: rows, error } = await supabase
        .from('cpns_study_reminders')
        .select('*')
        .eq('enabled', true);

      if (error) throw error;

      let sent = 0;
      let failed = 0;

      for (const row of rows ?? []) {
        if (!row.telegram_chat_id || !Array.isArray(row.schedules)) continue;
        const clock = getLocalClock(row.timezone || 'Asia/Jakarta');
        const lastSentKeys = { ...(row.last_sent_keys || {}) };
        let updated = false;

        for (const sched of row.schedules) {
          if (!sched?.enabled || !sched?.time || !Array.isArray(sched.days)) continue;
          if (!sched.days.includes(clock.dayOfWeek)) continue;
          if (lastSentKeys[sched.id] === clock.dateKey) continue;

          const [hh, mm] = String(sched.time).split(':').map(Number);
          if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
          const schedMin = hh * 60 + mm;

          // Fire within a 10-minute window after scheduled time
          if (clock.minutesNow >= schedMin && clock.minutesNow <= schedMin + 10) {
            const snap = row.progress_snapshot || {};
            const summaryLine =
              sched.includeProgressSummary && snap.topicTotal
                ? `\n\n📈 Progress Kisi-Kisi: <b>${snap.topicDone ?? 0}/${snap.topicTotal} (${snap.topicPercent ?? 0}%)</b> · Streak <b>${snap.streakDays ?? 0} hari</b>`
                : '';

            const text =
              `<b>⏰ Pengingat Belajar CPNS 2026 (${sched.time})</b>\n` +
              `📌 Agenda: <b>${sched.label}</b>\n` +
              `🏷 Fokus: <b>${sched.category || 'Campuran'}</b>` +
              summaryLine +
              `\n\n<i>Semangat belajar menuju CPNS 2026!</i>`;

            try {
              await sendTelegramHtml(String(row.telegram_chat_id), text);
              lastSentKeys[sched.id] = clock.dateKey;
              updated = true;
              sent += 1;
            } catch {
              failed += 1;
            }
          }
        }

        if (updated) {
          await supabase
            .from('cpns_study_reminders')
            .update({ last_sent_keys: lastSentKeys, updated_at: new Date().toISOString() })
            .eq('id', row.id);
        }
      }

      return jsonResponse({ ok: true, sent, failed });
    }

    // Mode 1: Direct immediate send
    const { chat_id, text, parse_mode } = body as {
      chat_id?: string;
      text?: string;
      parse_mode?: string;
    };

    if (!chat_id || !text) {
      return jsonResponse({ error: 'chat_id dan text wajib diisi.' }, 400);
    }

    const result = await sendTelegramHtml(String(chat_id), String(text), parse_mode || 'HTML');
    return jsonResponse({ ok: true, message_id: result?.message_id });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
