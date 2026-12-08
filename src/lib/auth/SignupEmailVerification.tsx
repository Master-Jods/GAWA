"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { AnimatedInlineAlert, PageTransition, Spinner } from "@/components/motion";

export function SignupEmailVerification({ email, onBack }: {
  email: string; onBack: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [resendAt, setResendAt] = useState(Date.now() + 60000);
  const resend = async () => {
    if (Date.now() < resendAt) { setError("Please wait one minute before resending."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const { error } = await supabase.auth.resend({
        type: "signup", email,
        options: { emailRedirectTo: new URL("/", window.location.origin).toString() },
      });
      if (error) throw error;
      setResendAt(Date.now() + 60000);
      setMessage("A verification email was requested. Check your Inbox or Spam and follow the link.");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to resend verification email."); }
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
            <MailCheck size={14} /> GAWA EMAIL VERIFICATION
          </span>
          <h1 style={{ fontSize: 26, margin: "12px 0" }}>Check your email</h1>
          <p>
            Open the verification email sent to <strong>{email}</strong> and click the confirmation link to activate your account.
          </p>
          <p style={{ margin: "12px 0 20px" }}>
            After confirming your email, continue to GAWA to set up Google Authenticator. Regular logins will use your password and Authenticator code.
          </p>
          <AnimatedInlineAlert message={error} tone="error" />
          <AnimatedInlineAlert message={message} tone="info" />
          <motion.button whileTap={{ scale: 0.97 }} className="btn btn-primary full btn-lg" onClick={onBack}>
            Continue to login
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.97 }}
            className={`btn btn-white full ${busy ? "is-loading" : ""}`}
            style={{ marginTop: 12 }}
            disabled={busy}
            onClick={resend}
          >
            {busy && <Spinner size={16} />}
            {busy ? "Sending…" : "Resend verification email"}
          </motion.button>
        </section>
      </PageTransition>
    </main>
  );
}
