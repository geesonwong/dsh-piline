// Command / skill / tool registration tests: declared-dependency (ctx.inject)
// registration for the /piline-* slash commands, warn-once visibility when a
// service is absent, command-name shape, and the piline.diagnostics action
// reflecting ACTUAL registration results (never a hardcoded list).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { registerAutomation } from '../../lib/host/tools.js';

const COMMAND_NAMES = ['piline-run', 'piline-tasks', 'piline-workflows', 'piline-pause', 'piline-resume', 'piline-stop'];
const NAME_RE = /^[a-z][a-z0-9_-]*$/u;

function baseCtx(root) {
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  return {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
    on: () => () => {},
  };
}

function fakeRegistry({ throwFor = null } = {}) {
  const items = [];
  return {
    items,
    register(def) {
      if (throwFor && def.name === throwFor) throw new Error(`fake registry rejects ${def.name}`);
      items.push(def);
      return () => { const i = items.indexOf(def); if (i >= 0) items.splice(i, 1); };
    },
  };
}

// inject(deps, cb): resolves each dep from the ctx snapshot and calls cb
// synchronously with a scope carrying `effect` (cordis-shaped fake).
function withInject(ctx) {
  ctx.inject = (deps, cb) => {
    const scope = { effect: (fn, _name) => fn() };
    for (const dep of deps) scope[dep] = ctx.get?.(dep) || ctx[dep] || null;
    cb(scope);
  };
  return ctx;
}

function make({ inject = true, commands, skills, tools, agents, rootCommands } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'piline-cmd-'));
  const ctx = baseCtx(root);
  if (commands) ctx.commands = commands;
  if (skills) ctx.skills = skills;
  if (tools) ctx.tools = tools;
  if (agents) ctx.get = name => (name === 'agents' ? agents : undefined);
  if (rootCommands) ctx.root = { get: name => (name === 'commands' ? rootCommands : undefined), uid: 'root-uid' };
  if (inject) withInject(ctx);
  const svc = newTestService(ctx, {});
  return { root, ctx, svc };
}

function cleanup(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('six /piline-* commands register via declared dependency (ctx.inject), names + handlers correct', () => {
  const commands = fakeRegistry();
  const skills = fakeRegistry();
  const tools = fakeRegistry();
  const { root, svc } = make({ commands, skills, tools });
  try {
    registerAutomation(svc.ctx, svc);
    const names = commands.items.map(d => d.name);
    assert.deepEqual(names.sort(), [...COMMAND_NAMES].sort(), `commands registered: ${names}`);
    for (const def of commands.items) {
      assert.equal(typeof def.handler, 'function', `handler is a function for ${def.name}`);
      assert.ok(def.description, `description present for ${def.name}`);
    }
    // diagnostics reflects the ACTUAL registration results
    const diag = svc.action({ type: 'piline.diagnostics', payload: {} });
    assert.deepEqual(diag.commands.slice().sort(), [...COMMAND_NAMES].sort());
    assert.ok(diag.registeredAt, 'registeredAt set');
    assert.ok(Array.isArray(diag.tools) && diag.tools.includes('piline_run'), 'diagnostics.tools records real tool registrations');
    assert.ok(diag.skills.includes('piline'), 'diagnostics.skills records real skill registrations');
  } finally { cleanup(svc, root); }
});

test('command names all match ^[a-z][a-z0-9_-]*$', () => {
  const commands = fakeRegistry();
  const { root, svc } = make({ commands });
  try {
    registerAutomation(svc.ctx, svc);
    for (const def of commands.items) assert.match(def.name, NAME_RE, def.name);
  } finally { cleanup(svc, root); }
});

test('diagnostics only counts entries that actually registered (failing register excluded)', () => {
  const commands = fakeRegistry({ throwFor: 'piline-stop' });
  const { root, svc } = make({ commands });
  try {
    registerAutomation(svc.ctx, svc);
    const diag = svc.action({ type: 'piline.diagnostics', payload: {} });
    assert.ok(!diag.commands.includes('piline-stop'), 'failed registration not counted');
    assert.equal(diag.commands.length, 5, `five real registrations: ${diag.commands}`);
  } finally { cleanup(svc, root); }
});

test('services missing without inject: no throw, one warn per service (spy on console.warn)', () => {
  const { root, svc } = make({ inject: false });
  const warns = [];
  const orig = console.warn;
  console.warn = msg => warns.push(String(msg));
  try {
    registerAutomation(svc.ctx, svc); // must not throw
    const diag = svc.action({ type: 'piline.diagnostics', payload: {} });
    assert.equal(diag.commands.length, 0, 'no phantom registrations');
    const serviceWarns = warns.filter(m => m.includes('[piline]') && (m.includes('commands service unavailable') || m.includes('skills service unavailable') || m.includes('tools service unavailable')));
    assert.equal(serviceWarns.length, 3, `exactly one warn per missing service: ${JSON.stringify(serviceWarns)}`);
    for (const name of ['commands', 'skills', 'tools']) {
      assert.equal(serviceWarns.filter(m => m.includes(`${name} service unavailable`)).length, 1, `${name}: warn once only`);
    }
  } finally {
    console.warn = orig;
    cleanup(svc, root);
  }
});

test('snapshot fallback (no inject) still registers when services are already present', () => {
  const commands = fakeRegistry();
  const { root, svc } = make({ inject: false, commands });
  try {
    registerAutomation(svc.ctx, svc);
    assert.deepEqual(commands.items.map(d => d.name).sort(), [...COMMAND_NAMES].sort());
    assert.equal(svc.action({ type: 'piline.diagnostics', payload: {} }).commands.length, 6);
  } finally { cleanup(svc, root); }
});

test('probe commandsForSession returns the real list(agent) result, never a hardcoded list', () => {
  const commands = fakeRegistry();
  commands.list = () => [{ name: 'piline-run' }, { name: 'context' }];
  const agents = { get: id => (id === 'main-1' ? { id: 'main-1' } : undefined) };
  const { root, svc } = make({ commands, agents });
  try {
    registerAutomation(svc.ctx, svc);
    const diag = svc.action({ type: 'piline.diagnostics', payload: { sessionId: 'main-1' } });
    assert.deepEqual(diag.commandsForSession, { sessionId: 'main-1', agentId: 'main-1', commands: ['piline-run', 'context'] });
    assert.equal(diag.commandsForSession.commands.length, 2);
  } finally { cleanup(svc, root); }
});

test('probe returns a reason when no agent can be resolved for the session', () => {
  const commands = fakeRegistry();
  commands.list = () => [];
  const agents = { get: () => undefined };
  const { root, svc } = make({ commands, agents });
  try {
    registerAutomation(svc.ctx, svc);
    const diag = svc.action({ type: 'piline.diagnostics', payload: { sessionId: 'unknown-session' } });
    assert.ok(diag.commandsForSession.error, 'reason present');
    assert.ok(diag.commandsForSession.error.includes('unknown-session'));
    assert.ok(!diag.commandsForSession.commands, 'no fabricated command list');
  } finally { cleanup(svc, root); }
});

test('commands register on the ROOT runtime instance when one exists (path b), not the injected one', () => {
  const rootCommands = fakeRegistry();
  const injectedCommands = fakeRegistry();
  const { root, svc } = make({ inject: true, commands: injectedCommands, rootCommands });
  try {
    registerAutomation(svc.ctx, svc);
    assert.deepEqual(rootCommands.items.map(d => d.name).sort(), [...COMMAND_NAMES].sort(), 'all six registered on root instance');
    assert.equal(injectedCommands.items.length, 0, 'injected (possibly scoped) instance untouched');
    assert.equal(svc.action({ type: 'piline.diagnostics', payload: {} }).commandsInstanceInfo.usedRootInstance, true);
    assert.equal(svc.commandRegistry, rootCommands, 'probe points at the instance we registered on');
  } finally { cleanup(svc, root); }
});

test('without a root instance the injected service is used and probe follows it', () => {
  const commands = fakeRegistry();
  const { root, svc } = make({ commands });
  try {
    registerAutomation(svc.ctx, svc);
    assert.equal(commands.items.length, 6);
    const info = svc.action({ type: 'piline.diagnostics', payload: {} }).commandsInstanceInfo;
    assert.equal(info.hasRootCtx, false);
    assert.equal(info.usedRootInstance, false);
    assert.equal(info.sameInstanceAsInjected, true);
  } finally { cleanup(svc, root); }
});
