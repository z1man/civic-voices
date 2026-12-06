"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Emoji } from "@/components/shared/emoji";
import { getEmoji } from "@/lib/emoji";
import { TONE_LABELS, TONES, tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { COVER_EMOJIS } from "../constants";

const emojiLabel = (key: string) => {
  const text = getEmoji(key)?.label ?? key.replace(/-/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Cover emoji + color pickers (radio groups: arrow keys move, hidden inputs submit with the form). */
export function CoverPicker({
  emoji,
  tone,
  onChange,
  disabled,
}: {
  emoji: string;
  tone: Tone;
  onChange: (patch: { coverEmoji?: string; tone?: Tone }) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="grid gap-5">
      <input type="hidden" name="coverEmoji" value={emoji} />
      <input type="hidden" name="tone" value={tone} />
      <div>
        <p id={`${id}-emoji`} className="mb-2.5 text-sm font-semibold">
          Cover emoji <span className="font-normal text-muted-foreground">· {emojiLabel(emoji)}</span>
        </p>
        <RadioGroupPrimitive.Root
          value={emoji}
          onValueChange={(value) => onChange({ coverEmoji: value })}
          disabled={disabled}
          aria-labelledby={`${id}-emoji`}
          className="grid grid-cols-6 gap-1.5"
        >
          {COVER_EMOJIS.map((key) => (
            <RadioGroupPrimitive.Item
              key={key}
              value={key}
              aria-label={emojiLabel(key)}
              className={cn(
                "grid aspect-square place-items-center rounded-lg transition-[background-color,transform] outline-none",
                "hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                "data-[state=checked]:bg-primary/10 data-[state=checked]:ring-2 data-[state=checked]:ring-primary",
                "disabled:pointer-events-none disabled:opacity-50",
              )}
            >
              <Emoji name={key} size={28} decorative className="transition-transform duration-200 [[data-state=checked]>&]:scale-110" />
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroupPrimitive.Root>
      </div>
      <div>
        <p id={`${id}-tone`} className="mb-2.5 text-sm font-semibold">
          Cover color <span className="font-normal text-muted-foreground">· {TONE_LABELS[tone]}</span>
        </p>
        <RadioGroupPrimitive.Root
          value={tone}
          onValueChange={(value) => onChange({ tone: value as Tone })}
          disabled={disabled}
          orientation="horizontal"
          aria-labelledby={`${id}-tone`}
          className="flex flex-wrap gap-2"
        >
          {TONES.map((name) => (
            <RadioGroupPrimitive.Item
              key={name}
              value={name}
              aria-label={TONE_LABELS[name]}
              title={TONE_LABELS[name]}
              className={cn(
                "grid size-9 place-items-center rounded-full ring-1 ring-foreground/10 transition-transform outline-none ring-inset",
                "hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/60",
                "data-[state=checked]:scale-110 data-[state=checked]:shadow-sm data-[state=checked]:ring-2 data-[state=checked]:ring-foreground/70",
                "disabled:pointer-events-none disabled:opacity-50",
                toneClasses(name).tint,
              )}
            >
              <RadioGroupPrimitive.Indicator>
                <Check aria-hidden className="size-4 text-foreground" strokeWidth={3} />
              </RadioGroupPrimitive.Indicator>
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroupPrimitive.Root>
      </div>
    </div>
  );
}
