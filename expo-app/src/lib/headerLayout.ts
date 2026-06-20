import type {
  ClientAppModuleSize,
  HeaderElement,
  HeaderElementAlign,
  HeaderElementKey,
} from "./clientAppConfig";

export type HeaderLayoutItem =
  | { type: "single"; el: HeaderElement }
  | { type: "pair"; els: [HeaderElement, HeaderElement] };

export function sortHeaderElements(elements: HeaderElement[]): HeaderElement[] {
  return [...elements].sort((a, b) => a.order - b.order);
}

function moduleUsesHalfWidth(el: Pick<HeaderElement, "moduleSize">): boolean {
  return el.moduleSize === "half";
}

function findRowGroupPartner(
  elements: HeaderElement[],
  el: HeaderElement
): HeaderElement | undefined {
  if (!el.rowGroup) return undefined;
  return elements.find((item) => item.key !== el.key && item.rowGroup === el.rowGroup);
}

function pushHalfLayoutPair(
  items: HeaderLayoutItem[],
  buffer: HeaderElement[]
): HeaderElement[] {
  if (buffer.length === 1) {
    items.push({ type: "single", el: buffer[0] });
  } else if (buffer.length >= 2) {
    items.push({ type: "pair", els: [buffer[0], buffer[1]] });
  }
  return [];
}

export function layoutHeaderElements(elements: HeaderElement[]): HeaderLayoutItem[] {
  const list = sortHeaderElements(elements);
  const items: HeaderLayoutItem[] = [];
  const used = new Set<HeaderElementKey>();
  let halfBuffer: HeaderElement[] = [];

  const flushHalfBuffer = () => {
    halfBuffer = pushHalfLayoutPair(items, halfBuffer);
  };

  for (const el of list) {
    if (used.has(el.key)) continue;

    const partner = findRowGroupPartner(list, el);
    if (partner) {
      flushHalfBuffer();
      items.push({ type: "pair", els: [el, partner] });
      used.add(el.key);
      used.add(partner.key);
      continue;
    }

    if (moduleUsesHalfWidth(el)) {
      halfBuffer.push(el);
      used.add(el.key);
      if (halfBuffer.length >= 2) flushHalfBuffer();
      continue;
    }

    flushHalfBuffer();
    items.push({ type: "single", el });
    used.add(el.key);
  }

  flushHalfBuffer();
  return items;
}

export function headerElementsByZone(
  elements: HeaderElement[],
  align: HeaderElementAlign
): HeaderElement[] {
  return sortHeaderElements(elements.filter((el) => el.enabled && el.align === align));
}

export function headerElementWouldRender(
  el: HeaderElement,
  opts: { brandTitle: string; logoUrl: string | null }
): boolean {
  if (!el.enabled) return false;
  switch (el.key) {
    case "logo":
      return Boolean(opts.logoUrl);
    case "title":
      return Boolean(opts.brandTitle.trim());
    case "notifications":
    case "settings":
      return true;
    default:
      return false;
  }
}

export function dashboardHeaderHasVisibleContent(
  elements: HeaderElement[],
  opts: { brandTitle: string; logoUrl: string | null }
): boolean {
  return elements.some((el) => headerElementWouldRender(el, opts));
}

export function defaultHeaderElements(): HeaderElement[] {
  return [
    {
      key: "logo",
      enabled: true,
      order: 0,
      align: "start",
      rowGroup: null,
      moduleSize: "inherit",
    },
    {
      key: "title",
      enabled: false,
      order: 1,
      align: "start",
      rowGroup: null,
      moduleSize: "inherit",
    },
    {
      key: "notifications",
      enabled: true,
      order: 2,
      align: "end",
      rowGroup: null,
      moduleSize: "inherit",
    },
    {
      key: "settings",
      enabled: true,
      order: 3,
      align: "end",
      rowGroup: null,
      moduleSize: "inherit",
    },
  ];
}

export function normalizeHeaderConfig(
  header: { title?: string; elements?: HeaderElement[] } | undefined | null,
  appName: string
): { title: string; elements: HeaderElement[] } {
  const title = header?.title?.trim() || "";
  if (header?.elements?.length) {
    const byKey = new Map(header.elements.map((el) => [el.key, el]));
    const elements = (["title", "notifications", "settings", "logo"] as HeaderElementKey[]).map(
      (key, index) => {
        const el = byKey.get(key);
        return el
          ? { ...el, order: el.order ?? index }
          : defaultHeaderElements().find((row) => row.key === key)!;
      }
    );
    return { title, elements: sortHeaderElements(elements) };
  }
  return { title, elements: defaultHeaderElements() };
}
