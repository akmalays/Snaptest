#!/usr/bin/env node
/**
 * extract-pdf-cpns.mjs
 *
 * Extract structured CPNS candidate data from BKN PDF files into JSON.
 * Uses Gemini AI with multi-pass extraction to handle large documents
 * that produce output exceeding the token limit.
 *
 * Usage:
 *   node scripts/extract-pdf-cpns.mjs <input.pdf> [--output filename.json]
 *
 * Examples:
 *   node scripts/extract-pdf-cpns.mjs src/assets/file_cpns_2024/02.-Lampiran-II-Rincian-Hasil-Integrasi-SKD-SKB-CPNS-BKN-T.A.-2024.pdf
 *   node scripts/extract-pdf-cpns.mjs data/cpns_kemenkeu.pdf --output kemenkeu_2024.json
 *
 * Output goes to: src/assets/file_cpns_2024/<filename>.json
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ─── Load .env ──────────────────────────────────────────────────
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const envPath = path.join(ROOT, '.env');

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const API_KEY = process.env.VITE_GEMINI_API_KEY;
if (!API_KEY) {
  console.error('❌ VITE_GEMINI_API_KEY not found in .env');
  process.exit(1);
}

// ─── Parse CLI args ─────────────────────────────────────────────
const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
  console.log(`
📄 CPNS PDF → JSON Extractor (multi-pass)

Usage:
  node scripts/extract-pdf-cpns.mjs <input.pdf> [options]

Options:
  --output <name.json>   Output filename (default: auto from PDF name)
  --per-pass <N>         Max candidates per AI pass (default: 80)
  --max-passes <N>       Safety limit on passes (default: 20)
  --dry-run              Show plan without calling AI
  --help                 Show this help

Output dir: src/assets/file_cpns_2024/
  `);
  process.exit(0);
}

let inputFile = null;
let outputName = null;
let perPass = 80;
let maxPasses = 20;
let dryRun = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--output' && args[i + 1]) { outputName = args[++i]; continue; }
  if (args[i] === '--per-pass' && args[i + 1]) { perPass = parseInt(args[++i], 10); continue; }
  if (args[i] === '--max-passes' && args[i + 1]) { maxPasses = parseInt(args[++i], 10); continue; }
  if (args[i] === '--dry-run') { dryRun = true; continue; }
  if (!inputFile) inputFile = args[i];
}

if (!inputFile) {
  console.error('❌ No input PDF file specified');
  process.exit(1);
}

const inputPath = path.resolve(ROOT, inputFile);
if (!fs.existsSync(inputPath)) {
  console.error(`❌ File not found: ${inputPath}`);
  process.exit(1);
}

const OUTPUT_DIR = path.join(ROOT, 'src', 'assets', 'file_cpns_2024');
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

if (!outputName) {
  const base = path.basename(inputFile, path.extname(inputFile));
  outputName = base.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase() + '.json';
}
const outputPath = path.join(OUTPUT_DIR, outputName);
const debugDir = path.join(ROOT, 'scratch');
if (!fs.existsSync(debugDir)) fs.mkdirSync(debugDir, { recursive: true });

// ─── Gemini setup ───────────────────────────────────────────────
const { GoogleGenAI, Type } = await import('@google/genai');
const ai = new GoogleGenAI({ apiKey: API_KEY, apiVersion: 'v1beta' });

// ─── Schema ─────────────────────────────────────────────────────
const CANDIDATE_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      no_peserta:   { type: Type.STRING },
      nama:         { type: Type.STRING },
      jabatan:      { type: Type.STRING },
      lokasi:       { type: Type.STRING },
      pendidikan:   { type: Type.STRING },
      twk:          { type: Type.NUMBER },
      tiu:          { type: Type.NUMBER },
      tkp:          { type: Type.NUMBER },
      total_skd:    { type: Type.NUMBER },
      skor_skd_40:  { type: Type.NUMBER },
      nilai_skb:    { type: Type.NUMBER },
      skor_skb_60:  { type: Type.NUMBER },
      nilai_akhir:  { type: Type.NUMBER },
      status:       { type: Type.STRING },
    },
    required: ['no_peserta', 'nama', 'jabatan', 'status'],
  },
};

// ─── Build prompt for a pass ────────────────────────────────────
function buildPrompt(passNum, perPassCount, lastCandidateName) {
  const base = `You are extracting CPNS candidate data from a BKN PDF table.

FIELD DEFINITIONS:
- no_peserta: participant ID number (e.g. "24401120110000547")
- nama: full name in uppercase. IMPORTANT: if education text is concatenated with the name, separate it.
- jabatan: position/formation title
- lokasi: location or regional office
- pendidikan: education qualification (e.g. "S-1 HUKUM", "D-IV")
- twk, tiu, tkp: integer scores. total_skd = twk + tiu + tkp
- skor_skd_40: decimal (total_skd * 40/550)
- nilai_skb: raw SKB score. skor_skb_60: decimal (nilai_skb * 60/100)
- nilai_akhir: final score (skor_skd_40 + skor_skb_60)
- status: P/L, TL, TH, TMS, APS, U-1, U-3, E-1, E-2, E-3

RULES:
- Extract exactly the NEXT ${perPassCount} candidates from the table.
- Do NOT skip any row.
- Return a JSON array of objects.`;

  if (passNum === 1) {
    return `${base}

This is PASS 1. Start from the VERY FIRST row of the table. Extract the first ${perPassCount} candidates.`;
  }

  return `${base}

This is PASS ${passNum}. The last candidate extracted in the previous pass was named "${lastCandidateName}".
Start extracting from the NEXT candidate AFTER "${lastCandidateName}" in the table.
Extract the next ${perPassCount} candidates. If there are fewer remaining, extract all that remain.
If "${lastCandidateName}" was the last candidate in the document, return an EMPTY array [].`;
}

// ─── Main ───────────────────────────────────────────────────────
async function main() {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║  📄 CPNS PDF → JSON Extractor (multi-pass)          ║');
  console.log('╚══════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`  Input:       ${inputPath}`);
  console.log(`  Output:      ${outputPath}`);
  console.log(`  Per pass:    ${perPass} candidates`);
  console.log(`  Max passes:  ${maxPasses}`);
  console.log('');

  const pdfBuffer = fs.readFileSync(inputPath);
  const pdfBase64 = pdfBuffer.toString('base64');
  const pdfSizeMB = (pdfBuffer.length / (1024 * 1024)).toFixed(2);
  console.log(`  File size:   ${pdfSizeMB} MB`);

  if (dryRun) {
    console.log('\n  🔍 Dry run — no AI calls will be made.');
    process.exit(0);
  }

  // Prepare file data parts (inline or upload)
  const MAX_INLINE = 4 * 1024 * 1024;
  let filePart;
  let uploadedFileName = null;

  if (pdfBuffer.length <= MAX_INLINE) {
    console.log('  📤 Using inline data mode\n');
    filePart = { inlineData: { data: pdfBase64, mimeType: 'application/pdf' } };
  } else {
    console.log('  📤 Uploading via File API...');
    const uploadResult = await ai.files.upload({
      file: new Blob([pdfBuffer], { type: 'application/pdf' }),
      config: { displayName: path.basename(inputPath) },
    });
    uploadedFileName = uploadResult.name;
    let file = uploadResult;
    let attempts = 0;
    while (file.state === 'PROCESSING' && attempts < 30) {
      await sleep(2000);
      file = await ai.files.get({ name: uploadedFileName });
      attempts++;
    }
    console.log(`  ✅ Uploaded: ${uploadedFileName}\n`);
    filePart = { fileData: { fileUri: uploadResult.uri, mimeType: 'application/pdf' } };
  }

  // ── Multi-pass extraction loop ──
  const allCandidates = [];
  let lastCandidateName = '';
  let emptyStreak = 0;

  for (let pass = 1; pass <= maxPasses; pass++) {
    const prompt = buildPrompt(pass, perPass, lastCandidateName);

    console.log(`  ── Pass ${pass} ──────────────────────────────────`);
    if (pass > 1) console.log(`  After: "${lastCandidateName}"`);

    try {
      const result = await ai.models.generateContent({
        model: 'models/gemini-3.5-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }, filePart] }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: CANDIDATE_SCHEMA,
          temperature: 0.05,
          maxOutputTokens: 65536,
        },
      });

      const candidates = parseResponse(result, pass);

      if (candidates.length === 0) {
        emptyStreak++;
        console.log(`  📭 No more candidates returned (empty #${emptyStreak})`);
        if (emptyStreak >= 2) {
          console.log('  ✅ Done — two consecutive empty results.\n');
          break;
        }
        continue;
      }

      emptyStreak = 0;
      allCandidates.push(...candidates);
      lastCandidateName = candidates[candidates.length - 1].nama || '';

      console.log(`  📋 Got ${candidates.length} candidates (running total: ${allCandidates.length})`);
      console.log(`  Last: "${lastCandidateName}"`);

      // If we got fewer than requested, we're probably done
      if (candidates.length < perPass * 0.5) {
        console.log('  ✅ Got fewer than expected — likely end of document.\n');
        break;
      }

      // Small delay between passes to respect rate limits
      if (pass < maxPasses) await sleep(1500);

    } catch (err) {
      console.error(`  ❌ Pass ${pass} failed: ${err.message}`);
      // Save what we have so far and continue
      if (allCandidates.length > 0) {
        console.log(`  ⚠️  Saving ${allCandidates.length} candidates collected so far...`);
      }
      break;
    }
  }

  // Cleanup uploaded file
  if (uploadedFileName) {
    try {
      await ai.files.delete({ name: uploadedFileName });
      console.log('  🗑️  Cleaned up uploaded file');
    } catch { /* ignore */ }
  }

  // Deduplicate
  const seen = new Set();
  const deduped = [];
  for (const c of allCandidates) {
    const key = String(c.no_peserta || '').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(normalizeCandidate(c));
  }

  console.log(`  ✅ Extracted: ${allCandidates.length} raw → ${deduped.length} unique candidates`);

  // Write output
  fs.writeFileSync(outputPath, JSON.stringify(deduped, null, 2), 'utf-8');
  console.log(`  💾 Saved to: ${outputPath}`);
  console.log(`  📊 File size: ${(fs.statSync(outputPath).size / 1024).toFixed(1)} KB\n`);

  // Quick stats
  const passed = deduped.filter(c => c.status === 'P/L').length;
  const tl = deduped.filter(c => c.status === 'TL').length;
  console.log('  ── Quick Stats ──');
  console.log(`  Total:  ${deduped.length}`);
  console.log(`  Lulus:  ${passed} (${deduped.length > 0 ? Math.round(passed / deduped.length * 100) : 0}%)`);
  console.log(`  TL:     ${tl}`);
  console.log(`  Other:  ${deduped.length - passed - tl}`);
  console.log('');
}

// ─── Parse response with truncation recovery ────────────────────
function parseResponse(result, passNum) {
  const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    console.log('  ⚠️  Empty AI response');
    return [];
  }

  // Save raw response for debugging
  const debugFile = path.join(debugDir, `pass_${passNum}_raw.json`);
  fs.writeFileSync(debugFile, rawText, 'utf-8');

  const cleaned = rawText.trim()
    .replace(/^```json\n?/, '')
    .replace(/```$/, '')
    .trim();

  // Try direct parse first
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed;
    console.log('  ⚠️  Response is not an array');
    return [];
  } catch (e) {
    console.log(`  ⚠️  JSON truncated (${cleaned.length} chars), attempting repair...`);
    return repairTruncatedJSON(cleaned);
  }
}

// ─── Repair truncated JSON array ────────────────────────────────
// When Gemini output hits the token limit, the JSON gets cut mid-object.
// We find the last complete object and close the array.
function repairTruncatedJSON(text) {
  // Must start with [
  const arrStart = text.indexOf('[');
  if (arrStart === -1) return [];

  let working = text.slice(arrStart);

  // Strategy: find the last complete object by searching for '}' followed by
  // either ',' or the array could end there. We scan backwards.
  let lastCompleteEnd = -1;
  let braceDepth = 0;
  let inString = false;
  let escapeNext = false;

  for (let i = 1; i < working.length; i++) {
    const ch = working[i];

    if (escapeNext) { escapeNext = false; continue; }
    if (ch === '\\') { escapeNext = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;

    if (ch === '{') braceDepth++;
    if (ch === '}') {
      braceDepth--;
      if (braceDepth === 0) {
        lastCompleteEnd = i;
      }
    }
  }

  if (lastCompleteEnd === -1) {
    console.log('  ⚠️  No complete objects found in truncated response');
    return [];
  }

  // Slice up to the last complete object and close the array
  const repaired = working.slice(0, lastCompleteEnd + 1) + ']';

  try {
    const parsed = JSON.parse(repaired);
    if (Array.isArray(parsed)) {
      console.log(`  🔧 Repaired: recovered ${parsed.length} complete objects`);
      return parsed;
    }
  } catch (e2) {
    console.log(`  ⚠️  Repair also failed: ${e2.message}`);
  }

  return [];
}

// ─── Normalize candidate data ───────────────────────────────────
function normalizeCandidate(raw) {
  const twk = Number(raw.twk) || 0;
  const tiu = Number(raw.tiu) || 0;
  const tkp = Number(raw.tkp) || 0;
  const totalSkd = twk + tiu + tkp;
  const skorSkd40 = Number(raw.skor_skd_40) || round3(totalSkd * 40 / 550);
  const nilaiSkb = Number(raw.nilai_skb) || 0;
  const skorSkb60 = Number(raw.skor_skb_60) || round3(nilaiSkb * 60 / 100);
  const nilaiAkhir = Number(raw.nilai_akhir) || round3(skorSkd40 + skorSkb60);

  return {
    no_peserta: String(raw.no_peserta || '').trim(),
    nama: String(raw.nama || '').trim(),
    jabatan: String(raw.jabatan || '').trim(),
    lokasi: String(raw.lokasi || '').trim(),
    pendidikan: String(raw.pendidikan || '').trim(),
    twk, tiu, tkp,
    total_skd: totalSkd,
    skor_skd_40: skorSkd40,
    nilai_skb: nilaiSkb,
    skor_skb_60: skorSkb60,
    nilai_akhir: nilaiAkhir,
    status: String(raw.status || '').trim(),
  };
}

function round3(n) { return Math.round(n * 1000) / 1000; }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ─── Run ────────────────────────────────────────────────────────
main().catch(err => {
  console.error('\n❌ Fatal error:', err.message);
  process.exit(1);
});
