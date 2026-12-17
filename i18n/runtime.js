(() => {
  const translate = globalThis.petroTranslate;
  const skip = "script,style,pre,code,math,textarea,input,[contenteditable=true],[data-no-i18n],.ds-brand,#ds-project,#ew-name";
  const attrs = ["aria-label", "title", "placeholder"];
  function label(el, key) {
    if (!el.hasAttribute(key) || el.closest("[data-no-i18n]")) return;
    const value = el.getAttribute(key), localized = translate(value);
    if (value !== localized) el.setAttribute(key, localized);
  }
  function visit(node) {
    if (node.nodeType === 3) {
      const el = node.parentElement;
      if (!el || el.closest(skip)) return;
      const localized = translate(node.data);
      if (localized !== node.data) {
        if (el.tagName === "OPTION" && !el.hasAttribute("value")) el.value = el.textContent;
        node.data = localized;
      }
    } else if (node.nodeType === 1 && !node.matches(skip)) {
      for (const key of attrs) label(node, key);
      for (const child of node.childNodes) visit(child);
    }
  }
  document.addEventListener("DOMContentLoaded", () => {
    visit(document.body);
    new MutationObserver(records => {
      for (const r of records) {
        if (r.type === "attributes") label(r.target, r.attributeName);
        else if (r.type === "characterData") visit(r.target);
        else for (const node of r.addedNodes) visit(node);
      }
    }).observe(document.body, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:attrs});
  });
  if (globalThis.CanvasRenderingContext2D) {
    for (const method of ["fillText","strokeText","measureText"]) {
      const proto = CanvasRenderingContext2D.prototype, original = proto[method];
      proto[method] = function(text, ...args) { return original.call(this, typeof text === "string" ? translate(text) : text, ...args); };
    }
  }
})();
