import React, { useState } from 'react';
import { Card, Badge, Button } from '../ui';
import {
  BookOpen,
  Scale,
  Clock,
  CheckCircle2,
  FileText,
  Sparkles,
  Award,
  RefreshCw,
  ShieldCheck,
  ArrowRight,
  Info,
} from 'lucide-react';
import {
  KEPMEN_2026_META,
  SKD_STRUCTURE_2026,
  SKB_STRUCTURE_2026,
  SKD_THRESHOLDS_2026,
  SKD_KISI_KISI_2026,
  SKD_2024_REUSE_RULES,
  KEY_REQUIREMENTS_2026,
  type SkdCategoryId,
} from '../../data/cpns2026Rules';

export function KisiKisiAturanSection({
  onOpenSimulator,
}: {
  onOpenSimulator?: (category?: SkdCategoryId) => void;
}) {
  const [activeSubtest, setActiveSubtest] = useState<'TWK' | 'TIU' | 'TKP'>('TWK');

  const selectedKisi =
    SKD_KISI_KISI_2026.find((k) => k.id === activeSubtest) ?? SKD_KISI_KISI_2026[0];

  return (
    <div className="space-y-8">
      {/* Banner Dasar Hukum */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="info">{KEPMEN_2026_META.shortNomor}</Badge>
              <Badge variant="muted">Ditetapkan {KEPMEN_2026_META.tanggalPenetapan}</Badge>
              <Badge variant="muted">Rujukan {KEPMEN_2026_META.rujukanPermen}</Badge>
            </div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              {KEPMEN_2026_META.nomor}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed max-w-3xl">
              Pedoman resmi mengenai {KEPMEN_2026_META.tentang}. Mencakup kisi-kisi materi SKD, struktur jumlah soal & durasi CAT BKN (SKD & SKB), nilai ambang batas kebutuhan umum & khusus, hingga ketentuan penggunaan nilai SKD 2024.
            </p>
          </div>
          {onOpenSimulator && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => onOpenSimulator('umum')}
              className="shrink-0 self-start lg:self-center"
            >
              <Award className="w-4 h-4" />
              Uji di Simulator SKD
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </Card>

      {/* Ringkasan Struktur Ujian SKD & SKB */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-[var(--color-text-muted)]" />
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            Struktur Ujian CAT BKN (SKD & SKB 2026)
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* SKD Card */}
          <Card>
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    Seleksi Kompetensi Dasar (SKD)
                  </h3>
                  <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                    Sistem CAT BKN · Nilai maksimal kumulatif {SKD_STRUCTURE_2026.maxTotalScore}
                  </p>
                </div>
                <Badge variant="info">
                  {SKD_STRUCTURE_2026.totalQuestions} Soal · {SKD_STRUCTURE_2026.durationMinutes} Menit
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {SKD_STRUCTURE_2026.subtests.map((s) => (
                  <div
                    key={s.code}
                    className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]"
                  >
                    <p className="text-xs font-semibold text-[var(--color-text)]">{s.code}</p>
                    <p className="text-lg font-bold text-[var(--color-accent-blue)] mt-0.5 tabular-nums">
                      {s.questions}{' '}
                      <span className="text-[11px] font-normal text-[var(--color-text-dim)]">soal</span>
                    </p>
                    <p className="text-[11px] text-[var(--color-text-dim)] mt-1 tabular-nums">
                      Maks {s.maxScore} · Min {s.minUmum}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 text-xs text-[var(--color-text-muted)] pt-1 border-t border-[var(--color-border)]">
                <p>
                  <strong className="text-[var(--color-text)]">Durasi Khusus:</strong>{' '}
                  {SKD_STRUCTURE_2026.durationNetraMinutes} menit bagi pelamar penyandang disabilitas sensorik netra pada kebutuhan khusus disabilitas.
                </p>
                <p>
                  <strong className="text-[var(--color-text)]">Pembobotan:</strong> TWK & TIU benar +5 (salah/kosong 0); TKP bernilai 1–5 (tidak menjawab 0).
                </p>
                <p>
                  <strong className="text-[var(--color-text)]">Kelulusan ke SKB:</strong> Memenuhi Nilai Ambang Batas & peringkat terbaik maksimal {SKD_STRUCTURE_2026.topSkbMultiplier}× jumlah kebutuhan jabatan.
                </p>
              </div>
            </div>
          </Card>

          {/* SKB Card */}
          <Card>
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    Seleksi Kompetensi Bidang (SKB)
                  </h3>
                  <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                    Sistem CAT BKN · Disusun instansi pembina JF / teknis Pelaksana
                  </p>
                </div>
                <Badge variant="muted">
                  80 / 100 Soal · {SKB_STRUCTURE_2026.durationMinutes} Menit
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Dominan Perhitungan</p>
                  <p className="text-lg font-bold text-[var(--color-text)] mt-0.5 tabular-nums">
                    {SKB_STRUCTURE_2026.questionsNumericDominant}{' '}
                    <span className="text-xs font-normal text-[var(--color-text-dim)]">butir soal</span>
                  </p>
                </div>
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Non-Dominan Perhitungan</p>
                  <p className="text-lg font-bold text-[var(--color-text)] mt-0.5 tabular-nums">
                    {SKB_STRUCTURE_2026.questionsStandard}{' '}
                    <span className="text-xs font-normal text-[var(--color-text-dim)]">butir soal</span>
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-[var(--color-text-muted)] pt-1 border-t border-[var(--color-border)]">
                <p>
                  <strong className="text-[var(--color-text)]">Durasi & Bobot:</strong>{' '}
                  {SKB_STRUCTURE_2026.durationMinutes} menit ({SKB_STRUCTURE_2026.durationNetraMinutes} menit bagi disabilitas sensorik netra pada kebutuhan khusus). {SKB_STRUCTURE_2026.scoring}.
                </p>
                <div className="p-2.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-accent-blue)]/25 text-[11px] leading-relaxed">
                  <span className="font-semibold text-[var(--color-accent-blue)]">
                    Afirmasi SKB (+10%):
                  </span>{' '}
                  {SKB_STRUCTURE_2026.afirmasiNote}
                </div>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Tabel Nilai Ambang Batas SKD 2026 (Lampiran II) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-[var(--color-text-muted)]" />
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Nilai Ambang Batas (Passing Grade) SKD 2026
            </h2>
          </div>
          <span className="text-xs text-[var(--color-text-dim)]">
            Lampiran II {KEPMEN_2026_META.shortNomor}
          </span>
        </div>

        <Card>
          <div className="border border-[var(--color-border)] rounded-md overflow-hidden bg-[var(--color-surface-2)]">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-3)]">
                    <th className="p-3 font-medium text-[var(--color-text-muted)] min-w-[210px]">
                      Jenis Penetapan Kebutuhan
                    </th>
                    <th className="p-3 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">
                      TWK (Maks 150)
                    </th>
                    <th className="p-3 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">
                      TIU (Maks 175)
                    </th>
                    <th className="p-3 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">
                      TKP (Maks 225)
                    </th>
                    <th className="p-3 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">
                      Kumulatif (Maks 550)
                    </th>
                    {onOpenSimulator && (
                      <th className="p-3 font-medium text-[var(--color-text-muted)] text-right whitespace-nowrap">
                        Simulasi
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {SKD_THRESHOLDS_2026.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b last:border-b-0 border-[var(--color-border)] hover:bg-[var(--color-surface-1)] transition-colors"
                    >
                      <td className="p-3 align-top">
                        <p className="font-semibold text-[var(--color-text)]">{row.label}</p>
                        <p className="text-[11px] text-[var(--color-text-dim)] mt-0.5 leading-relaxed">
                          {row.description}
                        </p>
                      </td>
                      <td className="p-3 text-center align-middle font-mono tabular-nums">
                        {row.minTwk !== null ? (
                          <span className="font-semibold text-[var(--color-text)]">≥ {row.minTwk}</span>
                        ) : (
                          <span className="text-[var(--color-text-dim)]">—</span>
                        )}
                      </td>
                      <td className="p-3 text-center align-middle font-mono tabular-nums">
                        {row.minTiu !== null ? (
                          <span className="font-semibold text-[var(--color-accent-blue)]">≥ {row.minTiu}</span>
                        ) : (
                          <span className="text-[var(--color-text-dim)]">—</span>
                        )}
                      </td>
                      <td className="p-3 text-center align-middle font-mono tabular-nums">
                        {row.minTkp !== null ? (
                          <span className="font-semibold text-[var(--color-text)]">≥ {row.minTkp}</span>
                        ) : (
                          <span className="text-[var(--color-text-dim)]">—</span>
                        )}
                      </td>
                      <td className="p-3 text-center align-middle font-mono tabular-nums">
                        {row.minTotal !== null ? (
                          <span className="font-semibold text-[var(--color-success)]">≥ {row.minTotal}</span>
                        ) : row.id === 'umum' ? (
                          <span className="text-[var(--color-text-muted)]" title="Jumlah minimal dari TWK 65 + TIU 80 + TKP 166">
                            311*
                          </span>
                        ) : (
                          <span className="text-[11px] font-sans text-[var(--color-text-muted)]">
                            Nilai terendah pelamar jalur ini
                          </span>
                        )}
                      </td>
                      {onOpenSimulator && (
                        <td className="p-3 text-right align-middle whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => onOpenSimulator(row.id)}
                            className="h-7 px-2.5 text-[11px]"
                          >
                            Simulasikan
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-[11px] text-[var(--color-text-dim)] mt-3 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              *Pada Kebutuhan Umum, total 311 adalah hasil penjumlahan batas minimal tiap subtes (65 + 80 + 166). Jika salah satu subtes di bawah ambang batas, pelamar dinyatakan Tidak Memenuhi Syarat (TMS) meskipun total kumulatif ≥ 311.
            </span>
          </p>
        </Card>
      </section>

      {/* Kisi-Kisi Materi Resmi SKD 2026 (Lampiran I Huruf F.1) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[var(--color-accent-blue)]" />
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Kisi-Kisi Materi Resmi SKD 2026
            </h2>
            <Badge variant="info">Pembaruan TIU 2026</Badge>
          </div>

          <div className="inline-flex items-center p-0.5 rounded-md bg-[var(--color-surface-1)] border border-[var(--color-border)] self-start sm:self-auto">
            {SKD_KISI_KISI_2026.map((group) => {
              const isActive = activeSubtest === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setActiveSubtest(group.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--color-surface-3)] text-[var(--color-text)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  <span>{group.code}</span>
                  <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                    ({group.questionCount})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <Card>
          <div className="space-y-5">
            {/* Header subtest */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--color-border)]">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  {selectedKisi.code} — {selectedKisi.title}
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                  {selectedKisi.summary}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <Badge variant="default">{selectedKisi.questionCount} Butir Soal</Badge>
                <Badge variant="muted">Maks {selectedKisi.maxScore}</Badge>
                <Badge variant="info">Min Umum {selectedKisi.minUmum}</Badge>
              </div>
            </div>

            {/* Sections & Sub-materi */}
            <div className="space-y-5">
              {selectedKisi.sections.map((section, secIdx) => (
                <div key={secIdx} className="space-y-3">
                  {section.heading && (
                    <h4 className="text-xs font-semibold text-[var(--color-text)]">
                      {section.heading}
                    </h4>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {section.items.map((item) => (
                      <div
                        key={item.name}
                        className={`p-3.5 rounded-md border bg-[var(--color-surface-2)] space-y-1.5 ${
                          item.isNew2026
                            ? 'border-[var(--color-accent-blue)]/40'
                            : 'border-[var(--color-border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-success)] shrink-0" />
                            {item.name}
                          </span>
                          {item.isNew2026 ? (
                            <Badge variant="info" className="gap-1 text-[10px]">
                              <Sparkles className="w-2.5 h-2.5" />
                              {item.changeNote}
                            </Badge>
                          ) : item.changeNote ? (
                            <Badge variant="muted" className="text-[10px]">
                              {item.changeNote}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--color-border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-dim)]">
              <span>Pembobotan {selectedKisi.code}: {selectedKisi.scoringRule}</span>
              <span>Sumber: Lampiran I Huruf F angka 1 {KEPMEN_2026_META.shortNomor}</span>
            </div>
          </div>
        </Card>
      </section>

      {/* Penggunaan Nilai SKD 2024 & Ketentuan Seleksi Lainnya */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-[var(--color-accent-blue)] shrink-0" />
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Penggunaan Nilai SKD Tahun 2024
              </h3>
            </div>
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              Pelamar CPNS 2026 dapat memilih menggunakan nilai SKD periode sebelumnya (T.A. 2024) apabila memenuhi seluruh syarat berikut:
            </p>
            <ul className="space-y-2 pt-1">
              {SKD_2024_REUSE_RULES.map((rule, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-xs text-[var(--color-text-muted)] leading-relaxed"
                >
                  <span className="w-4 h-4 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] flex items-center justify-center text-[10px] font-semibold text-[var(--color-text)] shrink-0 mt-0.5 tabular-nums">
                    {i + 1}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" />
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Ringkasan Persyaratan & Mekanisme Seleksi 2026
              </h3>
            </div>
            <div className="space-y-4">
              {KEY_REQUIREMENTS_2026.map((block) => (
                <div
                  key={block.title}
                  className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] space-y-2"
                >
                  <h4 className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0" />
                    {block.title}
                  </h4>
                  <ul className="space-y-1.5">
                    {block.points.map((pt, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-[var(--color-text-muted)] leading-relaxed pl-3 relative before:content-['•'] before:absolute before:left-0 before:text-[var(--color-text-dim)]"
                      >
                        {pt}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
