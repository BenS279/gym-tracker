import { initials } from "../mock/data";

interface AvatarProps {
  name: string;
  hue?: number;
  size?: "sm" | "md" | "lg";
}

export function Avatar({ name, hue = 260, size = "md" }: AvatarProps) {
  const sizeClass = size === "sm" ? "sm" : size === "lg" ? "lg" : "";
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
