"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck, MapPin } from "lucide-react";
import { DEFAULT_BRAND_CONFIG } from "@/config/brand";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f7f6f2] px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0f223d] text-white">
          <MapPin className="h-5 w-5 text-[#d95d24]" />
        </div>
        <div className="text-lg font-bold text-[#0f223d]">
          {DEFAULT_BRAND_CONFIG.brandName}
        </div>
      </Link>

      <div className="card-surface w-full max-w-md p-7">
        {submitted ? (
          <div className="text-center">
            <MailCheck className="mx-auto h-10 w-10 text-emerald-600" />
            <h1 className="mt-3 text-lg font-bold text-[#0f223d]">
              Password reset link queued
            </h1>
            <p className="mt-2 text-sm text-[#5b6472]">
              If an account exists for <strong>{email}</strong>, a recovery email
              will be dispatched via Supabase Auth / Resend when live credentials are configured.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-bold text-[#0f223d]">Reset your password</h1>
            <p className="mt-1 text-sm text-[#5b6472]">
              Enter your registered email to receive a password reset link.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSubmitted(true);
              }}
              className="mt-6 space-y-4"
            >
              <div>
                <label className="text-xs font-semibold text-[#0f223d]" htmlFor="fp-email">
                  Email Address
                </label>
                <input
                  id="fp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.ph"
                  className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm text-[#0f223d] outline-none focus:border-[#0f223d]"
                />
              </div>
              <button
                type="submit"
                className="w-full cursor-pointer rounded-lg bg-[#0f223d] py-2.5 text-sm font-semibold text-white transition hover:bg-[#1d3659]"
              >
                Send Reset Link
              </button>
            </form>
            <p className="mt-5 text-center text-xs text-[#5b6472]">
              <Link href="/login" className="font-semibold text-[#0f223d] hover:underline">
                Return to login
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
