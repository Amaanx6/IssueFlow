import { expect, it } from "vitest";
import { registerInput } from "@issueflow/shared";
import { assertTestUri } from "./isolation.js";

it("normalizes only name and email, limits bcrypt bytes and rejects extra fields", () => {
  const input = {
    name: "  Test User ",
    email: " TEST@example.org ",
    password: "  " + "é".repeat(35),
  };
  const result = registerInput.parse(input);
  expect(result).toEqual({
    ...input,
    name: "Test User",
    email: "test@example.org",
  });
  for (const changes of [
    { password: input.password + "a" },
    { password: "short" },
    { role: "admin" },
    { name: "a" },
    { email: "invalid" },
  ])
    expect(registerInput.safeParse({ ...input, ...changes }).success).toBe(
      false,
    );
});
it("refuses unsafe integration targets", () => {
  const app = "mongodb://localhost/issueflow";
  for (const uri of [
    undefined,
    app,
    app + "?db=issueflow_test",
    app + "_test_extra",
    "mongodb://localhost/",
  ])
    expect(() => assertTestUri(uri, app)).toThrow();
  expect(() => assertTestUri(app + "_test", app + "_test")).toThrow();
  expect(() =>
    assertTestUri(app + "_test", app + "_test?retryWrites=true"),
  ).toThrow();
});
