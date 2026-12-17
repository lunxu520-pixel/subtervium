/* Shared by the static builder and the browser for newly rendered controls. */
(function (root) {
  function createTranslator(dictionary) {
    const own = key => Object.hasOwn(dictionary, key);
    function translate(raw) {
      const key = raw.trim().replace(/\s+/g, " ");
      if (!key || !/[A-Za-z]/.test(key)) return raw;
      const title = key.match(/^(.*?)(\s+[·|]\s+)(Subtervium|PetroStudy Tools|WellLens)$/);
      if (title) return raw.replace(raw.trim(), () => translate(title[1]) + title[2] + title[3]);
      if (key.startsWith("Project · ")) return translate("Project") + " · " + translate(key.slice(10));
      if (key.startsWith("Esc · ") || key.startsWith("Ctrl K · ")) return key.split(" · ").map(translate).join(" · ");
      const edge = key.match(/^([＋☆↺⚙●/]\s*|0[1-8]\s+)?(.+?)(\s*[↗→↓])?$/u);
      if (edge && (edge[1] || edge[3]) && own(edge[2])) {
        return raw.replace(raw.trim(), (edge[1] || "") + dictionary[edge[2]] + (edge[3] || ""));
      }
      if (own(key)) return raw.replace(raw.trim(), () => dictionary[key]);
      const parts = raw.split(/(\s+[·|]\s+)/);
      return parts.length > 1 ? parts.map(s => own(s.trim()) ? translate(s) : s).join("") : raw;
    }
    return translate;
  }
  if (typeof module === "object" && module.exports) module.exports = createTranslator;
  else root.petroTranslate = createTranslator(root.PetroStrings);
})(globalThis);
