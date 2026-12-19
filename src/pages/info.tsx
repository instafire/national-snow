import { useState } from "react";
import { CONTACT } from "@/lib/brand";
import { api, errorMessage } from "@/lib/api";
import { useDocumentHead } from "@/lib/head";

export default function InfoPage({ unsubscribe = false }: { unsubscribe?: boolean }) {
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const title = unsubscribe ? "Storm alert emails" : "Privacy & contact";
  useDocumentHead({ title, path: location.pathname, noindex: true });
  const token = new URLSearchParams(location.search).get("token");
  return (
    <main className="font-ui min-h-screen bg-slate-950 px-6 py-16 text-white">
      <div className="mx-auto max-w-2xl space-y-6 leading-relaxed">
        <a href="/">
          <img className="mb-12 w-40" alt="National Snow Removal" src="/images/brand/logo-white.webp" />
        </a>
        <h1 className="text-4xl font-semibold">{title}</h1>
        {unsubscribe ? (
          done ? (
            <p role="status">You’ve been removed from the storm email list.</p>
          ) : (
            <>
              <p>
                Stop regional storm emails for the address associated with this link. Your service agreement and
                account updates won’t change.
              </p>
              <button
                className="rounded-full bg-amber-400 px-6 py-3 text-slate-950"
                onClick={async () => {
                  try {
                    await api("/api/site/unsubscribe", { method: "POST", body: { token } });
                    setDone(true);
                  } catch (e) {
                    setError(errorMessage(e));
                  }
                }}
              >
                Unsubscribe
              </button>
              {error && <p role="alert">{error}</p>}
            </>
          )
        ) : (
          <>
            <p>
              National Snow Removal uses your name, contact details, property address and instructions to prepare
              quotes, arrange service and respond to requests. Please leave lock combinations and gate codes out of
              forms.
            </p>
            <p>
              Our office manages service records, contracts and photos. Signed-in customers can view records for
              their account. We use a session cookie for sign-in. Logging out ends that session.
            </p>
            <p>
              Storm emails are optional. Use the unsubscribe link in a message or ask the office to remove your
              address. Our mail provider processes delivery when email is enabled. Weather readings use regional
              stations from Open-Meteo.
            </p>
            <p>
              For access, corrections or removal requests, contact our office at {CONTACT.yard}, {CONTACT.city},
              Ontario.
            </p>
          </>
        )}
        <p className="break-words">
          <a href={CONTACT.emailHref} className="underline">
            {CONTACT.email}
          </a>{" "}
          · <a href={CONTACT.phoneHref}>{CONTACT.phone}</a>
        </p>
        <a className="inline-block text-amber-300" href="/">
          ← Back to National Snow
        </a>
      </div>
    </main>
  );
}
