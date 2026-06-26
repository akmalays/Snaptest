#!/usr/bin/env node

/**
 * Supabase Keep-Alive Script
 *
 * Prevents the Supabase free-tier database from being paused due to inactivity.
 * Makes a lightweight REST call using the anon key (fully respects RLS/RBAC).
 *
 * Usage:
 *   node scripts/keep-alive.mjs
 *
 * Environment variables (set via .env locally or GitHub Secrets in CI):
 *   SUPABASE_URL       – Project URL  (e.g. https://xyz.supabase.co)
 *   SUPABASE_ANON_KEY  – Public anon key
 */

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables.');
  process.exit(1);
}

async function keepAlive() {
  // Use a simple GET on a specific table with limit=1
  // This requires a live DB connection and respects RLS with the anon key
  const url = `${SUPABASE_URL}/rest/v1/quiz_folders?limit=1`;

  console.log(`🔄 Pinging Supabase at ${new Date().toISOString()}...`);

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
  });

  const status = response.status;

  if (status === 200) {
    console.log(`✅ Keep-alive successful (HTTP ${status}) — database is active.`);
  } else if (status === 401 || status === 503) {
    // 401/503 can happen when the DB is paused or waking up.
    // The request itself still reaches Supabase infra and can trigger an unpause.
    console.warn(`⚠️  Database may be paused or waking up (HTTP ${status}).`);
    console.warn('   The ping was received by Supabase — this may trigger an auto-unpause.');
    console.warn('   If the DB stays paused, manually unpause it from the Supabase dashboard.');
  } else {
    const body = await response.text();
    console.error(`❌ Unexpected response (HTTP ${status})`);
    console.error(`   Body: ${body}`);
    process.exit(1);
  }
}

keepAlive().catch((err) => {
  console.error('❌ Unexpected error:', err.message);
  process.exit(1);
});
