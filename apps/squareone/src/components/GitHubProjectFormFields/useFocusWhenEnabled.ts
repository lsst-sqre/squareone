import { useEffect, useState } from 'react';
import type { FieldPath, FieldValues, UseFormSetFocus } from 'react-hook-form';

/**
 * Focus a field of the form as soon as the form is enabled.
 *
 * The forms disable every input while a request is in flight, and a failure
 * comes back before React has rendered them enabled again, so focusing the
 * field Gafaelfawr's error names right away (react-hook-form's `shouldFocus`)
 * would focus a disabled input, which does nothing, and leave focus on the
 * page. This waits for the render that enables the form, and for anything
 * else rendered with it, such as an identity section opened to show the
 * field.
 *
 * @param setFocus - The form's `setFocus`
 * @param disabled - Whether the form's inputs are disabled now
 * @returns A function that asks for a field to be focused
 */
export function useFocusWhenEnabled<T extends FieldValues>(
  setFocus: UseFormSetFocus<T>,
  disabled: boolean
): (field: FieldPath<T>) => void {
  const [pending, setPending] = useState<FieldPath<T> | null>(null);

  useEffect(() => {
    if (pending !== null && !disabled) {
      setFocus(pending);
      setPending(null);
    }
  }, [pending, disabled, setFocus]);

  return setPending;
}
