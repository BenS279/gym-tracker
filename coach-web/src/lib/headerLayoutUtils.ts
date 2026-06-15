import type {
  ClientAppHeader,
  ClientAppModuleSize,
  HeaderElement,
  HeaderElementAlign,
  HeaderElementKey,
} from "../types/clientApp";

export const HEADER_ELEMENT_DEFS: Record<
  HeaderElementKey,
  { label: string; hint: string; icon: string }
> = {
  logo: {
    label: "Logo",
    hint: "Coach logo (upload under Colours & branding)",
    icon: "image-outline",
  },
  title: {
    label: "App title",
    hint: "Text shown in the header bar",
    icon: "text-outline",
  },
  notifications: {
    label: "Notifications",
    hint: "Bell icon button",
    icon: "notifications-outline",
  },
  settings: {
    label: "Settings",
    hint: "Gear icon button",
    icon: "settings-outline",
  },
};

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

export function defaultClientAppHeader(): ClientAppHeader {
  return {
    title: "",
    elements: defaultHeaderElements(),
  };
}

export function sortHeaderElements(elements: HeaderElement[]): HeaderElement[] {
  return [...elements].sort((a, b) => a.order - b.order);
}

export function headerElementsForEditor(header: ClientAppHeader): HeaderElement[] {
  const byKey = new Map(header.elements.map((el) => [el.key, el]));
  return (Object.keys(HEADER_ELEMENT_DEFS) as HeaderElementKey[]).map(
    (key, index) =>
      byKey.get(key) ?? {
        key,
        enabled: false,
        order: index,
        align: "start" as const,
        rowGroup: null,
        moduleSize: "inherit" as const,
      }
  );
}

/** Default slot when a header module is shown in the bar. */
export function defaultHeaderElementAlign(key: HeaderElementKey): HeaderElementAlign {
  if (key === "notifications" || key === "settings") return "end";
  return "start";
}

/** Suggest left / center / right from position in the visible header row. */
export function normalizeHeaderAligns(elements: HeaderElement[]): HeaderElement[] {
  const enabled = sortHeaderElements(elements.filter((el) => el.enabled));
  return elements.map((el) => {
    if (!el.enabled) return el;
    const idx = enabled.findIndex((item) => item.key === el.key);
    if (idx < 0) return el;
    const count = enabled.length;
    let align: HeaderElementAlign = "start";
    if (count === 1) align = "center";
    else if (idx === 0) align = "start";
    else if (idx === count - 1) align = "end";
    else align = "center";
    return { ...el, align };
  });
}

export type HeaderLayoutItem =
  | { type: "single"; el: HeaderElement }
  | { type: "pair"; els: [HeaderElement, HeaderElement] };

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

export function layoutHeaderElementsForZone(
  elements: HeaderElement[],
  align: HeaderElementAlign
): HeaderLayoutItem[] {
  return layoutHeaderElements(
    sortHeaderElements(elements.filter((el) => el.enabled && el.align === align))
  );
}

export function canPairHeaderElements(
  elements: HeaderElement[],
  keyA: HeaderElementKey | null | undefined,
  keyB: HeaderElementKey | null | undefined
): boolean {
  if (!keyA || !keyB || keyA === keyB) return false;
  const a = elements.find((el) => el.key === keyA);
  const b = elements.find((el) => el.key === keyB);
  if (!a || !b || !a.enabled || !b.enabled) return false;
  if (a.rowGroup || b.rowGroup) return false;
  return true;
}

function clearRowGroup(
  elements: HeaderElement[],
  key: HeaderElementKey
): HeaderElement[] {
  const el = elements.find((item) => item.key === key);
  if (!el?.rowGroup) return elements;
  const groupId = el.rowGroup;
  return elements.map((item) =>
    item.rowGroup === groupId
      ? {
          ...item,
          rowGroup: null,
          moduleSize: item.moduleSize === "half" ? "inherit" : item.moduleSize,
        }
      : item
  );
}

export function pairHeaderElements(
  elements: HeaderElement[],
  sourceKey: HeaderElementKey,
  targetKey: HeaderElementKey
): HeaderElement[] {
  if (sourceKey === targetKey) return elements;
  if (!canPairHeaderElements(elements, sourceKey, targetKey)) return elements;

  const groupId = `row-${Date.now().toString(36)}`;
  let patched = clearRowGroup(elements, sourceKey);
  patched = clearRowGroup(patched, targetKey);
  patched = patched.map((el) =>
    el.key === sourceKey || el.key === targetKey
      ? { ...el, rowGroup: groupId, moduleSize: "half" as ClientAppModuleSize }
      : el
  );

  const ordered = sortHeaderElements(patched.filter((el) => el.enabled)).filter(
    (el) => el.key !== sourceKey
  );
  const targetIndex = ordered.findIndex((el) => el.key === targetKey);
  if (targetIndex < 0) return elements;

  const sourceEl = patched.find((el) => el.key === sourceKey);
  if (!sourceEl) return elements;
  ordered.splice(targetIndex + 1, 0, sourceEl);

  const orderMap = new Map(ordered.map((el, index) => [el.key, index]));
  patched = patched.map((el) => {
    const idx = orderMap.get(el.key);
    return idx != null ? { ...el, order: idx } : el;
  });

  return patched;
}

export function unpairHeaderElement(
  elements: HeaderElement[],
  key: HeaderElementKey
): HeaderElement[] {
  const el = elements.find((item) => item.key === key);
  if (!el) return elements;

  let patched = clearRowGroup(elements, key);

  if (el.moduleSize === "half") {
    for (const item of layoutHeaderElements(patched.filter((row) => row.enabled))) {
      if (item.type !== "pair" || !item.els.some((row) => row.key === key)) continue;
      const pairKeys = new Set(item.els.map((row) => row.key));
      patched = patched.map((row) =>
        pairKeys.has(row.key)
          ? {
              ...row,
              rowGroup: null,
              moduleSize: row.moduleSize === "half" ? "inherit" : row.moduleSize,
            }
          : row
      );
      break;
    }
  }

  return patched;
}

function flattenLayoutItemKeys(item: HeaderLayoutItem): HeaderElementKey[] {
  return item.type === "pair" ? [item.els[0].key, item.els[1].key] : [item.el.key];
}

function findLayoutItemForKey(
  items: HeaderLayoutItem[],
  key: HeaderElementKey
): { item: HeaderLayoutItem; index: number } | null {
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (item.type === "pair") {
      if (item.els.some((el) => el.key === key)) return { item, index };
    } else if (item.el.key === key) {
      return { item, index };
    }
  }
  return null;
}

export function moveHeaderElementInLayout(
  elements: HeaderElement[],
  sourceKey: HeaderElementKey,
  targetKey: HeaderElementKey,
  placement: "before" | "after"
): HeaderElement[] {
  if (sourceKey === targetKey) return elements;

  let patched = clearRowGroup(elements, sourceKey).map((el) =>
    el.key === sourceKey ? { ...el, rowGroup: null } : el
  );

  const enabled = sortHeaderElements(patched.filter((el) => el.enabled));
  const items = layoutHeaderElements(enabled);
  const target = findLayoutItemForKey(items, targetKey);
  if (!target) return elements;

  let keys: HeaderElementKey[] = [];
  for (const item of items) keys.push(...flattenLayoutItemKeys(item));
  keys = keys.filter((k) => k !== sourceKey);

  const targetKeys = flattenLayoutItemKeys(target.item);
  const anchorKey = placement === "before" ? targetKeys[0] : targetKeys[targetKeys.length - 1];
  let insertAt = keys.indexOf(anchorKey);
  if (insertAt < 0) return elements;
  if (placement === "after") insertAt += 1;
  keys.splice(insertAt, 0, sourceKey);

  const orderMap = new Map(keys.map((k, index) => [k, index]));
  patched = patched.map((el) => {
    const idx = orderMap.get(el.key);
    return idx != null ? { ...el, order: idx } : el;
  });

  return patched;
}

export function moveHeaderLayoutItem(
  elements: HeaderElement[],
  itemIndex: number,
  direction: "up" | "down"
): HeaderElement[] {
  const enabled = sortHeaderElements(elements.filter((el) => el.enabled));
  const items = layoutHeaderElements(enabled);
  const swapIndex = direction === "up" ? itemIndex - 1 : itemIndex + 1;
  if (swapIndex < 0 || swapIndex >= items.length) return elements;

  const nextItems = [...items];
  [nextItems[itemIndex], nextItems[swapIndex]] = [nextItems[swapIndex], nextItems[itemIndex]];

  const keys: HeaderElementKey[] = [];
  for (const item of nextItems) keys.push(...flattenLayoutItemKeys(item));

  const orderMap = new Map(keys.map((k, index) => [k, index]));
  const patched = elements.map((el) => {
    const idx = orderMap.get(el.key);
    return idx != null ? { ...el, order: idx } : el;
  });

  return patched;
}

export function patchHeaderElement(
  elements: HeaderElement[],
  key: HeaderElementKey,
  patch: Partial<HeaderElement>
): HeaderElement[] {
  return elements.map((el) => (el.key === key ? { ...el, ...patch } : el));
}

export function migrateLegacyHeader(
  raw: Record<string, unknown>,
  fallback: ClientAppHeader
): ClientAppHeader {
  if (Array.isArray(raw.elements)) {
    return fallback;
  }

  const title =
    raw.title != null ? String(raw.title).trim().slice(0, 60) : fallback.title;
  const useLogo = raw.useLogo === true;
  const showNotifications = raw.showNotifications !== false;
  const showSettings = raw.showSettings !== false;

  let elements = defaultHeaderElements().map((el) => {
    if (el.key === "logo") return { ...el, enabled: useLogo, order: useLogo ? 0 : 3 };
    if (el.key === "title") return { ...el, enabled: !useLogo, order: useLogo ? 1 : 0 };
    if (el.key === "notifications") return { ...el, enabled: showNotifications, order: 1 };
    if (el.key === "settings") return { ...el, enabled: showSettings, order: 2 };
    return el;
  });

  elements = sortHeaderElements(elements).map((el, index) => ({ ...el, order: index }));
  return {
    title,
    elements: normalizeHeaderAligns(elements),
  };
}
