import { initials } from "../lib/initials";

interface AvatarProps {
  name: string;
  hue?: number;
  size?: "sm" | "md" | "lg";
  photoUrl?: string | null;
}

export function Avatar({ name, hue = 260, size = "md", photoUrl }: AvatarProps) {
  const sizeClass = size === "sm" ? "sm" : size === "lg" ? "lg" : "";
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt=""
        className={`avatar ${sizeClass}`.trim()}
        style={{ objectFit: "cover" }}
        title={name}
      />
    );
  }
  return (
    <div
      className={`avatar ${sizeClass}`.trim()}
      style={{ background: `hsl(${hue}, 55%, 48%)` }}
      title={name}
    >
      {initials(name)}
    </div>
  );
}
