import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Button, Card, Badge, Input, Select } from '../ui';
import { Modal } from '../modal/Modal';
import { useToast } from '../../hooks/useToast';
import {
  Search,
  Bookmark,
  BookmarkCheck,
  MapPin,
  GraduationCap,
  Briefcase,
  Building2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Trash2,
  Eye,
  StickyNote,
  Check,
  X,
  Landmark,
} from 'lucide-react';
import {
  allFormasi2026,
  formasi2026Meta,
  type Formasi2026Item,
} from '../../assets/file_cpns_2026';
import {
  loadSavedFormasiStorage,
  persistSavedFormasiStorage,
} from '../../lib/cpnsStorage';

const PAGE_SIZE = 15;

export function Formasi2026Section({ initialProdi }: { initialProdi?: string }) {
  const { toast } = useToast();

  // View tab: all formations vs saved shortlist
  const [viewMode, setViewMode] = useState<'all' | 'saved'>('all');

  // Filter & sort states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInstansi, setSelectedInstansi] = useState('');
  const [selectedJabatan, setSelectedJabatan] = useState('');
  const [selectedLokasi, setSelectedLokasi] = useState('');
  const [selectedKebutuhan, setSelectedKebutuhan] = useState('');
  const [selectedProdi, setSelectedProdi] = useState(initialProdi || '');
  const [sortBy, setSortBy] = useState('default');
  const [currentPage, setCurrentPage] = useState(1);

  // Sync if initialProdi changes externally (e.g. jump from Halaman Saya)
  useEffect(() => {
    if (initialProdi) {
      setSelectedProdi(initialProdi);
      setViewMode('all');
    }
  }, [initialProdi]);

  // Saved formations & notes (persisted to localStorage)
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedFormasiStorage().savedIds);
  const [notes, setNotes] = useState<Record<string, string>>(() => loadSavedFormasiStorage().notes);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Detail modal state
  const [detailItem, setDetailItem] = useState<Formasi2026Item | null>(null);
  const [prodiSearchInModal, setProdiSearchInModal] = useState('');
  const [draftNote, setDraftNote] = useState('');

  // Persist to localStorage whenever savedIds or notes change
  useEffect(() => {
    const existing = loadSavedFormasiStorage();
    const nextPrimary =
      existing.primaryId && savedIds.includes(existing.primaryId)
        ? existing.primaryId
        : null;
    persistSavedFormasiStorage({ savedIds, notes, primaryId: nextPrimary });
  }, [savedIds, notes]);

  // Sync draft note when opening detail modal
  useEffect(() => {
    if (detailItem) {
      setDraftNote(notes[detailItem.id] || '');
      setProdiSearchInModal('');
    }
  }, [detailItem, notes]);

  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);

  const toggleSave = useCallback(
    (item: Formasi2026Item) => {
      setSavedIds((prev) => {
        const exists = prev.includes(item.id);
        if (exists) {
          toast({
            type: 'info',
            title: 'Formasi dihapus dari pilihan',
            description: `${item.jabatan} — ${item.unit_kerja}`,
            duration: 2800,
          });
          return prev.filter((id) => id !== item.id);
        } else {
          toast({
            type: 'success',
            title: 'Formasi disimpan ke pilihan',
            description: `${item.jabatan} — ${item.unit_kerja}`,
            duration: 2800,
          });
          return [item.id, ...prev];
        }
      });
    },
    [toast]
  );

  const saveNoteForItem = useCallback(
    (itemId: string, text: string) => {
      const trimmed = text.trim();
      setNotes((prev) => {
        const next = { ...prev };
        if (trimmed) {
          next[itemId] = trimmed;
        } else {
          delete next[itemId];
        }
        return next;
      });
      if (trimmed && !savedSet.has(itemId)) {
        setSavedIds((prev) => [itemId, ...prev]);
      }
      toast({
        type: 'success',
        title: trimmed ? 'Catatan tersimpan' : 'Catatan dihapus',
        duration: 2200,
      });
    },
    [savedSet, toast]
  );

  // Filter dropdown options (all dynamically generated from loaded datasets)
  const instansiOptions = useMemo(() => {
    const unique = Array.from(new Set(allFormasi2026.map((f) => f.instansi))).sort((a, b) =>
      a.localeCompare(b, 'id')
    );
    return [
      { value: '', label: `Semua Instansi (${unique.length})` },
      ...unique.map((inst) => ({ value: inst, label: inst })),
    ];
  }, []);

  const jabatanOptions = useMemo(() => {
    const unique = Array.from(new Set(allFormasi2026.map((f) => f.jabatan))).sort((a, b) =>
      a.localeCompare(b, 'id')
    );
    return [
      { value: '', label: 'Semua Jabatan' },
      ...unique.map((j) => ({ value: j, label: j })),
    ];
  }, []);

  const lokasiOptions = useMemo(() => {
    const unique = Array.from(new Set(allFormasi2026.map((f) => f.lokasi_formasi))).sort((a, b) => {
      if (a === 'Pusat') return -1;
      if (b === 'Pusat') return 1;
      return a.localeCompare(b, 'id');
    });
    return [
      { value: '', label: 'Semua Provinsi / Wilayah' },
      ...unique.map((l) => ({ value: l, label: l })),
    ];
  }, []);

  const kebutuhanOptions = useMemo(
    () => [
      { value: '', label: 'Semua Jenis Kebutuhan' },
      { value: 'umum', label: 'Formasi Umum' },
      { value: 'disabilitas', label: 'Khusus Disabilitas' },
      { value: 'papua', label: 'Khusus Putra/Putri Papua' },
      { value: 'cumlaude', label: 'Khusus Cumlaude' },
    ],
    []
  );

  const prodiOptions = useMemo(() => {
    const prodiSet = new Set<string>();
    allFormasi2026.forEach((item) => {
      item.kualifikasi_pendidikan.forEach((p) => prodiSet.add(p));
    });
    const sorted = Array.from(prodiSet).sort((a, b) => a.localeCompare(b, 'id'));
    return [
      { value: '', label: `Semua Program Studi (${sorted.length} Prodi)` },
      ...sorted.map((p) => ({ value: p, label: p })),
    ];
  }, []);

  const sortOptions = useMemo(
    () => [
      { value: 'default', label: 'Urutan Default' },
      { value: 'quota_desc', label: 'Kuota Terbanyak' },
      { value: 'quota_asc', label: 'Kuota Tersedikit' },
      { value: 'lokasi_asc', label: 'Wilayah (A–Z)' },
    ],
    []
  );

  // Filtered and sorted dataset
  const filteredFormasi = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const baseList =
      viewMode === 'saved'
        ? allFormasi2026.filter((f) => savedSet.has(f.id))
        : allFormasi2026;

    const matched = baseList.filter((item) => {
      if (selectedInstansi && item.instansi !== selectedInstansi) return false;
      if (selectedJabatan && item.jabatan !== selectedJabatan) return false;
      if (selectedLokasi && item.lokasi_formasi !== selectedLokasi) return false;

      if (selectedKebutuhan === 'umum' && item.kebutuhan_umum <= 0) return false;
      if (selectedKebutuhan === 'disabilitas' && item.kebutuhan_disabilitas <= 0) return false;
      if (selectedKebutuhan === 'papua' && item.kebutuhan_khusus_papua <= 0) return false;
      if (selectedKebutuhan === 'cumlaude' && item.kebutuhan_cumlaude <= 0) return false;

      if (selectedProdi && !item.kualifikasi_pendidikan.includes(selectedProdi)) return false;

      if (q) {
        const inText =
          item.instansi.toLowerCase().includes(q) ||
          item.unit_kerja.toLowerCase().includes(q) ||
          item.unit_eselon_1.toLowerCase().includes(q) ||
          item.lokasi_formasi.toLowerCase().includes(q) ||
          item.jabatan.toLowerCase().includes(q) ||
          item.unit_penempatan_lengkap.toLowerCase().includes(q) ||
          (notes[item.id] && notes[item.id].toLowerCase().includes(q)) ||
          item.kualifikasi_pendidikan.some((p) => p.toLowerCase().includes(q));
        if (!inText) return false;
      }

      return true;
    });

    if (sortBy === 'quota_desc') {
      return [...matched].sort((a, b) => b.total_formasi - a.total_formasi || a.no - b.no);
    }
    if (sortBy === 'quota_asc') {
      return [...matched].sort((a, b) => a.total_formasi - b.total_formasi || a.no - b.no);
    }
    if (sortBy === 'lokasi_asc') {
      return [...matched].sort(
        (a, b) =>
          a.lokasi_formasi.localeCompare(b.lokasi_formasi, 'id') ||
          a.unit_kerja.localeCompare(b.unit_kerja, 'id')
      );
    }
    if (viewMode === 'saved' && sortBy === 'default') {
      const orderMap = new Map<string, number>(savedIds.map((id, idx) => [id, idx]));
      return [...matched].sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
    }
    return matched;
  }, [
    viewMode,
    savedSet,
    savedIds,
    searchQuery,
    selectedInstansi,
    selectedJabatan,
    selectedLokasi,
    selectedKebutuhan,
    selectedProdi,
    sortBy,
    notes,
  ]);

  // Reset pagination when filters or view change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    viewMode,
    searchQuery,
    selectedInstansi,
    selectedJabatan,
    selectedLokasi,
    selectedKebutuhan,
    selectedProdi,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredFormasi.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredFormasi.slice(start, start + PAGE_SIZE);
  }, [filteredFormasi, safePage]);

  // Dynamic stats for filtered results
  const filteredSummary = useMemo(() => {
    let totalKuota = 0;
    let umum = 0;
    let disabilitas = 0;
    let papua = 0;
    let cumlaude = 0;
    let belumDirinci = 0;
    const instansiSet = new Set<string>();
    const jabatanSet = new Set<string>();
    const lokasiSet = new Set<string>();

    for (const item of filteredFormasi) {
      totalKuota += item.total_formasi;
      if (item.rincian_kebutuhan_tersedia) {
        umum += item.kebutuhan_umum;
        disabilitas += item.kebutuhan_disabilitas;
        papua += item.kebutuhan_khusus_papua;
        cumlaude += item.kebutuhan_cumlaude;
      } else {
        belumDirinci += item.total_formasi;
      }
      instansiSet.add(item.instansi);
      jabatanSet.add(item.jabatan);
      lokasiSet.add(item.lokasi_formasi);
    }

    return {
      totalKuota,
      umum,
      disabilitas,
      papua,
      cumlaude,
      belumDirinci,
      instansiCount: instansiSet.size,
      jabatanCount: jabatanSet.size,
      lokasiCount: lokasiSet.size,
    };
  }, [filteredFormasi]);

  // Saved items summary
  const savedItems = useMemo(
    () =>
      savedIds
        .map((id) => allFormasi2026.find((f) => f.id === id))
        .filter((item): item is Formasi2026Item => Boolean(item)),
    [savedIds]
  );

  const savedTotalKuota = useMemo(
    () => savedItems.reduce((sum, item) => sum + item.total_formasi, 0),
    [savedItems]
  );

  const hasActiveFilters = Boolean(
    searchQuery ||
      selectedInstansi ||
      selectedJabatan ||
      selectedLokasi ||
      selectedKebutuhan ||
      selectedProdi ||
      sortBy !== 'default'
  );

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedInstansi('');
    setSelectedJabatan('');
    setSelectedLokasi('');
    setSelectedKebutuhan('');
    setSelectedProdi('');
    setSortBy('default');
    setCurrentPage(1);
  };

  const handleCopySaved = async () => {
    if (savedItems.length === 0) return;
    const lines = [
      `Daftar Formasi CPNS 2026 Pilihan — ${savedItems.length} Unit (${savedTotalKuota} Kuota)`,
      '',
      ...savedItems.map((item, idx) => {
        const noteStr = notes[item.id] ? ` | Catatan: ${notes[item.id]}` : '';
        const detailKuota = item.rincian_kebutuhan_tersedia
          ? ` (Umum: ${item.kebutuhan_umum}, Disabilitas: ${item.kebutuhan_disabilitas}, Papua: ${item.kebutuhan_khusus_papua}${
              item.kebutuhan_cumlaude > 0 ? `, Cumlaude: ${item.kebutuhan_cumlaude}` : ''
            })`
          : '';
        return `${idx + 1}. [${item.instansi}] ${item.jabatan} — ${item.unit_kerja} (${item.lokasi_formasi}) | Kuota: ${item.total_formasi}${detailKuota}${noteStr}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast({
        type: 'success',
        title: 'Ringkasan disalin',
        description: `${savedItems.length} formasi pilihan berhasil disalin ke clipboard.`,
      });
    } catch {
      toast({
        type: 'error',
        title: 'Gagal menyalin',
        description: 'Browser membatasi akses clipboard otomatis.',
      });
    }
  };

  const handleExportSavedJson = () => {
    if (savedItems.length === 0) return;
    const exportData = savedItems.map((item) => ({
      ...item,
      catatan: notes[item.id] || '',
    }));
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'formasi-cpns-2026-pilihan.json';
    a.click();
    URL.revokeObjectURL(url);
    toast({
      type: 'success',
      title: 'File JSON diunduh',
      description: `${savedItems.length} formasi pilihan berhasil diekspor.`,
    });
  };

  const handleClearAllSaved = () => {
    setSavedIds([]);
    setNotes({});
    setConfirmClearAll(false);
    toast({
      type: 'info',
      title: 'Daftar pilihan dikosongkan',
      description: 'Semua formasi yang tersimpan telah dihapus.',
    });
  };

  const modalProdis = useMemo(() => {
    if (!detailItem) return [];
    const list = detailItem.kualifikasi_pendidikan;
    const q = prodiSearchInModal.toLowerCase().trim();
    if (!q) return list;
    return list.filter((p) => p.toLowerCase().includes(q));
  }, [detailItem, prodiSearchInModal]);

  return (
    <section id="formasi-2026" className="space-y-4">
      {/* Section Heading & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Briefcase className="w-5 h-5 text-[var(--color-accent-blue)] shrink-0" />
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            Pemetaan Formasi CPNS 2026
          </h2>
          <Badge variant="info">Terbaru 2026</Badge>
        </div>

        {/* Mode Toggle: All vs Saved */}
        <div className="inline-flex items-center p-0.5 rounded-md bg-[var(--color-surface-1)] border border-[var(--color-border)] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setViewMode('all');
              setConfirmClearAll(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
              viewMode === 'all'
                ? 'bg-[var(--color-surface-3)] text-[var(--color-text)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            Semua Formasi
            <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
              ({formasi2026Meta.totalUnit})
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('saved');
              setConfirmClearAll(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
              viewMode === 'saved'
                ? 'bg-[var(--color-surface-3)] text-[var(--color-text)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 text-[var(--color-warning)]" />
            Tersimpan
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums leading-none ${
                savedIds.length > 0
                  ? 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-text-dim)]'
              }`}
            >
              {savedIds.length}
            </span>
          </button>
        </div>
      </div>

      <Card>
        <div className="space-y-5">
          {/* Intro description */}
          <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
            Eksplorasi pemetaan formasi <strong>CPNS Tahun Anggaran 2026</strong> lintas instansi pusat dan daerah. Cari dan saring berdasarkan instansi, jabatan, wilayah penempatan, jenis kebutuhan, atau program studi Anda, lalu simpan formasi incaran ke daftar pilihan.
          </p>

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
              <p className="text-xs text-[var(--color-text-dim)]">
                {hasActiveFilters || viewMode === 'saved' ? 'Unit Sesuai Filter' : 'Total Unit Penempatan'}
              </p>
              <p className="text-lg font-bold text-[var(--color-text)] mt-1 tabular-nums">
                {filteredFormasi.length.toLocaleString('id-ID')}{' '}
                <span className="text-xs text-[var(--color-text-dim)] font-normal">
                  {hasActiveFilters || viewMode === 'saved'
                    ? `/ ${formasi2026Meta.totalUnit}`
                    : 'unit'}
                </span>
              </p>
              <p className="text-[11px] text-[var(--color-text-dim)] mt-1 tabular-nums">
                Tersebar di {filteredSummary.lokasiCount} wilayah
              </p>
            </div>

            <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
              <p className="text-xs text-[var(--color-text-dim)]">Total Kuota Formasi</p>
              <p className="text-lg font-bold text-[var(--color-success)] mt-1 tabular-nums">
                {filteredSummary.totalKuota.toLocaleString('id-ID')}{' '}
                <span className="text-xs text-[var(--color-success)]/70 font-normal">kursi</span>
              </p>
              <p className="text-[11px] text-[var(--color-text-dim)] mt-1 tabular-nums">
                {filteredSummary.umum +
                  filteredSummary.disabilitas +
                  filteredSummary.papua +
                  filteredSummary.cumlaude ===
                  0 && filteredSummary.belumDirinci > 0
                  ? 'Rincian umum/khusus belum dipisah'
                  : filteredSummary.belumDirinci > 0
                  ? `Umum ${filteredSummary.umum.toLocaleString('id-ID')} · Khusus ${(
                      filteredSummary.disabilitas +
                      filteredSummary.papua +
                      filteredSummary.cumlaude
                    ).toLocaleString('id-ID')} · Lainnya ${filteredSummary.belumDirinci.toLocaleString('id-ID')}`
                  : `Umum ${filteredSummary.umum.toLocaleString('id-ID')} · Disab. ${filteredSummary.disabilitas} · Papua ${filteredSummary.papua}${
                      filteredSummary.cumlaude > 0 ? ` · Cumlaude ${filteredSummary.cumlaude}` : ''
                    }`}
              </p>
            </div>

            <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
              <p className="text-xs text-[var(--color-text-dim)]">Instansi & Jabatan</p>
              <p className="text-lg font-bold text-[var(--color-text)] mt-1 tabular-nums">
                {filteredSummary.instansiCount}{' '}
                <span className="text-xs text-[var(--color-text-dim)] font-normal">instansi</span>
              </p>
              <p className="text-[11px] text-[var(--color-accent-blue)] mt-1 tabular-nums">
                {filteredSummary.jabatanCount} jenis jabatan tersedia
              </p>
            </div>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'saved' ? 'all' : 'saved')}
              className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)] hover:border-[var(--color-border-strong)] transition-colors text-left"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[var(--color-text-dim)]">Formasi Tersimpan</p>
                <BookmarkCheck className="w-4 h-4 text-[var(--color-warning)] shrink-0" />
              </div>
              <p className="text-lg font-bold text-[var(--color-warning)] mt-1 tabular-nums">
                {savedIds.length}{' '}
                <span className="text-xs text-[var(--color-text-dim)] font-normal">pilihan</span>
              </p>
              <p className="text-[11px] text-[var(--color-text-dim)] mt-1 tabular-nums">
                {savedIds.length > 0
                  ? `${savedTotalKuota.toLocaleString('id-ID')} total kuota · ${
                      viewMode === 'saved' ? 'Lihat semua' : 'Buka daftar'
                    }`
                  : 'Klik ikon simpan di tabel'}
              </p>
            </button>
          </div>

          {/* Saved Tab Action Bar */}
          {viewMode === 'saved' && savedItems.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-warning)]/25">
              <div className="text-xs text-[var(--color-text-muted)]">
                Menampilkan <strong className="text-[var(--color-text)]">{savedItems.length}</strong> formasi pilihan dengan total{' '}
                <strong className="text-[var(--color-text)]">{savedTotalKuota.toLocaleString('id-ID')}</strong> kuota. Tersimpan otomatis di browser Anda.
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Button size="sm" variant="secondary" onClick={handleCopySaved}>
                  <Copy className="w-3.5 h-3.5" />
                  Salin Ringkasan
                </Button>
                <Button size="sm" variant="secondary" onClick={handleExportSavedJson}>
                  <Download className="w-3.5 h-3.5" />
                  Unduh JSON
                </Button>
                {confirmClearAll ? (
                  <div className="inline-flex items-center gap-1.5">
                    <Button size="sm" variant="danger" onClick={handleClearAllSaved}>
                      Konfirmasi Hapus
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmClearAll(false)}>
                      Batal
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="danger" onClick={() => setConfirmClearAll(true)}>
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Semua
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Search & Filter Controls */}
          <div className="space-y-3">
            {/* Row 1: Search & Instansi & Program Studi */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="relative lg:col-span-5">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                <Input
                  type="text"
                  placeholder="Cari instansi, unit kerja, wilayah, jabatan, atau prodi..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-8 w-full"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[var(--color-text-dim)] hover:text-[var(--color-text)]"
                    aria-label="Hapus pencarian"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="lg:col-span-3">
                <Select
                  value={selectedInstansi}
                  onChange={setSelectedInstansi}
                  options={instansiOptions}
                  placeholder="Semua Instansi"
                  size="md"
                />
              </div>

              <div className="lg:col-span-4">
                <Select
                  value={selectedProdi}
                  onChange={setSelectedProdi}
                  options={prodiOptions}
                  placeholder="Filter Program Studi"
                  size="md"
                  searchable
                  searchPlaceholder="Cari program studi..."
                />
              </div>
            </div>

            {/* Row 2: Jabatan, Provinsi, Jenis Kebutuhan, Urutan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Select
                value={selectedJabatan}
                onChange={setSelectedJabatan}
                options={jabatanOptions}
                placeholder="Semua Jabatan"
                size="md"
                searchable
                searchPlaceholder="Cari jabatan..."
              />
              <Select
                value={selectedLokasi}
                onChange={setSelectedLokasi}
                options={lokasiOptions}
                placeholder="Semua Provinsi / Wilayah"
                size="md"
                searchable
                searchPlaceholder="Cari provinsi / wilayah..."
              />
              <Select
                value={selectedKebutuhan}
                onChange={setSelectedKebutuhan}
                options={kebutuhanOptions}
                placeholder="Semua Jenis Kebutuhan"
                size="md"
              />
              <Select
                value={sortBy}
                onChange={setSortBy}
                options={sortOptions}
                placeholder="Urutkan"
                size="md"
              />
            </div>

            {/* Active Filters Indicator */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--color-text-dim)]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>
                    Menampilkan <strong className="text-[var(--color-text)]">{filteredFormasi.length}</strong> unit (
                    <strong className="text-[var(--color-text)]">{filteredSummary.totalKuota.toLocaleString('id-ID')}</strong> formasi)
                  </span>
                  {selectedInstansi && (
                    <Badge variant="default" className="gap-1">
                      <Landmark className="w-3 h-3" />
                      {selectedInstansi}
                      <button
                        type="button"
                        onClick={() => setSelectedInstansi('')}
                        className="ml-0.5 hover:text-[var(--color-text)]"
                        aria-label="Hapus filter instansi"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  )}
                  {selectedProdi && (
                    <Badge variant="info" className="gap-1">
                      <GraduationCap className="w-3 h-3" />
                      {selectedProdi}
                      <button
                        type="button"
                        onClick={() => setSelectedProdi('')}
                        className="ml-0.5 hover:text-[var(--color-text)]"
                        aria-label="Hapus filter prodi"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={resetFilters}
                  className="h-7 px-2 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Filter
                </Button>
              </div>
            )}
          </div>

          {/* Formations Table / Empty States */}
          {viewMode === 'saved' && savedIds.length === 0 ? (
            <div className="py-12 px-6 text-center rounded-md border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-2)]/50">
              <Bookmark className="w-8 h-8 text-[var(--color-text-dim)] mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Belum ada formasi yang disimpan
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-1 max-w-md mx-auto leading-relaxed">
                Klik tombol simpan di sebelah kiri setiap baris formasi untuk menyimpannya sebagai daftar incaran CPNS 2026 Anda.
              </p>
              <Button
                size="sm"
                variant="primary"
                className="mt-4"
                onClick={() => setViewMode('all')}
              >
                Jelajahi Semua Formasi 2026
              </Button>
            </div>
          ) : (
            <div className="border border-[var(--color-border)] rounded-md overflow-hidden bg-[var(--color-surface-2)]">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-3)]">
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center w-12">
                        Simpan
                      </th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] min-w-[260px]">
                        Instansi, Jabatan & Unit Kerja
                      </th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] whitespace-nowrap min-w-[130px]">
                        Wilayah
                      </th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap min-w-[165px]">
                        Rincian Kebutuhan
                      </th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">
                        Total
                      </th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right whitespace-nowrap min-w-[135px]">
                        Kualifikasi Prodi
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedItems.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="p-8 text-center text-[var(--color-text-dim)]"
                        >
                          Tidak ada formasi yang cocok dengan kriteria pencarian atau filter saat ini.
                        </td>
                      </tr>
                    ) : (
                      paginatedItems.map((item) => {
                        const isSaved = savedSet.has(item.id);
                        const itemNote = notes[item.id];

                        return (
                          <tr
                            key={item.id}
                            className={`border-b border-[var(--color-border)] hover:bg-[var(--color-surface-1)] transition-colors ${
                              isSaved ? 'bg-[var(--color-warning)]/[0.03]' : ''
                            }`}
                          >
                            {/* Save Button */}
                            <td className="p-2.5 text-center align-middle">
                              <button
                                type="button"
                                onClick={() => toggleSave(item)}
                                title={isSaved ? 'Hapus dari formasi tersimpan' : 'Simpan formasi ini'}
                                aria-label={isSaved ? 'Hapus dari formasi tersimpan' : 'Simpan formasi ini'}
                                className={`inline-flex items-center justify-center w-8 h-8 rounded-md border transition-colors ${
                                  isSaved
                                    ? 'bg-[var(--color-warning)]/15 border-[var(--color-warning)]/40 text-[var(--color-warning)] hover:bg-[var(--color-warning)]/25'
                                    : 'bg-[var(--color-surface-1)] border-[var(--color-border)] text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:border-[var(--color-border-strong)]'
                                }`}
                              >
                                {isSaved ? (
                                  <BookmarkCheck className="w-4 h-4" />
                                ) : (
                                  <Bookmark className="w-4 h-4" />
                                )}
                              </button>
                            </td>

                            {/* Instansi, Jabatan & Unit */}
                            <td className="p-2.5 align-middle">
                              <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                <Badge variant="info" className="h-5 px-1.5 text-[10px]">
                                  {item.jabatan}
                                </Badge>
                                <Badge variant="muted" className="h-5 px-1.5 text-[10px]">
                                  {item.instansi}
                                </Badge>
                              </div>
                              <p className="font-semibold text-[var(--color-text)] leading-snug">
                                {item.unit_kerja}
                              </p>
                              <p
                                className="text-[11px] text-[var(--color-text-dim)] mt-0.5 truncate max-w-[360px]"
                                title={item.unit_eselon_1}
                              >
                                {item.unit_eselon_1}
                              </p>
                              {itemNote && (
                                <p
                                  className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded bg-[var(--color-surface-1)] border border-[var(--color-border)] text-[11px] text-[var(--color-warning)] max-w-[320px] truncate"
                                  title={itemNote}
                                >
                                  <StickyNote className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{itemNote}</span>
                                </p>
                              )}
                            </td>

                            {/* Lokasi */}
                            <td className="p-2.5 align-middle whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 text-[var(--color-text-muted)]">
                                <MapPin className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0" />
                                {item.lokasi_formasi}
                              </span>
                            </td>

                            {/* Rincian Kebutuhan */}
                            <td className="p-2.5 align-middle text-center whitespace-nowrap">
                              {!item.rincian_kebutuhan_tersedia ? (
                                <span
                                  className="inline-flex items-center px-2 py-0.5 rounded text-[11px] bg-[var(--color-surface-1)] border border-[var(--color-border)] text-[var(--color-text-dim)]"
                                  title="Rincian kuota umum/khusus belum dipisah pada sumber data"
                                >
                                  Belum dirinci
                                </span>
                              ) : (
                                <div className="inline-flex items-center justify-center gap-1.5 flex-wrap">
                                  {item.kebutuhan_umum > 0 && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] bg-[var(--color-surface-1)] border border-[var(--color-border)] text-[var(--color-text-muted)] tabular-nums">
                                      Umum {item.kebutuhan_umum}
                                    </span>
                                  )}
                                  {item.kebutuhan_disabilitas > 0 && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] border border-[var(--color-accent-blue)]/30 text-[var(--color-accent-blue)] tabular-nums">
                                      Disab. {item.kebutuhan_disabilitas}
                                    </span>
                                  )}
                                  {item.kebutuhan_khusus_papua > 0 && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] border border-[var(--color-warning)]/30 text-[var(--color-warning)] tabular-nums">
                                      Papua {item.kebutuhan_khusus_papua}
                                    </span>
                                  )}
                                  {item.kebutuhan_cumlaude > 0 && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] border border-[var(--color-success)]/30 text-[var(--color-success)] tabular-nums">
                                      Cumlaude {item.kebutuhan_cumlaude}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            {/* Total Formasi */}
                            <td className="p-2.5 align-middle text-center whitespace-nowrap">
                              <span className="text-sm font-bold text-[var(--color-text)] tabular-nums">
                                {item.total_formasi}
                              </span>
                            </td>

                            {/* Prodi & Detail */}
                            <td className="p-2.5 align-middle text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                                  {item.jumlah_prodi_diterima} prodi
                                </span>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => setDetailItem(item)}
                                  className="h-7 px-2.5 text-[11px]"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Detail
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              {filteredFormasi.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5 border-t border-[var(--color-border)] bg-[var(--color-surface-3)]/40 text-xs text-[var(--color-text-muted)]">
                  <span className="tabular-nums">
                    Menampilkan {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filteredFormasi.length)} dari{' '}
                    {filteredFormasi.length.toLocaleString('id-ID')} unit penempatan
                  </span>

                  {totalPages > 1 && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="h-7 px-2"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Prev
                      </Button>
                      <span className="px-2 text-xs tabular-nums text-[var(--color-text)]">
                        Hal. {safePage} / {totalPages}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={safePage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="h-7 px-2"
                      >
                        Next
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Formation Detail & Personal Note Modal */}
      <Modal
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem ? detailItem.unit_kerja : ''}
        description={detailItem ? detailItem.unit_penempatan_lengkap : ''}
        maxWidth="2xl"
      >
        {detailItem && (
          <div className="space-y-5">
            {/* Key Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                <p className="text-[11px] text-[var(--color-text-dim)] flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5" /> Instansi
                </p>
                <p className="text-sm font-semibold text-[var(--color-text)] mt-1">
                  {detailItem.instansi}
                </p>
              </div>
              <div className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                <p className="text-[11px] text-[var(--color-text-dim)] flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" /> Jabatan Formasi
                </p>
                <p className="text-sm font-semibold text-[var(--color-text)] mt-1">
                  {detailItem.jabatan}
                </p>
              </div>
              <div className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                <p className="text-[11px] text-[var(--color-text-dim)] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" /> Wilayah & Unit
                </p>
                <p className="text-sm font-semibold text-[var(--color-text)] mt-1">
                  {detailItem.lokasi_formasi} — {detailItem.unit_eselon_1}
                </p>
              </div>
            </div>

            {/* Quota Breakdown */}
            {detailItem.rincian_kebutuhan_tersedia ? (
              <div
                className={`grid grid-cols-2 ${
                  detailItem.kebutuhan_cumlaude > 0 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
                } gap-2.5`}
              >
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-center">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Total Formasi</p>
                  <p className="text-lg font-bold text-[var(--color-success)] mt-0.5 tabular-nums">
                    {detailItem.total_formasi}
                  </p>
                </div>
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-center">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Kebutuhan Umum</p>
                  <p className="text-lg font-bold text-[var(--color-text)] mt-0.5 tabular-nums">
                    {detailItem.kebutuhan_umum}
                  </p>
                </div>
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-center">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Disabilitas</p>
                  <p className="text-lg font-bold text-[var(--color-accent-blue)] mt-0.5 tabular-nums">
                    {detailItem.kebutuhan_disabilitas}
                  </p>
                </div>
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-center">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Khusus Papua</p>
                  <p className="text-lg font-bold text-[var(--color-warning)] mt-0.5 tabular-nums">
                    {detailItem.kebutuhan_khusus_papua}
                  </p>
                </div>
                {detailItem.kebutuhan_cumlaude > 0 && (
                  <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-center">
                    <p className="text-[11px] text-[var(--color-text-dim)]">Cumlaude</p>
                    <p className="text-lg font-bold text-[var(--color-success)] mt-0.5 tabular-nums">
                      {detailItem.kebutuhan_cumlaude}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] text-[var(--color-text-dim)]">Total Formasi Dibuka</p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    Rincian kuota Umum / Disabilitas / Khusus belum dipisahkan pada sumber data instansi ini.
                  </p>
                </div>
                <p className="text-xl font-bold text-[var(--color-success)] tabular-nums shrink-0">
                  {detailItem.total_formasi}{' '}
                  <span className="text-xs font-normal text-[var(--color-text-dim)]">kursi</span>
                </p>
              </div>
            )}

            {/* Personal Note & Save Control */}
            <div className="p-4 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-[var(--color-text)] flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5 text-[var(--color-warning)]" />
                  Catatan Pribadi (opsional)
                </label>
                <Button
                  size="sm"
                  variant={savedSet.has(detailItem.id) ? 'secondary' : 'primary'}
                  onClick={() => toggleSave(detailItem)}
                >
                  {savedSet.has(detailItem.id) ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5 text-[var(--color-warning)]" />
                      Tersimpan di Pilihan
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5" />
                      Simpan Formasi
                    </>
                  )}
                </Button>
              </div>
              <div className="flex gap-2">
                <Input
                  type="text"
                  placeholder="Contoh: Prioritas 1 — dekat domisili / peluang kuota besar"
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      saveNoteForItem(detailItem.id, draftNote);
                    }
                  }}
                />
                <Button
                  size="md"
                  variant="secondary"
                  onClick={() => saveNoteForItem(detailItem.id, draftNote)}
                  className="shrink-0"
                >
                  <Check className="w-4 h-4" />
                  Simpan Catatan
                </Button>
              </div>
            </div>

            {/* Kualifikasi Pendidikan List */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[var(--color-text-muted)]" />
                  Kualifikasi Pendidikan Diterima ({detailItem.jumlah_prodi_diterima} Program Studi)
                </h4>
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-dim)]" />
                  <Input
                    type="text"
                    placeholder="Cek prodi Anda..."
                    value={prodiSearchInModal}
                    onChange={(e) => setProdiSearchInModal(e.target.value)}
                    className="pl-8 h-8 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                {modalProdis.length === 0 ? (
                  <p className="text-xs text-[var(--color-text-dim)] py-2">
                    Program studi "{prodiSearchInModal}" tidak termasuk dalam daftar kualifikasi formasi ini.
                  </p>
                ) : (
                  modalProdis.map((prodi) => {
                    const isHighlighted =
                      selectedProdi === prodi ||
                      (prodiSearchInModal.trim().length > 0 &&
                        prodi.toLowerCase().includes(prodiSearchInModal.toLowerCase().trim()));
                    return (
                      <span
                        key={prodi}
                        className={`inline-flex items-center px-2.5 py-1 rounded text-xs border ${
                          isHighlighted
                            ? 'bg-[var(--color-accent-blue)]/15 border-[var(--color-accent-blue)]/40 text-[var(--color-text)] font-medium'
                            : 'bg-[var(--color-surface-1)] border-[var(--color-border)] text-[var(--color-text-muted)]'
                        }`}
                      >
                        {prodi}
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
