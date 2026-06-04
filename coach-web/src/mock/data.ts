export type ClientStatus = "active" | "paused" | "archived";

export interface CoachClient {
  id: string;
  name: string;
  email: string;
  avatarHue: number;
  status: ClientStatus;
  lastCheckIn: string;
  adherence: number;
  coachCode?: string;
}

export interface AttentionClient {
  id: string;
  name: string;
  avatarHue: number;
  issue: string;
  issueVariant: "danger" | "warning" | "muted";
  lastCheckIn: string;
  metricLabel: string;
  metricValue: string;
  metricPercent?: number;
  detail: string;
}

export interface ScheduleItem {
  id: string;
  time: string;
  title: string;
  subtitle: string;
  type: "call" | "video" | "checkin" | "review";
  action: string;
}

export interface PendingCheckIn {
  id: string;
  name: string;
  avatarHue: number;
  submittedAgo: string;
  type: "daily" | "weekly";
}

export interface ActivityItem {
  id: string;
  icon: "checkin" | "workout" | "photo" | "payment" | "message";
  text: string;
  time: string;
  meta?: string;
}

export interface Conversation {
  id: string;
  clientId: string;
  clientName: string;
  avatarHue: number;
  preview: string;
  time: string;
  unread: boolean;
}

export interface FormTemplate {
  id: string;
  name: string;
  type: "daily" | "weekly";
  fields: number;
  clientsAssigned: number;
  updatedAt: string;
}

export const COACH_USER = {
  id: "coach-1",
  displayName: "James Carter",
  role: "coach" as const,
  username: "james",
};

export const DASHBOARD_STATS = [
  {
    label: "Active Clients",
    value: "42",
    delta: "+4 this month",
    deltaPositive: true,
    link: { to: "/clients", text: "" },
  },
  {
    label: "Check-ins Awaiting Review",
    value: "8",
    delta: "",
    link: { to: "/check-ins", text: "View check-ins →" },
  },
  {
    label: "Clients Off Track",
    value: "5",
    delta: "Needs your attention",
    deltaWarning: true,
    link: { to: "/clients?filter=attention", text: "" },
  },
  {
    label: "Revenue This Month",
    value: "$8,640",
    delta: "+12% vs last month",
    deltaPositive: true,
    placeholder: true,
  },
  {
    label: "Client Retention",
    value: "91%",
    delta: "+5% vs last month",
    deltaPositive: true,
    placeholder: true,
  },
];

export const ATTENTION_CLIENTS: AttentionClient[] = [
  {
    id: "c1",
    name: "Sophie Bennett",
    avatarHue: 280,
    issue: "Check-in overdue",
    issueVariant: "danger",
    lastCheckIn: "2 days ago",
    metricLabel: "Program Adherence",
    metricValue: "60%",
    metricPercent: 60,
    detail: "Missed 2 workouts",
  },
  {
    id: "c2",
    name: "Marcus Reid",
    avatarHue: 200,
    issue: "Weight stall",
    issueVariant: "warning",
    lastCheckIn: "Yesterday",
    metricLabel: "Weight Change",
    metricValue: "+0.1 kg",
    detail: "No change in 3 weeks",
  },
  {
    id: "c3",
    name: "Elena Vasquez",
    avatarHue: 340,
    issue: "Low adherence",
    issueVariant: "warning",
    lastCheckIn: "Today",
    metricLabel: "Daily Steps vs Goal",
    metricValue: "4,200 / 10k",
    metricPercent: 42,
    detail: "Below target 5 days",
  },
  {
    id: "c4",
    name: "Jack Wilson",
    avatarHue: 45,
    issue: "Weekly check-in due",
    issueVariant: "muted",
    lastCheckIn: "3 days ago",
    metricLabel: "Nutrition Adherence",
    metricValue: "52%",
    metricPercent: 52,
    detail: "Weekly form not submitted",
  },
];

export const SCHEDULE_TODAY: ScheduleItem[] = [
  {
    id: "s1",
    time: "9:00 AM",
    title: "Call with Liam Thompson",
    subtitle: "Monthly check-in",
    type: "call",
    action: "Join",
  },
  {
    id: "s2",
    time: "11:30 AM",
    title: "Review Sophie Bennett",
    subtitle: "Daily check-in + photos",
    type: "checkin",
    action: "Review",
  },
  {
    id: "s3",
    time: "2:00 PM",
    title: "Program update — Marcus Reid",
    subtitle: "Push phase week 4",
    type: "review",
    action: "Open",
  },
  {
    id: "s4",
    time: "4:30 PM",
    title: "Video check-in — Elena Vasquez",
    subtitle: "Weekly form follow-up",
    type: "video",
    action: "Start",
  },
];

export const PENDING_CHECKINS: PendingCheckIn[] = [
  { id: "p1", name: "Sophie Bennett", avatarHue: 280, submittedAgo: "1h ago", type: "daily" },
  { id: "p2", name: "Liam Thompson", avatarHue: 160, submittedAgo: "2h ago", type: "weekly" },
  { id: "p3", name: "Jack Wilson", avatarHue: 45, submittedAgo: "3h ago", type: "daily" },
  { id: "p4", name: "Aria Chen", avatarHue: 310, submittedAgo: "5h ago", type: "weekly" },
  { id: "p5", name: "Noah Patel", avatarHue: 120, submittedAgo: "Yesterday", type: "daily" },
];

export const PROGRESS_METRICS = [
  { label: "Avg. Weight Change", value: "-1.8 kg", trend: [2, 1.5, 1, 0.5, 0, -0.5, -1, -1.8] },
  { label: "Avg. Body Fat Change", value: "-1.3%", trend: [0.2, 0, -0.2, -0.5, -0.8, -1, -1.2, -1.3] },
  { label: "Avg. Workouts / Week", value: "4.2", trend: [3, 3.5, 3.8, 4, 4.1, 4.2, 4.2, 4.2] },
  { label: "Avg. Nutrition Adherence", value: "78%", trend: [65, 68, 70, 72, 74, 76, 77, 78] },
];

export const RECENT_ACTIVITY: ActivityItem[] = [
  {
    id: "a1",
    icon: "workout",
    text: "Liam Thompson logged a workout",
    time: "12 min ago",
  },
  {
    id: "a2",
    icon: "checkin",
    text: "Sophie Bennett submitted a daily check-in",
    time: "1h ago",
  },
  {
    id: "a3",
    icon: "photo",
    text: "Elena Vasquez uploaded progress photos",
    time: "2h ago",
    meta: "Weekly check-in",
  },
  {
    id: "a4",
    icon: "payment",
    text: "New payment received from Jack Wilson",
    time: "Yesterday",
    meta: "$150.00",
  },
  {
    id: "a5",
    icon: "message",
    text: "Marcus Reid sent you a message",
    time: "Yesterday",
  },
];

export const CLIENTS: CoachClient[] = [
  {
    id: "c1",
    name: "Sophie Bennett",
    email: "sophie@example.com",
    avatarHue: 280,
    status: "active",
    lastCheckIn: "2 days ago",
    adherence: 60,
  },
  {
    id: "c2",
    name: "Marcus Reid",
    email: "marcus@example.com",
    avatarHue: 200,
    status: "active",
    lastCheckIn: "Yesterday",
    adherence: 72,
  },
  {
    id: "c3",
    name: "Elena Vasquez",
    email: "elena@example.com",
    avatarHue: 340,
    status: "active",
    lastCheckIn: "Today",
    adherence: 55,
  },
  {
    id: "c4",
    name: "Jack Wilson",
    email: "jack@example.com",
    avatarHue: 45,
    status: "active",
    lastCheckIn: "3 days ago",
    adherence: 52,
    coachCode: "JACK-7F2A",
  },
  {
    id: "c5",
    name: "Liam Thompson",
    email: "liam@example.com",
    avatarHue: 160,
    status: "active",
    lastCheckIn: "Today",
    adherence: 88,
  },
  {
    id: "c6",
    name: "Aria Chen",
    email: "aria@example.com",
    avatarHue: 310,
    status: "paused",
    lastCheckIn: "1 week ago",
    adherence: 40,
  },
];

export const CONVERSATIONS: Conversation[] = [
  {
    id: "m1",
    clientId: "c1",
    clientName: "Sophie Bennett",
    avatarHue: 280,
    preview: "Can we adjust my leg day volume this week?",
    time: "10:42 AM",
    unread: true,
  },
  {
    id: "m2",
    clientId: "c2",
    clientName: "Marcus Reid",
    avatarHue: 200,
    preview: "Thanks — macros look good for the push phase.",
    time: "Yesterday",
    unread: true,
  },
  {
    id: "m3",
    clientId: "c5",
    clientName: "Liam Thompson",
    avatarHue: 160,
    preview: "Uploaded weekly photos in the check-in form.",
    time: "Yesterday",
    unread: true,
  },
  {
    id: "m4",
    clientId: "c4",
    clientName: "Jack Wilson",
    avatarHue: 45,
    preview: "Payment sent for March coaching.",
    time: "Mon",
    unread: false,
  },
];

export const FORM_TEMPLATES: FormTemplate[] = [
  {
    id: "f1",
    name: "Standard Daily Check-in",
    type: "daily",
    fields: 7,
    clientsAssigned: 38,
    updatedAt: "2 days ago",
  },
  {
    id: "f2",
    name: "Weekly Progress + Photos",
    type: "weekly",
    fields: 12,
    clientsAssigned: 42,
    updatedAt: "1 week ago",
  },
  {
    id: "f3",
    name: "Cut Phase Weekly",
    type: "weekly",
    fields: 15,
    clientsAssigned: 8,
    updatedAt: "3 days ago",
  },
];

export function clientById(id: string): CoachClient | undefined {
  return CLIENTS.find((c) => c.id === id);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
