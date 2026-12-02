"use strict";

const REDIRECTS_FILE = "/redirects.json";
const FALLBACK_URL = "https://fonseware.com/";

function getRequestedKey() {
  const currentUrl = new URL(window.location.href);

  // Query-string redirects take priority, e.g. /?u=status.
  if (currentUrl.searchParams.has("u")) {
    return (currentUrl.searchParams.get("u") || "").trim();
  }

  // Path redirects support both /status and /status/.
  const path = currentUrl.pathname.replace(/^\/+|\/+$/g, "");
  try {
    return decodeURIComponent(path).trim();
  } catch {
    return path.trim();
  }
}

async function loadRedirects() {
  const response = await fetch(REDIRECTS_FILE, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Could not load ${REDIRECTS_FILE} (HTTP ${response.status}).`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error("redirects.json must contain a JSON array.");
  }

  return data.filter((item) => {
    if (!item || typeof item.id !== "string" || typeof item.url !== "string") {
      return false;
    }

    try {
      const destination = new URL(item.url);
      return /^[a-z0-9][a-z0-9_-]*$/i.test(item.id) &&
        (destination.protocol === "https:" || destination.protocol === "http:");
    } catch {
      return false;
    }
  });
}

function showRedirectList(redirects) {
  document.title = "Available redirects | Fonseware";

  const main = document.createElement("main");
  const heading = document.createElement("h1");
  heading.textContent = "Available redirects";

  const list = document.createElement("ul");
  for (const item of redirects) {
    const listItem = document.createElement("li");
    const shortLink = document.createElement("a");
    shortLink.href = `/${encodeURIComponent(item.id)}`;
    shortLink.textContent = `/${item.id}`;

    const destination = document.createElement("code");
    destination.textContent = item.url;

    listItem.append(
      shortLink,
      document.createTextNode(" → "),
      destination
    );
    list.append(listItem);
  }

  main.append(heading, list);
  document.body.replaceChildren(main);
}

function confirmRedirect(destination, message) {
  if (window.confirm(`${message}\n\nContinue to ${destination}?`)) {
    window.location.replace(destination);
  }
}

async function main() {
  const key = getRequestedKey();
  const redirects = await loadRedirects();

  if (key.toLowerCase() === "redirects") {
    showRedirectList(redirects);
    return;
  }

  if (!key) {
    confirmRedirect(FALLBACK_URL, "You are being redirected to Fonseware.");
    return;
  }

  const match = redirects.find(
    (item) => item.id.toLowerCase() === key.toLowerCase()
  );

  if (match) {
    confirmRedirect(match.url, `Open the Fonseware shortcut /${match.id}?`);
    return;
  }

  window.alert(`The redirect "${key}" was not found.`);
  confirmRedirect(FALLBACK_URL, "Return to the Fonseware main website instead?");
}

main().catch((error) => {
  console.error("Redirect site error:", error);
  window.alert("Unable to load the redirect list. Please try again later.");
});
