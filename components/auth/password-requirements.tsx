import { Check, Circle } from "lucide-react";
import { FieldDescription } from "@/components/ui/field";
import { PASSWORD_REQUIREMENTS } from "@/lib/auth/password-policy";

export function PasswordRequirements({
  password,
  id,
}: {
  password: string;
  id: string;
}) {
  return (
    <div id={id} className="space-y-1.5">
      <FieldDescription className="text-xs">Password requirements</FieldDescription>
      <ul className="space-y-1 text-xs leading-5 text-muted-foreground">
        {PASSWORD_REQUIREMENTS.map((requirement) => {
          const satisfied = requirement.isSatisfied(password);

          return (
            <li
              key={requirement.id}
              data-satisfied={satisfied ? "true" : "false"}
              className={satisfied ? "flex items-center gap-2 text-[var(--feedback-success)]" : "flex items-center gap-2"}
            >
              {satisfied ? (
                <Check className="size-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="size-3 shrink-0" aria-hidden="true" />
              )}
              <span>{requirement.label}</span>
              <span className="sr-only">
                {satisfied ? "Requirement met" : "Not met yet"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
