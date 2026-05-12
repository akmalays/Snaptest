// @ts-nocheck
// Supabase Edge Function: send-push
// Deploy: supabase functions deploy send-push
//
// This function receives a notification payload and sends it to all
// matching push subscriptions via the Web Push Protocol.
//
// Deno runtime — TypeScript errors from IDE can be ignored, this runs on Supabase's Deno server.

import webpush from 'npm:web-push@3.6.7';

const VAPID_PUBLIC_KEY  = Deno.env.get('VAPID_PUBLIC_KEY')!;
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY')!;
const VAPID_SUBJECT     = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@snaptest.app';

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { user_ids, title, body, type, url } = await req.json() as {
      user_ids: string[];
      title: string;
      body: string;
      type?: string;
      url?: string;
    };

    if (!user_ids?.length) {
      return new Response(JSON.stringify({ error: 'user_ids required' }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    // Get Supabase admin client
    const { createClient } = await import('npm:@supabase/supabase-js@2');
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Fetch push subscriptions for these users
    const { data: subs, error } = await supabase
      .from('push_subscriptions')
      .select('subscription, user_id')
      .in('user_id', user_ids);

    if (error) throw error;
    if (!subs?.length) {
      return new Response(JSON.stringify({ sent: 0 }), { 
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const payload = JSON.stringify({ title, body, type, url: url ?? '/' });

    // Send push to all subscriptions concurrently
    const results = await Promise.allSettled(
      subs.map((row) =>
        webpush.sendNotification(row.subscription as webpush.PushSubscription, payload)
      )
    );

    const sent = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.filter((r) => r.status === 'rejected').length;

    return new Response(JSON.stringify({ sent, failed }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { 
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
