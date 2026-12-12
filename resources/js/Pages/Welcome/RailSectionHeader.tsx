import { Link } from "@inertiajs/react";
import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { EditText } from "@/Components/SiteEditor/primitives";
import { useEditMode } from "@/Components/SiteEditor/store";

type RailArrowProps = {
  direction: "prev" | "next";
  label: string;
  disabled: boolean;
  onClick: () => void;
};

function RailArrow({ direction, label, disabled, onClick }: RailArrowProps) {
  const Icon = direction === "prev" ? ChevronLeft : ChevronRight;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      data-edit-allow
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E8E2D6] bg-white text-[#1F1A13] shadow-[0_1px_2px_rgba(31,26,19,0.06)] transition hover:border-[#1F1A13] hover:shadow-[0_4px_14px_rgba(31,26,19,0.10)] disabled:cursor-not-allowed disabled:border-[#EFEBE2] disabled:text-[#C6BFB1] disabled:shadow-none"
    >
      <Icon className="h-4 w-4" strokeWidth={1.75} />
    </button>
  );
}

type RailSectionHeaderProps = {
  /** Keys the three texts below (`<idPrefix>.eyebrow`, `.title`, `.description`) for the on-page editor. */
  idPrefix: string;
  eyebrow: string;
  title: string;
  description?: string;
  editHref?: string;
  editLabel?: string;
};

/** Centred heading for the homepage product rails (Featured, Pre-Made). */
export default function RailSectionHeader({
  idPrefix,
  eyebrow,
  title,
  description,
  editHref,
  editLabel = "Edit",
}: RailSectionHeaderProps) {
  const editing = useEditMode();

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
      <div className="flex items-center gap-3">
        <span aria-hidden className="h-px w-6 bg-[#D9CBA8] sm:w-8" />
        <EditText
          id={`${idPrefix}.eyebrow`}
          as="p"
          label="Small label"
          placeholder="Small label"
          className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#9A7B3C]"
        >
          {eyebrow}
        </EditText>
        <span aria-hidden className="h-px w-6 bg-[#D9CBA8] sm:w-8" />
      </div>
      <EditText
        id={`${idPrefix}.title`}
        as="h2"
        label="Heading"
        placeholder="Heading"
        className="mt-3 text-[1.75rem] font-semibold leading-tight tracking-tight text-[#1F1A13] md:text-4xl"
      >
        {title}
      </EditText>
      {description !== undefined ? (
        <EditText
          id={`${idPrefix}.description`}
          as="p"
          label="Description"
          placeholder="Add a description"
          className="mt-3 max-w-2xl text-balance text-sm leading-relaxed text-[#6A6252] sm:text-[15px]"
        >
          {description}
        </EditText>
      ) : null}
      {editHref && !editing ? (
        <Link
          href={editHref}
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#6A6252] underline decoration-[#DCD5C7] decoration-1 underline-offset-4 transition hover:text-[#1F1A13] hover:decoration-[#1F1A13]"
        >
          <Pencil className="h-3 w-3" strokeWidth={1.75} />
          {editLabel}
        </Link>
      ) : null}
    </div>
  );
}

type RailNavProps = {
  count: number;
  activeIndex: number;
  onJump: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
  canPrev: boolean;
  canNext: boolean;
  prevLabel: string;
  nextLabel: string;
  dotLabel: (index: number) => string;
};

/**
 * Centred arrows + position dots under a product rail. Hidden when every card
 * already fits on screen (nothing to scroll), so wide screens stay clean.
 */
export function RailNav({
  count,
  activeIndex,
  onJump,
  onPrev,
  onNext,
  canPrev,
  canNext,
  prevLabel,
  nextLabel,
  dotLabel,
}: RailNavProps) {
  if (count < 2 || (!canPrev && !canNext)) return null;

  return (
    <div className="mt-8 flex items-center justify-center gap-5">
      <RailArrow direction="prev" label={prevLabel} disabled={!canPrev} onClick={onPrev} />
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {Array.from({ length: count }, (_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onJump(index)}
            data-edit-allow
            className={`h-1.5 rounded-full transition-all duration-300 ${
              index === activeIndex ? "w-6 bg-[#1F1A13]" : "w-1.5 bg-[#DCD5C7] hover:bg-[#BDB5A4]"
            }`}
            aria-label={dotLabel(index)}
          />
        ))}
      </div>
      <RailArrow direction="next" label={nextLabel} disabled={!canNext} onClick={onNext} />
    </div>
  );
}
