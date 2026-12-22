"use client";

import { motion } from "framer-motion";
import { HiX } from "react-icons/hi";
import { useDialog } from "@/lib/useDialog";

const TIPS = [
  {
    title: "Find something",
    body: "Type what you need in the search box, such as “tutoring”. Small typos are fine. Or press a category to see only those listings.",
  },
  {
    title: "Save it",
    body: "Press Save on any listing. Its building lights up in your skyline, and Saved shows all of them together. They are kept in this browser.",
  },
  {
    title: "Join in",
    body: "Each listing shows its place and meeting time when we have them. Press How to join for the next steps, or Website if the group has one.",
  },
  {
    title: "See the map",
    body: "Press the GPS screen to pull out the map. Choose a pin, or a name in the list beside it, to see the details.",
  },
  {
    title: "Leave a review",
    body: "Press Review to give a listing one to five stars and a comment. Your reviews are kept in this browser.",
  },
];

type Props = { open: boolean; onClose: () => void };

/** The "How to use the dashboard" dialog, opened from the information button in the header. */
export default function DashboardGuide({ open, onClose }: Props) {
  const ref = useDialog<HTMLDivElement>(open, onClose);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#0b1020]/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-guide-title"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-3xl bg-[#fffdf9] p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="dashboard-guide-title" className="text-2xl font-extrabold text-white sm:text-3xl" style={{ fontFamily: "Nunito, sans-serif" }}>
            How the dashboard works
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dashboard guide"
            className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-gray-300 transition-colors hover:bg-gray-900 hover:text-white"
          >
            <HiX aria-hidden="true" className="h-6 w-6" />
          </button>
        </div>

        <dl className="mt-5 space-y-4">
          {TIPS.map((tip) => (
            <div key={tip.title}>
              <dt className="font-bold text-white">{tip.title}</dt>
              <dd className="mt-0.5 leading-relaxed text-gray-300">{tip.body}</dd>
            </div>
          ))}
        </dl>

        <button type="button" onClick={onClose} className="btn-primary mt-7 min-h-[48px] w-full px-6 text-base">
          Got it
        </button>
      </motion.div>
    </div>
  );
}
