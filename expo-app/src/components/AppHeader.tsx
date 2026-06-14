import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { HeaderElement, HeaderElementKey } from "../lib/clientAppConfig";
import {
  headerElementsByZone,
  layoutHeaderElements,
  sortHeaderElements,
} from "../lib/headerLayout";
import { useClientAppBranding, useClientAppHeader } from "../theme/ClientAppContext";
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
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  compact?: boolean;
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

  return (
    <Pressable style={iconStyle} onPress={onPress} accessibilityLabel={label}>
      <Ionicons name={icon} size={compact ? 20 : 22} color={colors.text} />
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
  }
) {
  const { brandTitle, logoUrl, colors, compact = false } = opts;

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
          onPress={() => router.push("/notifications")}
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

function HeaderLayoutSlot({
  elements,
  brandTitle,
  logoUrl,
  zoneStyle,
}: {
  elements: HeaderElement[];
  brandTitle: string;
  logoUrl: string | null;
  zoneStyle: "start" | "center" | "end";
}) {
  const colors = useColors();
  const items = layoutHeaderElements(elements);
  const justifyContent =
    zoneStyle === "center" ? "center" : zoneStyle === "end" ? "flex-end" : "flex-start";

  return (
    <View style={[styles.zone, { justifyContent }]}>
      {items.map((item) => {
        if (item.type === "pair") {
          return (
            <View key={`pair-${item.els.map((el) => el.key).join("-")}`} style={styles.pairRow}>
              {item.els.map((el) => (
                <View key={el.key} style={styles.pairCell}>
                  {renderHeaderElementContent(el.key, {
                    brandTitle,
                    logoUrl,
                    colors,
                    compact: true,
                  })}
                </View>
              ))}
            </View>
          );
        }

        return (
          <View key={item.el.key} style={styles.slot}>
            {renderHeaderElementContent(item.el.key, {
              brandTitle,
              logoUrl,
              colors,
              compact: item.el.moduleSize === "half",
            })}
          </View>
        );
      })}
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
    const elements = sortHeaderElements(header.elements.filter((el) => el.enabled));
    const startZone = headerElementsByZone(elements, "start");
    const centerZone = headerElementsByZone(elements, "center");
    const endZone = headerElementsByZone(elements, "end");

    return (
      <View style={styles.wrap}>
        <View style={styles.dashboardBar}>
          <HeaderLayoutSlot
            elements={startZone}
            brandTitle={brandTitle}
            logoUrl={branding.logoDataUrl}
            zoneStyle="start"
          />
          <HeaderLayoutSlot
            elements={centerZone}
            brandTitle={brandTitle}
            logoUrl={branding.logoDataUrl}
            zoneStyle="center"
          />
          <HeaderLayoutSlot
            elements={endZone}
            brandTitle={brandTitle}
            logoUrl={branding.logoDataUrl}
            zoneStyle="end"
          />
        </View>
      </View>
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
              onPress={() => router.push("/notifications")}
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
    gap: 8,
  },
  zone: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  slot: {
    maxWidth: "100%",
  },
  pairRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pairCell: {
    minWidth: 0,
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
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 2,
  },
  iconBtnCompact: {
    width: 38,
    height: 38,
  },
});
