import React from 'react';
import { tr } from '../../i18n';
import { ZEN_MODE_LABEL, nextZenMode } from '../../../shared/task-filter';
import type { ZenMode } from '../../../shared/task-filter';

/* 聚焦三态（代码内沿用 zen 命名）：off（不额外过滤）→ todo（待办：去掉已完成、已终止）→ focus（待推进：只看带关注标记的任务）。 */
export function ZenButton({ mode, onChange }: { mode: ZenMode; onChange: (next: ZenMode) => void }) {
  const on = mode !== 'off', modeText = on ? tr(ZEN_MODE_LABEL[mode]) : '';
  return (
    <button type="button" className={'pl-zen' + (on ? ' on ' + mode : '')} aria-pressed={on} aria-label={on ? `${tr('tasks.zen')} · ${modeText}` : tr('tasks.zen')}
      title={tr('tasks.zenHintTitle')} onClick={() => onChange(nextZenMode(mode))}>
      <span className="lbl">{tr('tasks.zen')}</span>{on ? <span className="mode">{' · ' + modeText}</span> : null}
    </button>
  );
}
