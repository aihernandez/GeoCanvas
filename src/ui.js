import { t } from "./i18n.js";

export const $ = (selector, root = document) => root.querySelector(selector);

export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

let toastTimer = null;

export function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons({
      attrs: { "aria-hidden": "true" },
    });
  }
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function openModal(modal) {
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => modal.querySelector("input, button")?.focus());
}

export function closeModal(modal) {
  modal.hidden = true;
  document.body.style.overflow = "";
}

export function showToast(message, icon = "check") {
  const toast = $("#toast");
  $("#toastText").textContent = message;
  toast.querySelector("i, svg")?.remove();
  const iconNode = document.createElement("i");
  iconNode.setAttribute("data-lucide", icon);
  toast.prepend(iconNode);
  refreshIcons();
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

export async function copyText(text, successMessage = t("ui.copiedToClipboard")) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }
  showToast(successMessage);
}
