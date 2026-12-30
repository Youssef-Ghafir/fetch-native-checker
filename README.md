# Fetch Tamper Detector

A lightweight JavaScript script that checks if `window.fetch` has been modified or wrapped by a browser extension, userscript, or injected code.

## Why?

Browser extensions and third-party scripts often override native browser functions like `fetch`. Sometimes it's for a legitimate feature, and sometimes it's to spy on or alter network requests.

Simple checks like `fetch.toString().includes("[native code]")` are easy to fool. This script uses an isolated `<iframe>` as a clean source of truth to catch the most common spoofing tricks.

## What it catches

* **Comment injection:** Adding `/* [native code] */` inside a fake function.
* **`.bind()` wrappers:** Binding a function to mimic native output (caught via `.name` and `toString()`).
* **Patched `toString()`:** Overriding `fetch.toString` or `Function.prototype.toString`.
* **`Proxy` wrappers:** Wrapping `fetch` in a JavaScript `Proxy`.
* **Property tampering:** Altered `name`, `length`, `prototype`, or property descriptors.
* **Hooked iframe APIs:** Detects if `createElement`, `appendChild`, or `contentWindow` were modified to poison the clean realm.

## How it works

1. Everything runs inside an **IIFE** so the internal references stay private and unreachable from `window`.
2. It creates a hidden `<iframe>` to grab untouched native versions of `Function.prototype.toString`, `Object.getOwnPropertyDescriptor`, and `Object.hasOwn`.
3. It **immediately removes the `<iframe>`** from the DOM so nothing can tamper with it afterward.
4. When you call `checkFetchNative()`, it compares `window.fetch` against that clean reference and returns any red flags.

## Usage

Include the script in your page (as early as possible in `<head>`), then call `checkFetchNative()`:

```js
const result = checkFetchNative();
console.log(result);
```

### Example Output

**Clean `fetch`:**

```json
{
  "ok": true,
  "flags": []
}
```

**Tampered `fetch`:**

```json
{
  "ok": false,
  "flags": ["shape:function(){/*[nativecode]*/}", "name:", "length:0"]
}
```

## Limitations

No client-side detection is 100% unbreakable:

* **Pre-load scripts (`document_start`):** If an extension runs before this script, it can hook iframe creation before the clean realm is captured.
* **Network-level interception:** DevTools, custom browsers, or local proxies (like mitmproxy) can intercept requests without ever touching `window.fetch`.

Use this as a **detection signal and anti-tamper layer**, not as a replacement for server-side security.

## License

MIT