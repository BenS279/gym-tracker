type ModuleIconProps = {
  name: string;
  size?: number;
  className?: string;
};

/** Outline-style icons aligned with Ionicons used in the member app. */
export function ModuleIcon({ name, size = 24, className }: ModuleIconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    className,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "barbell-outline":
      return (
        <svg {...common}>
          <path
            d="M6 7v10M18 7v10M4 9h2M4 15h2M18 9h2M18 15h2M8 11h8v2H8z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "nutrition-outline":
      return (
        <svg {...common}>
          <path
            d="M12 3v18M8 7c0-2 1.5-4 4-4s4 2 4 4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "restaurant-outline":
      return (
        <svg {...common}>
          <path
            d="M4 11V4M8 11V4M4 7h4M16 11V4l4 3v13M16 11h4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "medkit-outline":
      return (
        <svg {...common}>
          <rect x="4" y="8" width="16" height="12" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M12 11v6M9 14h6M8 8V6a2 2 0 012-2h4a2 2 0 012 2v2" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
    case "calendar-outline":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 3v4M16 3v4M3 10h18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "flag-outline":
      return (
        <svg {...common}>
          <path d="M5 4v16M5 4h12l-2 4 2 4H5" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
        </svg>
      );
    case "heart-outline":
      return (
        <svg {...common}>
          <path
            d="M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "stats-chart-outline":
      return (
        <svg {...common}>
          <path d="M4 19V5M4 19h16M8 17V11M12 17V7M16 17v-4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "chatbubble-outline":
      return (
        <svg {...common}>
          <path
            d="M4 6a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2H9l-5 4v-4H6a2 2 0 01-2-2V6z"
            stroke="currentColor"
            strokeWidth="1.75"
          />
        </svg>
      );
    case "folder-outline":
      return (
        <svg {...common}>
          <path
            d="M3 7a2 2 0 012-2h5l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"
            stroke="currentColor"
            strokeWidth="1.75"
          />
        </svg>
      );
    case "body-outline":
      return (
        <svg {...common}>
          <circle cx="12" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M12 8v5M9 20l3-7 3 7M8 13h8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "scale-outline":
      return (
        <svg {...common}>
          <rect x="3" y="14" width="18" height="6" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M12 4v10M8 8l4-4 4 4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "trophy-outline":
      return (
        <svg {...common}>
          <path d="M6 6h12v3a6 6 0 01-12 0V6zM8 21h8M12 17v4" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M6 6H4a2 2 0 002 2M18 6h2a2 2 0 00-2 2" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
    case "checkbox-outline":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 12l3 3 5-6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "home-outline":
      return (
        <svg {...common}>
          <path
            d="M4 11V20a1 1 0 001 1h4v-6h6v6h4a1 1 0 001-1V11M12 4l8 7"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "person-outline":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "water-outline":
      return (
        <svg {...common}>
          <path
            d="M12 3c3 5 6 8 6 12a6 6 0 11-12 0c0-4 3-7 6-12z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="4" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
  }
}
