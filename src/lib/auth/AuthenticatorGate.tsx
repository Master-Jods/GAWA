"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import {
  AnimatedInlineAlert,
  GAWA_EASE,
  PageTransition,
  ShimmerSkeleton,
  Spinner,
} from "@/components/motion";

/** Supabase issues an AAL2 session only after verifying an enrolled TOTP factor. */
export function AuthenticatorGate({ onVerified, onCancel }: {
  onVerified: () => Promise<void>;
  onCancel: () => Promise<void>;
}) {
  const [factorId, setFactorId] = useState("");
  const [enrollment, setEnrollment] = useState<{ secret: string; qr_code: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.mfa.listFactors().then(({ data, error }) => {
      if (!active) return;
      if (error) setError(error.message);
      else setFactorId(data.totp.find(f => f.status === "verified")?.id || "");
      setReady(true);
    });
    return () => { active = false; };
  }, []);

  const enroll = async () => {
    setBusy(true); setError("");
    try {
      // Remove abandoned, unverified enrollments without touching an active factor.
      const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      const existing = factors.totp.find(f => f.status === "verified");
      if (existing) { setFactorId(existing.id); return; }
      for (const factor of factors.all.filter(f => f.factor_type === "totp" && f.status === "unverified")) {
        const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (error) throw error;
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "GAWA Google Authenticator", issuer: "GAWA" });
      if (error) throw error;
      setFactorId(data.id); setEnrollment(data.totp);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to start Authenticator setup."); }
    finally { setBusy(false); }
  };

  const verify = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) throw error;
      await onVerified();
    } catch (err) { setError(err instanceof Error ? err.message : "Verification failed."); }
    finally { setBusy(false); }
  };

  return (
    <main className="auth-main" style={{ minHeight: "100vh", background: "#F1E4D1" }}>
      <PageTransition style={{ width: "100%", maxWidth: 480 }}>
        <section
          className="panel"
          style={{
            padding: 32,
            width: "100%",
            background: "#FFFDF9",
            borderColor: "#E2D2BC",
          }}
        >
          <span className="auth-kicker" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ShieldCheck size={14} /> GAWA ACCOUNT SECURITY
          </span>
          <h1 style={{ fontSize: 26, margin: "12px 0" }}>
            {factorId && !enrollment ? "Enter your Authenticator code" : "Set up Google Authenticator"}
          </h1>
          <p style={{ marginBottom: 20 }}>
            Regular logins require your password and the current code from Google Authenticator. Email is used to verify your account at signup.
          </p>
          <AnimatedInlineAlert message={error} tone="error" />
          <AnimatePresence mode="wait">
            {!ready ? (
              <motion.div
                key="mfa-loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: GAWA_EASE }}
              >
                <ShimmerSkeleton variant="row" count={1} />
              </motion.div>
            ) : !factorId ? (
              <motion.div
                key="mfa-enroll-cta"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: GAWA_EASE }}
              >
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  className={`btn btn-primary full btn-lg ${busy ? "is-loading" : ""}`}
                  disabled={busy}
                  onClick={enroll}
                >
                  {busy && <Spinner size={16} />}
                  {busy ? "Preparing…" : "Set up Authenticator"}
                </motion.button>
              </motion.div>
            ) : (
              <motion.form
                key={enrollment ? "mfa-enroll-form" : "mfa-verify-form"}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.26, ease: GAWA_EASE }}
                onSubmit={verify}
              >
                {enrollment && (
                  <>
                    <p>In Google Authenticator, tap + and scan this QR code, or enter the setup key manually.</p>
                    <motion.img
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, ease: GAWA_EASE }}
                      src={
                        enrollment.qr_code.startsWith("data:")
                          ? enrollment.qr_code
                          : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(enrollment.qr_code)}`
                      }
                      width={200}
                      height={200}
                      alt="Scan with Google Authenticator"
                      style={{
                        margin: "16px auto",
                        borderRadius: 12,
                        padding: 8,
                        background: "#FFF",
                        border: "1px solid #E2D2BC",
                      }}
                    />
                    <p style={{ overflowWrap: "anywhere", marginBottom: 20 }}>
                      <b>Setup key:</b> {enrollment.secret}
                    </p>
                    <p>Keep your Authenticator account backed up. This flow does not issue the legacy custom recovery codes.</p>
                  </>
                )}
                <label>
                  Authenticator code
                  <input
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    required
                    style={{
                      width: "100%",
                      padding: 12,
                      border: "1px solid #E2D2BC",
                      borderRadius: 10,
                      margin: "8px 0 16px",
                    }}
                  />
                </label>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  className={`btn btn-primary full btn-lg ${busy ? "is-loading" : ""}`}
                  disabled={busy || code.length !== 6}
                >
                  {busy && <Spinner size={16} />}
                  {busy ? "Verifying…" : "Verify and continue"}
                </motion.button>
              </motion.form>
            )}
          </AnimatePresence>
          <motion.button
            whileTap={{ scale: 0.97 }}
            className="btn btn-ghost full"
            style={{ marginTop: 12 }}
            onClick={onCancel}
          >
            Sign out
          </motion.button>
        </section>
      </PageTransition>
    </main>
  );
}
