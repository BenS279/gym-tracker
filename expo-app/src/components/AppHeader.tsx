import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { HeaderElement, HeaderElementKey } from "../lib/clientAppConfig";
import {
  dashboardHeaderHasVisibleContent,
  layoutHeaderElements,
  sortHeaderElements,
  type HeaderLayoutItem,
} from "../lib/headerLayout";
import { useClientAppBranding, useClientAppHeader } from "../theme/ClientAppContext";
import { useNotifications } from "../theme/NotificationContext";
import { useColors } from "../theme/ThemeContext";
import { panelGradient } from "../theme/legacyStyles";

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  showSettings?: boolean;
  showNotifications?: boolean;
  back?: boolean;
  dashboard?: boolean;
}

function HeaderIconButton({
  icon,
  label,
  onPress,
  compact = false,
  badgeCount = 0,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  compact?: boolean;
  badgeCount?: number;
}) {
  const colors = useColors();
  const iconStyle = [
    styles.iconBtn,
    compact ? styles.iconBtnCompact : null,
    panelGradient(colors.panel, colors.panel2),
    {
      borderColor: colors.border,
      borderRadius: compact ? 12 : 14,
      shadowColor: colors.shadow,
    },
  ];
  const showBadge = badgeCount > 0;

  return (
    <Pressable style={iconStyle} onPress={onPress} accessibilityLabel={label}>
      <Ionicons name={icon} size={compact ? 20 : 22} color={colors.text} />
      {showBadge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badgeCount > 99 ? "99+" : String(badgeCount)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function renderHeaderElementContent(
  key: HeaderElementKey,
  opts: {
    brandTitle: string;
    logoUrl: string | null;
    colors: ReturnType<typeof useColors>;
    compact?: boolean;
    unreadCount?: number;
    onOpenNotifications?: () => void;
  }
) {
  const { brandTitle, logoUrl, colors, compact = false, unreadCount = 0, onOpenNotifications } = opts;

  switch (key) {
    case "logo":
      if (!logoUrl) return null;
      return (
        <Image
          source={{ uri: logoUrl }}
          style={compact ? styles.logoCompact : styles.logo}
          accessibilityLabel={brandTitle}
        />
      );
    case "title":
      return (
        <Text
          style={[styles.title, compact ? styles.titleCompact : null, { color: colors.text }]}
          numberOfLines={2}
        >
          {brandTitle}
        </Text>
      );
    case "notifications":
      return (
        <HeaderIconButton
          icon="notifications-outline"
          label="Notifications"
          compact={compact}
          badgeCount={unreadCount}
          onPress={() => (onOpenNotifications ? void onOpenNotifications() : router.push("/notifications"))}
        />
      );
    case "settings":
      return (
        <HeaderIconButton
          icon="settings-outline"
          label="Settings"
          compact={compact}
          onPress={() => router.push("/settings")}
        />
      );
    default:
      return null;
  }
}

function renderLayoutItem(
  item: HeaderLayoutItem,
  opts: {
    brandTitle: string;
    logoUrl: string | null;
    colors: ReturnType<typeof useColors>;
    unreadCount?: number;
    onOpenNotifications?: () => void;
  }
) {
  if (item.type === "pair") {
    return (
      <View key={`pair-${item.els.map((el) => el.key).join("-")}`} style={styles.pairRow}>
        {item.els.map((el) => (
          <View key={el.key} style={styles.headerItem}>
            {renderHeaderElementContent(el.key, { ...opts, compact: true })}
          </View>
        ))}
      </View>
    );
  }

  return (
    <View key={item.el.key} style={styles.headerItem}>
      {renderHeaderElementContent(item.el.key, opts)}
    </View>
  );
}

function DashboardHeaderBar({
  elements,
  brandTitle,
  logoUrl,
}: {
  elements: HeaderElement[];
  brandTitle: string;
  logoUrl: string | null;
}) {
  const colors = useColors();
  const { unreadCount, openNotifications } = useNotifications();
  const renderOpts = {
    brandTitle,
    logoUrl,
    colors,
    unreadCount,
    onOpenNotifications: openNotifications,
  };

  if (!dashboardHeaderHasVisibleContent(elements, { brandTitle, logoUrl })) {
    return null;
  }

  const enabled = sortHeaderElements(elements.filter((el) => el.enabled));
  const startZone = layoutHeaderElements(enabled.filter((el) => el.align === "start"));
  const centerZone = layoutHeaderElements(enabled.filter((el) => el.align === "center"));
  const endZone = layoutHeaderElements(enabled.filter((el) => el.align === "end"));

  return (
    <View style={styles.wrap}>
      <View style={styles.dashboardBar}>
        <View style={styles.headerZoneStart}>
          {startZone.map((item) => renderLayoutItem(item, renderOpts))}
        </View>
        <View style={styles.headerZoneCenter}>
          {centerZone.map((item) => renderLayoutItem(item, renderOpts))}
        </View>
        <View style={styles.headerZoneEnd}>
          {endZone.map((item) => renderLayoutItem(item, renderOpts))}
        </View>
      </View>
    </View>
  );
}

export function AppHeader({
  title,
  subtitle,
  showSettings,
  showNotifications,
  back = false,
  dashboard = false,
}: AppHeaderProps) {
  const colors = useColors();
  const branding = useClientAppBranding();
  const header = useClientAppHeader();
  const { unreadCount, openNotifications } = useNotifications();
  const brandTitle = header.title.trim() || branding.appName;
  const displayTitle = title ?? brandTitle;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  };

  if (dashboard) {
    return (
      <DashboardHeaderBar
        elements={header.elements}
        brandTitle={brandTitle}
        logoUrl={branding.logoDataUrl}
      />
    );
  }

  const showNotificationsButton =
    showNotifications ??
    header.elements.some((el) => el.key === "notifications" && el.enabled);
  const showSettingsButton =
    showSettings ?? header.elements.some((el) => el.key === "settings" && el.enabled);

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <View style={styles.titles}>
          {back ? (
            <Pressable
              onPress={handleBack}
              style={styles.backBtn}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </Pressable>
          ) : null}
          <View style={styles.titleBlock}>
            <Text style={[styles.title, { color: colors.text }]}>{displayTitle}</Text>
            {subtitle ? (
              <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text>
            ) : null}
          </View>
        </View>
        <View style={styles.nav}>
          {showNotificationsButton ? (
            <HeaderIconButton
              icon="notifications-outline"
              label="Notifications"
              badgeCount={unreadCount}
              onPress={() => void openNotifications()}
            />
          ) : null}
          {showSettingsButton ? (
            <HeaderIconButton
              icon="settings-outline"
              label="Settings"
              onPress={() => router.push("/settings")}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  dashboardBar: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    width: "100%",
  },
  headerZoneStart: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  headerZoneCenter: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minWidth: 0,
    paddingHorizontal: 4,
  },
  headerZoneEnd: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    flexShrink: 0,
  },
  headerItem: {
    flexShrink: 0,
  },
  pairRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  top: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  titles: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 4,
  },
  backBtn: {
    marginTop: 2,
    marginRight: 4,
  },
  titleBlock: {
    flex: 1,
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 0,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  logoCompact: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  titleCompact: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.1,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 8,
    lineHeight: 20,
  },
  nav: {
    flexDirection: "row",
    gap: 8,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 2,
  },
  iconBtnCompact: {
    width: 38,
    height: 38,
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: "#ef4444",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#ffffff",
  },
  badgeText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 12,
  },
});
