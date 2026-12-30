const checkFetchNative = (() => {
  function makeCleanRealm() {
    const f = document.createElement("iframe");
    f.style.cssText =
      "position:fixed;left:-9999px;width:1px;height:1px;opacity:0";
    document.documentElement.appendChild(f);
    const w = f.contentWindow;

    const realm = {
      toString: w.Function.prototype.toString,
      getOwnPropertyDescriptor: w.Object.getOwnPropertyDescriptor,
      hasOwn: w.Object.hasOwn,
    };

    // Remove immediately so nothing can grab the iframe from the DOM later
    f.remove();
    return realm;
  }

  const R = makeCleanRealm();
  const norm = (s) => String(s).replace(/\s+/g, "");
  const NATIVE_TOSTRING = norm("function toString() { [native code] }");

  // Check if the DOM APIs used to build the iframe were hooked
  function checkRealmPrimitives(flags) {
    const checks = [
      [
        "createElement",
        document.createElement,
        "function createElement() { [native code] }",
      ],
      [
        "appendChild",
        Node.prototype.appendChild,
        "function appendChild() { [native code] }",
      ],
      [
        "contentWindow_getter",
        R.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "contentWindow")
          ?.get,
        "function get contentWindow() { [native code] }",
      ],
    ];

    for (const [label, fn, expected] of checks) {
      if (typeof fn !== "function") {
        flags.push(`missing_${label}`);
        continue;
      }
      try {
        if (norm(R.toString.call(fn)) !== norm(expected)) {
          flags.push(`tampered_${label}`);
        }
      } catch {
        flags.push(`broken_${label}`);
      }
    }
  }

  return function checkFetchNative() {
    const flags = [];
    const fn = window.fetch;

    checkRealmPrimitives(flags);

    let clean;
    try {
      clean = norm(R.toString.call(fn));
    } catch {
      return { ok: false, flags: ["not_callable"] };
    }

    const want = norm("function fetch() { [native code] }");
    if (clean !== want) flags.push("shape:" + clean);

    let local = "";
    try {
      local = norm(Function.prototype.toString.call(fn));
    } catch {}
    if (local !== clean) flags.push("toString_disagrees");

    if (norm(R.toString.call(R.toString)) !== NATIVE_TOSTRING)
      flags.push("clean_toString_patched");
    if (
      norm(Function.prototype.toString.call(Function.prototype.toString)) !==
      NATIVE_TOSTRING
    )
      flags.push("local_toString_patched");

    if (fn.name !== "fetch") flags.push("name:" + fn.name);
    if (fn.length !== 1) flags.push("length:" + fn.length);
    if (R.hasOwn(fn, "prototype")) flags.push("own_prototype");
    if (R.hasOwn(fn, "toString")) flags.push("own_toString");

    const d = R.getOwnPropertyDescriptor(fn, "name");
    if (
      !d ||
      d.value !== "fetch" ||
      d.writable !== false ||
      d.enumerable !== false ||
      d.configurable !== true
    ) {
      flags.push("name_descriptor");
    }

    return { ok: flags.length === 0, flags };
  };
})();
