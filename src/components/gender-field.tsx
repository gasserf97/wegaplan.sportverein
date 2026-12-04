import { Label } from "@/components/ui/label";
import { GENDERS, genderLabel } from "@/lib/gender";

const selectClassName =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";

export function GenderField({
  id,
  defaultValue = "",
}: {
  id: string;
  defaultValue?: string;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} required>
        Geschlecht
      </Label>
      <select
        id={id}
        name="gender"
        defaultValue={defaultValue}
        required
        className={selectClassName}
      >
        <option value="">Bitte auswählen</option>
        {GENDERS.map((value) => (
          <option key={value} value={value}>
            {genderLabel(value)}
          </option>
        ))}
      </select>
    </div>
  );
}
