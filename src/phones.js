/**
 * Phones — every phone this computer is paired with, served to the daemon's sessions as one MCP
 * backend (the client proxy-core forwards to).
 *
 * Each pairing has its own PhoneManager: its own link, reconnects and screen queue, so phones
 * connect and drop independently and calls to different phones run side by side. host.json is
 * read again on every request, so pair and unpair take effect without restarting the daemon. The
 * account's phones are the server's last answer (daemon.js): a call that names a phone not on it
 * has the server and adb asked again before it is refused.
 *
 * Lists (tools, prompts, resources) merge what every connected phone answers. Anything else goes
 * to one phone, named by the `device` argument added to each phone tool and prompt, or by
 * `?device=<id>` on a resource URI. With one phone paired, naming it is optional.
 */
import { PAIRING_STEPS, describeHost, deviceKey, findHost } from "./host.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { RoutingError, UNQUEUED_TOOLS, within } from "./proxy-core.js";

export const DEVICE_SCHEMA = {
  type: "string",
  description:
    "Which paired phone runs this: its id, or its model or part of it, as codedroid_devices lists them. " +
    "Required when several phones are paired.",
};

const MULTI_PHONE_INSTRUCTIONS =
  "Several phones are paired: pass `device` (an id or model from codedroid_devices) on every phone tool call. " +
  "Each phone has its own screen, tasks and task ids. Phones may be shared with other agents and computers: " +
  "codedroid_devices says which are available, and claim_device with device \"any\" takes one that is.";

/** How long codedroid_devices waits on one phone, to connect and to say whether it is free. */
const STATUS_WAIT_MS = 5_000;
/** A phone the server, asked just now, says holds no link to it. */
const NOT_LINKED =
  "CodeDroid on it is not connected to the server: open CodeDroid on the phone and check it is online, signed in, " +
  "and allows computers (Settings > Computers).";
/** A phone that did not answer in time: the relay waits a while for a phone to come online before it says. */
const NO_ANSWER_YET =
  "No answer within a few seconds: the phone is offline, or asking whether to allow this computer (tap Allow). " +
  "codedroid_status waits longer and says which.";

/** A phone that did not say whether it is free within the time a caller gave it. */
const LATE_ANSWER = "It did not say in time whether it is free.";

/** List methods, and the field of their result that holds the items. */
const MERGED_LISTS = {
  "tools/list": "tools",
  "prompts/list": "prompts",
  "resources/list": "resources",
  "resources/templates/list": "resourceTemplates",
};

/** [uri] naming one phone: `device=<key>` as its last query parameter, which unqualify strips. */
function qualify(uri, key) {
  return `${uri}${uri.includes("?") ? "&" : "?"}device=${encodeURIComponent(key)}`;
}

/** {uri, device} of a URI qualify made; device is undefined for any other URI. */
function unqualify(uri) {
  const match = /[?&]device=([^&#]*)$/.exec(uri ?? "");
  return match ? { uri: uri.slice(0, match.index), device: decodeURIComponent(match[1]) } : { uri, device: undefined };
}

/** The phone a request names, and the request as that phone expects it. */
function unwrap(method, params = {}) {
  if (method === "tools/call" || method === "prompts/get") {
    const { device, ...rest } = params.arguments ?? {};
    return { device, params: { ...params, arguments: rest } };
  }
  if (method === "completion/complete") {
    if (params.ref?.uri === undefined) return { device: undefined, params };
    const { uri, device } = unqualify(params.ref.uri);
    return { device, params: { ...params, ref: { ...params.ref, uri } } };
  }
  if (params.uri === undefined) return { device: undefined, params };
  const { uri, device } = unqualify(params.uri);
  return { device, params: { ...params, uri } };
}

export class Phones {
  /**
   * @param {object} options
   * @param {() => object[]} options.pairings this computer's pairings (host.js readHosts)
   * @param {(pairing: object) => import("./daemon.js").PhoneManager} options.createManager
   * @param {number} [options.listWaitMs] how long a list waits on a phone that is not connected
   * @param {number} [options.statusWaitMs] how long statuses waits on each phone, to connect and to answer
   */
  constructor({ pairings, createManager, listWaitMs = 2_000, statusWaitMs = STATUS_WAIT_MS }) {
    this._pairings = pairings;
    this._createManager = createManager;
    this._listWaitMs = listWaitMs;
    this._statusWaitMs = statusWaitMs;
    /** deviceKey → {pairing, manager}, in pairing order. */
    this._entries = new Map();
    this._closed = false;
    /** Set by the daemon to fan phone notifications out to sessions. */
    this.onNotification = null;
    /** Set by the daemon: a phone (re)connected, so its tools may be new to a session. */
    this.onConnected = null;
    /** Set by the daemon: the account's phones asked of the server now (its list, or null), and adb read again. */
    this.refreshAccount = null;
    this.rescan = null;
  }

  /** Brings the managers in line with host.json: one per pairing, closing those of removed or replaced pairings. */
  sync() {
    if (this._closed) return [];
    const current = new Set();
    for (const pairing of this._pairings()) {
      const key = deviceKey(pairing);
      current.add(key);
      const entry = this._entries.get(key);
      if (entry?.pairing.token === pairing.token && entry.pairing.server === pairing.server) {
        // The same link; what else it says (the adb serial it was seen on) may have changed.
        entry.pairing = pairing;
        continue;
      }
      entry?.manager.close();
      const manager = this._createManager(pairing);
      manager.onNotification = (notification) => this.onNotification?.(this._fromPhone(key, notification));
      manager.onConnected = () => this.onConnected?.();
      this._entries.set(key, { pairing, manager });
    }
    for (const [key, entry] of this._entries) {
      if (current.has(key)) continue;
      this._entries.delete(key);
      entry.manager.close();
    }
    return [...this._entries.values()];
  }

  /** The phones [selector] names (host.js findHost), or every paired phone without one. */
  select(selector) {
    const entries = this.sync();
    if (!selector) return entries;
    return [this._entries.get(deviceKey(findHost(entries.map((e) => e.pairing), selector)))];
  }

  /** select, with the server and adb asked again when [selector] names no phone on the last answer. */
  async find(selector) {
    return this._again(selector, () => this.select(selector));
  }

  /**
   * [pick]'s answer; when it throws for a named [device], or with no phone known at all, again after
   * the server (refreshAccount) and adb (rescan) are asked; both set by the daemon.
   */
  async _again(device, pick) {
    try {
      return pick();
    } catch (e) {
      if ((!device && this._entries.size) || !this.refreshAccount) throw e;
    }
    await Promise.all([this.refreshAccount(), this.rescan?.()]);
    return pick();
  }

  /** {paired, connected} counts, and one state for them all as /health shows it. */
  summary() {
    const states = this.sync().map((e) => e.manager.state);
    const state = ["connected", "connecting"].find((s) => states.includes(s)) ?? "disconnected";
    return { state, paired: states.length, connected: states.filter((s) => s === "connected").length };
  }

  /** What a new session waits on: resolves once any phone is connected, rejects when none can be. */
  async connect() {
    const entries = await this._again(undefined, () => {
      const synced = this.sync();
      if (!synced.length) throw new Error(`This computer is not paired with a phone. ${PAIRING_STEPS}`);
      return synced;
    });
    try {
      await Promise.any(entries.map((e) => e.manager.getClient()));
    } catch (e) {
      if (entries.length === 1) throw e.errors[0];
      throw new Error(e.errors.map((err, i) => `${describeHost(entries[i].pairing)}: ${err.message}`).join(" "));
    }
    return this;
  }

  _connected() {
    return [...this._entries.values()].filter((e) => e.manager.current);
  }

  getServerCapabilities() {
    return Object.assign({}, ...this._connected().map((e) => e.manager.current.getServerCapabilities() ?? {}));
  }

  getInstructions() {
    const instructions = this._connected()[0]?.manager.current.getInstructions();
    return instructions && this._entries.size > 1 ? `${instructions}\n\n${MULTI_PHONE_INSTRUCTIONS}` : instructions;
  }

  /** proxy-core's Client.request: a merged list, or one phone's answer. */
  async request(request, resultSchema, options) {
    const entries = this.sync();
    const { method } = request;
    const field = MERGED_LISTS[method];
    if (field) return { [field]: this._merge(method, field, await this._gather(entries, request, resultSchema, options)) };
    if (method === "logging/setLevel") {
      await this._gather(entries, request, resultSchema, options);
      return {};
    }

    const { device, params } = unwrap(method, request.params);
    const entry = await this._again(device, () => this._target(this.sync(), device));
    const send = async () => {
      let client;
      try {
        client = await entry.manager.getClient();
      } catch (e) {
        const which = entries.length > 1 ? describeHost(entry.pairing) : "the phone";
        throw new RoutingError(`CodeDroid on ${which} is not connected: ${e.message}\nCall codedroid_status once it is fixed.`);
      }
      const result = await client.request({ method, params }, resultSchema, options);
      entry.manager.markAlive();
      return result;
    };
    // One queue per screen: calls to different phones do not wait on each other.
    const queued = method === "tools/call" && !UNQUEUED_TOOLS.has(params.name);
    return queued ? entry.manager.runExclusive(send) : send();
  }

  /**
   * Runs [fn] with one phone's screen held: nothing else drives it until fn is done (a batch, a
   * flow). fn gets {call(name, args), pairing}; call sends one tool call to the phone. A phone
   * that cannot be reached rejects with a RoutingError, as a single call would.
   */
  async withPhone(device, fn, { timeout = 120_000, meta } = {}) {
    const entry = await this._again(device, () => this._target(this.sync(), device));
    const entries = this.sync();
    return entry.manager.runExclusive(async () => {
      let client;
      try {
        client = await entry.manager.getClient();
      } catch (e) {
        const which = entries.length > 1 ? describeHost(entry.pairing) : "the phone";
        throw new RoutingError(`CodeDroid on ${which} is not connected: ${e.message}\nCall codedroid_status once it is fixed.`);
      }
      const call = async (name, args = {}) => {
        const result = await client.request(
          { method: "tools/call", params: { name, arguments: args, ...(meta ? { _meta: meta } : {}) } },
          CallToolResultSchema,
          { timeout, resetTimeoutOnProgress: true },
        );
        entry.manager.markAlive();
        return result;
      };
      return fn({ call, pairing: entry.pairing });
    });
  }

  /**
   * Whether each phone is free, as it says itself now (device_info): {entry, status, lease?, problem?}
   * in pairing order. status is available or in_use, offline when it cannot be reached, or online
   * from a CodeDroid too old to say or too busy to say in time. [meta] is the asking session's, so
   * `lease.yours` is its own. A phone with no link is connected, for up to statusWaitMs, unless it is
   * in [unlinked]: ids the server just said hold no link to it, so connecting through it would fail.
   * [waitMs] bounds each phone's whole answer: one that has not said by then is online and `late`.
   */
  async statuses(meta, { unlinked = new Set(), waitMs } = {}) {
    return Promise.all(
      this.sync().map(
        async (entry) =>
          (await within(this._status(entry, meta, unlinked), waitMs)) ?? { entry, status: "online", problem: LATE_ANSWER, late: true },
      ),
    );
  }

  /** One phone's part of statuses. */
  async _status(entry, meta, unlinked) {
    const { manager, pairing } = entry;
    if (!manager.current && !pairing.serial && unlinked.has(String(deviceKey(pairing)))) {
      return { entry, status: "offline", problem: NOT_LINKED };
    }
    try {
      const client = await within(manager.getClient(), this._statusWaitMs);
      if (!client) return { entry, status: "offline", problem: NO_ANSWER_YET };
      let result;
      try {
        result = await client.request(
          { method: "tools/call", params: { name: "device_info", arguments: {}, ...(meta ? { _meta: meta } : {}) } },
          CallToolResultSchema,
          { timeout: this._statusWaitMs },
        );
      } catch (e) {
        // No answer: a dead link, or a phone too busy to answer in time. A ping tells which.
        if (await manager.check()) return { entry, status: "online", problem: `It did not say whether it is free: ${e.message}` };
        throw e;
      }
      manager.markAlive();
      let info = {};
      try {
        info = JSON.parse(result.content?.[0]?.text ?? "{}") ?? {};
      } catch (e) {
        /* not JSON: a CodeDroid too old to say */
      }
      if (result.isError) return { entry, status: "online", problem: info.message ?? "device_info failed." };
      return { entry, status: info.status ?? "online", ...(info.lease ? { lease: info.lease } : {}) };
    } catch (e) {
      return { entry, status: "offline", problem: e.message };
    }
  }

  /** The phone a request goes to: the one [device] names, or the only one paired. */
  _target(entries, device) {
    if (device) {
      try {
        return this._entries.get(deviceKey(findHost(entries.map((e) => e.pairing), device)));
      } catch (e) {
        throw new RoutingError(e.message);
      }
    }
    if (entries.length === 1) return entries[0];
    if (!entries.length) {
      throw new RoutingError(`CodeDroid on the phone is not connected: this computer is not paired with a phone. ${PAIRING_STEPS}`);
    }
    throw new RoutingError(
      `${entries.length} phones are paired; say which with the device argument (an id or model): ` +
        `${entries.map((e) => describeHost(e.pairing)).join(", ")}.`,
    );
  }

  /** Every phone's answer to a list request, from those connected within listWaitMs. */
  async _gather(entries, request, resultSchema, options) {
    const outcomes = await Promise.all(
      entries.map(async (entry) => {
        try {
          const client = await within(entry.manager.getClient(), this._listWaitMs);
          if (!client) return null;
          const result = await client.request(request, resultSchema, options);
          entry.manager.markAlive();
          return { entry, result };
        } catch (error) {
          return { error };
        }
      }),
    );
    const answers = outcomes.filter((o) => o?.result);
    const failure = outcomes.find((o) => o?.error);
    if (!answers.length && failure) throw failure.error;
    return answers;
  }

  /**
   * One list from every phone's: tools and prompts once each, taking `device`; resources per phone
   * when there are several. A tool takes every option any phone's has: phones update one by one,
   * and an older one ignores an option it does not know.
   */
  _merge(method, field, answers) {
    const several = this._entries.size > 1;
    const items = new Map();
    for (const { entry, result } of answers) {
      const key = deviceKey(entry.pairing);
      for (const item of result[field] ?? []) {
        let shaped = item;
        if (method === "tools/list") {
          const schema = item.inputSchema ?? { type: "object" };
          shaped = { ...item, inputSchema: { ...schema, properties: { ...schema.properties, device: DEVICE_SCHEMA } } };
        } else if (method === "prompts/list") {
          shaped = { ...item, arguments: [...(item.arguments ?? []), { name: "device", description: DEVICE_SCHEMA.description }] };
        } else if (several) {
          const name = `${item.name} (${entry.pairing.device?.model ?? key})`;
          shaped = item.uri ? { ...item, name, uri: qualify(item.uri, key) } : { ...item, name, uriTemplate: qualify(item.uriTemplate, key) };
        }
        const id = shaped.uri ?? shaped.uriTemplate ?? shaped.name;
        const first = items.get(id);
        if (!first) {
          items.set(id, shaped);
        } else if (method === "tools/list") {
          const properties = { ...shaped.inputSchema.properties, ...first.inputSchema.properties };
          items.set(id, { ...first, inputSchema: { ...first.inputSchema, properties } });
        }
      }
    }
    return [...items.values()];
  }

  /** A phone's notification as sessions see it: a resource it names carries which phone. */
  _fromPhone(key, notification) {
    if (notification.method !== "notifications/resources/updated" || this._entries.size < 2) return notification;
    return { ...notification, params: { ...notification.params, uri: qualify(notification.params.uri, key) } };
  }

  async close() {
    this._closed = true;
    const entries = [...this._entries.values()];
    this._entries.clear();
    await Promise.all(entries.map((e) => e.manager.close()));
  }
}
