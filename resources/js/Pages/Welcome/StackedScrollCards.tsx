import React, { useLayoutEffect, useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { AddItemButton, ItemControls } from "@/Components/SiteEditor/controls";
import { ContentImage, cx, EditBlock, EditText, useLook } from "@/Components/SiteEditor/primitives";
import { itemKey, useEditMode, useHidden, useVisibleIds } from "@/Components/SiteEditor/store";

const LIST = "how.steps";

type Step = { title: string; description: string; image: string };

const DEFAULT_STEPS: Record<string, Step> = {
  "1": {
    title: "Pick a Product",
    description:
      "Choose from our wide variety of high-quality products that match your style, needs, or brand identity.",
    image: "/images/steps/Step1.webp",
  },
  "2": {
    title: "Start Designing",
    description:
      "Use our custom design canvas to upload your artwork or create a unique design from scratch.",
    image: "/images/steps/Step2.webp",
  },
  "3": {
    title: "Customise Endlessly",
    description:
      "Adjust colours, fonts, sizes, and add clipart to perfectly reflect your idea or brand.",
    image: "/images/steps/Step3.webp",
  },
  "4": {
    title: "Submit Your Design",
    description:
      "Our professional team reviews your design, clarifies any details, and ensures 100% accuracy before production.",
    image: "/images/steps/Step4.webp",
  },
  "5": {
    title: "Receive Your Product",
    description:
      "Once approved, we ship your product quickly, delivering your custom creation with top-notch quality.",
    image: "/images/steps/Step5.webp",
  },
};

const DEFAULT_IDS = Object.keys(DEFAULT_STEPS);

/** What a step the owner just added starts with. */
const NEW_STEP: Step = {
  title: "New step",
  description: "Describe this step in a sentence or two.",
  image: "/images/placeholder.jpg",
};

/** How far each stuck card sits below the one before it, so the stack's edges show. */
const PEEK_PX = 14;
/** How much smaller a card gets for each card stacked on top of it. */
const SCALE_STEP = 0.045;
/** Darkening per covered layer, for depth (capped). */
const DIM_STEP = 0.05;
const DIM_MAX = 0.12;

/**
 * Scroll geometry shared by every card: where the deck starts on the page, the
 * distance between two cards' natural positions, and where cards stick. Measured
 * from layout (never from the sticky boxes themselves) and refreshed on resize.
 */
type DeckGeometry = { top: number; step: number; stickTop: number; count: number };

export default function StackedScrollCards() {
  const ids = useVisibleIds(LIST, DEFAULT_IDS);
  const editing = useEditMode();
  const reduceMotion = useReducedMotion() ?? false;
  // While the owner edits, show a plain list so every card can be clicked.
  const stacked = !editing;

  const deckRef = useRef<HTMLDivElement | null>(null);
  const geometry = useRef<DeckGeometry>({ top: 0, step: 1, stickTop: 0, count: ids.length });
  const { scrollY } = useScroll();

  useLayoutEffect(() => {
    const deck = deckRef.current;
    if (!deck || !stacked) return;

    const measure = () => {
      const slots = deck.querySelectorAll<HTMLElement>("[data-stack-slot]");
      const first = slots[0];
      if (!first) return;
      const style = window.getComputedStyle(first);
      const gap = deck.querySelector<HTMLElement>("[data-stack-gap]");
      const step = first.offsetHeight + (gap?.offsetHeight ?? 0);
      geometry.current = {
        top: deck.getBoundingClientRect().top + window.scrollY,
        step: Math.max(step, 1),
        stickTop: Number.parseFloat(style.top) || 0,
        count: slots.length,
      };
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(deck);
    window.addEventListener("resize", measure);
    // Content above (lazy sections, images) can move the deck after mount.
    const late = window.setTimeout(measure, 1200);
    window.addEventListener("load", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("load", measure);
      window.clearTimeout(late);
    };
  }, [stacked, ids.length]);

  return (
    <section className="px-4 pb-16 pt-20 md:pb-24">
      <EditText id="how.title" as="h2" label="Heading" className="mb-14 text-center text-[2.25rem] font-semibold tracking-tight md:mb-20 md:text-[2.75rem]">
        How It Works
      </EditText>

      <div
        ref={deckRef}
        className={cx("relative mx-auto max-w-[1120px] [--stack-top:16px] md:[--stack-top:32px]", stacked ? "" : "space-y-8")}
      >
        {ids.map((id, idx) => (
          <StepSlot
            key={id}
            id={id}
            index={idx}
            total={ids.length}
            step={DEFAULT_STEPS[id] ?? NEW_STEP}
            reverse={idx % 2 === 1}
            stacked={stacked}
            animate={stacked && !reduceMotion}
            scrollY={scrollY}
            geometry={geometry}
          />
        ))}
        {/* Keeps the finished stack on screen for a moment before it scrolls away. */}
        {stacked ? <div aria-hidden className="h-[8vh]" /> : null}
      </div>

      <AddItemButton listId={LIST} defaults={DEFAULT_IDS} label="Add a step" max={10} wrapperClassName="mt-8 flex justify-center" />
    </section>
  );
}

type StepSlotProps = {
  id: string;
  index: number;
  total: number;
  step: Step;
  reverse: boolean;
  stacked: boolean;
  animate: boolean;
  scrollY: MotionValue<number>;
  geometry: React.MutableRefObject<DeckGeometry>;
};

function StepSlot({ id, index, total, step, reverse, stacked, animate, scrollY, geometry }: StepSlotProps) {
  const isLast = index === total - 1;

  // How many cards currently lie on top of this one (fractional while the next slides in).
  const covered = useTransform(scrollY, (y) => {
    if (!animate) return 0;
    const g = geometry.current;
    const travel = Math.max(g.step - PEEK_PX, 1);
    // Scroll position at which this card reaches its sticky spot.
    const arrives = g.top + index * g.step - (g.stickTop + index * PEEK_PX);
    const above = (y - arrives) / travel;
    return Math.min(Math.max(above, 0), Math.max(g.count - 1 - index, 0));
  });
  const scale = useTransform(covered, (c) => 1 - c * SCALE_STEP);
  const dim = useTransform(covered, (c) => Math.min(c * DIM_STEP, DIM_MAX));

  // The gap is a separate, non-sticky spacer: a sticky box's own margin would count
  // against its containing block and release earlier cards before the last one lands.
  return (
    <>
    <div
      data-stack-slot
      className={stacked ? "sticky" : undefined}
      style={stacked ? { top: `calc(var(--stack-top) + ${index * PEEK_PX}px)` } : undefined}
    >
      <StepCard
        id={id}
        number={index + 1}
        step={step}
        reverse={reverse}
        stacked={stacked}
        scale={animate ? scale : undefined}
        dim={animate ? dim : undefined}
      />
    </div>
    {stacked && !isLast ? <div data-stack-gap aria-hidden className="h-[10vh] md:h-[14vh]" /> : null}
    </>
  );
}

type StepCardProps = {
  id: string;
  number: number;
  step: Step;
  reverse: boolean;
  stacked: boolean;
  scale?: MotionValue<number>;
  dim?: MotionValue<number>;
};

function StepCard({ id, number, step, reverse, stacked, scale, dim }: StepCardProps) {
  const editing = useEditMode();
  const cardId = itemKey(LIST, id, "card");
  const imageId = itemKey(LIST, id, "image");
  const look = useLook(cardId);
  // A step whose picture was deleted gives the whole width to its words.
  const noImage = useHidden(imageId) && !editing;
  const label = String(number).padStart(2, "0");

  return (
    <motion.article
      className={cx(
        "group/item relative rounded-[28px] border border-[#E8DCC0] bg-[#FCFAF5] p-3 shadow-[0_-6px_24px_rgba(31,26,19,0.05),0_24px_60px_rgba(31,26,19,0.12)] md:p-4",
        stacked && "h-[clamp(470px,calc(100svh-120px),560px)] md:h-[clamp(380px,58vh,460px)]",
        look.className,
      )}
      style={{ ...look.style, scale, transformOrigin: "50% 0%", willChange: scale ? "transform" : undefined }}
    >
      <ItemControls listId={LIST} itemId={id} defaults={DEFAULT_IDS} axis="y" styleId={cardId} noun="step" />

      {/* Depth shade as more cards stack on top (opacity only, so it stays on the GPU). */}
      {dim ? (
        <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-10 rounded-[28px] bg-[#1F1A13]" style={{ opacity: dim }} />
      ) : null}

      <div
        className={cx(
          "flex h-full flex-col gap-5 md:flex-row md:items-stretch md:gap-10",
          reverse && "md:flex-row-reverse",
        )}
      >
        {noImage ? null : (
          <div
            className={cx(
              // The step pictures are 4:3; keep that shape on wide screens so nothing is cropped.
              "relative w-full shrink-0 overflow-hidden rounded-[20px] bg-[#F3ECDD] md:aspect-[4/3] md:h-auto md:w-1/2 md:self-center",
              stacked ? "h-[42%]" : "aspect-[4/3]",
            )}
          >
            <ContentImage
              id={imageId}
              src={step.image}
              alt={step.title}
              label="Step picture"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        )}

        <div
          className={cx(
            "relative flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden px-3 pb-4 text-center md:px-6 md:pb-0",
            noImage ? "md:items-center md:text-center" : "md:w-1/2 md:items-start md:text-left",
          )}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute right-2 top-0 select-none text-[5.5rem] font-semibold leading-none tracking-tighter text-[#EFE5CF] md:right-4 md:top-4 md:text-[8rem]"
          >
            {label}
          </span>

          <EditBlock
            id={itemKey(LIST, id, "badge")}
            label="Number badge"
            className="relative mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#f8e7a1] via-[#c9a24d] to-[#8f6b1f] text-base font-bold text-white shadow-[0_12px_30px_rgba(201,162,77,0.45)] md:mb-5 md:h-[56px] md:w-[56px] md:text-lg"
          >
            {number}
          </EditBlock>

          <EditText id={itemKey(LIST, id, "title")} as="h3" label="Heading" className="relative mb-3 text-[1.6rem] font-semibold leading-tight text-[#1F1A13] md:mb-4 md:text-[2.1rem]">
            {step.title}
          </EditText>

          <EditText
            id={itemKey(LIST, id, "description")}
            as="p"
            label="Paragraph"
            className="relative max-w-md text-[0.98rem] leading-relaxed text-[#5E4F34] md:text-[1.08rem]"
          >
            {step.description}
          </EditText>
        </div>
      </div>
    </motion.article>
  );
}
