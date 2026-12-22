import { readFileSync } from "node:fs";
import { PilineError } from "../core/errors.js";
import { isReadonlyAction } from "../../shared/contracts.js";
import { RUNNER_ASSET_ROUTE_PREFIX, RUNNER_EXTERNAL_CLIP_FILES, RUNNER_EXTERNAL_CLIP_NAMES, runnerAssetPath } from "../../shared/runner-assets.js";
const RUNNER_ASSET_DIR = new URL("../../../assets/runner/", import.meta.url);
const RUNNER_ASSET_ROUTE = RUNNER_ASSET_ROUTE_PREFIX;
const RUNNER_ASSET_FILES = new Set(RUNNER_EXTERNAL_CLIP_FILES);
const RUNNER_ASSET_HEADERS = { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" };
const runnerAssetCache = /* @__PURE__ */ new Map();
async function serveRunnerAsset(req) {
  const name = new URL(req.url).pathname.slice(RUNNER_ASSET_ROUTE.length);
  if (!RUNNER_ASSET_FILES.has(name)) return new Response(JSON.stringify({ ok: false, error: { code: "request/not-found", message: "Unknown runner asset." } }), { status: 404, headers: { ...JSON_HEADERS, allow: "GET, HEAD" } });
  let body = runnerAssetCache.get(name);
  if (!body) {
    body = new Uint8Array(readFileSync(new URL(name, RUNNER_ASSET_DIR)));
    runnerAssetCache.set(name, body);
  }
  const payload = body;
  return new Response(req.method === "HEAD" ? null : payload, { headers: { ...RUNNER_ASSET_HEADERS, "content-length": String(body.byteLength) } });
}
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const ok = (data) => Response.json({ ok: true, data }, { headers: JSON_HEADERS });
const stateOk = (service, build) => {
  const data = build();
  return Response.json({ ok: true, data, rev: service.currentRevision() }, { headers: JSON_HEADERS });
};
const writeOk = (service, data, scopes) => Response.json({ ok: true, data, rev: service.noteChange(scopes) }, { headers: JSON_HEADERS });
const q = (req, key) => new URL(req.url).searchParams.get(key) || void 0;
const fail = (error) => Response.json({ ok: false, error: { code: error instanceof PilineError ? error.code : "internal", message: error instanceof Error ? error.message : String(error) } }, { status: error instanceof PilineError ? error.status : 500, headers: JSON_HEADERS });
const readJson = async (req) => {
  try {
    return await req.json();
  } catch {
    throw new PilineError("request/json", "Request body must be JSON.");
  }
};
function registerRoutes(ctx, service) {
  const disposers = [];
  const route = (path, method, handler) => disposers.push(ctx.connection.fetch.register({ path, methods: [method], requestBody: "buffered", fetch: async (req) => {
    try {
      return await handler(req);
    } catch (e) {
      return fail(e);
    }
  } }));
  const actionRoute = (path, scope) => route(path, "POST", async (req) => {
    const body = await readJson(req);
    if (scope === "workspace" && !String(body?.sessionId ?? "").trim()) {
      throw new PilineError("workspace/unresolved", "Workspace action requires a sessionId; pass the sessionId of a session attached to the workspace.", 400);
    }
    if (Array.isArray(body?.clientErrors)) service.recordClientErrors(body.clientErrors);
    const data = await (scope === "global" ? service.globalAction(body) : service.action(body));
    return isReadonlyAction(scope, body?.type, body?.payload) ? ok(data) : writeOk(service, data, scope === "global" ? ["global", "globalDesign"] : ["workspace"]);
  });
  try {
    for (const name of RUNNER_EXTERNAL_CLIP_NAMES) disposers.push(ctx.connection.fetch.register({ path: runnerAssetPath(name), methods: ["GET", "HEAD"], requestBody: "buffered", fetch: async (req) => serveRunnerAsset(req) }));
    route("/api/piline/state", "GET", async (req) => stateOk(service, () => service.state(q(req, "sessionId"))));
    route("/api/piline/catalog", "GET", async (req) => ok(await service.catalog(q(req, "sessionId"))));
    route("/api/piline/global/state", "GET", async () => stateOk(service, () => service.globalDesignState()));
    route("/api/piline/global", "GET", async () => stateOk(service, () => service.globalState()));
    route("/api/piline/global/export", "GET", async (req) => ok(service.exportGlobalWorkflow({ graphId: q(req, "graphId") })));
    route("/api/piline/export", "GET", async (req) => ok(service.exportWorkflow({ graphId: q(req, "graphId"), sessionId: q(req, "sessionId") })));
    route("/api/piline/global/import", "POST", async (req) => writeOk(service, service.importGlobalWorkflow(await readJson(req)), ["global", "globalDesign"]));
    route("/api/piline/import", "POST", async (req) => writeOk(service, service.importWorkflow(await readJson(req)), ["workspace"]));
    actionRoute("/api/piline/global/action", "global");
    actionRoute("/api/piline/action", "workspace");
    const webServer = ctx.get?.("webServer");
    if (webServer?.register) {
      disposers.push(webServer.register({
        kind: "exact",
        path: "/api/piline/events/v2",
        auth: "required",
        handler: (req, res, peer) => {
          const method = req?.method ? String(req.method).toUpperCase() : "GET";
          if (method !== "GET") {
            res.writeHead(405, { ...JSON_HEADERS, allow: "GET" });
            try {
              res.end(JSON.stringify({ ok: false, error: { code: "method/not-allowed", message: "GET required." } }));
            } catch {
            }
            return;
          }
          if (peer?.signal?.aborted || service.closed) {
            try {
              res.end();
            } catch {
            }
            return;
          }
          let closed = false;
          const pingMs = Number(process.env.PILINE_SSE_PING_MS) > 0 ? Number(process.env.PILINE_SSE_PING_MS) : 15e3;
          res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", connection: "keep-alive", "x-accel-buffering": "no" });
          const emit = (payload) => {
            if (!closed) try {
              res.write(`data: ${JSON.stringify(payload)}

`);
            } catch {
              cleanup();
            }
          };
          const cleanup = () => {
            if (closed) return;
            closed = true;
            clearInterval(ping);
            peer?.signal?.removeEventListener?.("abort", cleanup);
            res.off?.("close", cleanup);
            res.off?.("error", cleanup);
            unsub();
            try {
              res.end();
            } catch {
            }
          };
          const send = (rev, meta) => emit({ rev, ...meta?.scopes ? { scopes: meta.scopes } : {} });
          const ping = setInterval(() => emit({ t: "heartbeat", rev: service.currentRevision() }), pingMs);
          if (typeof ping?.unref === "function") ping.unref?.();
          const unsub = service.subscribeChanges(send, cleanup);
          peer?.signal?.addEventListener?.("abort", cleanup, { once: true });
          res.on("close", cleanup);
          res.on("error", cleanup);
          emit({ rev: service.currentRevision() });
        }
      }));
    } else console.warn("[piline] ctx.webServer unavailable; /api/piline/events/v2 SSE push not registered (writes still work, clients fall back to write-response refresh)");
  } catch (e) {
    for (const d of disposers.reverse()) {
      try {
        d();
      } catch {
      }
    }
    throw e;
  }
  return () => {
    for (const d of disposers) {
      try {
        d();
      } catch {
      }
    }
  };
}
export {
  registerRoutes
};
