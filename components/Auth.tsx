"use client";
import { T, useLanguage } from "@/components/Language";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Area } from "./Forms";
import { normalizePhone } from "@/lib/profile";
import { client, rpc, connect } from "@/lib/neon";
import { nextPath } from "@/lib/profile";
import { Feedback, LoginPrompt, useTask } from "./Forms";
import { useMarket } from "./Market";
export function Auth({ signup = false }: { signup?: boolean }) {
  const { t } = useLanguage();
  const { demo, ready, user } = useMarket();
  const [next, setNext] = useState("/"),
    [email, setEmail] = useState(""),
    [verify, setVerify] = useState(false);
  const { busy, error, run } = useTask();
  useEffect(
    () => setNext(nextPath(new URLSearchParams(location.search).get("next"))),
    [],
  );
  if (demo) return <LoginPrompt next={next} />;
  if (ready && user && !verify)
    return (
      <div className="panel narrow stack">
        <h2>You’re signed in</h2>
        <Link className="btn" href="/account">
          View account
        </Link>
      </div>
    );
  return (
    <form
      className="panel narrow stack"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        void run(async () => {
          const auth = client().auth;
          const address = email.trim(),
            password = String(form.get("password"));
          if (verify) {
            const result = await auth.emailOtp.verifyEmail({
              email: address,
              otp: String(form.get("otp")).trim(),
            });
            if (result.error)
              throw Error(
                "Invalid or expired verification code. Check your email and try again.",
              );
            location.assign("/login?next=" + encodeURIComponent(next));
            return;
          }
          if (signup) {
            const phone = normalizePhone(String(form.get("phone") || ""));
            if (!/^\+256\d{9}$/.test(phone))
              throw Error("Enter a Ugandan phone number such as 07XX XXX XXX.");
            if (!form.has("adult") || !form.has("consent"))
              throw Error("Confirm your age and review the privacy terms.");
            const result = await auth.signUp.email({
              email: address,
              password,
              name: String(form.get("name")).trim(),
              callbackURL: location.origin + "/account",
            });
            if (result.error)
              throw Error(
                "Could not register. Check your details or try logging in.",
              );
            if (!result.data?.token) {
              setVerify(true);
              return;
            }
            try {
              await rpc(
                "sw_publish_profile",
                {
                  p_name: String(form.get("name")).trim(),
                  p_phone: phone,
                  p_area: form.get("area"),
                  p_agreed: true,
                },
                connect(),
              );
              location.assign(next);
            } catch {
              location.assign("/account?next=" + encodeURIComponent(next));
            }
            return;
          }
          const result = await auth.signIn.email({ email: address, password });
          if (result.error) {
            if (result.error.code === "EMAIL_NOT_VERIFIED") {
              setVerify(true);
              return;
            }
            throw Error("Unable to log in. Check your email and password.");
          }
          location.assign(next);
        });
      }}
    >
      <h1>
        {t(
          verify ? "Check your email" : signup ? "Join SwapIt" : "Welcome back",
        )}
      </h1>
      {verify ? (
        <>
          <p>
            Follow the verification link sent to {email}, or enter the code
            below if you received one.
          </p>
          <label>
            Email code
            <input
              name="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
            />
          </label>
          <button
            className="alt"
            type="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await client().auth.emailOtp.sendVerificationOtp({
                  email: email.trim(),
                  type: "email-verification",
                });
                if (r.error)
                  throw Error(
                    "Could not send a new code. Please wait and retry.",
                  );
                alert("Check your email for a new code.");
              })
            }
          >
            Resend code
          </button>
        </>
      ) : (
        <>
          {signup && (
            <label>
              <T>Display name</T>
              <input
                name="name"
                required
                maxLength={50}
                minLength={2}
                autoComplete="name"
              />
            </label>
          )}
          <label>
            <T>Email</T>
            <input
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <label>
            <T>Password</T>
            <input
              type="password"
              name="password"
              autoComplete={signup ? "new-password" : "current-password"}
              required
              minLength={signup ? 8 : 1}
              placeholder={signup ? "At least 8 characters" : ""}
            />
          </label>
          {signup && (
            <>
              <Area />
              <label>
                <T>Private Ugandan phone</T>
                <input
                  name="phone"
                  type="tel"
                  placeholder="07XX XXX XXX"
                  autoComplete="tel"
                  required
                />
              </label>
              <small>
                Used for your account. Sharing it with a swap partner is
                optional.
              </small>
              <label className="check">
                <input type="checkbox" name="adult" required />I am at least 18
                years old.
              </label>
              <label className="check">
                <input type="checkbox" name="consent" required />
                <span>
                  I agree to the{" "}
                  <Link href="/privacy">privacy and safety terms</Link> and to
                  showing my public name, general area and swap history.
                </span>
              </label>
            </>
          )}
        </>
      )}
      <Feedback error={error} />
      <button className="btn" disabled={busy}>
        {t(
          busy
            ? "Please wait…"
            : verify
              ? "Verify email"
              : signup
                ? "Create account"
                : "Log in",
        )}
      </button>
      <Link
        href={
          (signup || verify ? "/login" : "/signup") +
          "?next=" +
          encodeURIComponent(next)
        }
      >
        {t(signup || verify ? "Go to login" : "Create an account")}
      </Link>
    </form>
  );
}
