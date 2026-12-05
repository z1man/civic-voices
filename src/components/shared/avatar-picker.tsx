"use client";

import { useId, useState } from "react";
import { Check } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Emoji } from "@/components/shared/emoji";
import { UserAvatar } from "@/components/shared/user-avatar";
import { AVATAR_COLORS, DEFAULT_AVATAR, type AvatarColor, type AvatarConfig } from "@/lib/auth/types";
import { EMOJI_GROUPS, getEmoji } from "@/lib/emoji";
import { TONE_LABELS, tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type AvatarPickerProps = {
  /** Controlled value (pair with `onValueChange`). */
  value?: AvatarConfig;
  defaultValue?: AvatarConfig;
  onValueChange?: (value: AvatarConfig) => void;
  /** Hidden input name for the emoji key. Default "avatarEmoji". Pass `null` to render no inputs. */
  emojiName?: string | null;
  /** Hidden input name for the color. Default "avatarColor". */
  colorName?: string | null;
  /** Emoji keys to offer. Default `EMOJI_GROUPS.avatars`. */
  emojis?: readonly string[];
  /** Shown under the preview, e.g. the member's display name. */
  previewName?: string;
  disabled?: boolean;
  className?: string;
};

const label = (key: string) => {
  const text = getEmoji(key)?.label ?? key.replace(/-/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * Generated-avatar picker (emoji + color) — students never upload photos. Keyboard: arrow keys move
 * within each group. Submits as two hidden inputs (`avatarEmoji`, `avatarColor`) inside a <form>.
 *
 *   <AvatarPicker defaultValue={user.avatar} previewName={user.displayName} />
 */
export function AvatarPicker({
  value: valueProp,
  defaultValue = DEFAULT_AVATAR,
  onValueChange,
  emojiName = "avatarEmoji",
  colorName = "avatarColor",
  emojis = EMOJI_GROUPS.avatars,
  previewName,
  disabled,
  className,
}: AvatarPickerProps) {
  const [inner, setInner] = useState<AvatarConfig>(defaultValue);
  const labelId = useId();
  const value = valueProp ?? inner;
  const update = (patch: Partial<AvatarConfig>) => {
    const next = { ...value, ...patch };
    if (valueProp === undefined) setInner(next);
    onValueChange?.(next);
  };

  return (
    <div data-slot="avatar-picker" className={cn("overflow-hidden rounded-xl bg-card ring-1 ring-foreground/8", className)}>
      {emojiName && <input type="hidden" name={emojiName} value={value.emoji} />}
      {colorName && <input type="hidden" name={colorName} value={value.color} />}

      <div className="relative flex flex-col items-center gap-5 overflow-hidden border-b border-border/70 px-5 py-6 sm:flex-row sm:items-center sm:gap-6">
        <div aria-hidden className={cn("pointer-events-none absolute inset-0 opacity-70", tone(value.color).gradient)} />
        <div className="relative">
          <UserAvatar avatar={value} size="2xl" className="shadow-md" />
        </div>
        <div className="relative w-full min-w-0 space-y-3 text-center sm:text-left">
          <div>
            <p className="font-display text-lg font-semibold">{previewName ?? "Your avatar"}</p>
            <p className="text-sm text-muted-foreground">
              {label(value.emoji)} on {TONE_LABELS[value.color].toLowerCase()}
            </p>
          </div>
          <RadioGroupPrimitive.Root
            value={value.color}
            onValueChange={(c) => update({ color: c as AvatarColor })}
            disabled={disabled}
            orientation="horizontal"
            aria-label="Avatar color"
            className="flex flex-wrap justify-center gap-2 sm:justify-start"
          >
            {AVATAR_COLORS.map((c) => (
              <RadioGroupPrimitive.Item
                key={c}
                value={c}
                aria-label={TONE_LABELS[c]}
                className={cn(
                  "group/swatch grid size-8 place-items-center rounded-full ring-1 ring-foreground/10 transition-transform outline-none ring-inset",
                  "hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/60 data-[state=checked]:scale-110 data-[state=checked]:shadow-sm data-[state=checked]:ring-2 data-[state=checked]:ring-foreground/70",
                  "disabled:pointer-events-none disabled:opacity-50",
                  tone(c).tint,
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

      <div className="px-4 py-4 sm:px-5">
        <p id={labelId} className="mb-3 text-sm font-semibold">
          Pick your animal
        </p>
        <RadioGroupPrimitive.Root
          value={value.emoji}
          onValueChange={(e) => update({ emoji: e })}
          disabled={disabled}
          aria-labelledby={labelId}
          className="scroll-fade-y grid max-h-72 grid-cols-6 gap-1.5 overflow-y-auto p-0.5 sm:grid-cols-8"
        >
          {emojis.map((key) => (
            <RadioGroupPrimitive.Item
              key={key}
              value={key}
              aria-label={label(key)}
              className={cn(
                "grid aspect-square place-items-center rounded-lg transition-[background-color,transform] outline-none",
                "hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                "data-[state=checked]:bg-primary/10 data-[state=checked]:ring-2 data-[state=checked]:ring-primary",
                "disabled:pointer-events-none disabled:opacity-50",
              )}
            >
              <Emoji
                name={key}
                size={34}
                decorative
                className="transition-transform duration-200 [[data-state=checked]>&]:scale-110"
              />
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroupPrimitive.Root>
      </div>
    </div>
  );
}
