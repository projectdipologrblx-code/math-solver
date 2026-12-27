// Header behaviour shared by every page.
import { VERSION } from "../meta.js";

if (VERSION) {
  for (const el of document.querySelectorAll("[data-version]")) {
    el.textContent = `v${VERSION}`;
    el.hidden = false;
  }
}

const menu = document.querySelector(".menu");
if (menu) {
  document.addEventListener("click", event => {
    if (!menu.contains(event.target) || event.target.closest("a")) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
}
