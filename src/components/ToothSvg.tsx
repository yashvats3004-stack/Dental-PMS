import React from 'react';
import { TOOTH_CONDITIONS, type ToothMeta } from '../lib/fdiData';
import type { ToothCondition } from '../types/pms';

interface ToothSvgProps {
  tooth: ToothMeta;
  condition?: ToothCondition;
  selected?: boolean;
  historyCount?: number;
  compact?: boolean;
  onClick: () => void;
}

/**
 * Renders realistic anatomical tooth-shaped SVG paths (distinct Molar, Premolar, Canine,
 * and Incisor silhouettes with true roots, cervical neck, and multi-cusp crowns),
 * properly oriented for upper vs lower arch and overlaid with clinical markers.
 */
export function ToothSvg({
  tooth,
  condition = 'Healthy',
  selected = false,
  historyCount = 0,
  compact = false,
  onClick,
}: ToothSvgProps) {
  const style = TOOTH_CONDITIONS[condition] || TOOTH_CONDITIONS.Healthy;
  const isUpper = tooth.arch === 'upper';
  const isPrimary = tooth.dentition === 'Primary';
  const isMissing = condition === 'Missing';

  const svgWidth = compact
    ? isPrimary
      ? 32
      : 36
    : isPrimary
    ? 38
    : tooth.morphology === 'molar'
    ? 44
    : 38;
  const svgHeight = compact ? (isPrimary ? 54 : 62) : isPrimary ? 62 : 74;

  // All paths defined in standard Upper-arch coordinate space (viewBox 0 0 48 80):
  // Roots occupy y: 6..42, Cervical neck y: 40..46, Crown occupies y: 44..74
  // For lower arch, we vertically flip around y=40 so crowns face the occlusal plane!
  const getPaths = () => {
    switch (tooth.morphology) {
      case 'molar':
        return {
          root: 'M12 42 C10 29 8 16 11 9 C13 5 17 7 18 15 L20 31 C21 24 23 13 24 10 C25 13 27 24 28 31 L30 15 C31 7 35 5 37 9 C40 16 38 29 36 42 Z',
          crown:
            'M9 44 C7 52 7 65 11 71 C14 75 19 74 24 71 C29 74 34 75 37 71 C41 65 41 52 39 44 C35 41 29 41 24 42 C19 41 13 41 9 44 Z',
          cuspDetail: 'M14 57 Q19 61 24 57 Q29 61 34 57',
          rctLines: [
            'M13 13 L16 42 L18 53',
            'M24 14 L24 42 L24 53',
            'M35 13 L32 42 L30 53',
          ],
          crownCenter: { x: 24, y: 58 },
        };
      case 'premolar':
        return {
          root: 'M15 42 C14 29 14 16 18 9 C20 6 22 7 23 14 L24 26 L25 14 C26 7 28 6 30 9 C34 16 34 29 33 42 Z',
          crown:
            'M11 45 C9 54 10 66 15 71 C18 74 22 73 24 70 C26 73 30 74 33 71 C38 66 39 54 37 45 C33 41 15 41 11 45 Z',
          cuspDetail: 'M16 58 Q24 62 32 58',
          rctLines: ['M20 12 L22 42 L22 53', 'M28 12 L26 42 L26 53'],
          crownCenter: { x: 24, y: 58 },
        };
      case 'canine':
        return {
          root: 'M16 43 C15 29 18 13 22 6 C23.5 4 24.5 4 26 6 C30 13 33 29 32 43 Z',
          crown:
            'M12 45 C10 54 12 63 17 69 L24 75 L31 69 C36 63 38 54 36 45 C32 41 16 41 12 45 Z',
          cuspDetail: 'M18 57 Q24 62 30 57',
          rctLines: ['M24 9 L24 54'],
          crownCenter: { x: 24, y: 58 },
        };
      case 'incisor':
      default:
        return {
          root: 'M16 43 C16 30 18 15 22 8 C23.3 5.5 24.7 5.5 26 8 C30 15 32 30 32 43 Z',
          crown:
            'M12 45 C10.5 54 11 66 14 72 C17 74 31 74 34 72 C37 66 37.5 54 36 45 C32 41.5 16 41.5 12 45 Z',
          cuspDetail: 'M15 68 L33 68',
          rctLines: ['M24 10 L24 54'],
          crownCenter: { x: 24, y: 58 },
        };
    }
  };

  const paths = getPaths();
  const rootFill = condition === 'Implant' ? '#CBD5E1' : '#F8EFE3';
  const crownFill = style.crownFill;
  const strokeColor = selected ? '#0D9488' : style.strokeColor;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`FDI tooth ${tooth.fdi}, ${tooth.name}, status ${style.label}`}
      aria-pressed={selected}
      className={`group flex flex-col items-center rounded-lg px-0.5 py-1 transition-all focus-visible:outline-2 focus-visible:outline-teal-600 ${
        selected
          ? 'bg-teal-50 ring-2 ring-teal-600 shadow-xs'
          : 'hover:bg-slate-100/90'
      }`}
    >
      {/* For upper arch, show FDI number above tooth; for lower arch, below tooth */}
      {isUpper && (
        <span
          className={`font-mono text-[11px] font-semibold leading-none mb-0.5 tabular-nums ${
            selected
              ? 'text-teal-800'
              : condition !== 'Healthy'
              ? style.textColor
              : 'text-slate-600'
          }`}
        >
          {tooth.fdi}
        </span>
      )}

      <svg
        width={svgWidth}
        height={svgHeight}
        viewBox="0 0 48 80"
        className="overflow-visible"
        aria-hidden="true"
      >
        <g transform={isUpper ? undefined : 'translate(0, 80) scale(1, -1)'}>
          {/* Anatomical Root Silhouette (or Titanium Implant Screw) */}
          {condition === 'Implant' ? (
            <g>
              <path
                d="M19 42 L20 12 C20 9 28 9 28 12 L29 42 Z"
                fill="#94A3B8"
                stroke="#0F766E"
                strokeWidth="1.6"
              />
              <line x1="19" y1="18" x2="29" y2="16" stroke="#0F766E" strokeWidth="1.4" />
              <line x1="19" y1="24" x2="29" y2="22" stroke="#0F766E" strokeWidth="1.4" />
              <line x1="19" y1="30" x2="29" y2="28" stroke="#0F766E" strokeWidth="1.4" />
              <line x1="19" y1="36" x2="29" y2="34" stroke="#0F766E" strokeWidth="1.4" />
            </g>
          ) : (
            <path
              d={paths.root}
              fill={isMissing ? 'none' : rootFill}
              stroke={strokeColor}
              strokeWidth={selected ? '1.8' : '1.4'}
              strokeDasharray={isMissing ? '3 2.5' : undefined}
              opacity={isMissing ? 0.5 : 0.95}
            />
          )}

          {/* Anatomical Crown Silhouette */}
          <path
            d={paths.crown}
            fill={isMissing ? '#F8FAFC' : crownFill}
            stroke={strokeColor}
            strokeWidth={selected ? '2' : '1.6'}
            strokeDasharray={isMissing ? '3 2.5' : undefined}
            opacity={isMissing ? 0.55 : 1}
          />

          {/* Subtle enamel contour & occlusal groove */}
          {!isMissing && (
            <path
              d={paths.cuspDetail}
              fill="none"
              stroke={strokeColor}
              strokeWidth="1"
              strokeLinecap="round"
              opacity="0.32"
            />
          )}

          {/* Condition-Specific Clinical Overlays */}
          {condition === 'Caries' && (
            <g>
              <circle
                cx={paths.crownCenter.x + 3}
                cy={paths.crownCenter.y}
                r="5.5"
                fill="#DC2626"
                opacity="0.88"
              />
              <circle
                cx={paths.crownCenter.x + 1.5}
                cy={paths.crownCenter.y - 1.5}
                r="2"
                fill="#7F1D1D"
              />
            </g>
          )}

          {condition === 'Restoration' && (
            <path
              d={`M${paths.crownCenter.x - 7} ${paths.crownCenter.y - 4} Q${paths.crownCenter.x} ${paths.crownCenter.y - 8} ${paths.crownCenter.x + 7} ${paths.crownCenter.y - 4} Q${paths.crownCenter.x + 6} ${paths.crownCenter.y + 5} ${paths.crownCenter.x} ${paths.crownCenter.y + 6} Q${paths.crownCenter.x - 6} ${paths.crownCenter.y + 5} ${paths.crownCenter.x - 7} ${paths.crownCenter.y - 4} Z`}
              fill="#2563EB"
              opacity="0.82"
            />
          )}

          {condition === 'RCT' && (
            <g stroke="#9333EA" strokeWidth="2.1" strokeLinecap="round" fill="none">
              {paths.rctLines.map((d, idx) => (
                <path key={idx} d={d} />
              ))}
              <circle cx={paths.crownCenter.x} cy="53" r="3" fill="#9333EA" />
            </g>
          )}

          {condition === 'Crown' && (
            <path
              d={paths.crown}
              fill="#F59E0B"
              fillOpacity="0.28"
              stroke="#B45309"
              strokeWidth="2.4"
            />
          )}

          {condition === 'Fracture' && (
            <path
              d="M15 68 L22 59 L26 64 L34 52"
              fill="none"
              stroke="#EA580C"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {condition === 'Periodontal' && (
            <path
              d="M8 43 Q16 39 24 43 Q32 39 40 43"
              fill="none"
              stroke="#C026D3"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          )}

          {condition === 'Other' && (
            <circle
              cx={paths.crownCenter.x}
              cy={paths.crownCenter.y}
              r="5.5"
              fill="none"
              stroke="#4F46E5"
              strokeWidth="2.2"
            />
          )}

          {condition === 'Extraction' && (
            <g stroke="#BE123C" strokeWidth="2.5" strokeLinecap="round">
              <line x1="11" y1="46" x2="37" y2="72" />
              <line x1="37" y1="46" x2="11" y2="72" />
            </g>
          )}

          {condition === 'Missing' && (
            <line
              x1="10"
              y1="58"
              x2="38"
              y2="58"
              stroke="#64748B"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}
        </g>
      </svg>

      {/* For lower arch, show FDI number below tooth */}
      {!isUpper && (
        <span
          className={`font-mono text-[11px] font-semibold leading-none mt-0.5 tabular-nums ${
            selected
              ? 'text-teal-800'
              : condition !== 'Healthy'
              ? style.textColor
              : 'text-slate-600'
          }`}
        >
          {tooth.fdi}
        </span>
      )}

      {/* Compact condition code label for color-blind accessibility */}
      <span
        className={`mt-0.5 font-mono text-[9px] font-semibold leading-none ${
          condition !== 'Healthy' ? style.textColor : 'text-transparent select-none'
        }`}
      >
        {condition !== 'Healthy' ? style.shortCode : historyCount > 0 ? 'LOG' : '·'}
      </span>
    </button>
  );
}
