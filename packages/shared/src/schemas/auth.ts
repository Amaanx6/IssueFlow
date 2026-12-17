import { z } from "zod";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z
  .string()
  .min(12, "Use at least 12 characters.")
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    "Use at most 72 UTF-8 bytes.",
  );
export const loginInput = z.strictObject({ email, password });
export const registerInput = loginInput.extend({
  name: z.string().trim().min(2).max(60),
});
export const account = z.strictObject({
  id: z.string(),
  name: z.string(),
  email,
});
export type Account = z.infer<typeof account>;
