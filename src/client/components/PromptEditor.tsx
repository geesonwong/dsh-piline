import React, { useState, useRef, useMemo } from 'react';
import { tr } from '../i18n';
import { promptScopeRect, OverlaySlot, nextOverlayKey } from '../bridge/overlay';
import { diffLines } from '../../shared/diff-lines';
import { renderMarkdown } from '../markdown';
import { useDialogFocus, useScopeRect, scopedStyle } from './Modal';

/** 行级 diff 对照弹框：面板矩形 75%×75%，左原值（红删）/ 右编辑（绿增），⌘/Ctrl+Enter 应用。 */
export function PromptEditorDialog({ title, original, value, onApply, onClose }: {
  title: string; original: string; value: string; onApply: (next: string) => void; onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const maskRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState(value);
  const rect = useScopeRect(maskRef, promptScopeRect, '.pl-root, .pl-ov-scope, .pl-modal-scope, .pl-wf-editor.fs');
  useDialogFocus(panelRef, onClose);
  const applyNow = () => { onApply(draft); onClose(); };
  const diff = useMemo(() => diffLines(original, draft), [original, draft]);
  const syncBackdrop = (e: any) => { if (backdropRef.current) backdropRef.current.style.transform = `translateY(${-e.currentTarget.scrollTop}px)`; };
  return (
    <div ref={maskRef} className="pl-pe-mask" style={scopedStyle(rect)} onClick={onClose} role="presentation">
      <div className="pl-pe-panel" ref={panelRef} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="pl-pe-head">
          <h2>{title}</h2>
          <div className="pl-pe-head-acts">
            <span className="pl-muted pl-mono pl-pe-diffstat">{tr('prompt.diffSummary', { added: diff.added, removed: diff.removed })}</span>
            <span className="pl-muted pl-mono">{tr('prompt.chars', { used: [...draft].length })}</span>
            <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
            <button type="button" className="pl-button primary" onClick={applyNow}>{tr('prompt.apply')}</button>
          </div>
        </div>
        <div className="pl-pe-body">
          <div className="pl-pe-pane">
            <div className="pl-pe-pane-head">{tr('prompt.original')}</div>
            {String(original ?? '').trim() === '' ? <div className="pl-pe-empty pl-muted">{tr('canvas.noPrompt')}</div> : (
              <div className="pl-pe-rawlane">
                {diff.left.map((line, i) => <div key={i} className={'pl-diff-row' + (line.kind === 'del' ? ' del' : '')}>{line.text}</div>)}
              </div>
            )}
          </div>
          <div className="pl-pe-pane">
            <div className="pl-pe-pane-head">{tr('prompt.editing')}</div>
            <div className="pl-pe-edit">
              {/* 透明 textarea 背后的行底色层：两层字体/行高/内边距完全一致，纵向滚动靠 onScroll 平移。 */}
              <div className="pl-pe-lines" aria-hidden="true">
                <div className="pl-pe-lines-inner" ref={backdropRef}>
                  {diff.right.map((line, i) => <div key={i} className={'pl-diff-row' + (line.kind === 'add' ? ' add' : '')} />)}
                </div>
              </div>
              <textarea ref={inputRef} className="pl-pe-input" value={draft} spellCheck={false} wrap="off"
                onChange={e => setDraft(e.target.value)} onScroll={syncBackdrop}
                onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); applyNow(); } }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 提示词字段：内联 Markdown 预览（useMemo 缓存）+ 弹框编辑，弹框经 OverlaySlot 发布到宿主浮层。 */
export function PromptField({ value, onChange, disabled, height, ariaLabel }: {
  value: string; onChange: (next: string) => void; disabled?: boolean; height?: number; ariaLabel?: string;
}) {
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const slotId = useRef<string | null>(null);
  if (slotId.current == null) slotId.current = nextOverlayKey();
  const editLabel = ariaLabel || tr('common.edit');
  const html = useMemo(() => (String(value ?? '').trim() === '' ? '' : renderMarkdown(value)), [value]);
  return (
    <div className="pl-pf">
      <div className="pl-pf-preview" style={{ height: height || 140 }}>
        {html === '' ? <span className="pl-muted">{tr('canvas.noPrompt')}</span> : <div className="pl-md" dangerouslySetInnerHTML={{ __html: html }} />}
      </div>
      <div className="pl-pf-bar">
        <span className="pl-muted pl-mono">{tr('prompt.chars', { used: [...(value ?? '')].length })}</span>
        <button type="button" className="pl-button" disabled={disabled} aria-label={editLabel} onClick={() => setSnapshot(value ?? '')}>{tr('common.edit')}</button>
      </div>
      <OverlaySlot id={slotId.current}>
        {snapshot != null ? (
          <PromptEditorDialog title={editLabel} original={snapshot} value={snapshot} onApply={onChange} onClose={() => setSnapshot(null)} />
        ) : null}
      </OverlaySlot>
    </div>
  );
}
