(function () {
  function isStandalone() {
    return (
      window.navigator.standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches
    );
  }

  function isSameOrigin(url) {
    try {
      return new URL(url, window.location.href).origin === window.location.origin;
    } catch (_) {
      return false;
    }
  }

  function keepNavigationInApp(event) {
    const link = event.target.closest("a[href]");
    if (!link) return;

    const href = link.getAttribute("href");
    if (!href || href.charAt(0) === "#") return;
    if (/^(mailto:|tel:|javascript:)/i.test(href)) return;
    if (link.hasAttribute("download")) return;
    if (!isSameOrigin(link.href)) {
      event.preventDefault();
      return;
    }

    if (link.target && link.target !== "_self") {
      link.target = "_self";
    }
    link.rel = "noopener";
  }

  document.addEventListener("click", keepNavigationInApp, true);

  const originalOpen = window.open;
  window.open = function (url, target, features) {
    if (typeof url === "string" && url.length > 0 && isSameOrigin(url)) {
      window.location.assign(url);
      return null;
    }
    return originalOpen.call(window, url, target, features);
  };

  document.documentElement.classList.toggle("is-standalone", isStandalone());
})();
