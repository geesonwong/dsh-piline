import React from 'react';
import { statusText, nodeStatusText, taskStatusExtra, relativeTime, timeTitle, priorityBadge } from '../lib/format';
import { StatusIcon } from './Icons';
import { priorityColorKey } from '../../shared/task-view';
import { statusTone } from '../../shared/status';

/* 任务字段的最小展示单元（列表行 taskCell 与看板卡片共用同一套，不各写一份）：
   TimeCell 相对时间（title 为绝对时间）、StatusCell 状态图标 + 文字（+ 超时等附加说明）、PriorityCell 优先级胶囊（无优先级时返回 null，由调用方决定占位）。 */
export const TimeCell = ({ at }: any) => <span className="pl-time" title={timeTitle(at)}>{relativeTime(at) || '—'}</span>;

export const StatusCell = ({ row, size }: any) => {
  const st = row.displayStatus || row.status, extra = row.displayStatus ? '' : taskStatusExtra(row);
  return <span className={'pl-tt-status ' + statusTone(st)}><StatusIcon status={st} size={size} /><span className="txt">{row.displayStatus ? nodeStatusText(st) : statusText(st)}{extra ? <span className="pl-status-extra">{' · ' + extra}</span> : null}</span></span>;
};

export const PriorityCell = ({ priority }: any) => {
  const k = priorityColorKey(priority), pri = priorityBadge(priority);
  return k && pri ? <span className={'pl-pri ' + k}>{pri}</span> : null;
};
