import { CORE_TOOLS } from './tools-core.js';
import { EXTRA_TOOLS } from './tools-extra.js';
import { PDF_PRO_TOOLS } from './tools-pdf-pro.js';

export const ALL_TOOLS = [...CORE_TOOLS, ...EXTRA_TOOLS, ...PDF_PRO_TOOLS].sort((a, b) => a.num - b.num);

export const TOOL_CATEGORIES = [
  { id: 'All', label: `All (${ALL_TOOLS.length})` },
  { id: 'PDF', label: `PDF (${ALL_TOOLS.filter(t => t.category === 'PDF').length})` },
  { id: 'Images', label: `Images (${ALL_TOOLS.filter(t => t.category === 'Images').length})` },
  { id: 'Converters', label: `Converters (${ALL_TOOLS.filter(t => t.category === 'Converters').length})` },
  { id: 'Scanner & AI', label: `Scanner & AI (${ALL_TOOLS.filter(t => t.category === 'Scanner & AI').length})` },
  { id: 'Security & QR', label: `Security & QR (${ALL_TOOLS.filter(t => t.category === 'Security & QR').length})` }
];

export function getToolById(id) {
  return ALL_TOOLS.find(t => t.id === id);
}
