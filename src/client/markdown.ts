/* 提示词/描述 Markdown 渲染底座（任务 A）。
   marked + DOMPurify 均为新增第三方依赖，走 ESM import（esbuild 打包进产物），
   客户端产物里 require 只能是宿主提供的包（见 index.ts 头部注释与
   tests/client-bundle.test.mjs 守卫）。 */
import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: true });

export function renderMarkdown(text: any): string {
  const src = typeof text === 'string' ? text : String(text == null ? '' : text);
  if (src.trim() === '') return '';
  const html = marked.parse(src, { async: false }) as unknown as string;
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } }) as unknown as string;
}
