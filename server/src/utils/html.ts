const MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => MAP[c]);

/** For email subjects: strip line breaks (header injection) and cap length. */
export const singleLine = (s: string, max = 150): string => s.replace(/[\r\n]+/g, ' ').trim().slice(0, max);