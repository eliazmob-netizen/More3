import { useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Check,
  Clock,
  Compass,
  Pencil,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import type { CustomPresetSlot, PresetId } from '../simulation/types';

interface PresetsModalProps {
  isOpen: boolean;
  activePresetId: PresetId;
  customSlots: CustomPresetSlot[];
  onClose: () => void;
  onSelectPreset: (id: PresetId) => void;
  onSaveCustomSlot: (id: CustomPresetSlot['id']) => void;
  onRenameCustomSlot: (id: CustomPresetSlot['id'], newName: string) => void;
  onOpenGuide: () => void;
}

interface MainPresetMeta {
  id: Extract<PresetId, 'auto_full' | 'auto_clear_time' | 'clear_noon' | 'daily_sunset'>;
  numberLabel: string;
  title: string;
  description: string;
  badge: string;
  accentClass: string;
  icon: typeof Sparkles;
}

const MAIN_PRESETS: MainPresetMeta[] = [
  {
    id: 'auto_full',
    numberLabel: '1',
    title: 'Живая природа · Авто',
    description:
      'Погода и время как в реальности по вашему месту. Экран 1, вода и небо 50/50, маяк в правой четверти, все корабли по очереди.',
    badge: 'Реальная погода и часы',
    accentClass: 'text-sky-300 border-sky-400/35 bg-sky-500/15',
    icon: Compass,
  },
  {
    id: 'auto_clear_time',
    numberLabel: '2',
    title: 'Ясное время · Живые часы',
    description:
      'Время идёт по реальным часам, но погода всегда ясная: слабый ветер, 25% облаков, ровный горизонт 50/50. Экран 1.',
    badge: 'Часы + ясное небо',
    accentClass: 'text-teal-300 border-teal-400/35 bg-teal-500/15',
    icon: Clock,
  },
  {
    id: 'clear_noon',
    numberLabel: '3',
    title: 'Солнечный полдень',
    description:
      'Всегда 12:00 дня и чистое ясное море (слабый ветер, облака 25%) без смены времени суток. Фиксированный экран 1.',
    badge: 'Всегда 12:00',
    accentClass: 'text-amber-300 border-amber-400/35 bg-amber-500/15',
    icon: Sun,
  },
  {
    id: 'daily_sunset',
    numberLabel: '4',
    title: 'Закатная коллекция',
    description:
      'Вечный закат у маяка: каждые 24 часа автоматически включается следующий вариант палитры заката. Экономный экран 1.',
    badge: 'Новый закат каждые 24 ч',
    accentClass: 'text-orange-300 border-orange-400/35 bg-orange-500/15',
    icon: Sunset,
  },
];

export function PresetsModal({
  isOpen,
  activePresetId,
  customSlots,
  onClose,
  onSelectPreset,
  onSaveCustomSlot,
  onRenameCustomSlot,
  onOpenGuide,
}: PresetsModalProps) {
  const [editingId, setEditingId] = useState<CustomPresetSlot['id'] | null>(null);
  const [draftName, setDraftName] = useState('');

  if (!isOpen) return null;

  const beginRename = (slot: CustomPresetSlot) => {
    setEditingId(slot.id);
    setDraftName(slot.name);
  };

  const commitRename = (slotId: CustomPresetSlot['id']) => {
    const clean = draftName.trim();
    if (clean) {
      onRenameCustomSlot(slotId, clean);
    }
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5">
      <section
        aria-label="Выбор режима и предустановок"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/20 bg-[#081322]/94 shadow-[0_24px_70px_rgba(0,0,0,0.65)] backdrop-blur-xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-white/12 bg-[#0c1b30] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                Море и небо — выберите режим
              </h1>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Нажмите на готовый сценарий, откройте ручную настройку или сохраните свои виды в слотах ниже.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Скрыть меню предустановок"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-slate-200 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="ocean-scroll flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* 1-4 Основные сценарии */}
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {MAIN_PRESETS.map((preset) => {
              const Icon = preset.icon;
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`group flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                    isSelected
                      ? 'border-amber-400/80 bg-[#132844] shadow-[0_0_0_1px_rgba(251,191,36,0.25)]'
                      : 'border-white/14 bg-[#0d1c31]/90 hover:border-white/25 hover:bg-[#122540]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${preset.accentClass}`}
                        >
                          {preset.numberLabel}
                        </span>
                        <span className="text-sm font-bold text-white">{preset.title}</span>
                      </div>
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-300 group-hover:text-amber-300" />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300/90">
                      {preset.description}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2">
                    <span className="text-[11px] font-medium text-amber-200/85">
                      {preset.badge}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                        <Check className="h-3 w-3" />
                        Активно
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 5 Ручная настройка */}
          <button
            type="button"
            onClick={() => onSelectPreset('manual')}
            className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition ${
              activePresetId === 'manual'
                ? 'border-amber-400/85 bg-[#162d4c]'
                : 'border-sky-300/25 bg-[#0f2138] hover:border-sky-300/45 hover:bg-[#142a46]'
            }`}
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20 text-sm font-bold text-amber-300">
                5
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">Ручная настройка</span>
                  {activePresetId === 'manual' && (
                    <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                      Открыта
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                  Полный доступ ко всем параметрам: закаты, погода, оттенок ночи, корабли, режим 1 экрана или панорама и фиксация ключевого кадра.
                </p>
              </div>
            </div>
            <SlidersHorizontal className="h-5 w-5 shrink-0 text-amber-300" />
          </button>

          {/* 6-8 Пользовательские пресеты с переименованием */}
          <div className="rounded-2xl border border-white/14 bg-[#0b192c]/95 p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-white uppercase">
                6–8 · Пользовательские предустановки
              </span>
              <span className="text-[11px] text-slate-400">Можно переименовать</span>
            </div>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              {customSlots.map((slot, index) => {
                const isSelected = activePresetId === slot.id;
                const isEditing = editingId === slot.id;
                return (
                  <div
                    key={slot.id}
                    className={`flex flex-col justify-between rounded-xl border p-3 transition ${
                      isSelected
                        ? 'border-amber-400/75 bg-[#142946]'
                        : 'border-white/12 bg-white/[0.04]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[11px] font-bold text-amber-300">
                          {6 + index}
                        </span>
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => beginRename(slot)}
                            title="Переименовать предустановку"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/6 text-slate-300 transition hover:bg-white/15 hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="mt-1.5 flex items-center gap-1">
                          <input
                            type="text"
                            maxLength={28}
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(slot.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="min-w-0 flex-1 rounded-lg border border-amber-400/60 bg-slate-950/70 px-2 py-1 text-xs font-semibold text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(slot.id)}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-slate-950"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <p className="mt-1 truncate text-sm font-bold text-white">
                          {slot.name}
                        </p>
                      )}

                      <p className="mt-1 text-[11px] leading-snug text-slate-300/80">
                        {slot.saved
                          ? 'Сохранённая вами сцена: нажмите, чтобы включить.'
                          : 'Пока пусто. Настройте сцену и нажмите «Сохранить». '}
                      </p>
                    </div>

                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!slot.saved}
                        onClick={() => onSelectPreset(slot.id)}
                        className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          slot.saved
                            ? isSelected
                              ? 'bg-amber-400 text-slate-950'
                              : 'border border-white/15 bg-white/10 text-white hover:bg-white/18'
                            : 'cursor-not-allowed border border-white/8 bg-white/[0.03] text-slate-500'
                        }`}
                      >
                        {isSelected ? 'Выбрано' : 'Включить'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveCustomSlot(slot.id)}
                        title="Сохранить текущую сцену в этот слот"
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-300/25 bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-100 transition hover:bg-sky-500/25"
                      >
                        <Bookmark className="h-3 w-3" />
                        <span>Сохранить</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Подробный гайд с примерами */}
          <button
            type="button"
            onClick={onOpenGuide}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-left transition hover:border-emerald-300/50 hover:bg-emerald-500/16"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/20 text-emerald-200">
                <BookOpen className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold text-white">
                  Подробный гид по приложению с примерами
                </p>
                <p className="mt-0.5 text-xs leading-snug text-emerald-100/80">
                  Наглядные схемы: как работают ключевой экран после крестика (×), горизонт 50/50, экономия батареи на 1 экране, вёсла Вингилота, оттенок ночи и экран планшета.
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-lg border border-emerald-300/30 bg-emerald-400/15 px-3 py-1.5 text-xs font-semibold text-emerald-100">
              Открыть гид
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
