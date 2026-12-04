import { Field, FieldLabel } from "@/components/ui/field";

/**
 * Native checkbox inside a shadcn Field. Base UI's Checkbox does not provide a
 * reliable native form value in this Server Action flow, so the control stays a
 * real input while the surrounding Field keeps shadcn layout/accessibility.
 */
export function FormCheckbox({
  name,
  label,
  defaultChecked = false,
}: {
  name: string;
  label: string;
  defaultChecked?: boolean;
}) {
  return (
    <Field orientation="horizontal">
      <input
        id={name}
        type="checkbox"
        name={name}
        value="on"
        defaultChecked={defaultChecked}
        aria-label={label}
        className="size-4 shrink-0 rounded border-input accent-primary"
      />
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
    </Field>
  );
}
