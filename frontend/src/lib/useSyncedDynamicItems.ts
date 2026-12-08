import { useCallback, useMemo, useState } from 'react';
import type { ClinicTemplate, ClinicTemplateType, DynamicToggleItem } from '../types/clinic';

/**
 * Derives patient toggle items cleanly from Settings templates + saved patient records,
 * layered with local unsaved user edits and per-patient custom additions (zero useEffect sync chains).
 */
export function useSyncedDynamicItems(
  templates: ClinicTemplate[],
  templateType: ClinicTemplateType,
  buildBaseItems: (relevantTemplates: ClinicTemplate[]) => DynamicToggleItem[]
) {
  const [edits, setEdits] = useState<Record<string, { answer?: boolean; notes?: string }>>({});
  const [customItems, setCustomItems] = useState<DynamicToggleItem[]>([]);
  const [removedIds, setRemovedIds] = useState<Record<string, true>>({});

  const relevantTemplates = useMemo(
    () => templates.filter((t) => t.type === templateType && t.is_active),
    [templates, templateType]
  );

  const items = useMemo(() => {
    const base = buildBaseItems(relevantTemplates);
    const seenIds = new Set(base.map((b) => b.id));
    const combined = [...base, ...customItems.filter((c) => !seenIds.has(c.id))];

    return combined
      .filter((item) => !removedIds[item.id])
      .map((item) => {
        const override = edits[item.id];
        if (!override) return item;
        return {
          ...item,
          answer: override.answer !== undefined ? override.answer : item.answer,
          notes: override.notes !== undefined ? override.notes : item.notes,
        };
      });
  }, [relevantTemplates, buildBaseItems, customItems, removedIds, edits]);

  const updateItem = (id: string, patch: { answer?: boolean; notes?: string }) => {
    setEdits((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const addCustomItem = (title: string, hint?: string | null) => {
    const clean = title.trim();
    if (!clean) return false;
    setCustomItems((prev) => [
      ...prev,
      {
        id: `custom-${templateType}-${Date.now()}`,
        title: clean,
        hint: hint?.trim() || null,
        answer: false,
        notes: '',
        is_custom: true,
      },
    ]);
    return true;
  };

  const removeCustomItem = (id: string) => {
    setCustomItems((prev) => prev.filter((item) => item.id !== id));
    setRemovedIds((prev) => ({ ...prev, [id]: true }));
  };

  const resetLocalDraft = useCallback(() => {
    setEdits({});
    setCustomItems([]);
    setRemovedIds({});
  }, []);

  return { items, updateItem, addCustomItem, removeCustomItem, resetLocalDraft };
}
