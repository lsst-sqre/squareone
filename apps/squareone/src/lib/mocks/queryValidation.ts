// Query parameter validation shared by the Gafaelfawr dev mocks.
//
// Gafaelfawr answers an invalid query parameter with FastAPI's 422 body, a
// list of `{ loc, msg, type }` entries. These helpers build the same entries
// so a mock rejects a bad request the way the real handler does.
//
// It is colocated with the rest of the dev tooling so it never reaches the
// production build.

/** One entry of a Gafaelfawr / FastAPI validation error body. */
export type ValidationErrorDetail = {
  loc: (string | number)[];
  msg: string;
  type: string;
};

/** Check an enumerated query parameter like FastAPI / Pydantic. */
export function checkEnum<T extends string>(
  name: string,
  value: string,
  options: readonly T[]
): ValidationErrorDetail | null {
  if ((options as readonly string[]).includes(value)) {
    return null;
  }
  const choices = options.map((option) => `'${option}'`);
  return {
    loc: ['query', name],
    msg: `Input should be ${choices.slice(0, -1).join(', ')} or ${choices.at(-1)}`,
    type: 'enum',
  };
}
