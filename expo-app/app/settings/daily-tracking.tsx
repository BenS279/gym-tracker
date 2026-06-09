import { Redirect } from "expo-router";

/** Daily tracking settings removed from the client settings hub. */
export default function SettingsDailyTrackingScreen() {
  return <Redirect href="/settings" />;
}
