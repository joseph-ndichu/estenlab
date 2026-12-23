var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../worker/node_modules/unenv/dist/runtime/_internal/utils.mjs
// @__NO_SIDE_EFFECTS__
function createNotImplementedError(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError, "createNotImplementedError");
// @__NO_SIDE_EFFECTS__
function notImplemented(name) {
  const fn = /* @__PURE__ */ __name(() => {
    throw /* @__PURE__ */ createNotImplementedError(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented, "notImplemented");
// @__NO_SIDE_EFFECTS__
function notImplementedClass(name) {
  return class {
    __unenv__ = true;
    constructor() {
      throw new Error(`[unenv] ${name} is not implemented yet!`);
    }
  };
}
__name(notImplementedClass, "notImplementedClass");

// ../worker/node_modules/unenv/dist/runtime/node/internal/perf_hooks/performance.mjs
var _timeOrigin = globalThis.performance?.timeOrigin ?? Date.now();
var _performanceNow = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin;
var nodeTiming = {
  name: "node",
  entryType: "node",
  startTime: 0,
  duration: 0,
  nodeStart: 0,
  v8Start: 0,
  bootstrapComplete: 0,
  environment: 0,
  loopStart: 0,
  loopExit: 0,
  idleTime: 0,
  uvMetricsInfo: {
    loopCount: 0,
    events: 0,
    eventsWaiting: 0
  },
  detail: void 0,
  toJSON() {
    return this;
  }
};
var PerformanceEntry = class {
  static {
    __name(this, "PerformanceEntry");
  }
  __unenv__ = true;
  detail;
  entryType = "event";
  name;
  startTime;
  constructor(name, options) {
    this.name = name;
    this.startTime = options?.startTime || _performanceNow();
    this.detail = options?.detail;
  }
  get duration() {
    return _performanceNow() - this.startTime;
  }
  toJSON() {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
      detail: this.detail
    };
  }
};
var PerformanceMark = class PerformanceMark2 extends PerformanceEntry {
  static {
    __name(this, "PerformanceMark");
  }
  entryType = "mark";
  constructor() {
    super(...arguments);
  }
  get duration() {
    return 0;
  }
};
var PerformanceMeasure = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceMeasure");
  }
  entryType = "measure";
};
var PerformanceResourceTiming = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceResourceTiming");
  }
  entryType = "resource";
  serverTiming = [];
  connectEnd = 0;
  connectStart = 0;
  decodedBodySize = 0;
  domainLookupEnd = 0;
  domainLookupStart = 0;
  encodedBodySize = 0;
  fetchStart = 0;
  initiatorType = "";
  name = "";
  nextHopProtocol = "";
  redirectEnd = 0;
  redirectStart = 0;
  requestStart = 0;
  responseEnd = 0;
  responseStart = 0;
  secureConnectionStart = 0;
  startTime = 0;
  transferSize = 0;
  workerStart = 0;
  responseStatus = 0;
};
var PerformanceObserverEntryList = class {
  static {
    __name(this, "PerformanceObserverEntryList");
  }
  __unenv__ = true;
  getEntries() {
    return [];
  }
  getEntriesByName(_name, _type) {
    return [];
  }
  getEntriesByType(type) {
    return [];
  }
};
var Performance = class {
  static {
    __name(this, "Performance");
  }
  __unenv__ = true;
  timeOrigin = _timeOrigin;
  eventCounts = /* @__PURE__ */ new Map();
  _entries = [];
  _resourceTimingBufferSize = 0;
  navigation = void 0;
  timing = void 0;
  timerify(_fn, _options) {
    throw createNotImplementedError("Performance.timerify");
  }
  get nodeTiming() {
    return nodeTiming;
  }
  eventLoopUtilization() {
    return {};
  }
  markResourceTiming() {
    return new PerformanceResourceTiming("");
  }
  onresourcetimingbufferfull = null;
  now() {
    if (this.timeOrigin === _timeOrigin) {
      return _performanceNow();
    }
    return Date.now() - this.timeOrigin;
  }
  clearMarks(markName) {
    this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
  }
  clearMeasures(measureName) {
    this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
  }
  clearResourceTimings() {
    this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
  }
  getEntries() {
    return this._entries;
  }
  getEntriesByName(name, type) {
    return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
  }
  getEntriesByType(type) {
    return this._entries.filter((e) => e.entryType === type);
  }
  mark(name, options) {
    const entry = new PerformanceMark(name, options);
    this._entries.push(entry);
    return entry;
  }
  measure(measureName, startOrMeasureOptions, endMark) {
    let start;
    let end;
    if (typeof startOrMeasureOptions === "string") {
      start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
      end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
    } else {
      start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
      end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
    }
    const entry = new PerformanceMeasure(measureName, {
      startTime: start,
      detail: {
        start,
        end
      }
    });
    this._entries.push(entry);
    return entry;
  }
  setResourceTimingBufferSize(maxSize) {
    this._resourceTimingBufferSize = maxSize;
  }
  addEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.addEventListener");
  }
  removeEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.removeEventListener");
  }
  dispatchEvent(event) {
    throw createNotImplementedError("Performance.dispatchEvent");
  }
  toJSON() {
    return this;
  }
};
var PerformanceObserver = class {
  static {
    __name(this, "PerformanceObserver");
  }
  __unenv__ = true;
  static supportedEntryTypes = [];
  _callback = null;
  constructor(callback) {
    this._callback = callback;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    throw createNotImplementedError("PerformanceObserver.disconnect");
  }
  observe(options) {
    throw createNotImplementedError("PerformanceObserver.observe");
  }
  bind(fn) {
    return fn;
  }
  runInAsyncScope(fn, thisArg, ...args) {
    return fn.call(thisArg, ...args);
  }
  asyncId() {
    return 0;
  }
  triggerAsyncId() {
    return 0;
  }
  emitDestroy() {
    return this;
  }
};
var performance = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance();

// ../worker/node_modules/@cloudflare/unenv-preset/dist/runtime/polyfill/performance.mjs
if (!("__unenv__" in performance)) {
  const proto = Performance.prototype;
  for (const key of Object.getOwnPropertyNames(proto)) {
    if (key !== "constructor" && !(key in performance)) {
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc) {
        Object.defineProperty(performance, key, desc);
      }
    }
  }
}
globalThis.performance = performance;
globalThis.Performance = Performance;
globalThis.PerformanceEntry = PerformanceEntry;
globalThis.PerformanceMark = PerformanceMark;
globalThis.PerformanceMeasure = PerformanceMeasure;
globalThis.PerformanceObserver = PerformanceObserver;
globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList;
globalThis.PerformanceResourceTiming = PerformanceResourceTiming;

// ../worker/node_modules/unenv/dist/runtime/node/console.mjs
import { Writable } from "node:stream";

// ../worker/node_modules/unenv/dist/runtime/mock/noop.mjs
var noop_default = Object.assign(() => {
}, { __unenv__: true });

// ../worker/node_modules/unenv/dist/runtime/node/console.mjs
var _console = globalThis.console;
var _ignoreErrors = true;
var _stderr = new Writable();
var _stdout = new Writable();
var log = _console?.log ?? noop_default;
var info = _console?.info ?? log;
var trace = _console?.trace ?? info;
var debug = _console?.debug ?? log;
var table = _console?.table ?? log;
var error = _console?.error ?? log;
var warn = _console?.warn ?? error;
var createTask = _console?.createTask ?? /* @__PURE__ */ notImplemented("console.createTask");
var clear = _console?.clear ?? noop_default;
var count = _console?.count ?? noop_default;
var countReset = _console?.countReset ?? noop_default;
var dir = _console?.dir ?? noop_default;
var dirxml = _console?.dirxml ?? noop_default;
var group = _console?.group ?? noop_default;
var groupEnd = _console?.groupEnd ?? noop_default;
var groupCollapsed = _console?.groupCollapsed ?? noop_default;
var profile = _console?.profile ?? noop_default;
var profileEnd = _console?.profileEnd ?? noop_default;
var time = _console?.time ?? noop_default;
var timeEnd = _console?.timeEnd ?? noop_default;
var timeLog = _console?.timeLog ?? noop_default;
var timeStamp = _console?.timeStamp ?? noop_default;
var Console = _console?.Console ?? /* @__PURE__ */ notImplementedClass("console.Console");
var _times = /* @__PURE__ */ new Map();
var _stdoutErrorHandler = noop_default;
var _stderrErrorHandler = noop_default;

// ../worker/node_modules/@cloudflare/unenv-preset/dist/runtime/node/console.mjs
var workerdConsole = globalThis["console"];
var {
  assert,
  clear: clear2,
  // @ts-expect-error undocumented public API
  context,
  count: count2,
  countReset: countReset2,
  // @ts-expect-error undocumented public API
  createTask: createTask2,
  debug: debug2,
  dir: dir2,
  dirxml: dirxml2,
  error: error2,
  group: group2,
  groupCollapsed: groupCollapsed2,
  groupEnd: groupEnd2,
  info: info2,
  log: log2,
  profile: profile2,
  profileEnd: profileEnd2,
  table: table2,
  time: time2,
  timeEnd: timeEnd2,
  timeLog: timeLog2,
  timeStamp: timeStamp2,
  trace: trace2,
  warn: warn2
} = workerdConsole;
Object.assign(workerdConsole, {
  Console,
  _ignoreErrors,
  _stderr,
  _stderrErrorHandler,
  _stdout,
  _stdoutErrorHandler,
  _times
});
var console_default = workerdConsole;

// ../worker/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-console
globalThis.console = console_default;

// ../worker/node_modules/unenv/dist/runtime/node/internal/process/hrtime.mjs
var hrtime = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name(function hrtime2(startTime) {
  const now = Date.now();
  const seconds = Math.trunc(now / 1e3);
  const nanos = now % 1e3 * 1e6;
  if (startTime) {
    let diffSeconds = seconds - startTime[0];
    let diffNanos = nanos - startTime[0];
    if (diffNanos < 0) {
      diffSeconds = diffSeconds - 1;
      diffNanos = 1e9 + diffNanos;
    }
    return [diffSeconds, diffNanos];
  }
  return [seconds, nanos];
}, "hrtime"), { bigint: /* @__PURE__ */ __name(function bigint() {
  return BigInt(Date.now() * 1e6);
}, "bigint") });

// ../worker/node_modules/unenv/dist/runtime/node/internal/process/process.mjs
import { EventEmitter } from "node:events";

// ../worker/node_modules/unenv/dist/runtime/node/internal/tty/read-stream.mjs
var ReadStream = class {
  static {
    __name(this, "ReadStream");
  }
  fd;
  isRaw = false;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  setRawMode(mode) {
    this.isRaw = mode;
    return this;
  }
};

// ../worker/node_modules/unenv/dist/runtime/node/internal/tty/write-stream.mjs
var WriteStream = class {
  static {
    __name(this, "WriteStream");
  }
  fd;
  columns = 80;
  rows = 24;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  clearLine(dir3, callback) {
    callback && callback();
    return false;
  }
  clearScreenDown(callback) {
    callback && callback();
    return false;
  }
  cursorTo(x, y, callback) {
    callback && typeof callback === "function" && callback();
    return false;
  }
  moveCursor(dx, dy, callback) {
    callback && callback();
    return false;
  }
  getColorDepth(env2) {
    return 1;
  }
  hasColors(count3, env2) {
    return false;
  }
  getWindowSize() {
    return [this.columns, this.rows];
  }
  write(str, encoding, cb) {
    if (str instanceof Uint8Array) {
      str = new TextDecoder().decode(str);
    }
    try {
      console.log(str);
    } catch {
    }
    cb && typeof cb === "function" && cb();
    return false;
  }
};

// ../worker/node_modules/unenv/dist/runtime/node/internal/process/node-version.mjs
var NODE_VERSION = "22.14.0";

// ../worker/node_modules/unenv/dist/runtime/node/internal/process/process.mjs
var Process = class _Process extends EventEmitter {
  static {
    __name(this, "Process");
  }
  env;
  hrtime;
  nextTick;
  constructor(impl) {
    super();
    this.env = impl.env;
    this.hrtime = impl.hrtime;
    this.nextTick = impl.nextTick;
    for (const prop of [...Object.getOwnPropertyNames(_Process.prototype), ...Object.getOwnPropertyNames(EventEmitter.prototype)]) {
      const value = this[prop];
      if (typeof value === "function") {
        this[prop] = value.bind(this);
      }
    }
  }
  // --- event emitter ---
  emitWarning(warning, type, code) {
    console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
  }
  emit(...args) {
    return super.emit(...args);
  }
  listeners(eventName) {
    return super.listeners(eventName);
  }
  // --- stdio (lazy initializers) ---
  #stdin;
  #stdout;
  #stderr;
  get stdin() {
    return this.#stdin ??= new ReadStream(0);
  }
  get stdout() {
    return this.#stdout ??= new WriteStream(1);
  }
  get stderr() {
    return this.#stderr ??= new WriteStream(2);
  }
  // --- cwd ---
  #cwd = "/";
  chdir(cwd2) {
    this.#cwd = cwd2;
  }
  cwd() {
    return this.#cwd;
  }
  // --- dummy props and getters ---
  arch = "";
  platform = "";
  argv = [];
  argv0 = "";
  execArgv = [];
  execPath = "";
  title = "";
  pid = 200;
  ppid = 100;
  get version() {
    return `v${NODE_VERSION}`;
  }
  get versions() {
    return { node: NODE_VERSION };
  }
  get allowedNodeEnvironmentFlags() {
    return /* @__PURE__ */ new Set();
  }
  get sourceMapsEnabled() {
    return false;
  }
  get debugPort() {
    return 0;
  }
  get throwDeprecation() {
    return false;
  }
  get traceDeprecation() {
    return false;
  }
  get features() {
    return {};
  }
  get release() {
    return {};
  }
  get connected() {
    return false;
  }
  get config() {
    return {};
  }
  get moduleLoadList() {
    return [];
  }
  constrainedMemory() {
    return 0;
  }
  availableMemory() {
    return 0;
  }
  uptime() {
    return 0;
  }
  resourceUsage() {
    return {};
  }
  // --- noop methods ---
  ref() {
  }
  unref() {
  }
  // --- unimplemented methods ---
  umask() {
    throw createNotImplementedError("process.umask");
  }
  getBuiltinModule() {
    return void 0;
  }
  getActiveResourcesInfo() {
    throw createNotImplementedError("process.getActiveResourcesInfo");
  }
  exit() {
    throw createNotImplementedError("process.exit");
  }
  reallyExit() {
    throw createNotImplementedError("process.reallyExit");
  }
  kill() {
    throw createNotImplementedError("process.kill");
  }
  abort() {
    throw createNotImplementedError("process.abort");
  }
  dlopen() {
    throw createNotImplementedError("process.dlopen");
  }
  setSourceMapsEnabled() {
    throw createNotImplementedError("process.setSourceMapsEnabled");
  }
  loadEnvFile() {
    throw createNotImplementedError("process.loadEnvFile");
  }
  disconnect() {
    throw createNotImplementedError("process.disconnect");
  }
  cpuUsage() {
    throw createNotImplementedError("process.cpuUsage");
  }
  setUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.setUncaughtExceptionCaptureCallback");
  }
  hasUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.hasUncaughtExceptionCaptureCallback");
  }
  initgroups() {
    throw createNotImplementedError("process.initgroups");
  }
  openStdin() {
    throw createNotImplementedError("process.openStdin");
  }
  assert() {
    throw createNotImplementedError("process.assert");
  }
  binding() {
    throw createNotImplementedError("process.binding");
  }
  // --- attached interfaces ---
  permission = { has: /* @__PURE__ */ notImplemented("process.permission.has") };
  report = {
    directory: "",
    filename: "",
    signal: "SIGUSR2",
    compact: false,
    reportOnFatalError: false,
    reportOnSignal: false,
    reportOnUncaughtException: false,
    getReport: /* @__PURE__ */ notImplemented("process.report.getReport"),
    writeReport: /* @__PURE__ */ notImplemented("process.report.writeReport")
  };
  finalization = {
    register: /* @__PURE__ */ notImplemented("process.finalization.register"),
    unregister: /* @__PURE__ */ notImplemented("process.finalization.unregister"),
    registerBeforeExit: /* @__PURE__ */ notImplemented("process.finalization.registerBeforeExit")
  };
  memoryUsage = Object.assign(() => ({
    arrayBuffers: 0,
    rss: 0,
    external: 0,
    heapTotal: 0,
    heapUsed: 0
  }), { rss: /* @__PURE__ */ __name(() => 0, "rss") });
  // --- undefined props ---
  mainModule = void 0;
  domain = void 0;
  // optional
  send = void 0;
  exitCode = void 0;
  channel = void 0;
  getegid = void 0;
  geteuid = void 0;
  getgid = void 0;
  getgroups = void 0;
  getuid = void 0;
  setegid = void 0;
  seteuid = void 0;
  setgid = void 0;
  setgroups = void 0;
  setuid = void 0;
  // internals
  _events = void 0;
  _eventsCount = void 0;
  _exiting = void 0;
  _maxListeners = void 0;
  _debugEnd = void 0;
  _debugProcess = void 0;
  _fatalException = void 0;
  _getActiveHandles = void 0;
  _getActiveRequests = void 0;
  _kill = void 0;
  _preload_modules = void 0;
  _rawDebug = void 0;
  _startProfilerIdleNotifier = void 0;
  _stopProfilerIdleNotifier = void 0;
  _tickCallback = void 0;
  _disconnect = void 0;
  _handleQueue = void 0;
  _pendingMessage = void 0;
  _channel = void 0;
  _send = void 0;
  _linkedBinding = void 0;
};

// ../worker/node_modules/@cloudflare/unenv-preset/dist/runtime/node/process.mjs
var globalProcess = globalThis["process"];
var getBuiltinModule = globalProcess.getBuiltinModule;
var workerdProcess = getBuiltinModule("node:process");
var unenvProcess = new Process({
  env: globalProcess.env,
  hrtime,
  // `nextTick` is available from workerd process v1
  nextTick: workerdProcess.nextTick
});
var { exit, features, platform } = workerdProcess;
var {
  _channel,
  _debugEnd,
  _debugProcess,
  _disconnect,
  _events,
  _eventsCount,
  _exiting,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _handleQueue,
  _kill,
  _linkedBinding,
  _maxListeners,
  _pendingMessage,
  _preload_modules,
  _rawDebug,
  _send,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  arch,
  argv,
  argv0,
  assert: assert2,
  availableMemory,
  binding,
  channel,
  chdir,
  config,
  connected,
  constrainedMemory,
  cpuUsage,
  cwd,
  debugPort,
  disconnect,
  dlopen,
  domain,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exitCode,
  finalization,
  getActiveResourcesInfo,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getMaxListeners,
  getuid,
  hasUncaughtExceptionCaptureCallback,
  hrtime: hrtime3,
  initgroups,
  kill,
  listenerCount,
  listeners,
  loadEnvFile,
  mainModule,
  memoryUsage,
  moduleLoadList,
  nextTick,
  off,
  on,
  once,
  openStdin,
  permission,
  pid,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  reallyExit,
  ref,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  send,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setMaxListeners,
  setSourceMapsEnabled,
  setuid,
  setUncaughtExceptionCaptureCallback,
  sourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  throwDeprecation,
  title,
  traceDeprecation,
  umask,
  unref,
  uptime,
  version,
  versions
} = unenvProcess;
var _process = {
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  hasUncaughtExceptionCaptureCallback,
  setUncaughtExceptionCaptureCallback,
  loadEnvFile,
  sourceMapsEnabled,
  arch,
  argv,
  argv0,
  chdir,
  config,
  connected,
  constrainedMemory,
  availableMemory,
  cpuUsage,
  cwd,
  debugPort,
  dlopen,
  disconnect,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exit,
  finalization,
  features,
  getBuiltinModule,
  getActiveResourcesInfo,
  getMaxListeners,
  hrtime: hrtime3,
  kill,
  listeners,
  listenerCount,
  memoryUsage,
  nextTick,
  on,
  off,
  once,
  pid,
  platform,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  setMaxListeners,
  setSourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  title,
  throwDeprecation,
  traceDeprecation,
  umask,
  uptime,
  version,
  versions,
  // @ts-expect-error old API
  domain,
  initgroups,
  moduleLoadList,
  reallyExit,
  openStdin,
  assert: assert2,
  binding,
  send,
  exitCode,
  channel,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getuid,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setuid,
  permission,
  mainModule,
  _events,
  _eventsCount,
  _exiting,
  _maxListeners,
  _debugEnd,
  _debugProcess,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _kill,
  _preload_modules,
  _rawDebug,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  _disconnect,
  _handleQueue,
  _pendingMessage,
  _channel,
  _send,
  _linkedBinding
};
var process_default = _process;

// ../worker/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-process
globalThis.process = process_default;

// ../shared/lab.ts
var PRIVATE_SUFFIXES = [".local", ".localhost", ".internal", ".lan", ".home", ".corp", ".intranet", ".test", ".invalid", ".example", ".onion", ".arpa"];
function cleanDomain(input) {
  let text = input.trim().toLowerCase();
  if (!text || text.length > 320) return null;
  text = text.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  text = text.split(/[/?#]/)[0];
  if (text.includes("@")) text = text.slice(text.lastIndexOf("@") + 1);
  text = text.replace(/:\d+$/, "").replace(/\.$/, "");
  if (text.length < 4 || text.length > 253) return null;
  if (!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(text)) return null;
  if (PRIVATE_SUFFIXES.some((suffix) => text.endsWith(suffix))) return null;
  return text;
}
__name(cleanDomain, "cleanDomain");

// ../shared/site.ts
var site = {
  name: "EstenLab",
  tagline: "Cybersecurity Research Library",
  // for search engines
  shortTagline: "Research Library",
  // under the logo (header and footer)
  description: "Independent cybersecurity research and consulting in Kenya.",
  locale: "en_KE",
  // Contact details (email, WhatsApp, GitHub) are NOT kept in the code: they
  // are set in server/.env (CONTACT_*) and sent by /api/contact.
  // Shown on the Contact page under "About EstenLab".
  ourWork: "EstenLab is an independent cybersecurity research and consulting firm. Our work spans ransomware-readiness studies, APT and supply-chain attack analyses (including SolarWinds), zero-day vulnerability-disclosure reports, Security Operations Center design, and digital-forensics investigations, alongside hands-on network-security labs with tools like Snort and Security Onion, and technical and academic writing.",
  // Text only. Must not repeat a Research category (v1 rule).
  otherExpertise: [
    "GIS (Geographic Information Systems) uses spatial data, mapping and analysis to reveal location-based patterns and support informed decisions."
  ],
  // Your projects, shown on the Projects page: deployed sites and apps, or
  // public GitHub repos. Add one entry per project; `url` must be an https
  // address; `icon` is one of the simple icons in pages/ProjectsPage.tsx.
  projects: [
    {
      name: "London Underground Route Planner",
      description: "Finds the fastest route between any two London Underground stations, using Dijkstra's algorithm, and shows the journey time.",
      url: "https://github.com/joseph-ndichu/london-underground-route-planner",
      kind: "GitHub",
      icon: "route"
    }
  ],
  // Per-page titles and descriptions.
  pages: {
    home: {
      title: "EstenLab | Cybersecurity News Engine",
      description: "EstenLab provides cybersecurity research and consulting in Kenya, covering vulnerability assessment, digital forensics, network security and incident response.",
      type: "WebPage"
    },
    research: {
      title: "EstenLab | Cybersecurity Research Library",
      description: "Explore cybersecurity assessments, digital forensics case studies, incident response plans and technical research. Browse by practice area or search the library.",
      type: "CollectionPage"
    },
    news: {
      title: "News Wire | EstenLab",
      description: "Follow cybersecurity and technology reporting from Kenya and around the world, with dedicated desks and links to the original publishers.",
      type: "CollectionPage"
    },
    games: {
      title: "EstenLab | Security Games",
      description: "Short cybersecurity games: spot the scam message, pick the stronger password and crack a cipher. Free, no account, nothing to install.",
      type: "CollectionPage"
    },
    lab: {
      title: "EstenLab | Security Lab",
      description: "Test your own online security in a minute: see what any website can learn about your device, check a password against known leaks, find out if your email address can be forged, and get a plan. Nothing is stored.",
      type: "WebPage"
    },
    projects: {
      title: "EstenLab | Projects",
      description: "Websites, apps and tools built and deployed by EstenLab.",
      type: "CollectionPage"
    },
    articles: {
      title: "EstenLab | Articles",
      description: "Quick security tips and longer reads from EstenLab: how to spot scams, protect your accounts and stay safe online.",
      type: "CollectionPage"
    },
    contact: {
      title: "EstenLab | Contact",
      description: "Contact EstenLab, an independent cybersecurity research and consulting firm in Kenya, and learn about our work and other areas of expertise.",
      type: "ContactPage"
    },
    admin: {
      title: "EstenLab | Admin",
      description: "EstenLab site administration.",
      type: "WebPage"
    },
    notFound: {
      title: "EstenLab | Page Not Found",
      description: "This page is unavailable. Visit the home page or browse the EstenLab cybersecurity research library.",
      type: "WebPage"
    }
  }
};
var draftPages = ["games", "lab"];
var newsRules = {
  recentDays: 2,
  // nothing older than 2 days is shown (newest first)
  homeItems: 6,
  // cards per band on Home
  deskItems: 30
  // headlines per desk on the News page (more publishers now)
};
var libraryRules = { pageSize: 20 };
var adminPasswordKeys = {
  pepper: "estenlab-admin-v1",
  clientIterations: 3e5,
  serverIterations: 1e4
};

// ../shared/seo.ts
function shorten(value, limit = 158) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (text.length <= limit) return text;
  const trimmed = text.slice(0, limit - 1);
  const space = trimmed.lastIndexOf(" ");
  return trimmed.slice(0, space > limit * 0.7 ? space : trimmed.length) + "\u2026";
}
__name(shorten, "shorten");
function titled(value) {
  return `${site.name} | ${shorten(value, 45)}`;
}
__name(titled, "titled");
function finish(meta) {
  return {
    ...meta,
    description: shorten(meta.description),
    robots: `${meta.noindex ? "noindex" : "index"}, follow, max-image-preview:large`
  };
}
__name(finish, "finish");
function pageMeta(page, path, options = {}) {
  const defaults = site.pages[page];
  return finish({
    path,
    title: defaults.title,
    description: defaults.description,
    type: defaults.type,
    noindex: page === "notFound" || Boolean(options.noindex)
  });
}
__name(pageMeta, "pageMeta");
function categoryMeta(category, reportCount, searching = false) {
  return finish({
    path: category ? `/research/${category.slug}` : "/research",
    title: category ? titled(`${category.name} Research`) : titled("Category not found"),
    description: category ? `${category.description} Explore related documents in the ${site.name} research library.` : "Choose an available practice area from the cybersecurity research library.",
    type: searching ? "SearchResultsPage" : "CollectionPage",
    noindex: !category || reportCount === 0 || searching
  });
}
__name(categoryMeta, "categoryMeta");
function articleMeta(article) {
  return finish({
    path: article ? `/articles/${article.slug}` : "/articles",
    title: article ? titled(article.title) : titled("Article not found"),
    description: article ? article.summary : "The requested article is unavailable. Browse our other articles.",
    type: article ? "Article" : "WebPage",
    noindex: !article
  });
}
__name(articleMeta, "articleMeta");
function reportIsIndexable(report3) {
  return Boolean(report3.pdf_path) && report3.status !== "draft";
}
__name(reportIsIndexable, "reportIsIndexable");
function reportMeta(report3) {
  return finish({
    path: report3 ? `/reports/${report3.slug}` : "/research",
    // v1 titled a report by the part before the colon.
    title: report3 ? titled(report3.title.split(":")[0]) : titled("Document not found"),
    description: report3 ? report3.abstract : "The requested document is unavailable. Browse the research library for available reports.",
    type: "WebPage",
    noindex: !report3 || !reportIsIndexable(report3),
    report: report3
  });
}
__name(reportMeta, "reportMeta");
function structuredData(meta, base) {
  const absolute = /* @__PURE__ */ __name((path) => base ? new URL(path.replace(/^\//, ""), base).href : void 0, "absolute");
  const organisation = {
    "@type": "Organization",
    name: site.name,
    description: site.description,
    url: absolute("/")
  };
  if (base) {
    organisation["@id"] = `${base}#organization`;
    organisation.logo = { "@type": "ImageObject", url: absolute("/assets/logo.svg"), width: 256, height: 256 };
  }
  const publisher = base ? { "@id": organisation["@id"] } : { "@type": "Organization", name: site.name };
  const website = {
    "@type": "WebSite",
    name: `${site.name} | ${site.tagline}`,
    url: absolute("/"),
    inLanguage: "en",
    publisher
  };
  if (base) website["@id"] = `${base}#website`;
  const page = {
    "@type": meta.type,
    name: meta.title,
    description: meta.description,
    url: absolute(meta.path),
    inLanguage: "en",
    isPartOf: base ? { "@id": website["@id"] } : { "@type": "WebSite", name: website.name },
    publisher
  };
  if (base) page["@id"] = `${absolute(meta.path)}#webpage`;
  if (meta.report) {
    const report3 = meta.report;
    const work = {
      "@type": "CreativeWork",
      name: report3.title,
      description: report3.abstract,
      author: { "@type": "Organization", name: report3.author || site.name },
      inLanguage: "en",
      genre: report3.document_type,
      about: { "@type": "Thing", name: report3.category_name },
      keywords: report3.keywords
    };
    if (/^\d{4}-\d{2}-\d{2}$/.test(report3.published_on)) work.datePublished = report3.published_on;
    if (base && report3.pdf_path) {
      work.encoding = { "@type": "MediaObject", contentUrl: absolute(report3.pdf_path), encodingFormat: "application/pdf" };
    }
    page.mainEntity = work;
  }
  return { "@context": "https://schema.org", "@graph": [organisation, website, page] };
}
__name(structuredData, "structuredData");

// ../server/src/articles/markdown.ts
function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
__name(escapeHtml, "escapeHtml");
function safeHref(raw) {
  const href = raw.trim();
  if (/^\/(?!\/)[^\s"'<>]*$/.test(href)) return href;
  try {
    const url = new URL(href);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
__name(safeHref, "safeHref");
function inline(text) {
  const codes = [];
  let out = escapeHtml(text).replace(/`([^`]+)`/g, (_m, code) => {
    codes.push(`<code>${code}</code>`);
    return `\0${codes.length - 1}\0`;
  });
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match2, label, address) => {
    const href = safeHref(address.replace(/&amp;/g, "&"));
    if (!href) return match2;
    const outside = !href.startsWith("/");
    const attrs = outside ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${escapeHtml(href)}"${attrs}>${label}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  return out.replace(/\u0000(\d+)\u0000/g, (_m, index) => codes[Number(index)]);
}
__name(inline, "inline");
var PICTURE = /^\/article-images\/[a-f0-9]{32}\.(?:webp|jpe?g|png)$/;
var PICTURE_LINE = /^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/;
function picture(alt, src, caption) {
  if (!PICTURE.test(src)) return null;
  const note = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
  return `<figure><img src="${src}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async">${note}</figure>`;
}
__name(picture, "picture");
function renderMarkdown(source) {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const html = [];
  let paragraph = [];
  let list3 = null;
  let quote = [];
  const flushParagraph = /* @__PURE__ */ __name(() => {
    if (paragraph.length) html.push(`<p>${inline(paragraph.join(" "))}</p>`);
    paragraph = [];
  }, "flushParagraph");
  const flushList = /* @__PURE__ */ __name(() => {
    if (list3) html.push(`<${list3.tag}>${list3.items.map((item) => `<li>${inline(item)}</li>`).join("")}</${list3.tag}>`);
    list3 = null;
  }, "flushList");
  const flushQuote = /* @__PURE__ */ __name(() => {
    if (quote.length) html.push(`<blockquote><p>${inline(quote.join(" "))}</p></blockquote>`);
    quote = [];
  }, "flushQuote");
  const flushAll = /* @__PURE__ */ __name(() => {
    flushParagraph();
    flushList();
    flushQuote();
  }, "flushAll");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      flushAll();
      const code = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith("```"); i++) code.push(lines[i]);
      html.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }
    if (!trimmed) {
      flushAll();
      continue;
    }
    const image = PICTURE_LINE.exec(trimmed);
    if (image) {
      const figure = picture(image[1], image[2], image[3]);
      if (figure) {
        flushAll();
        html.push(figure);
        continue;
      }
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (heading) {
      flushAll();
      const level = heading[1].length === 3 ? 3 : 2;
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    const bullet = /^[-*]\s+(.+)$/.exec(trimmed);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(trimmed);
    if (bullet || numbered) {
      flushParagraph();
      flushQuote();
      const tag = bullet ? "ul" : "ol";
      if (list3 && list3.tag !== tag) flushList();
      list3 ??= { tag, items: [] };
      list3.items.push((bullet ?? numbered)[1]);
      continue;
    }
    if (trimmed.startsWith(">")) {
      flushParagraph();
      flushList();
      quote.push(trimmed.replace(/^>\s?/, ""));
      continue;
    }
    if (list3 && /^\s{2,}\S/.test(line)) {
      list3.items[list3.items.length - 1] += " " + trimmed;
      continue;
    }
    flushList();
    flushQuote();
    paragraph.push(trimmed);
  }
  flushAll();
  return html.join("\n");
}
__name(renderMarkdown, "renderMarkdown");

// ../server/src/lab/analysis.ts
function readSpf(txt) {
  const records = txt.filter((record2) => /^v=spf1(\s|$)/i.test(record2.trim()));
  if (!records.length) return { state: "missing", record: null };
  if (records.length > 1) return { state: "multiple", record: records.join(" | ") };
  const record = records[0].trim();
  const all = /(?:^|\s)([+\-~?]?)all(?:\s|$)/i.exec(record);
  if (!all) return { state: /\bredirect=/i.test(record) ? "soft" : "neutral", record };
  const state = all[1] === "-" ? "strict" : all[1] === "~" ? "soft" : all[1] === "?" ? "neutral" : "open";
  return { state, record };
}
__name(readSpf, "readSpf");
function readDmarc(txt) {
  const record = txt.map((value) => value.trim()).find((value) => /^v=dmarc1\s*(;|$)/i.test(value));
  if (!record) return { policy: "missing", percent: 100, record: null };
  const tag = /* @__PURE__ */ __name((name) => new RegExp(`(?:^|;)\\s*${name}\\s*=\\s*([^;\\s]+)`, "i").exec(record)?.[1]?.toLowerCase(), "tag");
  const policy = tag("p");
  const percent = Number(tag("pct") ?? 100);
  return {
    policy: policy === "reject" || policy === "quarantine" ? policy : "none",
    percent: Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 100,
    record
  };
}
__name(readDmarc, "readDmarc");
function analyseEmail(records) {
  const { domain: domain2 } = records;
  const spf = readSpf(records.txt);
  const dmarc = readDmarc(records.dmarcTxt);
  const findings = [];
  const hasMail = records.mx.length > 0;
  findings.push(
    hasMail ? {
      id: "mx",
      label: "Mail servers",
      status: "info",
      summary: `${domain2} receives email through ${records.mx.length} mail server${records.mx.length === 1 ? "" : "s"}.`,
      detail: "These are the computers that accept email addressed to this domain. Anyone can look them up.",
      evidence: records.mx.slice(0, 4).join(", ")
    } : {
      id: "mx",
      label: "Mail servers",
      status: "info",
      summary: `${domain2} does not receive email.`,
      detail: "No mail servers are published for this domain. Criminals can still forge its name on email they send, so the two checks below matter anyway."
    }
  );
  const spfFinding = {
    missing: {
      status: "bad",
      summary: "There is no list of who may send email for this domain.",
      detail: "SPF is a public list of the servers allowed to send email in a domain's name. Without it, the receiving inbox has nothing to check a forged message against.",
      fix: `Add a TXT record on ${domain2} that lists your real mail provider and ends with "-all", for example: v=spf1 include:_spf.google.com -all`
    },
    multiple: {
      status: "bad",
      summary: "There are two sender lists, so inboxes ignore both.",
      detail: "A domain may publish only one SPF record. With more than one, the check fails and offers no protection.",
      fix: "Merge the SPF records into a single TXT record."
    },
    open: {
      status: "bad",
      summary: "The sender list says \u201Canyone may send\u201D.",
      detail: "The SPF record ends in \u201C+all\u201D, which approves every server on the internet. It is the same as having no list.",
      fix: "Change \u201C+all\u201D to \u201C-all\u201D after listing your real mail provider."
    },
    neutral: {
      status: "warn",
      summary: "The sender list exists but gives inboxes no instruction.",
      detail: "The SPF record does not say what to do with mail from servers that are not on it, so forged mail is treated as normal.",
      fix: "End the SPF record with \u201C-all\u201D (reject) once every real sender is listed."
    },
    soft: {
      status: "warn",
      summary: "The sender list exists, but forged mail is only marked as suspicious.",
      detail: "The SPF record ends in \u201C~all\u201D: mail from unlisted servers is accepted but flagged. On its own that rarely stops a forged message; the DMARC rule below decides.",
      fix: "Once you are sure every real sender is listed, change \u201C~all\u201D to \u201C-all\u201D."
    },
    strict: {
      status: "good",
      summary: "Only listed servers may send email for this domain.",
      detail: "The SPF record ends in \u201C-all\u201D: mail from any server that is not on the list should be refused."
    }
  };
  findings.push({ id: "spf", label: "Sender list (SPF)", ...spfFinding[spf.state], evidence: spf.record ?? void 0 });
  const inherited = records.dmarcFrom && records.dmarcFrom !== domain2 ? ` (set on ${records.dmarcFrom})` : "";
  const partial = dmarc.percent < 100 ? ` It applies to only ${dmarc.percent}% of mail.` : "";
  const dmarcFinding = {
    missing: {
      status: "bad",
      summary: "Inboxes are given no instruction for forged mail.",
      detail: "DMARC tells Gmail, Outlook and other inboxes what to do when a message claims to be from this domain but fails the checks. With no DMARC record, most of them deliver it.",
      fix: `Add a TXT record on _dmarc.${domain2}. Start with: v=DMARC1; p=quarantine; rua=mailto:you@${domain2} and move to p=reject after reading the reports.`
    },
    none: {
      status: "warn",
      summary: `Forged mail is reported, but still delivered${inherited}.`,
      detail: "The DMARC rule is \u201Cp=none\u201D: watch only. It is the right first step, but until it is raised to quarantine or reject, forged messages still reach inboxes.",
      fix: "After checking the DMARC reports for a few weeks, change p=none to p=quarantine, then p=reject."
    },
    quarantine: {
      status: dmarc.percent < 100 ? "warn" : "good",
      summary: `Forged mail is sent to the spam folder${inherited}.${partial}`,
      detail: "The DMARC rule is \u201Cp=quarantine\u201D. Messages that fail the checks go to spam instead of the inbox.",
      fix: dmarc.percent < 100 ? "Raise pct to 100, then consider p=reject." : "Consider moving to p=reject so forged mail is refused outright."
    },
    reject: {
      status: dmarc.percent < 100 ? "warn" : "good",
      summary: `Forged mail is refused${inherited}.${partial}`,
      detail: "The DMARC rule is \u201Cp=reject\u201D, the strongest setting. Messages that fail the checks are not delivered at all.",
      fix: dmarc.percent < 100 ? "Raise pct to 100 so the rule covers all mail." : void 0
    }
  };
  findings.push({ id: "dmarc", label: "Forgery rule (DMARC)", ...dmarcFinding[dmarc.policy], evidence: dmarc.record ?? void 0 });
  const enforced = (dmarc.policy === "reject" || dmarc.policy === "quarantine") && dmarc.percent === 100;
  let verdict;
  let headline;
  if (enforced) {
    verdict = "protected";
    headline = `Email that pretends to come from ${domain2} is ${dmarc.policy === "reject" ? "refused" : "sent to spam"} by major inboxes.`;
  } else if (dmarc.policy !== "missing" || spf.state === "strict") {
    verdict = "partial";
    headline = `Some protection is in place, but a forged email from \u201Csomeone@${domain2}\u201D can still reach many inboxes.`;
  } else {
    verdict = "open";
    headline = `Right now, anyone on the internet can send an email that appears to come from \u201Canyone@${domain2}\u201D, and most inboxes will deliver it.`;
  }
  return { verdict, headline, findings };
}
__name(analyseEmail, "analyseEmail");
function analyseWebsite(facts) {
  const { headers } = facts;
  const findings = [];
  let points = 0;
  const days = facts.certificateDaysLeft;
  const unmeasured = facts.protocol === null;
  const modern = unmeasured || facts.protocol === "TLSv1.3" || facts.protocol === "TLSv1.2";
  if (modern) points += 20;
  findings.push({
    id: "tls",
    label: "Encryption",
    status: modern ? "good" : "bad",
    summary: modern ? unmeasured ? "Visitors can connect over an encrypted (https) connection." : `Visitors connect over modern encryption (${facts.protocol}).` : `The site uses outdated encryption (${facts.protocol ?? "unknown"}).`,
    detail: "Encryption stops anyone on the same Wi-Fi or network from reading or changing what visitors send and receive.",
    fix: modern ? void 0 : "Ask your hosting provider to turn on TLS 1.2 and 1.3 and switch off older versions."
  });
  if (days !== null) {
    const status = days < 7 ? "bad" : days < 21 ? "warn" : "good";
    points += status === "good" ? 20 : status === "warn" ? 10 : 0;
    findings.push({
      id: "certificate",
      label: "Security certificate",
      status,
      summary: status === "good" ? `The certificate is valid for another ${days} days.` : `The certificate expires in ${days} day${days === 1 ? "" : "s"}. After that, browsers show visitors a full-page warning.`,
      detail: `The certificate proves the site really is ${facts.host}.${facts.certificateIssuer ? ` It was issued by ${facts.certificateIssuer}.` : ""}`,
      fix: status === "good" ? void 0 : "Renew the certificate now, and turn on automatic renewal with your host."
    });
  }
  const hsts = headers["strict-transport-security"];
  const hstsAge = Number(/max-age\s*=\s*"?(\d+)/i.exec(hsts ?? "")?.[1] ?? 0);
  const hstsGood = hstsAge >= 15552e3;
  points += hstsGood ? 15 : hsts ? 7 : 0;
  findings.push({
    id: "hsts",
    label: "Always-encrypted rule",
    status: hstsGood ? "good" : "warn",
    summary: hstsGood ? "Browsers are told to always use the encrypted version of this site." : hsts ? "The always-encrypted rule is set, but for too short a time." : "Browsers are not told to always use the encrypted version.",
    detail: "Without this rule (HSTS), someone on a shared network can quietly push a visitor's first connection onto the unencrypted site and read everything.",
    fix: hstsGood ? void 0 : "Send the header: Strict-Transport-Security: max-age=31536000; includeSubDomains",
    evidence: hsts
  });
  const csp = headers["content-security-policy"];
  points += csp ? 15 : 0;
  findings.push({
    id: "csp",
    label: "Script rules",
    status: csp ? "good" : "warn",
    summary: csp ? "The site tells browsers which scripts are allowed to run." : "Any script that gets into a page is allowed to run.",
    detail: "A Content-Security-Policy is a list of trusted script sources. It is the main defence against card-skimming and account-stealing code being injected into pages.",
    fix: csp ? void 0 : "Add a Content-Security-Policy header. Start strict (default-src 'self') and allow only what the site needs."
  });
  const framed = Boolean(headers["x-frame-options"]) || /frame-ancestors/i.test(csp ?? "");
  points += framed ? 10 : 0;
  findings.push({
    id: "framing",
    label: "Clickjacking defence",
    status: framed ? "good" : "warn",
    summary: framed ? "Other websites cannot place this site inside an invisible frame." : "Other websites can load this site inside an invisible frame.",
    detail: "Attackers overlay a hidden copy of a site on their own page so that a visitor's clicks land on buttons they cannot see.",
    fix: framed ? void 0 : "Send the header: X-Frame-Options: DENY (or CSP frame-ancestors 'none')."
  });
  const nosniff = /nosniff/i.test(headers["x-content-type-options"] ?? "");
  points += nosniff ? 5 : 0;
  findings.push({
    id: "nosniff",
    label: "File-type guessing",
    status: nosniff ? "good" : "warn",
    summary: nosniff ? "Browsers are told not to guess file types." : "Browsers may guess file types, which can turn an upload into a running script.",
    detail: "One short header closes an old trick where a harmless-looking file is treated as code.",
    fix: nosniff ? void 0 : "Send the header: X-Content-Type-Options: nosniff"
  });
  const referrer = headers["referrer-policy"];
  points += referrer ? 5 : 0;
  findings.push({
    id: "referrer",
    label: "Link privacy",
    status: referrer ? "good" : "warn",
    summary: referrer ? "The site limits what it tells other sites about its visitors' clicks." : "Full page addresses may be passed to other sites when visitors click links.",
    detail: "Page addresses can contain names, searches or reset tokens. A referrer policy keeps them from leaking to third parties.",
    fix: referrer ? void 0 : "Send the header: Referrer-Policy: strict-origin-when-cross-origin"
  });
  const banner = [headers["server"], headers["x-powered-by"]].filter(Boolean).join(", ");
  const versioned = /\d+\.\d+/.test(banner);
  points += versioned ? 0 : 5;
  findings.push({
    id: "banner",
    label: "Software on show",
    status: versioned ? "warn" : "good",
    summary: versioned ? `The site announces the exact software it runs: ${banner}.` : "The site does not announce exact software versions.",
    detail: "Version numbers let an attacker look up the known weaknesses for that exact release instead of guessing.",
    fix: versioned ? "Hide version numbers in the web server's settings (for example: server_tokens off; in nginx)." : void 0
  });
  if (facts.cookies.length) {
    const weak = facts.cookies.filter((cookie) => !/;\s*secure/i.test(cookie) || !/;\s*httponly/i.test(cookie)).length;
    points += weak ? 0 : 5;
    findings.push({
      id: "cookies",
      label: "Cookies",
      status: weak ? "warn" : "good",
      summary: weak ? `${weak} of ${facts.cookies.length} cookie${facts.cookies.length === 1 ? "" : "s"} set on the first page can be read by scripts or sent without encryption.` : "Cookies set on the first page are locked down.",
      detail: "Login cookies should be marked Secure (encrypted connections only) and HttpOnly (hidden from scripts).",
      fix: weak ? "Add the Secure and HttpOnly flags (and SameSite=Lax or Strict) to session cookies." : void 0
    });
  } else points += 5;
  const grade = points >= 90 ? "A" : points >= 75 ? "B" : points >= 60 ? "C" : points >= 45 ? "D" : "F";
  const open = findings.filter((finding) => finding.status === "warn" || finding.status === "bad").length;
  const headline = open ? `${facts.host} is missing ${open} of the standard protections a browser can be asked to enforce.` : `${facts.host} asks browsers to enforce every standard protection we check.`;
  return { grade, headline, findings };
}
__name(analyseWebsite, "analyseWebsite");

// ../server/src/seo/legacy.ts
var SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
var DESKS = /* @__PURE__ */ new Set(["cyber", "tech", "kenya"]);
function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
__name(slugify, "slugify");
function legacyRedirect(pathname, search) {
  const page = pathname.replace(/\.html$/, "");
  if (pathname === "/index.html" || pathname === "/index") return "/";
  if (pathname === "/404.html") return "/";
  if (pathname === "/research.html") {
    const category = search.get("category");
    if (category && SLUG.test(slugify(category))) return `/research/${slugify(category)}`;
    return "/research";
  }
  if (pathname === "/news.html") {
    const desk = search.get("desk");
    return desk && DESKS.has(desk) ? `/news?desk=${desk}` : "/news";
  }
  if (pathname === "/articles.html") return "/articles";
  if (pathname === "/about.html" || pathname === "/about") return "/contact";
  if (page === "/category") {
    const slug = slugify(search.get("category") ?? "");
    const q = search.get("q")?.trim().slice(0, 100);
    if (!SLUG.test(slug)) return "/research";
    return q ? `/research/${slug}?${new URLSearchParams({ q })}` : `/research/${slug}`;
  }
  if (page === "/document") {
    const doc = (search.get("doc") ?? "").toLowerCase();
    return SLUG.test(doc) ? `/reports/${doc}` : "/research";
  }
  let match2 = /^\/research-([a-z0-9-]+)$/.exec(page);
  if (match2 && SLUG.test(match2[1])) {
    const q = search.get("q")?.trim().slice(0, 100);
    return q ? `/research/${match2[1]}?${new URLSearchParams({ q })}` : `/research/${match2[1]}`;
  }
  match2 = /^\/report-([a-z0-9-]+)$/.exec(page);
  if (match2 && SLUG.test(match2[1])) return `/reports/${match2[1]}`;
  return null;
}
__name(legacyRedirect, "legacyRedirect");

// ../worker/src/admin/http.ts
var HttpError = class extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
  status;
  code;
  static {
    __name(this, "HttpError");
  }
};
function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}
__name(json, "json");

// ../worker/src/admin/passwords.ts
var encoder = new TextEncoder();
function unhex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let index = 0; index < out.length; index++) out[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  return out;
}
__name(unhex, "unhex");
function fromBase64(value) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}
__name(fromBase64, "fromBase64");
async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", password, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256
  );
  return new Uint8Array(bits);
}
__name(pbkdf2, "pbkdf2");
var CLIENT_KEY_HEX = /^[0-9a-f]{64}$/;
function timingSafeEqual(a, b) {
  let diff = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    diff |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return diff === 0;
}
__name(timingSafeEqual, "timingSafeEqual");
function storedIterations(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1e3 && number <= 2e5 ? number : null;
}
__name(storedIterations, "storedIterations");
async function verifyClientKey(clientKeyHex, storedHash) {
  const [scheme, iterations, salt, hash] = storedHash.split("$");
  const count3 = storedIterations(iterations);
  if (scheme !== "pbkdf2" || !count3 || !salt || !hash) return false;
  const expected = fromBase64(hash);
  const key = await pbkdf2(unhex(clientKeyHex), fromBase64(salt), count3);
  return key.length === expected.length && timingSafeEqual(key, expected);
}
__name(verifyClientKey, "verifyClientKey");
async function verifyDummy(clientKeyHex) {
  await pbkdf2(unhex(clientKeyHex), crypto.getRandomValues(new Uint8Array(16)), adminPasswordKeys.serverIterations);
  return false;
}
__name(verifyDummy, "verifyDummy");

// ../worker/src/admin/session.ts
var SESSION_HOURS = 8;
var IDLE_MINUTES = 30;
var iso = /* @__PURE__ */ __name((offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString().replace(/\.\d{3}Z$/, "Z"), "iso");
function cookieName(request) {
  const https = new URL(request.url).protocol === "https:";
  return https ? "__Host-estenlab_admin" : "estenlab_admin";
}
__name(cookieName, "cookieName");
function readCookie(request, name) {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=") || null;
  }
  return null;
}
__name(readCookie, "readCookie");
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(sha256Hex, "sha256Hex");
function cookieHeader(request, token, maxAgeSeconds) {
  const parts = [`${cookieName(request)}=${token}`, "Path=/", "HttpOnly", "SameSite=Strict", `Max-Age=${maxAgeSeconds}`];
  if (new URL(request.url).protocol === "https:") parts.push("Secure");
  return parts.join("; ");
}
__name(cookieHeader, "cookieHeader");
async function startSession(env2, request, adminId) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = base64url(bytes);
  await env2.DB.prepare("delete from admin_sessions where absolute_expires_at < ?1 or last_seen_at < ?2").bind(iso(), iso(-IDLE_MINUTES * 6e4)).run();
  await env2.DB.prepare(
    "insert into admin_sessions (token_hash, admin_id, absolute_expires_at) values (?1, ?2, ?3)"
  ).bind(await sha256Hex(token), adminId, iso(SESSION_HOURS * 36e5)).run();
  return cookieHeader(request, token, SESSION_HOURS * 3600);
}
__name(startSession, "startSession");
async function endSession(env2, request) {
  const token = readCookie(request, cookieName(request));
  if (token) await env2.DB.prepare("delete from admin_sessions where token_hash = ?1").bind(await sha256Hex(token)).run();
  return `${cookieName(request)}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}
__name(endSession, "endSession");
async function currentAdmin(env2, request) {
  const token = readCookie(request, cookieName(request));
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env2.DB.prepare(
    `select u.id, u.username from admin_sessions s join admin_users u on u.id = s.admin_id
      where s.token_hash = ?1 and s.absolute_expires_at > ?2 and s.last_seen_at > ?3`
  ).bind(tokenHash, iso(), iso(-IDLE_MINUTES * 6e4)).first();
  if (!row) return null;
  await env2.DB.prepare("update admin_sessions set last_seen_at = ?1 where token_hash = ?2").bind(iso(), tokenHash).run();
  return row;
}
__name(currentAdmin, "currentAdmin");
function sameOriginOk(request) {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
__name(sameOriginOk, "sameOriginOk");
async function audit(env2, request, actor, action, detail = "") {
  await env2.DB.prepare("insert into admin_audit (actor, action, detail, ip) values (?1, ?2, ?3, ?4)").bind(actor, action, detail.slice(0, 300), (request.headers.get("cf-connecting-ip") ?? "").slice(0, 60)).run().catch(() => {
  });
}
__name(audit, "audit");
function base64url(bytes) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(base64url, "base64url");

// ../worker/src/admin/storage.ts
var UPLOAD_MAX_MB = 25;
var PDF_MAX_BYTES = UPLOAD_MAX_MB * 1024 * 1024;
var IMAGE_MAX_BYTES = 10 * 1024 * 1024;
var UUID = /^[0-9a-f-]{36}$/;
var DOCUMENT_FILE = /^[a-z0-9-]+\.pdf$/;
var IMAGE_FILE = /^[a-f0-9]{32}\.(?:webp|jpg|png)$/;
function pdfSizeProblem(bytes) {
  if (bytes.length < 64 || bytes.length > PDF_MAX_BYTES) return "This file is not a PDF.";
  const latin1 = /* @__PURE__ */ __name((from, to) => String.fromCharCode(...bytes.subarray(from, to)), "latin1");
  if (latin1(0, 5) !== "%PDF-") return "This file is not a PDF.";
  if (!latin1(Math.max(0, bytes.length - 2048), bytes.length).includes("%%EOF")) {
    return "This PDF looks incomplete. Please export it again.";
  }
  return null;
}
__name(pdfSizeProblem, "pdfSizeProblem");
async function savePendingPdf(env2, bytes) {
  const id = crypto.randomUUID();
  await env2.MEDIA.put(`pending/${id}.pdf`, bytes);
  await env2.DB.prepare("insert into admin_uploads (id, kind, size) values (?1, 'pdf', ?2)").bind(id, bytes.length).run();
  await sweepPending(env2);
  return id;
}
__name(savePendingPdf, "savePendingPdf");
async function sweepPending(env2) {
  const cutoff = new Date(Date.now() - 24 * 36e5).toISOString().replace(/\.\d{3}Z$/, "Z");
  const expired = await env2.DB.prepare("delete from admin_uploads where created_at < ?1 returning id").bind(cutoff).all();
  for (const row of expired.results ?? []) await env2.MEDIA.delete(`pending/${row.id}.pdf`);
}
__name(sweepPending, "sweepPending");
async function publishPdf(env2, uploadId, slug) {
  if (!UUID.test(uploadId)) throw new Error("bad upload id");
  const object = await env2.MEDIA.get(`pending/${uploadId}.pdf`);
  if (!object) throw new Error("expired upload");
  const suffix = [...crypto.getRandomValues(new Uint8Array(3))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const name = `${slug.slice(0, 80)}-${suffix}.pdf`;
  const bytes = await object.arrayBuffer();
  await env2.MEDIA.put(`documents/${name}`, bytes);
  await env2.MEDIA.delete(`pending/${uploadId}.pdf`);
  await env2.DB.prepare("delete from admin_uploads where id = ?1").bind(uploadId).run();
  return `/documents/${name}`;
}
__name(publishPdf, "publishPdf");
async function deleteDocument(env2, pdfPath) {
  const name = pdfPath?.replace(/^\/documents\//, "") ?? "";
  if (!DOCUMENT_FILE.test(name)) return;
  await env2.MEDIA.delete(`documents/${name}`);
}
__name(deleteDocument, "deleteDocument");
function sniffImage(bytes) {
  if (bytes.length < 16) return null;
  const ascii = /* @__PURE__ */ __name((start, end) => String.fromCharCode(...bytes.subarray(start, end)), "ascii");
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}
__name(sniffImage, "sniffImage");
function cleanName(name) {
  return name.replace(/[^\p{L}\p{N} ._()-]/gu, "").trim().slice(0, 120) || "picture";
}
__name(cleanName, "cleanName");
async function saveImage(env2, bytes, name) {
  const kind = sniffImage(bytes);
  if (!kind) return { file: "", name: "" };
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const file = `${hex}.${kind}`;
  await env2.MEDIA.put(`article-images/${file}`, bytes);
  const shown = cleanName(name);
  await env2.DB.prepare("insert into article_images (file, name) values (?1, ?2)").bind(file, shown).run();
  return { file, name: shown };
}
__name(saveImage, "saveImage");
async function deleteImages(env2, files) {
  for (const file of files) {
    if (!IMAGE_FILE.test(file)) continue;
    await env2.MEDIA.delete(`article-images/${file}`);
    await env2.DB.prepare("delete from article_images where file = ?1").bind(file).run();
  }
}
__name(deleteImages, "deleteImages");
async function sweepOrphanImages(env2) {
  const cutoff = new Date(Date.now() - 24 * 36e5).toISOString().replace(/\.\d{3}Z$/, "Z");
  const rows2 = await env2.DB.prepare("delete from article_images where article_id is null and created_at < ?1 returning file").bind(cutoff).all();
  for (const row of rows2.results ?? []) await env2.MEDIA.delete(`article-images/${row.file}`);
}
__name(sweepOrphanImages, "sweepOrphanImages");

// ../worker/src/admin/routes.ts
var SLUG2 = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
var UUID2 = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
var ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
var isoNow = /* @__PURE__ */ __name((offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString().replace(/\.\d{3}Z$/, "Z"), "isoNow");
var readingMinutes = /* @__PURE__ */ __name((markdown) => Math.max(1, Math.round(markdown.split(/\s+/).filter(Boolean).length / 200)), "readingMinutes");
var Input = class _Input {
  static {
    __name(this, "Input");
  }
  static string(value, label, min, max) {
    if (typeof value !== "string") throw new HttpError(400, `${label} is not valid.`, "invalid_input");
    const text = value.trim();
    if (text.length < min) throw new HttpError(400, `${label} is too short.`, "invalid_input");
    if (text.length > max) throw new HttpError(400, `${label} is too long (at most ${max} characters).`, "invalid_input");
    return text;
  }
  static date(value, label) {
    const text = _Input.string(value, label, 10, 10);
    if (!ISO_DATE.test(text) || Number.isNaN(Date.parse(text))) {
      throw new HttpError(400, `${label} must be a date.`, "invalid_input");
    }
    if (Date.parse(text) > Date.now() + 864e5) {
      throw new HttpError(400, `${label} is in the future.`, "invalid_input");
    }
    return text;
  }
  static stringList(value, label, maxItems, maxLength) {
    if (!Array.isArray(value)) throw new HttpError(400, `${label} is not valid.`, "invalid_input");
    return value.map((item) => _Input.string(item, label, 1, maxLength)).slice(0, maxItems);
  }
};
function sections(value) {
  if (!Array.isArray(value)) throw new HttpError(400, "Contents is not valid.", "invalid_input");
  return value.slice(0, 200).map((entry) => {
    const item = entry;
    const title2 = Input.string(item.title, "A contents entry", 1, 200);
    const page = item.page === null || item.page === void 0 ? null : Number(item.page);
    if (page !== null && (!Number.isInteger(page) || page < 1)) {
      throw new HttpError(400, "A contents page must be a whole number of one or more.", "invalid_input");
    }
    return { title: title2, page };
  });
}
__name(sections, "sections");
async function readJson(request, limitBytes) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > limitBytes) throw new HttpError(400, "The input is too long.", "invalid_input");
  const text = await request.text();
  if (text.length > limitBytes) throw new HttpError(400, "The input is too long.", "invalid_input");
  try {
    const body = JSON.parse(text);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("shape");
    return body;
  } catch {
    throw new HttpError(400, "The input could not be read.", "invalid_input");
  }
}
__name(readJson, "readJson");
var MAX_FAILURES = 5;
var LOCK_MINUTES = 15;
var attempts = /* @__PURE__ */ new Map();
function tooManyAttempts(ip) {
  const entry = attempts.get(ip);
  if (!entry || Date.now() > entry.resetAt) return false;
  return entry.count >= 10;
}
__name(tooManyAttempts, "tooManyAttempts");
function recordAttempt(ip) {
  const entry = attempts.get(ip);
  if (!entry || Date.now() > entry.resetAt) {
    attempts.set(ip, { count: 1, resetAt: Date.now() + 15 * 6e4 });
    return;
  }
  entry.count += 1;
}
__name(recordAttempt, "recordAttempt");
async function adminByUsername(env2, username) {
  const [row] = (await env2.DB.prepare("select id, username, password_hash, failed_attempts, locked_until from admin_users where username = ?1").bind(username).all()).results;
  return row ?? null;
}
__name(adminByUsername, "adminByUsername");
async function handleAdmin(request, env2, url) {
  const method = request.method;
  const path = url.pathname.slice("/api/admin".length) || "/";
  const ip = (request.headers.get("cf-connecting-ip") ?? "").slice(0, 60);
  if (method !== "GET" && method !== "POST" && method !== "PUT" && method !== "DELETE") {
    return json({ error: "Method not allowed", code: "method_not_allowed" }, 405, { Allow: "GET, POST, PUT, DELETE" });
  }
  if (!sameOriginOk(request)) {
    return json({ error: "This request must come from the EstenLab admin page.", code: "bad_origin" }, 403);
  }
  if (method === "POST" && path === "/login") {
    if (tooManyAttempts(ip)) {
      return json({ error: `Too many attempts. Try again in ${LOCK_MINUTES} minutes.`, code: "locked" }, 429);
    }
    recordAttempt(ip);
    const body = await readJson(request, 4e3);
    const username = Input.string(body.username, "Username", 1, 40).toLowerCase();
    const clientKey = typeof body.derived === "string" ? body.derived : "";
    if (!CLIENT_KEY_HEX.test(clientKey)) throw new HttpError(400, "Enter your username and password.", "invalid_input");
    const admin2 = await adminByUsername(env2, username);
    const valid = await (admin2 ? verifyClientKey(clientKey, admin2.password_hash) : verifyDummy(clientKey));
    if (admin2 && Boolean(admin2.locked_until && admin2.locked_until > isoNow())) {
      await audit(env2, request, username, "login_locked");
      return json({ error: `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`, code: "locked" }, 429);
    }
    if (!admin2 || !valid) {
      if (admin2) {
        const failures = admin2.failed_attempts + 1;
        await env2.DB.prepare(
          "update admin_users set failed_attempts = ?1, locked_until = ?2 where id = ?3"
        ).bind(failures, failures >= MAX_FAILURES ? isoNow(LOCK_MINUTES * 6e4) : null, admin2.id).run();
      }
      await audit(env2, request, username, "login_failed", username);
      return json({ error: "Wrong username or password.", code: "bad_login" }, 401);
    }
    await env2.DB.prepare("update admin_users set failed_attempts = 0, locked_until = null, last_login_at = ?1 where id = ?2").bind(isoNow(), admin2.id).run();
    const setCookie = await startSession(env2, request, admin2.id);
    await audit(env2, request, username, "login");
    return json({ username }, 200, { "set-cookie": setCookie });
  }
  if (method === "POST" && path === "/logout") {
    const clearCookie = await endSession(env2, request);
    return json({ ok: true }, 200, { "set-cookie": clearCookie });
  }
  const admin = await currentAdmin(env2, request);
  if (!admin) return json({ error: "Please sign in.", code: "signed_out" }, 401);
  if (method === "GET" && path === "/session") return json({ username: admin.username });
  if (method === "GET" && path === "/options") {
    const [categories, types] = await Promise.all([
      env2.DB.prepare("select slug, name, description from categories order by sort_order, name").all(),
      env2.DB.prepare("select distinct document_type as value from reports order by 1").all()
    ]);
    const defaults = ["Technical Report", "Case Study", "Research Paper", "Working Paper", "Playbook", "Design Document", "White Paper"];
    return json({
      categories: categories.results ?? [],
      types: [.../* @__PURE__ */ new Set([...(types.results ?? []).map((row) => row.value), ...defaults])].sort(),
      uploadMaxMb: UPLOAD_MAX_MB
    });
  }
  if (method === "GET" && path === "/reports") {
    const reports = await env2.DB.prepare(
      `select r.slug, r.title, c.name as category_name, r.document_type, r.published_on, r.status, r.source, r.pdf_path
         from reports r join categories c on c.id = r.category_id
        order by r.published_on desc, r.id desc`
    ).all();
    return json({ reports: reports.results ?? [] });
  }
  const reportMatch = /^\/reports\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path);
  if (method === "GET" && reportMatch) {
    const slug = reportMatch[1];
    const [report3] = (await env2.DB.prepare(
      `select r.slug, r.title, r.abstract, r.published_on, c.slug as category_slug, r.document_type,
                r.keywords, r.status, r.source
           from reports r join categories c on c.id = r.category_id where r.slug = ?1`
    ).bind(slug).all()).results;
    if (!report3) throw new HttpError(404, "Report not found.", "report_not_found");
    const sections2 = await env2.DB.prepare("select title, page from report_sections where report_id = (select id from reports where slug = ?1) order by position").bind(slug).all();
    return json({
      report: { ...report3, keywords: list(report3.keywords) },
      sections: sections2.results ?? []
    });
  }
  if (method === "POST" && path === "/uploads") {
    const type = (request.headers.get("content-type") ?? "").split(";")[0];
    if (type !== "application/pdf") return json({ error: "Choose a PDF file to upload.", code: "no_file" }, 400);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length) return json({ error: "Choose a PDF file to upload.", code: "no_file" }, 400);
    const problem = pdfSizeProblem(bytes);
    if (problem) return json({ error: problem, code: "bad_pdf" }, 400);
    const uploadId = await savePendingPdf(env2, bytes);
    await audit(env2, request, admin.username, "upload", `${bytes.length} bytes`);
    return json({ uploadId }, 201);
  }
  if (method === "POST" && path === "/reports") {
    const body = await readJson(request, 1e5);
    const input = reportInput(body, true);
    const slug = await uniqueSlug(env2, "reports", slugFromTitle(input.title, "report"));
    const category = await env2.DB.prepare("select id from categories where slug = ?1").bind(input.category).first();
    if (!category) return json({ error: "Choose a category.", code: "invalid_input" }, 400);
    let pdfPath = null;
    const uploadId = input.uploadId;
    if (!uploadId) throw new HttpError(400, "UploadId is not valid. Please upload the PDF again.", "invalid_input");
    try {
      pdfPath = await publishPdf(env2, uploadId, slug);
      await env2.DB.batch([
        env2.DB.prepare(
          `insert into reports (slug, title, abstract, author, published_on, category_id, document_type, keywords,
                                pdf_path, status, source)
           values (?1, ?2, ?3, 'EstenLab', ?4, ?5, ?6, ?7, ?8, ?9, 'admin')`
        ).bind(slug, input.title, input.abstract, input.published, category.id, input.type, JSON.stringify(input.keywords), pdfPath, input.status),
        ...input.contents.map(
          (section, position) => env2.DB.prepare(
            "insert into report_sections (report_id, position, title, page) values ((select id from reports where slug = ?1), ?2, ?3, ?4)"
          ).bind(slug, position, section.title, section.page)
        )
      ]);
    } catch (error3) {
      await deleteDocument(env2, pdfPath);
      throw error3;
    }
    await audit(env2, request, admin.username, "report_create", slug);
    return json({ slug }, 201);
  }
  if (method === "PUT" && reportMatch) {
    const slug = reportMatch[1];
    const managed = await uploadedReport(env2, slug);
    const body = await readJson(request, 1e5);
    const input = reportInput(body, false);
    const category = await env2.DB.prepare("select id from categories where slug = ?1").bind(input.category).first();
    if (!category) return json({ error: "Choose a category.", code: "invalid_input" }, 400);
    await env2.DB.batch([
      env2.DB.prepare(
        `update reports set title = ?2, abstract = ?3, published_on = ?4, category_id = ?5, document_type = ?6,
            keywords = ?7, status = ?8 where id = ?1`
      ).bind(managed.id, input.title, input.abstract, input.published, category.id, input.type, JSON.stringify(input.keywords), input.status),
      env2.DB.prepare("delete from report_sections where report_id = ?1").bind(managed.id),
      ...input.contents.map(
        (section, position) => env2.DB.prepare("insert into report_sections (report_id, position, title, page) values (?1, ?2, ?3, ?4)").bind(managed.id, position, section.title, section.page)
      )
    ]);
    await audit(env2, request, admin.username, "report_update", slug);
    return json({ slug });
  }
  if (method === "DELETE" && reportMatch) {
    const slug = reportMatch[1];
    const managed = await uploadedReport(env2, slug);
    await env2.DB.prepare("delete from reports where id = ?1").bind(managed.id).run();
    await deleteDocument(env2, managed.pdf_path);
    await audit(env2, request, admin.username, "report_delete", slug);
    return json({ ok: true });
  }
  if (method === "POST" && path === "/article-images") {
    const type = (request.headers.get("content-type") ?? "").split(";")[0];
    if (!["image/png", "image/jpeg", "image/webp"].includes(type)) {
      return json({ error: "Choose a PNG, JPG or WebP picture.", code: "bad_image" }, 400);
    }
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length || bytes.length > IMAGE_MAX_BYTES) {
      return json({ error: "Choose a picture to upload (10 MB at most).", code: "bad_image" }, 400);
    }
    const saved = await saveImage(env2, bytes, url.searchParams.get("name") ?? "picture");
    if (!saved.file) return json({ error: `"${cleanName(url.searchParams.get("name") ?? "")}" could not be read as a picture.`, code: "bad_image" }, 400);
    await sweepOrphanImages(env2);
    await audit(env2, request, admin.username, "article_image", saved.name);
    return json(saved, 201);
  }
  if (method === "POST" && path === "/articles/preview") {
    const body = await readJson(request, 4e5);
    const markdown = Input.string(body.body, "Text", 0, 2e5);
    return json({ html: renderMarkdown(markdown), minutes: readingMinutes(markdown) });
  }
  if (method === "GET" && path === "/articles") {
    const articles = await env2.DB.prepare(
      "select slug, title, type, published_on, status, updated_at from articles order by published_on desc, id desc"
    ).all();
    return json({ articles: articles.results ?? [] });
  }
  const articleMatch = /^\/articles\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path);
  if (method === "GET" && articleMatch) {
    const slug = articleMatch[1];
    const [article] = (await env2.DB.prepare(
      "select slug, title, summary, body, published_on as date, type, tags, status from articles where slug = ?1"
    ).bind(slug).all()).results;
    if (!article) throw new HttpError(404, "Article not found.", "not_found");
    const images = await env2.DB.prepare("select file, name from article_images where article_id = (select id from articles where slug = ?1) order by id").bind(slug).all();
    return json({
      article: { ...article, tags: list(article.tags) },
      images: images.results ?? []
    });
  }
  if (method === "POST" && path === "/articles") {
    const body = await readJson(request, 4e5);
    const input = articleInput(body);
    const slug = await uniqueSlug(env2, "articles", slugFromTitle(input.title, "article"));
    let createdId = null;
    try {
      const inserted = await env2.DB.prepare(
        `insert into articles (slug, title, summary, body, author, published_on, status, type, tags)
         values (?1, ?2, ?3, ?4, 'EstenLab', ?5, ?6, ?7, ?8)`
      ).bind(slug, input.title, input.summary, input.body, input.date, input.status, input.type, JSON.stringify(input.tags)).run();
      const newId = Number(inserted.meta.last_row_id ?? 0);
      if (!newId) throw new HttpError(500, "The article could not be saved.", "server_error");
      createdId = newId;
      const dropped = await attachPictures(env2, newId, input.body);
      await deleteImages(env2, dropped);
    } catch (error3) {
      if (createdId) await env2.DB.prepare("delete from articles where id = ?1").bind(createdId).run();
      throw error3;
    }
    await audit(env2, request, admin.username, "article_create", slug);
    return json({ slug }, 201);
  }
  if (method === "PUT" && articleMatch) {
    const slug = articleMatch[1];
    const body = await readJson(request, 4e5);
    const input = articleInput(body);
    const existing = await env2.DB.prepare("select id from articles where slug = ?1").bind(slug).first();
    if (!existing) throw new HttpError(404, "Article not found.", "not_found");
    await env2.DB.prepare(
      `update articles set title = ?2, summary = ?3, body = ?4, published_on = ?5, status = ?6, type = ?7, tags = ?8,
          updated_at = ?9 where id = ?1`
    ).bind(existing.id, input.title, input.summary, input.body, input.date, input.status, input.type, JSON.stringify(input.tags), isoNow()).run();
    const dropped = await attachPictures(env2, existing.id, input.body);
    await deleteImages(env2, dropped);
    await audit(env2, request, admin.username, "article_update", slug);
    return json({ slug });
  }
  if (method === "DELETE" && articleMatch) {
    const slug = articleMatch[1];
    const images = await env2.DB.prepare(
      "select i.file from article_images i join articles a on a.id = i.article_id where a.slug = ?1"
    ).bind(slug).all();
    const removed = await env2.DB.prepare("delete from articles where slug = ?1 returning id").bind(slug).run();
    if (!removed.meta.changes) throw new HttpError(404, "Article not found.", "not_found");
    await deleteImages(env2, (images.results ?? []).map((row) => row.file));
    await audit(env2, request, admin.username, "article_delete", slug);
    return json({ ok: true });
  }
  return json({ error: "Not found", code: "not_found" }, 404);
}
__name(handleAdmin, "handleAdmin");
var list = /* @__PURE__ */ __name((value) => {
  try {
    const parsed = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}, "list");
function slugFromTitle(title2, fallback) {
  const slug = title2.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (slug.length <= 80) return slug || fallback;
  const cut = slug.slice(0, 81);
  return cut.slice(0, cut.lastIndexOf("-")) || slug.slice(0, 80);
}
__name(slugFromTitle, "slugFromTitle");
async function uniqueSlug(env2, table3, base) {
  const taken = new Set(
    (await env2.DB.prepare(`select slug from ${table3} where slug = ?1 or slug like ?2`).bind(base, `${base}-%`).all()).results.map((row) => row.slug)
  );
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}
__name(uniqueSlug, "uniqueSlug");
async function uploadedReport(env2, slug) {
  const report3 = await env2.DB.prepare("select id, pdf_path, source from reports where slug = ?1").bind(slug).first();
  if (!report3) throw new HttpError(404, "Report not found.", "report_not_found");
  if (report3.source !== "admin") {
    throw new HttpError(409, "This report comes from the content files. Change it in content/reports/ instead.", "managed_by_files");
  }
  return { id: report3.id, pdf_path: report3.pdf_path };
}
__name(uploadedReport, "uploadedReport");
function reportInput(body, withUpload) {
  const title2 = Input.string(body.title, "Title", 5, 250);
  const category = Input.string(body.category, "Category", 1, 120);
  if (!SLUG2.test(category)) throw new HttpError(400, "Category is not valid.", "invalid_input");
  const type = Input.string(body.type, "Type", 2, 60);
  if (!/^[\p{L}\p{N} &'().,-]{2,60}$/u.test(type)) throw new HttpError(400, "Type must be a short document type, e.g. Technical Report.", "invalid_input");
  const published = Input.date(body.published, "Publication date");
  const abstract = Input.string(body.abstract ?? "", "Summary", 0, 4e3);
  const status = body.status === "draft" ? "draft" : body.status === "final" ? "final" : null;
  if (!status) throw new HttpError(400, "Status must be final or draft.", "invalid_input");
  const keywords = Input.stringList(body.keywords ?? [], "Keyword", 20, 60);
  const contents = sections(body.contents);
  let uploadId;
  if (withUpload) {
    uploadId = typeof body.uploadId === "string" ? body.uploadId : "";
    if (!UUID2.test(uploadId)) throw new HttpError(400, "UploadId is not valid. Please upload the PDF again.", "invalid_input");
  }
  return { title: title2, category, type, published, abstract, status, keywords, contents, uploadId };
}
__name(reportInput, "reportInput");
function articleInput(body) {
  return {
    title: Input.string(body.title, "Title", 3, 160),
    summary: Input.string(body.summary, "Summary", 10, 300),
    date: Input.date(body.date, "Date"),
    type: body.type === "tip" ? "tip" : body.type === "long" ? "long" : (() => {
      throw new HttpError(400, "Type must be tip or long.", "invalid_input");
    })(),
    tags: Input.stringList(body.tags ?? [], "Tag", 8, 40),
    status: body.status === "draft" ? "draft" : body.status === "final" ? "final" : (() => {
      throw new HttpError(400, "Status must be final or draft.", "invalid_input");
    })(),
    body: Input.string(body.body, "Text", 1, 2e5)
  };
}
__name(articleInput, "articleInput");
function picturesUsed(markdown) {
  const files = /* @__PURE__ */ new Set();
  for (const line of markdown.split("\n")) {
    const match2 = /^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/.exec(line.trim());
    if (match2 && /^\/article-images\/[a-f0-9]{32}\.(?:webp|jpg|png)$/.test(match2[2])) {
      files.add(match2[2].slice("/article-images/".length));
    }
  }
  return [...files];
}
__name(picturesUsed, "picturesUsed");
async function attachPictures(env2, articleId, markdown) {
  const used = picturesUsed(markdown);
  const dropped = [];
  if (used.length) {
    const placeholders = used.map(() => "?").join(", ");
    const attached = await env2.DB.prepare(
      `update article_images set article_id = ?1 where file in (${placeholders}) and (article_id is null or article_id = ?1)`
    ).bind(articleId, ...used).run();
    if ((attached.meta.changes ?? 0) < used.length) {
      throw new HttpError(400, "A picture in the text was not uploaded with this article. Add it again.", "missing_picture");
    }
  }
  const orphans = await env2.DB.prepare(
    `select file from article_images where article_id = ?1${used.length ? ` and file not in (${used.map(() => "?").join(", ")})` : ""}`
  ).bind(articleId, ...used).all();
  for (const row of orphans.results ?? []) dropped.push(row.file);
  return dropped;
}
__name(attachPictures, "attachPictures");

// ../worker/src/seo.ts
var START = "<!--seo:start-->";
var END = "<!--seo:end-->";
function escapeHtml2(value) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
__name(escapeHtml2, "escapeHtml");
function renderHead(meta, base) {
  const image = `${site.name} | cybersecurity research and consulting`;
  const tags = [
    `<title>${escapeHtml2(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml2(meta.description)}">`,
    `<meta name="author" content="${escapeHtml2(site.name)}">`,
    `<meta name="robots" content="${escapeHtml2(meta.robots)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${escapeHtml2(site.name)}">`,
    `<meta property="og:locale" content="${site.locale}">`,
    `<meta property="og:title" content="${escapeHtml2(meta.title)}">`,
    `<meta property="og:description" content="${escapeHtml2(meta.description)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${escapeHtml2(image)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml2(meta.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml2(meta.description)}">`,
    `<meta name="twitter:image:alt" content="${escapeHtml2(image)}">`
  ];
  if (base) {
    const canonical = new URL(meta.path.replace(/^\//, ""), base).href;
    const cover = new URL("assets/social-cover-estenlab.png", base).href;
    tags.push(
      `<link rel="canonical" href="${escapeHtml2(canonical)}">`,
      `<meta property="og:url" content="${escapeHtml2(canonical)}">`,
      `<meta property="og:image" content="${escapeHtml2(cover)}">`,
      `<meta name="twitter:image" content="${escapeHtml2(cover)}">`
    );
  }
  const json3 = JSON.stringify(structuredData(meta, base)).replace(/</g, "\\u003c");
  tags.push(`<script type="application/ld+json" id="site-structured-data">${json3}<\/script>`);
  return tags.join("\n    ");
}
__name(renderHead, "renderHead");
function injectHead(html, head) {
  const start = html.indexOf(START);
  const end = html.indexOf(END);
  if (start < 0 || end < start) return html;
  return html.slice(0, start + START.length) + "\n    " + head + "\n    " + html.slice(end);
}
__name(injectHead, "injectHead");

// ../worker/src/index.ts
var SLUG3 = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function json2(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}
__name(json2, "json");
function intParam(value, fallback, min, max, name) {
  if (value === null || value === "") return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new HttpError(400, `${name} must be a whole number from ${min} to ${max}.`, "invalid_request");
  }
  return number;
}
__name(intParam, "intParam");
function list2(value) {
  try {
    const parsed = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
__name(list2, "list");
var isoNow2 = /* @__PURE__ */ __name((offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString().replace(/\.\d{3}Z$/, "Z"), "isoNow");
var indexing = /* @__PURE__ */ __name((env2) => ["on", "true", "1"].includes((env2.PUBLIC_INDEXING ?? "").toLowerCase()), "indexing");
function siteUrl(env2) {
  const value = (env2.SITE_URL ?? "").trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return "";
    url.pathname = url.pathname.replace(/\/+$/, "") + "/";
    url.search = "";
    url.hash = "";
    return url.href;
  } catch {
    return "";
  }
}
__name(siteUrl, "siteUrl");
async function rows(env2, sql, ...values) {
  return (await env2.DB.prepare(sql).bind(...values).all()).results;
}
__name(rows, "rows");
var CATEGORY_COLUMNS = `c.id, c.name, c.slug, c.description, c.photo_src, c.photo_webp, c.photo_small,
  c.photo_width, c.photo_height, c.photo_small_width, c.photo_alt`;
var REPORT_COLUMNS = `r.id, r.slug, r.title, r.subtitle, r.abstract, r.author, r.published_on,
  r.category_id, c.name as category_name, c.slug as category_slug, r.document_type,
  r.keywords, r.tools, r.pdf_path, r.featured, r.download_allowed, r.status`;
var SEARCH_TEXT = `(r.title || ' ' || r.subtitle || ' ' || r.abstract || ' ' || c.name || ' ' || r.document_type
  || ' ' || r.keywords || ' ' || r.tools)`;
function report2(row) {
  return {
    ...row,
    keywords: list2(row.keywords),
    tools: list2(row.tools),
    featured: row.featured === 1,
    download_allowed: row.download_allowed === 1
  };
}
__name(report2, "report");
var escapeLike = /* @__PURE__ */ __name((value) => value.replace(/[\\%_]/g, (character) => `\\${character}`), "escapeLike");
async function listCategories(env2) {
  return rows(
    env2,
    `select ${CATEGORY_COLUMNS}, count(r.id) as report_count
       from categories c left join reports r on r.category_id = c.id and r.status = 'final'
      group by c.id order by c.sort_order, c.name`
  );
}
__name(listCategories, "listCategories");
async function findCategory(env2, slug) {
  const [row] = await rows(
    env2,
    `select ${CATEGORY_COLUMNS},
            (select count(*) from reports r where r.category_id = c.id and r.status = 'final') as report_count
       from categories c where c.slug = ?1`,
    slug
  );
  return row ?? null;
}
__name(findCategory, "findCategory");
async function findReport(env2, slug) {
  const [row] = await rows(
    env2,
    `select ${REPORT_COLUMNS} from reports r join categories c on c.id = r.category_id
      where r.slug = ?1 and r.status = 'final'`,
    slug
  );
  return row ? report2(row) : null;
}
__name(findReport, "findReport");
async function searchReports(env2, q, category, limit, page) {
  const conditions = ["r.status = 'final'"];
  const values = [];
  for (const word of q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)) {
    values.push(`%${escapeLike(word)}%`);
    conditions.push(`${SEARCH_TEXT} like ?${values.length} escape '\\'`);
  }
  if (category) {
    values.push(category);
    conditions.push(`c.slug = ?${values.length}`);
  }
  const where = conditions.join(" and ");
  const offset = (page - 1) * limit;
  const found = await rows(
    env2,
    `select ${REPORT_COLUMNS}, count(*) over () as total
       from reports r join categories c on c.id = r.category_id
      where ${where}
      order by r.published_on desc, r.id desc
      limit ?${values.length + 1} offset ?${values.length + 2}`,
    ...values,
    limit,
    offset
  );
  let total = found[0]?.total ?? 0;
  if (!found.length && offset > 0) {
    const [counted] = await rows(
      env2,
      `select count(*) as total from reports r join categories c on c.id = r.category_id where ${where}`,
      ...values
    );
    total = counted?.total ?? 0;
  }
  return { total, reports: found.map(({ total: _total, ...row }) => report2(row)) };
}
__name(searchReports, "searchReports");
var readingMinutes2 = /* @__PURE__ */ __name((markdown) => Math.max(1, Math.round(markdown.split(/\s+/).filter(Boolean).length / 200)), "readingMinutes");
function articleSummary(row) {
  return {
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    date: row.published_on,
    type: row.type,
    tags: list2(row.tags),
    minutes: readingMinutes2(row.body)
  };
}
__name(articleSummary, "articleSummary");
var ARTICLE_COLUMNS = "slug, title, summary, body, published_on, type, tags";
async function listArticles(env2) {
  const found = await rows(
    env2,
    `select ${ARTICLE_COLUMNS} from articles where status = 'final' order by published_on desc, id desc`
  );
  return found.map(articleSummary);
}
__name(listArticles, "listArticles");
async function findArticle(env2, slug) {
  const [row] = await rows(env2, `select ${ARTICLE_COLUMNS} from articles where slug = ?1 and status = 'final'`, slug);
  return row ? { ...articleSummary(row), html: renderMarkdown(row.body) } : null;
}
__name(findArticle, "findArticle");
async function news(env2, url) {
  const desk = url.searchParams.get("desk");
  if (desk !== null && !["cyber", "tech", "kenya"].includes(desk)) throw new HttpError(400, "desk is not valid.", "invalid_request");
  const limit = intParam(url.searchParams.get("limit"), 700, 1, 700, "limit");
  const found = await rows(
    env2,
    `select fingerprint, title, url, source, desk, region, published_at, image_url is not null as has_image
       from news_items
      where (?1 is null or desk = ?1) and (?2 is null or region = ?2)
        and published_at > ?3 and published_at < ?4
      order by published_at desc limit ?5`,
    desk && desk !== "kenya" ? desk : null,
    desk === "kenya" ? "Kenya" : null,
    isoNow2(-newsRules.recentDays * 864e5),
    isoNow2(5 * 6e4),
    limit
  );
  const [checked] = await rows(env2, "select max(last_success_at) as checked_at from news_sources");
  return json2(
    {
      checkedAt: checked?.checked_at ?? null,
      items: found.map((row) => ({
        id: row.fingerprint,
        title: row.title,
        url: row.url,
        source: row.source,
        desk: row.desk,
        region: row.region,
        publishedAt: row.published_at,
        image: row.has_image ? `/api/news/image/${row.fingerprint}` : null
      }))
    },
    200,
    { "cache-control": "no-cache" }
  );
}
__name(news, "news");
var PICTURE_TYPES = /^image\/(?:jpeg|png|webp|gif|avif)$/i;
async function newsImage(env2, fingerprint) {
  if (!/^[a-f0-9]{32}$/.test(fingerprint)) throw new HttpError(404, "Picture not found", "image_not_found");
  const [row] = await rows(env2, "select image_url from news_items where fingerprint = ?1 and image_url is not null", fingerprint);
  if (!row) throw new HttpError(404, "Picture not found", "image_not_found");
  let upstream;
  try {
    upstream = await fetch(row.image_url, {
      headers: { accept: "image/avif,image/webp,image/png,image/jpeg,image/gif", "user-agent": "EstenLabNews/2.0" },
      signal: AbortSignal.timeout(8e3),
      cf: { cacheEverything: true, cacheTtl: 604800 }
    });
  } catch {
    throw new HttpError(404, "Picture not found", "image_not_found");
  }
  const type = upstream.headers.get("content-type") ?? "";
  const size = Number(upstream.headers.get("content-length") ?? 0);
  if (!upstream.ok || !PICTURE_TYPES.test(type) || size > 25e5) {
    await upstream.body?.cancel();
    throw new HttpError(404, "Picture not found", "image_not_found");
  }
  return new Response(upstream.body, {
    headers: {
      "content-type": type.split(";")[0],
      "cache-control": "public, max-age=604800, immutable",
      "content-security-policy": "default-src 'none'; sandbox"
    }
  });
}
__name(newsImage, "newsImage");
async function dns(name, type) {
  const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`, {
    headers: { accept: "application/dns-json" },
    signal: AbortSignal.timeout(4e3)
  });
  if (!response.ok) throw new Error("dns");
  const body = await response.json();
  if (body.Status !== 0 && body.Status !== 3) throw new Error("dns");
  return { status: body.Status, answers: body.Answer ?? [] };
}
__name(dns, "dns");
var TYPE = { A: 1, NS: 2, MX: 15, TXT: 16 };
function txtOf(result) {
  return result.answers.filter((answer) => answer.type === TYPE.TXT).map((answer) => [...answer.data.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((part) => part[1]).join(""));
}
__name(txtOf, "txtOf");
var UnknownDomainError = class extends Error {
  static {
    __name(this, "UnknownDomainError");
  }
};
async function lookUpEmail(domain2) {
  const [mx, txt, ns, a] = await Promise.all([dns(domain2, "MX"), dns(domain2, "TXT"), dns(domain2, "NS"), dns(domain2, "A")]);
  if ([mx, txt, ns, a].every((result) => result.status === 3)) throw new UnknownDomainError(domain2);
  const labels = domain2.split(".");
  let dmarcTxt = [];
  let dmarcFrom = null;
  for (let start = 0; start <= labels.length - 2 && start < 3; start++) {
    const parent = labels.slice(start).join(".");
    const found = txtOf(await dns(`_dmarc.${parent}`, "TXT")).filter((record) => /^v=dmarc1/i.test(record.trim()));
    if (found.length) {
      dmarcTxt = found;
      dmarcFrom = parent;
      break;
    }
  }
  return {
    domain: domain2,
    mx: mx.answers.filter((answer) => answer.type === TYPE.MX).map((answer) => {
      const [priority, exchange] = answer.data.split(" ");
      return { priority: Number(priority), exchange: (exchange ?? "").replace(/\.$/, "") };
    }).sort((first, second) => first.priority - second.priority).map((entry) => entry.exchange).filter(Boolean),
    txt: txtOf(txt),
    dmarcTxt,
    dmarcFrom
  };
}
__name(lookUpEmail, "lookUpEmail");
async function getFrontPage(host) {
  const response = await fetch(`https://${host}/`, {
    redirect: "manual",
    headers: { "user-agent": "EstenLabSecurityLab/2.0 (header check requested by a visitor)", accept: "text/html,*/*;q=0.5" },
    signal: AbortSignal.timeout(6e3)
  });
  const headers = {};
  response.headers.forEach((value, name) => {
    if (name !== "set-cookie") headers[name] = value.slice(0, 2e3);
  });
  const cookies = response.headers.getSetCookie().slice(0, 20).map((cookie) => cookie.slice(0, 500));
  await response.body?.cancel();
  return {
    status: response.status,
    location: response.headers.get("location") ?? "",
    facts: { host, protocol: null, certificateDaysLeft: null, certificateIssuer: null, headers, cookies }
  };
}
__name(getFrontPage, "getFrontPage");
function explain(error3) {
  if (error3 instanceof Error && (error3.name === "TimeoutError" || error3.name === "AbortError")) return "It did not answer in time.";
  return "It could not be reached over an encrypted connection.";
}
__name(explain, "explain");
async function lookUpSite(domain2) {
  const sameSite = /* @__PURE__ */ __name((host2) => host2 === domain2 || host2.endsWith(`.${domain2}`), "sameSite");
  let first;
  let host = domain2;
  try {
    first = await getFrontPage(host);
  } catch (error3) {
    if (domain2.startsWith("www.")) return { ok: false, host, reason: explain(error3) };
    host = `www.${domain2}`;
    try {
      first = await getFrontPage(host);
    } catch {
      return { ok: false, host: domain2, reason: explain(error3) };
    }
  }
  if (first.status >= 300 && first.status < 400 && first.location) {
    try {
      const target = new URL(first.location, `https://${host}/`);
      const next = target.hostname.toLowerCase();
      if (target.protocol === "https:" && (!target.port || target.port === "443") && next !== host && sameSite(next)) {
        return { ok: true, facts: (await getFrontPage(next)).facts };
      }
    } catch {
    }
  }
  return { ok: true, facts: first.facts };
}
__name(lookUpSite, "lookUpSite");
var domainCache = /* @__PURE__ */ new Map();
async function lab(request, url, path) {
  if (path === "/lab/me") {
    const header = /* @__PURE__ */ __name((name) => (request.headers.get(name) ?? "").slice(0, 400), "header");
    const ip = header("cf-connecting-ip");
    const body = {
      ip,
      ipIsPublic: Boolean(ip),
      userAgent: header("user-agent"),
      languages: header("accept-language"),
      doNotTrack: header("dnt") === "1",
      globalPrivacyControl: header("sec-gpc") === "1",
      encrypted: url.protocol === "https:"
    };
    return json2(body);
  }
  if (path === "/lab/pwned") {
    const prefix = url.searchParams.get("prefix") ?? "";
    if (!/^[0-9A-Fa-f]{5}$/.test(prefix)) throw new HttpError(400, "prefix must be 5 hash characters", "invalid_request");
    let text;
    try {
      const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix.toUpperCase()}`, {
        headers: { accept: "text/plain", "user-agent": "EstenLabLab/2.0" },
        signal: AbortSignal.timeout(8e3)
      });
      if (!response.ok) throw new Error("status");
      text = await response.text();
    } catch {
      throw new HttpError(503, "The leaked-password list could not be reached. Please try again in a moment.", "pwned_unavailable");
    }
    const lines = text.split(/\r?\n/).filter((line) => /^[0-9A-F]{35}:\d{1,12}$/.test(line));
    return new Response(lines.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  if (path === "/lab/domain") {
    const domain2 = cleanDomain(url.searchParams.get("name") ?? "");
    if (!domain2) throw new HttpError(400, "That does not look like a domain name. Try something like example.co.ke.", "invalid_domain");
    const cached = domainCache.get(domain2);
    if (cached && Date.now() - cached.at < 5 * 6e4) return json2(cached.report);
    let emailRecords;
    try {
      emailRecords = await lookUpEmail(domain2);
    } catch (error3) {
      if (error3 instanceof UnknownDomainError) throw new HttpError(404, `We could not find the domain ${domain2}. Check the spelling.`, "unknown_domain");
      throw new HttpError(503, "The domain's records could not be read just now. Please try again.", "dns_unavailable");
    }
    const found = await lookUpSite(domain2);
    const result = {
      domain: domain2,
      email: analyseEmail(emailRecords),
      website: found.ok ? { reachable: true, host: found.facts.host, ...analyseWebsite(found.facts) } : { reachable: false, host: found.host, grade: null, headline: found.reason, findings: [] }
    };
    if (domainCache.size >= 100) domainCache.delete(domainCache.keys().next().value);
    domainCache.set(domain2, { at: Date.now(), report: result });
    return json2(result);
  }
  throw new HttpError(404, "Not found", "not_found");
}
__name(lab, "lab");
async function api(request, env2, url) {
  const path = url.pathname.slice("/api".length) || "/";
  let match2;
  if (path === "/health") return json2({ ok: true });
  if (path === "/health/ready") {
    try {
      await env2.DB.prepare("select 1").first();
      return json2({ ok: true, database: "up" });
    } catch {
      return json2({ ok: false, database: "down" }, 503);
    }
  }
  if (path === "/contact") {
    return json2(
      {
        email: env2.CONTACT_EMAIL || null,
        whatsapp: env2.CONTACT_WHATSAPP || null,
        github: env2.CONTACT_GITHUB || null,
        fiverr: env2.CONTACT_FIVERR || null
      },
      200,
      { "cache-control": "public, max-age=300" }
    );
  }
  if (path === "/categories") return json2({ categories: await listCategories(env2) }, 200, { "cache-control": "no-cache" });
  if (match2 = /^\/categories\/([^/]+)$/.exec(path)) {
    if (!SLUG3.test(match2[1]) || match2[1].length > 120) throw new HttpError(400, "slug is not a valid address", "invalid_request");
    const category = await findCategory(env2, match2[1]);
    if (!category) throw new HttpError(404, "Category not found", "category_not_found");
    return json2({ category }, 200, { "cache-control": "no-cache" });
  }
  if (path === "/reports") {
    const q = (url.searchParams.get("q") ?? "").trim();
    if (q.length > 100) throw new HttpError(400, "q must be 100 characters or fewer", "invalid_request");
    const category = url.searchParams.get("category");
    if (category && (!SLUG3.test(category) || category.length > 120)) throw new HttpError(400, "category is not valid", "invalid_request");
    const limit = intParam(url.searchParams.get("limit"), libraryRules.pageSize, 1, 50, "limit");
    const page = intParam(url.searchParams.get("page"), 1, 1, 1e3, "page");
    const { reports, total } = await searchReports(env2, q, category, limit, page);
    return json2({ total, page, pageSize: limit, pages: Math.max(1, Math.ceil(total / limit)), reports }, 200, { "cache-control": "no-cache" });
  }
  if (match2 = /^\/reports\/([^/]+)$/.exec(path)) {
    if (!SLUG3.test(match2[1]) || match2[1].length > 120) throw new HttpError(400, "slug is not a valid address", "invalid_request");
    const found = await findReport(env2, match2[1]);
    if (!found) throw new HttpError(404, "Report not found", "report_not_found");
    const [sections2, related] = await Promise.all([
      rows(env2, "select title, page from report_sections where report_id = ?1 order by position", found.id),
      rows(
        env2,
        `select ${REPORT_COLUMNS} from reports r join categories c on c.id = r.category_id
          where r.id <> ?1 and r.status = 'final'
          order by (r.category_id = ?2) desc, (r.document_type = ?3) desc, r.published_on desc, r.id desc
          limit 3`,
        found.id,
        found.category_id,
        found.document_type
      )
    ]);
    return json2({ report: found, sections: sections2, related: related.map(report2) }, 200, { "cache-control": "no-cache" });
  }
  if (path === "/articles") return json2({ articles: await listArticles(env2) }, 200, { "cache-control": "no-cache" });
  if (match2 = /^\/articles\/([^/]+)$/.exec(path)) {
    const article = SLUG3.test(match2[1]) && match2[1].length <= 120 ? await findArticle(env2, match2[1]) : null;
    if (!article) throw new HttpError(404, "This article was not found.", "not_found");
    return json2({ article }, 200, { "cache-control": "no-cache" });
  }
  if (path === "/news") return news(env2, url);
  if (match2 = /^\/news\/image\/([^/]+)$/.exec(path)) return newsImage(env2, match2[1]);
  if (path.startsWith("/lab/") && !draftPages.includes("lab")) return lab(request, url, path);
  throw new HttpError(404, "Not found", "not_found");
}
__name(api, "api");
async function documents(request, env2, url) {
  let path;
  try {
    path = decodeURIComponent(url.pathname);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!/^\/documents\/[A-Za-z0-9._-]+\.pdf$/.test(path)) return new Response("Not found\n", { status: 404 });
  const name = path.slice("/documents/".length);
  const draft = await env2.DB.prepare("select 1 from reports where pdf_path = ?1 and status = 'draft' limit 1").bind(path).first();
  if (draft) return new Response(null, { status: 404 });
  if (env2.MEDIA) {
    const object = await env2.MEDIA.get(`documents/${name}`);
    if (object) {
      return new Response(object.body, {
        headers: {
          "content-type": "application/pdf",
          "cache-control": "public, max-age=604800",
          "content-disposition": "inline"
        }
      });
    }
  }
  const file = await env2.ASSETS.fetch(request);
  if (!file.ok || !(file.headers.get("content-type") ?? "").includes("application/pdf")) {
    return new Response("Not found\n", { status: 404 });
  }
  const result = new Response(file.body, file);
  result.headers.set("cache-control", "public, max-age=604800");
  result.headers.set("content-disposition", "inline");
  return result;
}
__name(documents, "documents");
var ARTICLE_IMAGE = /^\/article-images\/([a-f0-9]{32}\.(?:webp|jpg|png))$/;
var IMAGE_TYPES = { webp: "image/webp", jpg: "image/jpeg", png: "image/png" };
async function articleImage(env2, file) {
  const object = env2.MEDIA ? await env2.MEDIA.get(`article-images/${file}`) : null;
  if (!object) return new Response("Not found\n", { status: 404 });
  const type = IMAGE_TYPES[file.split(".").pop() ?? ""] ?? "application/octet-stream";
  return new Response(object.body, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=31536000, immutable",
      "content-security-policy": "default-src 'none'; sandbox"
    }
  });
}
__name(articleImage, "articleImage");
async function robots(env2) {
  const base = siteUrl(env2);
  const lines = indexing(env2) ? ["User-agent: *", "Allow: /", "Disallow: /api/"] : ["User-agent: *", "Disallow: /"];
  if (base && indexing(env2)) lines.push("", `Sitemap: ${new URL("sitemap.xml", base).href}`);
  return new Response(lines.join("\n") + "\n", { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
__name(robots, "robots");
async function sitemap(env2) {
  const base = siteUrl(env2);
  if (!base || !indexing(env2)) return new Response("Not found\n", { status: 404, headers: { "content-type": "text/plain" } });
  const [categories, reports, articles] = await Promise.all([
    listCategories(env2),
    rows(
      env2,
      "select slug, published_on from reports where status = 'final' and pdf_path is not null order by published_on desc"
    ),
    listArticles(env2)
  ]);
  const entries = [
    { path: "/" },
    { path: "/research" },
    { path: "/news" },
    ...["games", "lab"].filter((key) => !draftPages.includes(key)).map((key) => ({ path: `/${key}` })),
    { path: "/contact" },
    { path: "/articles" },
    ...articles.map((article) => ({ path: `/articles/${article.slug}`, lastmod: article.date })),
    ...site.projects.length ? [{ path: "/projects" }] : [],
    ...categories.filter((category) => category.report_count > 0).map((category) => ({ path: `/research/${category.slug}` })),
    ...reports.map((entry) => ({ path: `/reports/${entry.slug}`, lastmod: entry.published_on }))
  ];
  const body = entries.map((entry) => {
    const loc = escapeHtml2(new URL(entry.path.replace(/^\//, ""), base).href);
    return `  <url><loc>${loc}</loc>${entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ""}</url>`;
  }).join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`,
    { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } }
  );
}
__name(sitemap, "sitemap");
async function resolvePage(env2, pathname, search) {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const searching = Boolean(search.get("q")?.trim());
  if (clean === "/") return { meta: pageMeta("home", "/"), status: 200 };
  if (clean === "/news") return { meta: pageMeta("news", "/news"), status: 200 };
  if (clean === "/games" && !draftPages.includes("games")) return { meta: pageMeta("games", "/games"), status: 200 };
  if (clean === "/lab" && !draftPages.includes("lab")) return { meta: pageMeta("lab", "/lab"), status: 200 };
  if (clean === "/contact") return { meta: pageMeta("contact", "/contact"), status: 200 };
  if (clean === "/articles") return { meta: pageMeta("articles", "/articles"), status: 200 };
  if (clean === "/admin") return { meta: pageMeta("admin", "/admin", { noindex: true }), status: 200 };
  if (clean === "/projects") return { meta: pageMeta("projects", "/projects", { noindex: !site.projects.length }), status: 200 };
  if (clean === "/research") return { meta: pageMeta("research", "/research", { noindex: searching }), status: 200 };
  let match2 = /^\/research\/([^/]+)$/.exec(clean);
  if (match2) {
    const category = SLUG3.test(match2[1]) ? await findCategory(env2, match2[1]) : null;
    return { meta: categoryMeta(category, category?.report_count ?? 0, searching), status: category ? 200 : 404 };
  }
  match2 = /^\/articles\/([^/]+)$/.exec(clean);
  if (match2) {
    const article = SLUG3.test(match2[1]) ? await findArticle(env2, match2[1]) : null;
    return { meta: articleMeta(article), status: article ? 200 : 404 };
  }
  match2 = /^\/reports\/([^/]+)$/.exec(clean);
  if (match2) {
    const found = SLUG3.test(match2[1]) ? await findReport(env2, match2[1]) : null;
    return { meta: reportMeta(found), status: found ? 200 : 404 };
  }
  return { meta: pageMeta("notFound", clean), status: 404 };
}
__name(resolvePage, "resolvePage");
async function servePage(request, env2, url) {
  const asset = await env2.ASSETS.fetch(request);
  if (asset.status === 200 && !(asset.headers.get("content-type") ?? "").includes("text/html")) return asset;
  await asset.body?.cancel();
  if (/^\/(?:static|assets|documents|pdfjs)\//.test(url.pathname)) return new Response("Not found\n", { status: 404 });
  const shell = await env2.ASSETS.fetch(new Request(new URL("/index.html", url), { headers: { accept: "text/html" } }));
  if (!shell.ok) return new Response("The website is not built: client/dist/index.html is missing.\n", { status: 500 });
  const template = await shell.text();
  let page;
  try {
    page = await resolvePage(env2, url.pathname, url.searchParams);
  } catch {
    page = { meta: pageMeta("home", url.pathname, { noindex: true }), status: 503 };
  }
  const html = injectHead(template, renderHead(page.meta, siteUrl(env2)));
  return new Response(request.method === "HEAD" ? null : html, {
    status: page.status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" }
  });
}
__name(servePage, "servePage");
function securityHeaders(env2) {
  const https = siteUrl(env2).startsWith("https://");
  const csp = [
    "default-src 'none'",
    "script-src 'self'",
    "script-src-attr 'none'",
    "style-src 'self'",
    "style-src-elem 'self'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "media-src 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...https ? ["upgrade-insecure-requests"] : []
  ].join("; ");
  return {
    "Content-Security-Policy": csp,
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), display-capture=(), accelerometer=(), gyroscope=(), magnetometer=(), fullscreen=(self)",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Origin-Agent-Cluster": "?1",
    "X-Permitted-Cross-Domain-Policies": "none",
    "X-XSS-Protection": "0",
    ...https ? { "Strict-Transport-Security": "max-age=31536000; includeSubDomains" } : {},
    ...indexing(env2) ? {} : { "X-Robots-Tag": "noindex, nofollow, nosnippet" }
  };
}
__name(securityHeaders, "securityHeaders");
var src_default = {
  async fetch(request, env2) {
    const url = new URL(request.url);
    let response;
    try {
      response = await handle(request, env2, url);
    } catch (error3) {
      if (error3 instanceof HttpError) response = json2({ error: error3.message, code: error3.code }, error3.status);
      else {
        console.error("request failed", error3 instanceof Error ? error3.message : String(error3));
        response = json2({ error: "The server could not answer that request.", code: "server_error" }, 500);
      }
    }
    const final = new Response(response.body, response);
    for (const [name, value] of Object.entries(securityHeaders(env2))) final.headers.set(name, value);
    if (url.pathname === "/admin" || url.pathname.startsWith("/api/admin")) {
      final.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    }
    return final;
  }
};
async function handle(request, env2, url) {
  const isApi = url.pathname === "/api" || url.pathname.startsWith("/api/");
  let match2;
  if (isApi && url.pathname.startsWith("/api/admin")) return handleAdmin(request, env2, url);
  if (request.method !== "GET" && request.method !== "HEAD") {
    if (isApi) return json2({ error: "Method not allowed", code: "method_not_allowed" }, 405, { Allow: "GET, HEAD" });
    return new Response("Method not allowed\n", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const target = legacyRedirect(url.pathname, url.searchParams);
  if (target) return Response.redirect(new URL(target, url).href, 301);
  if (isApi) return api(request, env2, url);
  if (url.pathname.startsWith("/documents/")) return documents(request, env2, url);
  if (match2 = ARTICLE_IMAGE.exec(url.pathname)) return articleImage(env2, match2[1]);
  if (url.pathname === "/robots.txt") return robots(env2);
  if (url.pathname === "/sitemap.xml") return sitemap(env2);
  return servePage(request, env2, url);
}
__name(handle, "handle");

// _middleware.ts
async function onRequest(context2) {
  return src_default.fetch(context2.request, context2.env);
}
__name(onRequest, "onRequest");

// ../.wrangler/tmp/pages-M9el9o/functionsRoutes-0.7023305679947113.mjs
var routes = [
  {
    routePath: "/",
    mountPath: "/",
    method: "",
    middlewares: [onRequest],
    modules: []
  }
];

// ../worker/node_modules/path-to-regexp/dist.es2015/index.js
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count3 = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count3--;
          if (count3 === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count3++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count3)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");

// ../worker/node_modules/wrangler/templates/pages-template-worker.ts
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env2, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context2 = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env: env2,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context2);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env2["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error3) {
      if (isFailOpen) {
        const response = await env2["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error3;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
export {
  pages_template_worker_default as default
};
