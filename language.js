import labels from "./locales/labels.json" with { type: "json" };
import traditional from "./locales/traditional.json" with { type: "json" };
import { radios } from "./radio.js";
import { nations } from "./nations.js";

// Values in labels.json follow the five locales after the two Chinese options.
// Translation is a single pass: a Japanese label can itself contain Han characters.
const languages = [
  ["zh-CN", "简体中文"],
  ["zh-TW", "繁體中文"],
  ["en", "English"],
  ["ja", "日本語"],
  ["ko", "한국어"],
  ["ru", "Русский"],
  ["es", "Español"],
];
const storage = "dawn.language.v1";
let current = 0;
const normal = (s) => s.trim().replace(/\s+/g, " ");
const han = /[\u3400-\u9fff]/;
const tokens = Object.keys(labels)
  .filter((k) => han.test(k))
  .sort((a, b) => b.length - a.length);
const escape = (s) => s.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&");
const dictionary = new RegExp(tokens.map(escape).join("|"), "gu");
const cache = new Map();
export function translate(text) {
  if (!current || !text || !han.test(text)) return text;
  if (cache.has(text)) return cache.get(text);
  const key = normal(text),
    index = current - 2;
  let out;
  if (current === 1)
    out = text.replace(/[\u3400-\u9fff]/g, (ch) => traditional[ch] ?? ch);
  else if (labels[key])
    out = text.replace(text.trim(), () => labels[key][index]);
  else {
    const spaced = current !== 3;
    out = key
      .replace(dictionary, (source) =>
        spaced ? " " + labels[source][index] + " " : labels[source][index],
      )
      .replace(/\s+/g, " ")
      .replace(/ +([.,%”。，])/g, "$1")
      .trim();
    out = text.replace(text.trim(), () => out);
  }
  if (cache.size >= 2500) cache.clear();
  cache.set(text, out);
  return out;
}
export function voiceCaption(v) {
  return current >= 2 && v[3] ? v[3] : v[1];
}

// Keep the simulation, saved maps, LAN protocol and form values in their
// original language. Translate only rendered strings. Retain the source of
// each live text node for lossless switching, even inside a running battle.
export function setupLanguage(el, audio) {
  const saved = new WeakMap(),
    props = ["aria-label", "title", "placeholder", "alt"];
  const skip = 'script,style,svg,canvas,textarea,[translate="no"]';
  const selects = [el("hubLanguage"), el("language")];
  const preview = el("voiceSide");
  preview.translate = false;
  for (const [f, r] of radios.entries()) preview.add(new Option("", String(f)));
  function write(node, attr) {
    const value = attr ? node.getAttribute(attr) : node.data;
    if (!value) return;
    const prev = saved.get(node);
    const item = prev?.[attr];
    const source = item && value === item.output ? item.source : value;
    if (!han.test(source)) return;
    const output = translate(source);
    const state = prev || {};
    state[attr] = { source, output };
    saved.set(node, state);
    if (output === value) return;
    if (attr) node.setAttribute(attr, output);
    else node.data = output;
  }
  function walk(node) {
    if (node.nodeType === 3) {
      write(node, "");
      return;
    }
    if (node.nodeType !== 1 || node.matches(skip)) return;
    for (const attr of props) if (node.hasAttribute(attr)) write(node, attr);
    for (const child of node.childNodes) walk(child);
  }
  function observe() {
    if (current)
      watch.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: props,
      });
  }
  const watch = new MutationObserver((records) => {
    watch.disconnect();
    for (const r of records) {
      const element =
        r.target.nodeType === 3 ? r.target.parentElement : r.target;
      if (!element?.isConnected || element.closest(skip)) continue;
      if (r.type === "attributes") write(element, r.attributeName);
      else if (r.type === "characterData") write(r.target, "");
      else for (const child of r.addedNodes) if (child.isConnected) walk(child);
    }
    observe();
  });
  function setLanguage(code, persist) {
    current = Math.max(
      0,
      languages.findIndex(([key]) => key === code),
    );
    cache.clear();
    const lang = languages[current][0];
    document.documentElement.lang = lang;
    document.title = translate("破晓战线 · DAWN FRONT");
    for (const s of selects) {
      s.value = lang;
      s.setAttribute("aria-label", translate("界面语言"));
    }
    for (const [f, r] of radios.entries())
      preview.options[f].text = translate(nations[f].name) + " · " + r.label;
    watch.disconnect();
    walk(document.body);
    observe();
    if (persist)
      try {
        localStorage.setItem(storage, lang);
      } catch {}
  }
  for (const s of selects) {
    for (const [lang, name] of languages) s.add(new Option(name, lang));
    s.onchange = () => setLanguage(s.value, true);
  }
  let initial;
  try {
    initial = localStorage.getItem(storage);
  } catch {}
  setLanguage(initial, false);
  let own = -1;
  const sync = () => {
    preview.selectedIndex =
      own >= 0 ? own : Math.max(0, el("side").selectedIndex);
  };
  for (const id of ["hubSettings", "openSettings"])
    el(id).addEventListener("click", sync);
  el("previewVoice").onclick = () =>
    audio().acknowledge([{ k: 33 }], "move", preview.selectedIndex);
  return {
    setSide(side) {
      own = side;
      sync();
    },
  };
}
