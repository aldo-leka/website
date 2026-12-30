"use client";

import type { ComponentProps } from "react";
import { CardEffect } from "./CardEffect";
import { hologram } from "./hologram";

/** The shader Aldo chose for the music card (30 December 2026). */
export default function Chosen(props: Omit<ComponentProps<typeof CardEffect>, "shader">) {
  return <CardEffect shader={hologram} {...props} />;
}
