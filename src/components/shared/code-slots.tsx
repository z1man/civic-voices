import { InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { cn } from "@/lib/utils";

/** Six of them fit on a phone that is 320 pixels wide. For the boxes and their skeletons. */
export const CODE_SLOT_SIZE = "h-12 w-9 min-[22rem]:w-10 min-[24.375rem]:w-12 sm:size-14";

/** The big boxes of an `<InputOTP>` for a code that people type: a class code, or the code on the screen at check-in. */
export function CodeSlots({ length }: { length: number }) {
  return (
    <InputOTPGroup className="gap-1.5 sm:gap-2">
      {Array.from({ length }, (_, index) => (
        <InputOTPSlot
          key={index}
          index={index}
          className={cn(CODE_SLOT_SIZE, "rounded-lg border bg-card font-mono text-2xl font-semibold uppercase shadow-xs first:rounded-lg last:rounded-lg sm:text-[1.75rem]")}
        />
      ))}
    </InputOTPGroup>
  );
}
