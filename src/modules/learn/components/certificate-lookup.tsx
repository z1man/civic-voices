import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { CERTIFICATE_CODE_EXAMPLE } from "../certificate-code";

/** Enter a certificate code (a plain GET form, so it works without JavaScript). */
export function CertificateLookup({ defaultValue, error, className }: { defaultValue?: string; error?: string; className?: string }) {
  return (
    <form action="/certificates" className={cn("w-full text-left", className)}>
      <Label htmlFor="certificate-code" className="text-sm font-semibold">
        Certificate code
      </Label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <Input
          id="certificate-code"
          name="code"
          required
          maxLength={40}
          defaultValue={defaultValue}
          placeholder={CERTIFICATE_CODE_EXAMPLE}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "certificate-code-error certificate-code-hint" : "certificate-code-hint"}
          className="h-11 bg-card font-mono tracking-wider uppercase placeholder:normal-case"
        />
        <Button type="submit" size="lg" className="h-11 px-5">
          <Search aria-hidden data-icon="inline-start" />
          Check certificate
        </Button>
      </div>
      {error && (
        <p id="certificate-code-error" role="alert" className="mt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <p id="certificate-code-hint" className="mt-2 text-sm text-muted-foreground">
        It&apos;s printed at the bottom of the certificate, next to the QR code.
      </p>
    </form>
  );
}
