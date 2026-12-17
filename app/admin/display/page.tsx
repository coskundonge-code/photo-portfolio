'use client';

import { useState, useEffect, useMemo, useCallback, memo } from 'react';
import Image from 'next/image';
import {
  Loader2,
  Home,
  LayoutGrid,
  Eye,
  EyeOff,
  X,
  Plus,
  ArrowUpToLine,
  Save,
  RotateCcw,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { getPhotos, getAllProjects, savePhotoDisplay, PhotoDisplayPatch } from '@/lib/supabase';
import { sortByHomeOrder, isShownOnWork, reorderSubset } from '@/lib/gallery';
import { DISPLAY_SETUP_SQL, supabaseSqlEditorUrl } from '@/lib/displaySetup';
import cloudinaryLoader from '@/lib/cloudinaryLoader';
import { refreshPublicSite } from '@/lib/revalidate';
import { Photo, Project } from '@/lib/types';

type Tab = 'home' | 'work';
/** 'all' = tüm fotoğraflar, 'none' = projesi olmayanlar, diğerleri proje kimliği */
type ProjectFilter = string;

type Status = { kind: 'success' | 'error'; text: string } | null;

const sameOrder = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

const matchesProject = (photo: Photo, filter: ProjectFilter) =>
  filter === 'all' ? true : filter === 'none' ? !photo.project_id : photo.project_id === filter;

/** Veritabanındaki durumdan düzenlenebilir taslak çıkarır. */
const draftFromPhotos = (photos: Photo[]) => ({
  workIds: photos.map((p) => p.id),
  homeIds: sortByHomeOrder(photos.filter((p) => p.is_featured)).map((p) => p.id),
  hiddenIds: new Set(photos.filter((p) => !isShownOnWork(p)).map((p) => p.id)),
});

// ---------------------------------------------------------------------------
// Sürüklenebilir fotoğraf kartı
// ---------------------------------------------------------------------------

interface SortableTileProps {
  photo: Photo;
  position: number;
  mode: Tab;
  hiddenOnWork: boolean;
  canReorder: boolean;
  canHide: boolean;
  onMoveToTop: (id: string) => void;
  onRemoveFromHome: (id: string) => void;
  onToggleHidden: (id: string) => void;
}

const tileButton =
  'p-1.5 rounded-md bg-black/70 text-white hover:bg-black transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

// memo: bir kartı değiştirmek yalnızca o kartı yeniden çizsin (100+ kart var)
const SortableTile = memo(function SortableTile({
  photo,
  position,
  mode,
  hiddenOnWork,
  canReorder,
  canHide,
  onMoveToTop,
  onRemoveFromHome,
  onToggleHidden,
}: SortableTileProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: photo.id,
    disabled: !canReorder,
  });
  // Kartın kendisi tutamaçtır. Etkinleştirici olarak işaretlenince içteki düğmelerde
  // Enter/Boşluk sürüklemeyi başlatmaz, düğmenin kendi işini yapar.
  const setRefs = useCallback(
    (el: HTMLDivElement | null) => {
      setNodeRef(el);
      setActivatorNodeRef(el);
    },
    [setNodeRef, setActivatorNodeRef]
  );

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <div
      ref={setRefs}
      style={style}
      {...attributes}
      {...listeners}
      className={`relative rounded-lg overflow-hidden bg-neutral-900 border select-none outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
        isDragging ? 'border-blue-500 shadow-2xl shadow-black opacity-90' : 'border-neutral-800'
      } ${canReorder ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      <div className="relative aspect-square bg-neutral-950">
        <Image
          loader={cloudinaryLoader}
          src={photo.url}
          alt={photo.title || ''}
          fill
          quality={60}
          sizes="(max-width: 768px) 33vw, 200px"
          draggable={false}
          className={`object-cover pointer-events-none ${hiddenOnWork ? 'opacity-25 grayscale' : ''}`}
        />

        <span className="absolute top-1.5 left-1.5 min-w-[1.75rem] px-1.5 py-0.5 rounded-md bg-black/75 text-xs font-medium text-white text-center tabular-nums">
          {position}
        </span>

        <div className="absolute top-1.5 right-1.5 flex gap-1">
          {canReorder && position > 1 && (
            <button
              type="button"
              onClick={() => onMoveToTop(photo.id)}
              className={tileButton}
              title="En başa al"
              aria-label="En başa al"
            >
              <ArrowUpToLine className="w-3.5 h-3.5" />
            </button>
          )}
          {mode === 'home' ? (
            <button
              type="button"
              onClick={() => onRemoveFromHome(photo.id)}
              className={`${tileButton} hover:bg-red-600`}
              title="Ana sayfadan çıkar"
              aria-label="Ana sayfadan çıkar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggleHidden(photo.id)}
              disabled={!canHide}
              className={tileButton}
              title={
                !canHide
                  ? 'Gizlemek için önce sayfanın üstündeki kurulumu yapın'
                  : hiddenOnWork
                    ? "Work'te göster"
                    : "Work'te gizle"
              }
              aria-label={hiddenOnWork ? "Work'te göster" : "Work'te gizle"}
            >
              {hiddenOnWork ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        {hiddenOnWork && (
          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-neutral-800 text-[11px] text-neutral-300">
            Work&apos;te gizli
          </span>
        )}
      </div>
      <p className="px-2 py-1.5 text-xs text-neutral-400 truncate">{photo.title || 'Başlıksız'}</p>
    </div>
  );
});

// ---------------------------------------------------------------------------
// Sayfa
// ---------------------------------------------------------------------------

export default function AdminDisplayPage() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  // Taslak (Kaydet'e basılana kadar yalnızca bu sayfada)
  const [workIds, setWorkIds] = useState<string[]>([]);
  const [homeIds, setHomeIds] = useState<string[]>([]);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());

  const [tab, setTab] = useState<Tab>('home');
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>('all');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  const load = useCallback(async () => {
    const [photosData, projectsData] = await Promise.all([getPhotos(), getAllProjects()]);
    const draft = draftFromPhotos(photosData);
    setPhotos(photosData);
    setProjects(projectsData);
    setWorkIds(draft.workIds);
    setHomeIds(draft.homeIds);
    setHiddenIds(draft.hiddenIds);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const photosById = useMemo(() => new Map(photos.map((p) => [p.id, p])), [photos]);

  // Ana sayfa sırası ve Work'te gizleme için gereken sütunlar veritabanında var mı?
  const hasDisplayColumns =
    photos.length === 0 || ('home_order' in photos[0] && 'show_on_work' in photos[0]);
  const showSetup = !hasDisplayColumns || setupNeeded;

  const homeSet = useMemo(() => new Set(homeIds), [homeIds]);

  // Sütunlar yokken ana sayfa ayrı sıralanamaz; sitede Work sırasıyla görünür, burada da öyle gösterilir.
  const homeList = useMemo(
    () => (hasDisplayColumns ? homeIds : workIds.filter((id) => homeSet.has(id))),
    [hasDisplayColumns, homeIds, workIds, homeSet]
  );

  const original = useMemo(() => draftFromPhotos(photos), [photos]);

  // Veritabanına yazılacak değişiklikler (yalnızca farklı olan alanlar)
  const patches = useMemo<PhotoDisplayPatch[]>(() => {
    const workChanged = !sameOrder(workIds, original.workIds);
    const workIndex = new Map(workIds.map((id, i) => [id, i]));
    const homeIndex = new Map(homeList.map((id, i) => [id, i]));
    const result: PhotoDisplayPatch[] = [];

    for (const photo of photos) {
      const patch: PhotoDisplayPatch = { id: photo.id };
      const onHome = homeIndex.has(photo.id);

      if (photo.is_featured !== onHome) patch.is_featured = onHome;

      if (hasDisplayColumns) {
        const wantHomeOrder = onHome ? homeIndex.get(photo.id)! : null;
        if ((photo.home_order ?? null) !== wantHomeOrder) patch.home_order = wantHomeOrder;

        const wantShown = !hiddenIds.has(photo.id);
        if (isShownOnWork(photo) !== wantShown) patch.show_on_work = wantShown;
      }

      if (workChanged) {
        const wantOrder = workIndex.get(photo.id)!;
        if (photo.order_index !== wantOrder) patch.order_index = wantOrder;
      }

      if (Object.keys(patch).length > 1) result.push(patch);
    }
    return result;
  }, [photos, original, workIds, homeList, hiddenIds, hasDisplayColumns]);

  const isDirty = patches.length > 0;

  // Kaydedilmemiş değişiklik varken sayfadan çıkarken uyar
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  // Bir değişiklik yapılınca eski "Kaydedildi" mesajını kaldır
  useEffect(() => {
    if (isDirty) setStatus((s) => (s?.kind === 'success' ? null : s));
  }, [isDirty]);

  // --- Work: proje filtresi -------------------------------------------------
  const workList = useMemo(
    () => workIds.filter((id) => {
      const photo = photosById.get(id);
      return photo ? matchesProject(photo, projectFilter) : false;
    }),
    [workIds, photosById, projectFilter]
  );

  const projectCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let none = 0;
    for (const photo of photos) {
      if (photo.project_id) counts.set(photo.project_id, (counts.get(photo.project_id) ?? 0) + 1);
      else none++;
    }
    return { counts, none };
  }, [photos]);

  const visibleOnWorkCount = workIds.length - hiddenIds.size;

  // --- Eylemler ---------------------------------------------------------------
  const addToHome = useCallback((id: string) => {
    setHomeIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const removeFromHome = useCallback((id: string) => {
    setHomeIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const toggleHidden = useCallback((id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const moveHomeToTop = useCallback((id: string) => {
    setHomeIds((prev) => [id, ...prev.filter((x) => x !== id)]);
  }, []);

  const moveWorkToTop = useCallback(
    (id: string) => {
      setWorkIds((prev) => {
        const subset = prev.filter((x) => {
          const photo = photosById.get(x);
          return photo ? matchesProject(photo, projectFilter) : false;
        });
        return reorderSubset(prev, [id, ...subset.filter((x) => x !== id)]);
      });
    },
    [photosById, projectFilter]
  );

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Dokunmatik ekranda basılı tutunca sürüklenir; kısa dokunuş sayfayı kaydırır
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleHomeDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    setHomeIds((prev) => arrayMove(prev, prev.indexOf(String(active.id)), prev.indexOf(String(over.id))));
  };

  const handleWorkDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const subset = arrayMove(workList, workList.indexOf(String(active.id)), workList.indexOf(String(over.id)));
    setWorkIds((prev) => reorderSubset(prev, subset));
  };

  const discardChanges = () => {
    setWorkIds(original.workIds);
    setHomeIds(original.homeIds);
    setHiddenIds(original.hiddenIds);
    setStatus(null);
  };

  const handleSave = async () => {
    if (!isDirty || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      const result = await savePhotoDisplay(patches);
      if (result.saved.length > 0) refreshPublicSite();

      if (result.failed.length === 0) {
        await load();
        setSetupNeeded(false);
        setStatus({ kind: 'success', text: 'Kaydedildi. Site birkaç saniye içinde güncellenir.' });
      } else {
        // Taslak korunur: kurulum yapıldıktan sonra tekrar Kaydet'e basmak yeterli
        setSetupNeeded(true);
        setStatus({
          kind: 'error',
          text: `${result.failed.length} fotoğraf kaydedilemedi. ${result.error ?? ''}`.trim(),
        });
      }
    } catch (error) {
      console.error('Display save error:', error);
      setStatus({ kind: 'error', text: 'Kaydederken beklenmeyen bir hata oluştu. Tekrar deneyin.' });
    } finally {
      setSaving(false);
    }
  };

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(DISPLAY_SETUP_SQL);
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 2000);
    } catch {
      setSqlCopied(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-neutral-400" />
      </div>
    );
  }

  const availableForHome = workIds.filter((id) => !homeSet.has(id));

  return (
    <div className="pb-28">
      {/* Başlık */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">Ana Sayfa &amp; Work</h1>
          <p className="text-neutral-400 mt-1 max-w-2xl">
            Hangi fotoğrafın nerede ve hangi sırayla görüneceğini buradan belirleyin. Sürükleyip bırakın,
            sonra <span className="text-white">Kaydet</span>&apos;e basın.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-700 rounded-lg"
          >
            Ana sayfa <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="/work"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-700 rounded-lg"
          >
            Work <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Tek seferlik veritabanı kurulumu */}
      {showSetup && (
        <div className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-amber-200">Tek seferlik veritabanı kurulumu gerekli</h2>
              <p className="text-sm text-amber-100/80 mt-1">
                {hasDisplayColumns
                  ? 'Veritabanı yönetim panelinin kaydetmesine izin vermiyor.'
                  : 'Ana sayfa için ayrı sıralama ve Work’te gizleme, veritabanına iki sütun eklenince açılır. O zamana kadar ana sayfaya fotoğraf ekleyip çıkarabilir ve Work sırasını değiştirebilirsiniz; ana sayfa Work sırasını izler.'}
              </p>
              <ol className="text-sm text-amber-100/90 mt-3 space-y-2 list-decimal list-inside">
                <li>
                  Kurulum SQL&apos;ini kopyalayın:{' '}
                  <button
                    type="button"
                    onClick={copySql}
                    className="inline-flex items-center gap-1.5 ml-1 px-2.5 py-1 rounded-md bg-amber-400 text-neutral-950 font-medium hover:bg-amber-300"
                  >
                    {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {sqlCopied ? 'Kopyalandı' : "SQL'i kopyala"}
                  </button>
                </li>
                <li>
                  <a
                    href={supabaseSqlEditorUrl()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-white"
                  >
                    Supabase SQL Editor&apos;ü açın <ExternalLink className="w-3.5 h-3.5" />
                  </a>{' '}
                  → yapıştırın → <strong>Run</strong>.
                </li>
                <li>Bu sayfayı yenileyin{isDirty ? ' ve Kaydet’e tekrar basın (düzeniniz bu sekmede duruyor)' : ''}.</li>
              </ol>
              <details className="mt-3">
                <summary className="text-xs text-amber-200/70 cursor-pointer hover:text-amber-100">SQL&apos;i göster</summary>
                <pre className="mt-2 p-3 rounded-lg bg-neutral-950 text-[11px] leading-relaxed text-neutral-300 overflow-x-auto">
                  {DISPLAY_SETUP_SQL}
                </pre>
              </details>
            </div>
          </div>
        </div>
      )}

      {/* Sekmeler */}
      <div className="flex gap-1 mb-6 border-b border-neutral-800" role="tablist">
        {([
          { id: 'home', label: 'Ana Sayfa', icon: Home, count: homeList.length },
          { id: 'work', label: 'Work', icon: LayoutGrid, count: visibleOnWorkCount },
        ] as const).map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-3 -mb-px border-b-2 transition-colors ${
              tab === id ? 'border-white text-white' : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
            <span className="text-xs px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300 tabular-nums">{count}</span>
          </button>
        ))}
      </div>

      {tab === 'home' ? (
        <>
          {/* Ana sayfadakiler */}
          <section className="mb-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <h2 className="text-lg font-medium text-white">Ana sayfada görünenler</h2>
              <p className="text-sm text-neutral-500">
                {hasDisplayColumns
                  ? 'Sürükleyerek sıralayın · ✕ ile ana sayfadan çıkarın'
                  : '✕ ile ana sayfadan çıkarın · sıralama Work sırasını izler'}
              </p>
            </div>

            {homeList.length === 0 ? (
              <div className="rounded-lg border border-dashed border-neutral-700 p-8 text-center text-sm text-neutral-400">
                Ana sayfa için fotoğraf seçilmedi. Bu durumda ana sayfada Work&apos;teki fotoğrafların tamamı, Work
                sırasıyla görünür. Aşağıdan fotoğraf ekleyin.
              </div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleHomeDragEnd}>
                <SortableContext items={homeList} strategy={rectSortingStrategy}>
                  <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                    {homeList.map((id, index) => {
                      const photo = photosById.get(id);
                      if (!photo) return null;
                      return (
                        <SortableTile
                          key={id}
                          photo={photo}
                          position={index + 1}
                          mode="home"
                          hiddenOnWork={false}
                          canReorder={hasDisplayColumns}
                          canHide={false}
                          onMoveToTop={moveHomeToTop}
                          onRemoveFromHome={removeFromHome}
                          onToggleHidden={toggleHidden}
                        />
                      );
                    })}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </section>

          {/* Eklenebilecekler */}
          <section>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <h2 className="text-lg font-medium text-white">
                Eklenebilecek fotoğraflar <span className="text-neutral-500 text-base">({availableForHome.length})</span>
              </h2>
              <p className="text-sm text-neutral-500">Tıklayınca ana sayfanın sonuna eklenir</p>
            </div>
            <div className="grid grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2">
              {availableForHome.map((id) => {
                const photo = photosById.get(id);
                if (!photo) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => addToHome(id)}
                    title={`${photo.title || 'Başlıksız'} — ana sayfaya ekle`}
                    className="group relative aspect-square rounded-md overflow-hidden bg-neutral-900 border border-neutral-800 hover:border-white focus-visible:ring-2 focus-visible:ring-blue-500 outline-none"
                  >
                    <Image
                      loader={cloudinaryLoader}
                      src={photo.url}
                      alt={photo.title || ''}
                      fill
                      quality={50}
                      sizes="120px"
                      className="object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                      <Plus className="w-6 h-6 text-white" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      ) : (
        <section>
          {/* Proje filtresi */}
          {(projects.length > 1 || projectCounts.none > 0) && (
            <div className="flex flex-wrap gap-2 mb-4">
              {[
                { id: 'all', label: 'Tümü', count: photos.length },
                ...projects.map((p) => ({
                  id: p.id,
                  label: p.is_visible ? p.title : `${p.title} (gizli proje)`,
                  count: projectCounts.counts.get(p.id) ?? 0,
                })),
                ...(projectCounts.none > 0 ? [{ id: 'none', label: 'Projesiz', count: projectCounts.none }] : []),
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setProjectFilter(chip.id)}
                  className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                    projectFilter === chip.id
                      ? 'bg-white text-neutral-950 border-white'
                      : 'border-neutral-700 text-neutral-300 hover:border-neutral-500'
                  }`}
                >
                  {chip.label} <span className="opacity-60 tabular-nums">{chip.count}</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <h2 className="text-lg font-medium text-white">
              Work sırası{' '}
              <span className="text-neutral-500 text-base">
                ({visibleOnWorkCount} görünür{hiddenIds.size > 0 ? ` · ${hiddenIds.size} gizli` : ''})
              </span>
            </h2>
            <p className="text-sm text-neutral-500">
              Sürükleyerek sıralayın{hasDisplayColumns ? ' · göz simgesiyle Work’te gizleyin / gösterin' : ''}
            </p>
          </div>

          {workList.length === 0 ? (
            <div className="rounded-lg border border-dashed border-neutral-700 p-8 text-center text-sm text-neutral-400">
              Bu projede fotoğraf yok.
            </div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleWorkDragEnd}>
              <SortableContext items={workList} strategy={rectSortingStrategy}>
                <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                  {workList.map((id, index) => {
                    const photo = photosById.get(id);
                    if (!photo) return null;
                    return (
                      <SortableTile
                        key={id}
                        photo={photo}
                        position={index + 1}
                        mode="work"
                        hiddenOnWork={hiddenIds.has(id)}
                        canReorder
                        canHide={hasDisplayColumns}
                        onMoveToTop={moveWorkToTop}
                        onRemoveFromHome={removeFromHome}
                        onToggleHidden={toggleHidden}
                      />
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </section>
      )}

      {/* Kaydet çubuğu */}
      {(isDirty || saving || status) && (
        <div className="fixed bottom-0 left-64 right-0 z-40 border-t border-neutral-800 bg-neutral-900/95 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3 px-8 py-4">
            <div className="text-sm min-w-0">
              {status ? (
                <span
                  className={`flex items-center gap-2 ${status.kind === 'success' ? 'text-green-400' : 'text-red-400'}`}
                >
                  {status.kind === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  {status.text}
                </span>
              ) : (
                <span className="text-neutral-300">Kaydedilmemiş değişiklikler var</span>
              )}
            </div>
            <div className="flex gap-2">
              {isDirty && (
                <button
                  type="button"
                  onClick={discardChanges}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-700 rounded-lg disabled:opacity-50"
                >
                  <RotateCcw className="w-4 h-4" />
                  Geri al
                </button>
              )}
              {isDirty ? (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? 'Kaydediliyor…' : 'Kaydet'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatus(null)}
                  className="p-2 text-neutral-400 hover:text-white"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
