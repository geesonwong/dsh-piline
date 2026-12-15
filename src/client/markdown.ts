import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: true });

export function renderMarkdown(text: any): string {
  const src = typeof text === 'string' ? text : String(text == null ? '' : text);
  if (src.trim() === '') return '';
  return DOMPurify.sanitize(marked.parse(src, { async: false }) as unknown as string, { USE_PROFILES: { html: true } }) as unknown as string;
}
