"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { HiBookmark, HiLocationMarker } from "react-icons/hi";

type Props = {
  /** "search" when nothing matches, "saved" when nothing has been saved yet. */
  kind: "search" | "saved";
  title: string;
  body: string;
  /** A button that gets the visitor moving again. */
  action?: ReactNode;
  reduceMotion: boolean;
};

/**
 * Shown when there are no cards to show: what happened, and one way forward. The map pin
 * shakes once ("no route found"); Reduce motion keeps it still.
 */
export default function EmptyState({ kind, title, body, action, reduceMotion }: Props) {
  const Icon = kind === "saved" ? HiBookmark : HiLocationMarker;
  return (
    <div className="rounded-3xl bg-[#fffdf9] px-6 py-12 text-center shadow-[0_18px_40px_-26px_rgba(30,33,64,0.5)]">
      <motion.div
        className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-gray-900"
        animate={reduceMotion || kind === "saved" ? undefined : { rotate: [0, -8, 8, -6, 6, 0] }}
        transition={{ duration: 0.6, delay: 0.15 }}
      >
        <Icon aria-hidden="true" className="h-8 w-8 text-gray-400" />
      </motion.div>
      <p className="text-lg font-bold text-white">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-gray-300">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
