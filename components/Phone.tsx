import Image from "next/image";

const screens = {
  countMyShift: {
    src: "/apps/count-my-shift/home.webp",
    alt: "Count My Shift weekly overview showing sample earnings, five shifts and 30 paid hours.",
  },
  steadyRounds: {
    src: "/apps/steady-rounds/work.webp",
    alt: "Steady Rounds workout timer showing round three of six, 2 minutes 15 seconds remaining, and pause and end controls.",
  },
  armrest: {
    src: "/apps/armrest/remote.webp",
    alt: "Armrest remote for a connected LG TV with a big OK button, arrows, volume and channel controls.",
    // This screenshot has a status bar, so the island sits in its middle like on a real iPhone.
    island: "phone-island centered",
  },
};

export function Phone({
  compact = false,
  app = "countMyShift",
}: {
  compact?: boolean;
  app?: keyof typeof screens;
}) {
  const screen: { src: string; alt: string; island?: string } = screens[app];
  return (
    <div className={`phone ${compact ? "phone-compact" : ""}`}>
      <Image
        src={screen.src}
        alt={compact ? "" : screen.alt}
        width={471}
        height={1024}
        sizes={
          compact
            ? "(max-width: 760px) 52vw, 230px"
            : "(max-width: 760px) 72vw, 300px"
        }
        priority={!compact}
      />
      <span className={screen.island ?? "phone-island"} aria-hidden="true" />
    </div>
  );
}
