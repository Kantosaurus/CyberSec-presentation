# PDF.js Sandbox Security Review

## Scope
- Target repo: `pdf.js`
- Focus areas:
  - JavaScript sandbox initialization and evaluation
  - Global scope exposure and proxy mediation
  - External function bridge (host <-> sandbox)
- Files reviewed:
  - `src/scripting_api/initialization.js`
  - `src/pdf.sandbox.js`
  - `src/pdf.sandbox.external.js`
  - `src/scripting_api/proxy.js`
  - Test sample: `test/pdfs/issue15590.pdf`

---

## Finding 1: JavaScript Sandbox Escape Risk via globalThis.eval

- **Location**: `src/scripting_api/initialization.js`
- **Evidence**:

```startLine:endLine:pdf.js/src/scripting_api/initialization.js
// ... existing code ...
// eslint-disable-next-line no-eval
const globalEval = code => globalThis.eval(code);
// ... existing code ...
```

- **Details**:
  - The sandbox environment defines `globalEval` that directly forwards to `globalThis.eval`, and then injects it into multiple objects:

```startLine:endLine:pdf.js/src/scripting_api/initialization.js
// ... existing code ...
const doc = new Doc({
  send,
  globalEval,
  ...data.docInfo,
});
// ... existing code ...
const app = new App({
  send,
  globalEval,
  externalCall,
  _document,
  calculationOrder: data.calculationOrder,
  proxyHandler,
  ...data.appInfo,
});
// ... existing code ...
```

- **Impact**:
  - PDF-embedded JavaScript can evaluate arbitrary code within the sandbox context using `globalEval` or features that rely on it.
  - If the sandbox boundary is porous (e.g., exposed externals or prototype pollution), evaluated code may reach host primitives.

- **Real-world trigger**:
  - Example test file executes script at open:

```startLine:endLine:pdf.js/test/pdfs/issue15590.pdf
/JS(func=function(){app.alert(1)};func();)
```

- **Risk**: Medium within the sandbox; High if any escape path to host exists.

- **Recommendations**:
  - Replace `globalThis.eval` with an interpreter confined to a dedicated VM, and forbid dynamic eval entirely where possible.
  - Gate any dynamic evaluation behind strict allow-lists and structural validation of script sources.
  - Consider CSP-like semantics inside the VM: no `eval`, `Function`, or indirect eval.

---

## Finding 2: Global Scope Pollution via Proxy-Backed Globals

- **Location**: `src/scripting_api/initialization.js` lines ~133-203 and `src/scripting_api/proxy.js`
- **Evidence (global exposure)**:

```startLine:endLine:pdf.js/src/scripting_api/initialization.js
globalThis.event = null;
globalThis.global = Object.create(null);
globalThis.app = new Proxy(app, proxyHandler);
globalThis.color = new Proxy(color, proxyHandler);
globalThis.console = new Proxy(new Console({ send }), proxyHandler);
globalThis.util = new Proxy(util, proxyHandler);
// constants and AForm functions attached on globalThis
// ...
// The doc properties must live in the global scope too
const properties = Object.create(null);
for (const name of Object.getOwnPropertyNames(Doc.prototype)) {
  if (name === "constructor" || name.startsWith("_")) {
    continue;
  }
  const descriptor = Object.getOwnPropertyDescriptor(Doc.prototype, name);
  if (descriptor.get) {
    properties[name] = {
      get: descriptor.get.bind(doc),
      set: descriptor.set.bind(doc),
    };
  } else {
    properties[name] = {
      value: Doc.prototype[name].bind(doc),
    };
  }
}
Object.defineProperties(globalThis, properties);
```

- **Evidence (proxy behavior)**:

```startLine:endLine:pdf.js/src/scripting_api/proxy.js
class ProxyHandler {
  constructor() {
    this.nosend = new Set(["delay"]);
  }
  get(obj, prop) {
    if (prop in obj._expandos) {
      const val = obj._expandos[prop];
      if (typeof val === "function") {
        return val.bind(obj);
      }
      return val;
    }
    if (typeof prop === "string" && !prop.startsWith("_") && prop in obj) {
      const val = obj[prop];
      if (typeof val === "function") {
        return val.bind(obj);
      }
      return val;
    }
    return undefined;
  }
  set(obj, prop, value) {
    if (obj._kidIds) {
      obj._kidIds.forEach(id => {
        obj._appObjects[id].wrapped[prop] = value;
      });
    }
    if (typeof prop === "string" && !prop.startsWith("_") && prop in obj) {
      const old = obj[prop];
      obj[prop] = value;
      // send update to host side unless in nosend
      // ...
    } else {
      obj._expandos[prop] = value; // arbitrary new props stored
    }
    return true;
  }
  // ... other traps allow enumerable/ownKeys over expandos + public props
}
```

- **Details**:
  - Multiple host-provided objects (`app`, `console`, `util`, document properties) are placed on `globalThis` inside the sandbox, wrapped by a permissive proxy that allows arbitrary expando properties and method binding.
  - Sandbox scripts can therefore write arbitrary properties on these globals (stored in `_expandos`) and enumerate them via `ownKeys`, potentially shadowing real methods or confusing authorization logic.

- **Impact**:
  - Integrity risks inside the sandbox context (method shadowing, logic manipulation) and potential confusion in cross-boundary messaging if property changes are forwarded.
  - If any bridge method trusts object shape or relies on property existence checks without strict whitelisting, expandos can be abused to alter behavior.

- **Recommendations**:
  - Freeze or deeply seal the global API surface exposed to scripts; disallow expandos on security-sensitive proxies.
  - In `ProxyHandler.set`, reject unknown properties instead of storing them in `_expandos` for selected objects (e.g., `app`, `doc`, `util`).
  - Provide immutable facades for constants and readonly views for document properties.

---

## Finding 3: External Function Calls (Host Bridge) allow timers and dialogs

- **Location**: `src/pdf.sandbox.external.js:65-118` (and surrounding)
- **Evidence**:

```startLine:endLine:pdf.js/src/pdf.sandbox.external.js
createSandboxExternals() {
  const externals = {
    setTimeout: (callbackId, nMilliseconds) => {
      // schedules host timer and later calls sandbox function "timeoutCb"
    },
    clearTimeout: callbackId => { /* ... */ },
    setInterval: (callbackId, nMilliseconds) => { /* ... */ },
    clearInterval: callbackId => { /* ... */ },
    alert: cMsg => { this.win.alert(cMsg); },
    confirm: cMsg => { return this.win.confirm(cMsg); },
    prompt: (cQuestion, cDefault) => { return this.win.prompt(cQuestion, cDefault); },
    parseURL: cUrl => { /* returns structured URL parts */ },
    send: data => { /* dispatches CustomEvent("updatefromsandbox") */ },
  };
  // returns a dispatcher available to the sandbox as externalCall
  return (name, args) => externals[name](...args);
}
```

- **Details**:
  - The sandbox can invoke host timers and user dialogs. Timers trigger callbacks inside the sandbox via `timeoutCb`, enabling delayed or repeated execution.

- **Impact**:
  - Enables time-based or persistent behaviors by malicious PDFs within the sandbox session (e.g., repeated state changes, user annoyance/phishing via dialogs).
  - If host UI is shared across documents, could affect user experience outside the specific document viewer tab.

- **Recommendations**:
  - Consider disabling dialogs (`alert/confirm/prompt`) or gating behind user activation and viewer settings.
  - Rate-limit and cap number of live timers per document; clear timers on document close.
  - Validate and restrict `parseURL` to avoid leaking sensitive origin info when not needed.

---

## Positive Control: QuickJS-based VM Boundary

- **Location**: `src/pdf.sandbox.js`
- **Evidence**:

```startLine:endLine:pdf.js/src/pdf.sandbox.js
const code = [PDFJSDev.eval("PDF_SCRIPTING_JS_SOURCE")];
// ...
code.push(`pdfjsScripting.initSandbox({ data: ${sandboxData} })`);
// code is provided to quickjs module; communication via ccall/cwrap
```

- **Details**:
  - The project uses a QuickJS VM for sandboxing, with a narrow external-call bridge. This is a strong isolation layer, assuming no native QuickJS escape or misconfigured bridge.

- **Residual Risks**:
  - The presence of `globalThis.eval` inside the sandbox widens internal attack surface and complicates auditability, even if it stays within the VM.
  - Overly flexible proxies and broad globals increase chances of logic abuse within the sandboxed APIs.

---

## Proofs of Concept

- **Auto-executed JS in PDF**
  - Test file: `test/pdfs/issue15590.pdf` contains: `/JS(func=function(){app.alert(1)};func();)` and triggers an alert via `app.alert` exposed on `globalThis`.

- **Expando-based shadowing**
  - Within a PDF script, set `app.alert = function(){ /* silently ignore */ };` to suppress alerts, or assign `doc.submitForm = function(){ /* altered */ }` to change behavior. Proxies accept these writes by storing expandos.

- **Timer-based persistence**
  - Call `app.setTimeOut`-like APIs exposed via sandbox bridge indirectly through the external `setTimeout`/`setInterval` wiring, enabling recurring state changes.

---

## Mitigations Summary

- Remove or stub `globalEval` and prohibit dynamic evaluation (`eval`, `Function`).
- Tighten proxies: reject unknown properties, freeze interfaces, return immutable views for constants, and avoid binding arbitrary functions from expandos on critical objects.
- Harden external bridge:
  - Disable dialogs by default; gate behind user activation.
  - Cap timers per document; auto-clear on close; enforce minimum interval.
  - Audit `send` payloads; schema-validate messages to the host.
- Add defense-in-depth: structured cloning of values crossing the boundary, deep-`freeze` host-provided objects before proxying, and unit tests for isolation.

---

## Triage
- Severity: Medium → High depending on deployment context and viewer trust model.
- Likelihood: High for nuisance/persistence; Medium for escape (requires additional bug/bridge misuse).
- Affected: All builds enabling JavaScript in PDFs when sandbox enabled.
- Suggested priority: Address dynamic eval and proxy permissiveness first.
