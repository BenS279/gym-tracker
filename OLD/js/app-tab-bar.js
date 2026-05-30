(function (global) {
  const TABS = [
    {
      id: "home",
      label: "Home",
      href: "./index.html",
      icon:
        '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z"/></svg>',
    },
    {
      id: "progress",
      label: "Progress",
      href: "./progress.html",
      icon:
        '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15v-4"/><path d="M12 15V9"/><path d="M17 15V5"/></svg>',
    },
    {
      id: "profile",
      label: "Profile",
      href: "./profile.html",
      icon:
        '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 14.5-4 16 0"/></svg>',
    },
  ];

  function syncTabBarInset(nav) {
    const height = Math.ceil(nav.getBoundingClientRect().height);
    document.documentElement.style.setProperty("--app-tab-bar-offset", height + "px");
  }

  function mount(activeId) {
    document.body.classList.add("has-tab-bar");
    const nav = document.createElement("nav");
    nav.className = "app-tab-bar";
    nav.setAttribute("aria-label", "Main navigation");

    nav.innerHTML = TABS.map((tab) => {
      const active = tab.id === activeId;
      return (
        '<a class="app-tab-bar__item' +
        (active ? " app-tab-bar__item--active" : "") +
        '" href="' +
        tab.href +
        '"' +
        (active ? ' aria-current="page"' : "") +
        ">" +
        tab.icon +
        "<span>" +
        tab.label +
        "</span></a>"
      );
    }).join("");

    document.body.appendChild(nav);

    document.documentElement.classList.add("has-tab-bar-scroll");

    const updateInset = () => syncTabBarInset(nav);
    updateInset();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateInset);
      observer.observe(nav);
    } else {
      window.addEventListener("resize", updateInset);
      window.addEventListener("orientationchange", updateInset);
    }
  }

  global.AppTabBar = { mount };
})(window);
