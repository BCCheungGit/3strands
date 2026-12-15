"use client";
import { motion } from "motion/react";
import { useActionState } from "react";
import { subscribe, type SubscribeState } from "../actions/subscribe";

const initialState: SubscribeState = { status: "idle", message: "" };

const sectionVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
} as const;

const underlineVariants = {
  hidden: { scaleX: 0 },
  visible: {
    scaleX: 1,
    transition: { duration: 0.8, delay: 0.3, ease: "easeInOut" },
  },
} as const;

type UnderlinedInputProps = {
  id: string;
  label: string;
  type: "text" | "email";
  maxLength: number;
  autoComplete: string;
  placeholder: string;
};

function UnderlinedInput({ id, label, ...inputProps }: UnderlinedInputProps) {
  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        name={id}
        required
        {...inputProps}
        className="peer w-full bg-transparent py-3 text-xl outline-none placeholder:text-black/40 sm:text-2xl"
      />
      <motion.span
        aria-hidden="true"
        variants={underlineVariants}
        className="absolute inset-x-0 bottom-0 h-px origin-left bg-black transition-[height,background-color] peer-focus:h-0.5 peer-focus:bg-brand-blue"
      />
    </div>
  );
}

export function EmailSignup() {
  const [state, formAction, pending] = useActionState(subscribe, initialState);

  return (
    <section
      aria-labelledby="email-signup-heading"
      className="fustat flex justify-center px-6 pb-24"
    >
      <motion.div
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: false, margin: "-100px" }}
        className="w-full max-w-5xl"
      >
        <div className="w-fit max-w-full">
          <h2
            id="email-signup-heading"
            className="font-serif text-3xl font-bold sm:text-4xl md:text-5xl"
          >
            Interested? Join Our Email List:
          </h2>
          <form
            action={formAction}
            className="mt-8 flex w-full flex-col gap-4 lg:flex-row lg:items-end"
          >
            <UnderlinedInput
              id="firstName"
              label="First name"
              type="text"
              maxLength={100}
              autoComplete="given-name"
              placeholder="First name"
            />
            <UnderlinedInput
              id="lastName"
              label="Last name"
              type="text"
              maxLength={100}
              autoComplete="family-name"
              placeholder="Last name"
            />
            <UnderlinedInput
              id="email"
              label="Email address"
              type="email"
              maxLength={254}
              autoComplete="email"
              placeholder="you@example.com"
            />
            <input
              type="text"
              name="company"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />
            <button
              type="submit"
              disabled={pending}
              className="border border-black px-8 py-3 text-lg transition-colors hover:bg-black hover:text-brand-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:opacity-60"
            >
              {pending ? "Joining…" : "Join"}
            </button>
          </form>
          <p aria-live="polite" className="mt-4 min-h-7 text-lg">
            {state.message}
          </p>
        </div>
      </motion.div>
    </section>
  );
}
