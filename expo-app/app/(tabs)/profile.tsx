import React, { useCallback, useEffect, useRef, useState } from "react";

import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { router, useFocusEffect } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { AppHeader } from "../../src/components/AppHeader";

import { Card } from "../../src/components/Card";

import { MutedText } from "../../src/components/MutedText";

import { NavButton } from "../../src/components/NavButton";

import { ProfilePlaceholderRow } from "../../src/components/profile/ProfilePlaceholderRow";

import { ProfileStatTile } from "../../src/components/profile/ProfileStatTile";

import { Screen } from "../../src/components/Screen";

import { SectionTitle } from "../../src/components/SectionTitle";

import {

  buildProfileStats,

  type ProfileStats,

} from "../../src/lib/profileStats";

import { onAuthSessionChanged } from "../../src/lib/authEvents";

import { streakCardBackground } from "../../src/theme/legacyStyles";

import { useAuth } from "../../src/theme/AuthContext";

import { useTheme } from "../../src/theme/ThemeContext";



export default function ProfileScreen() {

  const { colors, settings } = useTheme();

  const { user, logout, refreshUser } = useAuth();

  const [stats, setStats] = useState<ProfileStats | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState(false);

  const hasLoadedRef = useRef(false);



  const loadProfile = useCallback(async (silent = false) => {

    if (!user) {

      setStats(null);

      setLoading(false);

      return;

    }

    if (!silent) setLoading(true);

    setError(false);

    try {

      const next = await buildProfileStats();

      setStats(next);

      hasLoadedRef.current = true;

    } catch {

      setError(true);

      setStats(null);

    } finally {

      setLoading(false);

    }

  }, [user?.id]);



  useFocusEffect(

    useCallback(() => {

      void refreshUser();

      loadProfile(hasLoadedRef.current);

    }, [loadProfile, refreshUser])

  );



  useEffect(() => {

    hasLoadedRef.current = false;

    return onAuthSessionChanged(() => {

      hasLoadedRef.current = false;

      loadProfile();

    });

  }, [loadProfile]);



  const handleLogout = async () => {

    await logout();

  };



  const accountCard = (

    <Card>

      <SectionTitle>Account</SectionTitle>

      <MutedText style={styles.cardIntro}>

        Signed in as {user?.username ?? "unknown"}.

      </MutedText>

      {user?.coaching?.isCoached ? (
        <MutedText style={styles.cardIntro}>
          Coached by {user.coaching.coachDisplayName?.trim() || "your coach"}
          {user.coaching.coachManagesPlans ? " · plans managed by coach" : ""}.
        </MutedText>
      ) : null}

      {user?.coaching?.accessBlocked ? (
        <MutedText error style={styles.cardIntro}>
          {user.coaching.accessBlockedReason ??
            `${user.coaching.coachDisplayName?.trim() || "Your coach"}'s coaching account is inactive. Please contact ${user.coaching.coachDisplayName?.trim() || "your coach"} — their portal subscription needs to be renewed before you can use the app again.`}
        </MutedText>
      ) : null}

      <ProfilePlaceholderRow
        icon="people-outline"
        title="Coaching"
        description={
          user?.coaching?.isCoached
            ? `Linked to ${user.coaching.coachDisplayName?.trim() || "your coach"}.`
            : "Connect to your coach with a code."
        }
        href="/profile/coaching"
      />

      <ProfilePlaceholderRow
        icon="person-circle-outline"
        title="Personal details"
        description="Name, photo, height, and bio."
        href="/profile/personal-details"
      />

      <ProfilePlaceholderRow
        icon="mail-outline"
        title="Email & password"
        description="Sign in, reset password, and account security."
        href="/profile/account-security"
      />

      <ProfilePlaceholderRow
        icon="notifications-outline"
        title="Notifications"
        description="Reminders for check-ins, workouts, and coach messages."
        href="/notifications"
      />

      <ProfilePlaceholderRow

        icon="options-outline"

        title="Units"

        description="Lifted weight and bodyweight units."

        href="/profile/units"

      />

      <Pressable

        onPress={handleLogout}

        style={({ pressed }) => [

          styles.signOutRow,

          {

            borderColor: colors.border,

            backgroundColor: colors.pillBg,

            opacity: pressed ? 0.85 : 1,

          },

        ]}

      >

        <View style={[styles.signOutIcon, { backgroundColor: `${colors.accent}18` }]}>

          <Ionicons name="log-out-outline" size={18} color={colors.accent} />

        </View>

        <View style={styles.signOutCopy}>

          <Text style={[styles.signOutTitle, { color: colors.text }]}>Sign out</Text>

          <MutedText>Switch account or return to the login screen.</MutedText>

        </View>

        <Ionicons name="chevron-forward" size={18} color={colors.muted} />

      </Pressable>

    </Card>

  );



  return (

    <Screen centered>

      <AppHeader

        title="Profile"

        subtitle="Your account and training summary."

      />



      {loading && !stats ? (

        <Card>

          <ActivityIndicator color={colors.accent} />

          <MutedText style={{ marginTop: 10, textAlign: "center" }}>

            Loading your profile…

          </MutedText>

        </Card>

      ) : error ? (

        <Card>

          <MutedText error>

            Could not load profile data. Make sure the API server is running, then try again.

          </MutedText>

          <NavButton title="Retry" onPress={() => loadProfile()} style={{ marginTop: 12 }} />

        </Card>

      ) : stats ? (

        <>

          <View

            style={[

              styles.hero,

              streakCardBackground({

                accent: colors.streakAccent,

                gradientStart: colors.gradientStart,

                mode: settings.mode,

              }),

              { shadowColor: colors.shadow },

            ]}

          >

            <View style={styles.heroTop}>

              {user?.avatarDataUrl ? (
                <Image source={{ uri: user.avatarDataUrl }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: `${colors.accent}22` }]}>
                  <Ionicons name="person" size={34} color={colors.accent} />
                </View>
              )}

              <View style={styles.heroCopy}>

                <Text style={[styles.displayName, { color: colors.text }]}>

                  {user?.displayName ?? stats.displayName}

                </Text>

                <MutedText>

                  {stats.memberSince

                    ? `Tracking since ${stats.memberSince}`

                    : "Start logging to build your profile"}

                </MutedText>

              </View>

            </View>

            {stats.activeProgramName ? (

              <View style={[styles.programPill, { backgroundColor: colors.pillBg, borderColor: colors.border }]}>

                <Ionicons name="barbell-outline" size={16} color={colors.accent} />

                <Text style={[styles.programText, { color: colors.text }]}>

                  Active program: {stats.activeProgramName}

                </Text>

              </View>

            ) : (

              <MutedText style={styles.programHint}>

                No active workout program — set one in Workout Programs.

              </MutedText>

            )}

            {user?.coaching?.isCoached ? (
              <View style={[styles.coachPill, { backgroundColor: colors.pillBg, borderColor: colors.border }]}>
                <Ionicons name="school-outline" size={16} color={colors.accent} />
                <View style={styles.coachCopy}>
                  <Text style={[styles.coachTitle, { color: colors.text }]}>
                    Coach: {user.coaching.coachDisplayName?.trim() || "Assigned"}
                  </Text>
                  {user.coaching.coachManagesPlans ? (
                    <MutedText style={styles.coachSub}>
                      Your coach manages your workout and nutrition plans.
                    </MutedText>
                  ) : (
                    <MutedText style={styles.coachSub}>
                      You can edit your own plans in the app.
                    </MutedText>
                  )}
                </View>
              </View>
            ) : null}

          </View>



          <View style={styles.statGrid}>

            <ProfileStatTile label="Day streak" value={String(stats.streak)} icon="flame-outline" />

            <ProfileStatTile

              label="Workouts done"

              value={String(stats.workoutsCompleted)}

              icon="barbell-outline"

            />

            <ProfileStatTile

              label="Total check-ins"

              value={String(stats.totalCheckIns)}

              icon="checkbox-outline"

            />

            <ProfileStatTile

              label="Weekly average steps"

              value={stats.avgSteps}

              icon="footsteps-outline"

            />

          </View>



          {!stats.checkedInToday ? (

            <Pressable

              onPress={() => router.push("/check-in")}

              style={[styles.checkInBanner, { backgroundColor: colors.buttonBg }]}

            >

              <Ionicons name="checkbox-outline" size={20} color={colors.buttonText} />

              <Text style={[styles.checkInText, { color: colors.buttonText }]}>

                Check in today to keep your streak going

              </Text>

              <Ionicons name="chevron-forward" size={18} color={colors.buttonText} />

            </Pressable>

          ) : null}

        </>

      ) : null}



      {accountCard}

    </Screen>

  );

}



const styles = StyleSheet.create({

  hero: {

    borderRadius: 20,

    borderWidth: 1,

    padding: 18,

    shadowOffset: { width: 0, height: 8 },

    shadowOpacity: 0.18,

    shadowRadius: 24,

    elevation: 3,

    gap: 14,

  },

  heroTop: {

    flexDirection: "row",

    gap: 14,

    alignItems: "center",

  },

  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },

  heroCopy: {

    flex: 1,

    gap: 6,

  },

  displayName: {

    fontSize: 22,

    fontWeight: "800",

    letterSpacing: -0.3,

  },

  signOutRow: {

    flexDirection: "row",

    alignItems: "center",

    gap: 12,

    marginTop: 8,

    borderWidth: 1,

    borderRadius: 14,

    paddingHorizontal: 14,

    paddingVertical: 12,

  },

  signOutIcon: {

    width: 40,

    height: 40,

    borderRadius: 12,

    alignItems: "center",

    justifyContent: "center",

  },

  signOutCopy: {

    flex: 1,

    gap: 2,

  },

  signOutTitle: {

    fontSize: 15,

    fontWeight: "700",

  },

  programPill: {

    flexDirection: "row",

    alignItems: "center",

    gap: 8,

    borderWidth: 1,

    borderRadius: 12,

    paddingHorizontal: 12,

    paddingVertical: 10,

  },

  programText: {

    flex: 1,

    fontSize: 13,

    fontWeight: "600",

  },

  programHint: {

    fontSize: 13,

  },

  coachPill: {

    flexDirection: "row",

    alignItems: "flex-start",

    gap: 8,

    borderWidth: 1,

    borderRadius: 12,

    paddingHorizontal: 12,

    paddingVertical: 10,

  },

  coachCopy: {

    flex: 1,

    gap: 4,

  },

  coachTitle: {

    fontSize: 13,

    fontWeight: "600",

  },

  coachSub: {

    fontSize: 12,

    lineHeight: 17,

  },

  statGrid: {

    flexDirection: "row",

    flexWrap: "wrap",

    gap: 10,

  },

  cardIntro: {

    marginBottom: 4,

  },

  checkInBanner: {

    flexDirection: "row",

    alignItems: "center",

    gap: 10,

    borderRadius: 14,

    paddingHorizontal: 16,

    paddingVertical: 14,

  },

  checkInText: {

    flex: 1,

    fontSize: 14,

    fontWeight: "700",

  },

});


