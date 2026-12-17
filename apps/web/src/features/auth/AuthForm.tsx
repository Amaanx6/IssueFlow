import { motion } from "motion/react";
import { reveal } from "@/lib/motion";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import {
  account,
  loginInput,
  registerInput,
  type Account,
} from "@issueflow/shared";
import { isAxiosError } from "axios";
import { Eye, EyeOff, ArrowRight, LoaderCircle } from "lucide-react";
import { http } from "@/lib/http";

type Values = {
  name: string;
  email: string;
  password: string;
  confirm: string;
};
type Field = keyof Values;
const labels = {
  name: "Full name",
  email: "Email address",
  password: "Password",
  confirm: "Confirm password",
};

export function AuthForm({
  signup,
  done,
}: {
  signup: boolean;
  done: (user: Account) => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<Values>();
  const [visible, setVisible] = useState<Partial<Record<Field, boolean>>>({});
  const fields: Field[] = signup
    ? ["name", "email", "password", "confirm"]
    : ["email", "password"];
  const title = signup ? "Create your account" : "Welcome back";

  const submit = handleSubmit(async (values) => {
    const { name, email, password, confirm } = values;
    const input = signup
      ? registerInput.safeParse({ name, email, password })
      : loginInput.safeParse({ email, password });
    if (!input.success) {
      const messages = {
        name: "Enter a name with 2 to 60 characters.",
        email: "Enter a valid email address.",
        password: "Use at least 12 characters and at most 72 UTF-8 bytes.",
        confirm: "Confirm your password.",
      };
      let focused = false;
      for (const field of fields) {
        if (input.error.issues.some((i) => i.path[0] === field)) {
          setError(
            field,
            { message: messages[field] },
            { shouldFocus: !focused },
          );
          focused = true;
        }
      }
      return;
    }
    if (signup && password !== confirm)
      return setError(
        "confirm",
        { message: "Passwords don’t match." },
        { shouldFocus: true },
      );
    try {
      const result = await http.post(
        signup ? "/auth/register" : "/auth/login",
        input.data,
      );
      await done(account.parse(result.data.data));
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (status === 409)
        return setError(
          "email",
          { message: "This email already has an account. Sign in instead." },
          { shouldFocus: true },
        );
      if (status === 401) {
        resetField("password");
        return setError(
          "password",
          { message: "Email or password is incorrect." },
          { shouldFocus: true },
        );
      }
      setError("root", {
        message:
          status === 429
            ? "Too many attempts. Please wait before trying again."
            : status === 503
              ? "Database unavailable. Please try again shortly."
              : "We couldn’t confirm the request. Check your connection and refresh before retrying.",
      });
    }
  });
  return (
    <section>
      <h1>{title}</h1>
      <form noValidate onSubmit={submit} className="mt-7 space-y-5">
        {fields.map((field) => {
          const secret = field === "password" || field === "confirm";
          const hint = signup && field === "password" && !errors[field];
          return (
            <div key={field}>
              <label htmlFor={field} className="block font-medium mb-1.5">
                {labels[field]}
              </label>
              <div className="relative">
                <input
                  {...register(field)}
                  id={field}
                  required
                  autoComplete={
                    secret
                      ? signup
                        ? "new-password"
                        : "current-password"
                      : field === "email"
                        ? "username"
                        : "name"
                  }
                  type={
                    secret
                      ? visible[field]
                        ? "text"
                        : "password"
                      : field === "email"
                        ? "email"
                        : "text"
                  }
                  className={"entry " + (secret ? "pr-12" : "pr-3")}
                  aria-invalid={!!errors[field]}
                  aria-describedby={
                    errors[field] || hint ? field + "-note" : undefined
                  }
                />
                {secret && (
                  <button
                    type="button"
                    className="absolute right-0 inset-y-0 w-11 grid place-items-center text-muted-foreground hover:text-primary rounded-lg"
                    aria-label={
                      (visible[field] ? "Hide " : "Show ") +
                      labels[field].toLowerCase()
                    }
                    onClick={() =>
                      setVisible((v) => ({ ...v, [field]: !v[field] }))
                    }
                  >
                    <motion.span {...reveal} key={String(visible[field])}>
                      {visible[field] ? (
                        <EyeOff size={18} />
                      ) : (
                        <Eye size={18} />
                      )}
                    </motion.span>
                  </button>
                )}
              </div>
              {hint && (
                <p
                  id="password-note"
                  className="mt-1.5 text-xs text-muted-foreground"
                >
                  At least 12 characters, up to 72 UTF-8 bytes.
                </p>
              )}
              {errors[field] && (
                <p id={field + "-note"} role="alert" className="feedback">
                  {errors[field].message}
                </p>
              )}
            </div>
          );
        })}
        {errors.root && (
          <p role="alert" className="feedback">
            {errors.root.message}
          </p>
        )}
        <button className="primary w-full" disabled={isSubmitting}>
          {isSubmitting
            ? signup
              ? "Creating account…"
              : "Signing in…"
            : signup
              ? "Create account"
              : "Sign in"}
          <motion.span {...reveal} key={String(isSubmitting)}>
            {isSubmitting ? (
              <LoaderCircle size={16} className="motion-safe:animate-spin" />
            ) : (
              <ArrowRight size={16} />
            )}
          </motion.span>
        </button>
      </form>
      <p className="mt-5 text-center text-muted-foreground">
        {signup ? "Already have an account?" : "New to IssueFlow?"}{" "}
        <Link className="action" to={signup ? "/login" : "/register"}>
          {signup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
}
