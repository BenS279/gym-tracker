import React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Link, useRouter } from "expo-router";
import type { LegalSection } from "../../../../shared/legal/content";
import { LEGAL } from "../../../../shared/legal/content";
import { useColors } from "../../theme/ThemeContext";
import { MutedText } from "../MutedText";
import { radialPageBackground } from "../../theme/legacyStyles";

interface LegalDocumentScreenProps {
  title: string;
  sections: LegalSection[];
}

export function LegalDocumentScreen({ title, sections }: LegalDocumentScreenProps) {
  const colors = useColors();
  const router = useRouter();

  return (
    <View style={[styles.screen, radialPageBackground(colors.bg, colors.gradientStart)]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.meta}>
          <Pressable onPress={() => router.back()} accessibilityRole="button">
            <Text style={[styles.back, { color: colors.accent }]}>← Back</Text>
          </Pressable>
          <MutedText style={styles.updated}>Last updated: {LEGAL.lastUpdated}</MutedText>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>

        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
            {section.paragraphs.map((paragraph) => (
              <Text key={paragraph.slice(0, 48)} style={[styles.paragraph, { color: colors.text }]}>
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export function LegalFooterLinks() {
  const colors = useColors();

  return (
    <View style={styles.footer}>
      <Link href="/legal/privacy" asChild>
        <Pressable accessibilityRole="link">
          <Text style={[styles.footerLink, { color: colors.accent }]}>Privacy</Text>
        </Pressable>
      </Link>
      <MutedText> · </MutedText>
      <Link href="/legal/terms" asChild>
        <Pressable accessibilityRole="link">
          <Text style={[styles.footerLink, { color: colors.accent }]}>Terms</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  meta: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  back: { fontSize: 15, fontWeight: "600" },
  updated: { fontSize: 13 },
  title: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.4,
    marginBottom: 16,
  },
  section: { marginBottom: 20 },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 8,
  },
  paragraph: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 10,
    opacity: 0.92,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: "600",
  },
});
