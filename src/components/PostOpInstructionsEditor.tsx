import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  POST_OP_LIBRARY_GROUPS,
  POST_OP_LIBRARY_LIST,
  POST_OP_TEMPLATE_MAP,
  createGroupFromTemplate,
  ensureGroupItems,
  syncGroupInstructionsFromItems,
  toggleTemplateAddOnInGroup,
  type PostOpCategory,
} from '../lib/dentalPostOpTemplates';
import { generateId } from '../lib/utils';
import type { PrescriptionPostOpGroup, PrescriptionPostOpItem } from '../types/pms';
import { VoiceInputField } from './VoiceInputButton';

export interface PostOpQuickProcedure {
  label: string;
  category: PostOpCategory;
}

// Exact 18 requested procedure categories shown when dentist clicks "Add Instructions +"
export const QUICK_POST_OP_PROCEDURES: PostOpQuickProcedure[] = [
  { label: 'Tooth Extraction', category: 'Tooth Extraction' },
  { label: 'Surgical Extraction', category: 'Surgical Extraction' },
  { label: 'Wisdom Tooth Removal', category: 'Impacted Tooth Removal' },
  { label: 'Dental Implant', category: 'Dental Implant Placement' },
  { label: 'Bone Grafting', category: 'Bone Grafting' },
  { label: 'Sinus Lift', category: 'Sinus Lift' },
  { label: 'Root Canal Treatment', category: 'Root Canal Treatment' },
  { label: 'Crown / Cap Placement', category: 'Crown Placement' },
  { label: 'Zirconia Crown', category: 'Zirconia Crown' },
  { label: 'PFM Crown', category: 'PFM Crown' },
  { label: 'Composite Filling', category: 'Composite Filling' },
  { label: 'Scaling and Polishing', category: 'Scaling and Polishing' },
  { label: 'Deep Scaling', category: 'Deep Scaling and Root Planing' },
  { label: 'Veneers', category: 'Porcelain Veneers' },
  { label: 'Dentures', category: 'Complete Dentures' },
  { label: 'Orthodontic Treatment', category: 'Fixed Braces' },
  { label: 'Tooth Whitening', category: 'Tooth Whitening' },
  { label: 'Other Oral Surgery', category: 'Minor Oral Surgery' },
];

interface PostOpInstructionsEditorProps {
  groups: PrescriptionPostOpGroup[];
  includePostOp: boolean;
  onToggleIncludePostOp: (include: boolean) => void;
  onChangeGroups: React.Dispatch<React.SetStateAction<PrescriptionPostOpGroup[]>>;
}

export function PostOpInstructionsEditor({
  groups,
  includePostOp,
  onToggleIncludePostOp,
  onChangeGroups,
}: PostOpInstructionsEditorProps) {
  // Always start collapsed unless the prescription already has saved post-op groups
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedLibraryTemplate, setSelectedLibraryTemplate] = useState<string>('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const toggleCollapse = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddTemplate = (category: PostOpCategory, customLabel?: string) => {
    const tpl = POST_OP_TEMPLATE_MAP[category];
    if (!tpl) return;

    const existing = groups.find(
      (g) => (g.templateKey || g.category) === category && g.source !== 'custom'
    );
    if (existing) {
      setCollapsedGroups((prev) => ({ ...prev, [existing.id]: false }));
      if (!includePostOp) onToggleIncludePostOp(true);
      setSelectedLibraryTemplate('');
      setPickerOpen(false);
      return;
    }

    const built = createGroupFromTemplate(category, customLabel || tpl.displayName, {
      id: `POSTOP-LIB-${category.replace(/[^A-Z0-9]+/gi, '-').toUpperCase()}-${Date.now().toString(36)}`,
      approved: true,
    });
    onChangeGroups((prev) => [...prev, built]);
    if (!includePostOp) onToggleIncludePostOp(true);
    setSelectedLibraryTemplate('');
    setPickerOpen(false);
  };

  const handleAddCustomGroup = () => {
    onChangeGroups((prev) => [
      ...prev,
      {
        id: generateId('POSTOP-CUSTOM'),
        category: 'Custom Advice',
        treatmentLabel: 'Custom Post-Operative Instructions',
        instructions: [],
        items: [
          {
            id: generateId('POSTOP-ITEM'),
            heading: '',
            text: '',
            selected: true,
          },
        ],
        approved: true,
        source: 'custom',
      },
    ]);
    if (!includePostOp) onToggleIncludePostOp(true);
    setPickerOpen(false);
  };

  const updateGroupItems = (
    groupId: string,
    updater: (items: PrescriptionPostOpItem[]) => PrescriptionPostOpItem[]
  ) => {
    onChangeGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const current = ensureGroupItems(g);
        const nextItems = updater(current);
        return syncGroupInstructionsFromItems(g, nextItems);
      })
    );
  };

  const handleRemoveGroup = (groupId: string) => {
    onChangeGroups((prev) => {
      const next = prev.filter((g) => g.id !== groupId);
      if (next.length === 0) {
        onToggleIncludePostOp(false);
      }
      return next;
    });
  };

  const totalSelectedCount = groups.reduce((sum, g) => {
    if (!g.approved) return sum;
    const items = ensureGroupItems(g);
    return sum + items.filter((i) => i.selected && i.text.trim()).length;
  }, 0);

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#171C22] px-4 py-3 space-y-3">
      {/* Compact Header Row (always clean & minimal) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <ClipboardCheck className="h-4 w-4 text-[#D6B46A] shrink-0" />
          <h3 className="text-sm font-bold text-[#F5F5F2]">Post-Operative Instructions</h3>
          {groups.length > 0 && includePostOp && totalSelectedCount > 0 && (
            <span className="rounded-md bg-[#D6B46A]/10 border border-[#D6B46A]/30 px-2 py-0.5 text-[11px] font-semibold text-[#E8CC8D]">
              {totalSelectedCount} selected
            </span>
          )}
          {groups.length > 0 && !includePostOp && (
            <span className="rounded-md bg-[#1D242C] px-2 py-0.5 text-[11px] font-medium text-[#8E96A4]">
              Hidden from Rx
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {groups.length > 0 && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-[#C7CDD6] mr-1">
              <input
                type="checkbox"
                checked={includePostOp}
                onChange={(e) => onToggleIncludePostOp(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#D6B46A]"
              />
              <span>Include in Rx</span>
            </label>
          )}
          <button
            type="button"
            onClick={() => setPickerOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 h-8 rounded-lg border border-[#D6B46A]/30 bg-[#D6B46A]/10 px-3 text-xs font-semibold text-[#E8CC8D] hover:bg-[#D6B46A]/16 transition-colors whitespace-nowrap"
          >
            {pickerOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{pickerOpen ? 'Close Picker' : 'Add Instructions +'}</span>
          </button>
        </div>
      </div>

      {/* Expandable Procedure Picker (ONLY visible after clicking "Add Instructions +") */}
      {pickerOpen && (
        <div className="rounded-lg border border-[#D6B46A]/30 bg-[#D6B46A]/10 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#E4E7EC]">
              Select a procedure to load its instruction template:
            </p>
            <button
              type="button"
              onClick={handleAddCustomGroup}
              className="inline-flex items-center gap-1 rounded-md border border-white/14 bg-[#171C22] px-2.5 py-1 text-[11px] font-semibold text-[#C7CDD6] hover:bg-[#12161B]"
            >
              <Plus className="h-3 w-3" />
              Custom Instructions
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_POST_OP_PROCEDURES.map((proc) => {
              const alreadyAdded = groups.some(
                (g) => (g.templateKey || g.category) === proc.category && g.source !== 'custom'
              );
              return (
                <button
                  key={proc.label}
                  type="button"
                  onClick={() => handleAddTemplate(proc.category, proc.label)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    alreadyAdded
                      ? 'border-[#D6B46A]/65 bg-[#D6B46A] text-[#0B0D10]'
                      : 'border-white/[0.08] bg-[#171C22] text-[#C7CDD6] hover:border-[#D6B46A]/45 hover:bg-[#D6B46A]/10'
                  }`}
                >
                  {proc.label}
                </button>
              );
            })}
          </div>

          {/* Optional extra library templates */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#D6B46A]/30/60">
            <select
              aria-label="More post-operative instruction templates"
              value={selectedLibraryTemplate}
              onChange={(e) => {
                if (e.target.value) {
                  handleAddTemplate(e.target.value as PostOpCategory);
                }
              }}
              className="h-8 rounded-md border border-white/14 bg-[#171C22] px-2 text-xs text-[#C7CDD6] max-w-xs"
            >
              <option value="">More templates (e.g., Re-RCT, Aligners, Biopsy)...</option>
              {POST_OP_LIBRARY_GROUPS.map((libGroup) => (
                <optgroup key={libGroup} label={libGroup}>
                  {POST_OP_LIBRARY_LIST.filter((t) => t.libraryGroup === libGroup).map((tpl) => (
                    <option key={tpl.category} value={tpl.category}>
                      {tpl.displayName} ({tpl.instructions.length})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Selected Editable Instruction Groups */}
      {groups.length > 0 && (
        <div className={`space-y-2.5 ${!includePostOp ? 'opacity-60' : ''}`}>
          {groups.map((group) => {
            const tplKey = (group.templateKey || group.category) as PostOpCategory;
            const tplDef = group.source === 'template' ? POST_OP_TEMPLATE_MAP[tplKey] : undefined;
            const items = ensureGroupItems(group);
            const selectedInGroup = items.filter((i) => i.selected && i.text.trim()).length;
            const isCollapsed = Boolean(collapsedGroups[group.id]);

            let displayNumber = 0;

            return (
              <div
                key={group.id}
                className="rounded-lg border border-white/[0.08] bg-[#12161B] p-3 space-y-2.5"
              >
                {/* Group Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[180px]">
                    <VoiceInputField
                      value={group.treatmentLabel}
                      onChangeValue={(next) =>
                        onChangeGroups((prev) =>
                          prev.map((g) =>
                            g.id === group.id ? { ...g, treatmentLabel: next } : g
                          )
                        )
                      }
                      size="xs"
                      label="Instruction group heading"
                      className="flex-1 min-w-[160px]"
                    >
                      {(ref) => (
                        <input
                          ref={ref}
                          type="text"
                          value={group.treatmentLabel}
                          onChange={(e) =>
                            onChangeGroups((prev) =>
                              prev.map((g) =>
                                g.id === group.id ? { ...g, treatmentLabel: e.target.value } : g
                              )
                            )
                          }
                          aria-label="Instruction group heading"
                          className="w-full rounded-md border border-white/[0.08] bg-[#171C22] pl-2.5 pr-8 py-1 text-xs font-bold text-[#E8CC8D]"
                        />
                      )}
                    </VoiceInputField>
                    <span className="text-[11px] font-mono text-[#8E96A4]">
                      {selectedInGroup}/{items.length} selected
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleCollapse(group.id)}
                      className="rounded p-1.5 text-[#8E96A4] hover:bg-[#252E38]"
                      title={isCollapsed ? 'Expand instructions' : 'Collapse instructions'}
                    >
                      {isCollapsed ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronUp className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveGroup(group.id)}
                      className="rounded p-1.5 text-[#778190] hover:bg-[#E36B6B]/12 hover:text-[#E36B6B]"
                      title="Remove instruction group"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {!isCollapsed && (
                  <>
                    {/* Optional Add-On Procedures (only for templates with add-ons) */}
                    {tplDef?.addOns && tplDef.addOns.length > 0 && (
                      <div className="rounded-md border border-[#38A8A0]/30 bg-[#38A8A0]/12 p-2 space-y-1.5">
                        <p className="text-[11px] font-semibold text-[#7CE0D8]">
                          Optional Add-Ons:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {tplDef.addOns.map((addOn) => {
                            const active = (group.selectedAddOns || []).includes(addOn.key);
                            return (
                              <label
                                key={addOn.key}
                                title={addOn.clinicalSummary}
                                className={`inline-flex items-center gap-1.5 cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                  active
                                    ? 'border-sky-600 bg-[#38A8A0] text-[#0B0D10]'
                                    : 'border-[#38A8A0]/30 bg-[#171C22] text-[#7CE0D8] hover:bg-[#38A8A0]/18'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={active}
                                  onChange={(e) =>
                                    onChangeGroups((prev) =>
                                      prev.map((g) =>
                                        g.id === group.id
                                          ? toggleTemplateAddOnInGroup(g, addOn.key, e.target.checked)
                                          : g
                                      )
                                    )
                                  }
                                  className="h-3 w-3 accent-white"
                                />
                                <span>{addOn.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Select All / Deselect All */}
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateGroupItems(group.id, (curr) =>
                              curr.map((it) => ({ ...it, selected: true }))
                            )
                          }
                          className="font-semibold text-[#D6B46A] hover:underline"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateGroupItems(group.id, (curr) =>
                              curr.map((it) => ({ ...it, selected: false }))
                            )
                          }
                          className="font-semibold text-[#A6ADB7] hover:underline"
                        >
                          Deselect All
                        </button>
                      </div>
                      <span className="text-[#8E96A4]">
                        Only checked lines appear on Rx & PDF
                      </span>
                    </div>

                    {/* Editable Checklist */}
                    <div className="space-y-1.5">
                      {items.map((item) => {
                        if (item.selected && item.text.trim()) {
                          displayNumber += 1;
                        }
                        const currentNum = item.selected && item.text.trim() ? displayNumber : null;

                        return (
                          <div
                            key={item.id}
                            className={`rounded-md border p-2 flex items-start gap-2 transition-colors ${
                              item.selected
                                ? 'border-white/[0.08] bg-[#171C22]'
                                : 'border-white/[0.08] bg-[#12161B] opacity-60'
                            }`}
                          >
                            <div className="flex items-center gap-1 pt-1 shrink-0">
                              <input
                                type="checkbox"
                                checked={item.selected}
                                onChange={(e) =>
                                  updateGroupItems(group.id, (curr) =>
                                    curr.map((it) =>
                                      it.id === item.id
                                        ? { ...it, selected: e.target.checked }
                                        : it
                                    )
                                  )
                                }
                                aria-label={`Include instruction ${item.heading || ''}`}
                                className="h-3.5 w-3.5 accent-[#D6B46A] cursor-pointer"
                              />
                              <span
                                className={`inline-flex h-4 min-w-[18px] items-center justify-center rounded px-1 font-mono text-[10px] font-bold ${
                                  currentNum !== null
                                    ? 'bg-[#D6B46A]/10 text-[#E8CC8D] border border-[#D6B46A]/30'
                                    : 'bg-[#1D242C] text-[#778190]'
                                }`}
                              >
                                {currentNum ?? '—'}
                              </span>
                            </div>

                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <VoiceInputField
                                  value={item.heading || ''}
                                  onChangeValue={(next) =>
                                    updateGroupItems(group.id, (curr) =>
                                      curr.map((it) =>
                                        it.id === item.id ? { ...it, heading: next } : it
                                      )
                                    )
                                  }
                                  size="xs"
                                  label="Instruction heading"
                                  className="flex-1 min-w-[160px]"
                                >
                                  {(ref) => (
                                    <input
                                      ref={ref}
                                      type="text"
                                      value={item.heading || ''}
                                      placeholder="Optional short title"
                                      onChange={(e) =>
                                        updateGroupItems(group.id, (curr) =>
                                          curr.map((it) =>
                                            it.id === item.id
                                              ? { ...it, heading: e.target.value }
                                              : it
                                          )
                                        )
                                      }
                                      className="w-full rounded border border-white/[0.08] bg-[#12161B] pl-2 pr-8 py-0.5 text-xs font-semibold text-[#F5F5F2] placeholder:font-normal placeholder:text-[#778190]"
                                    />
                                  )}
                                </VoiceInputField>
                                {item.addOnLabel && (
                                  <span className="rounded bg-[#38A8A0]/18 px-1.5 py-0.5 text-[10px] font-semibold text-[#7CE0D8]">
                                    {item.addOnLabel}
                                  </span>
                                )}
                              </div>
                              <VoiceInputField
                                value={item.text}
                                onChangeValue={(next) =>
                                  updateGroupItems(group.id, (curr) =>
                                    curr.map((it) =>
                                      it.id === item.id ? { ...it, text: next } : it
                                    )
                                  )
                                }
                                size="xs"
                                multiline
                                label="Post-op instruction text"
                              >
                                {(ref) => (
                                  <textarea
                                    ref={ref}
                                    rows={2}
                                    value={item.text}
                                    placeholder="Enter patient-friendly instruction..."
                                    onChange={(e) =>
                                      updateGroupItems(group.id, (curr) =>
                                        curr.map((it) =>
                                          it.id === item.id ? { ...it, text: e.target.value } : it
                                        )
                                      )
                                    }
                                    className="w-full rounded border border-white/[0.08] bg-[#171C22] pl-2 pr-8 py-1 text-xs leading-relaxed text-[#E4E7EC] resize-y"
                                  />
                                )}
                              </VoiceInputField>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                updateGroupItems(group.id, (curr) =>
                                  curr.filter((it) => it.id !== item.id)
                                )
                              }
                              className="mt-1 rounded p-1 text-[#778190] hover:bg-[#E36B6B]/12 hover:text-[#E36B6B] shrink-0"
                              title="Delete instruction"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() =>
                          updateGroupItems(group.id, (curr) => [
                            ...curr,
                            {
                              id: generateId('POSTOP-ITEM'),
                              heading: '',
                              text: '',
                              selected: true,
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#D6B46A] hover:underline pt-0.5"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Custom Instruction
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
