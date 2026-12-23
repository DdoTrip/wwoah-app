import { createFileRoute } from "@tanstack/react-router";

import { ContactEmail, LegalPage, LegalSection } from "@/components/legal-page";
import { legal, LEGAL_TRANSLATIONS } from "@/content/legal";
import { pageHead } from "@/lib/site";

// Translation of src/routes/delete-account.tsx: change both together.
export const Route = createFileRoute("/en/delete-account")({
  head: () =>
    pageHead({
      title: "Delete your account | WWOAH",
      description: "How to delete your WWOAH account and your data, from the app or by email.",
      path: "/en/delete-account",
      noindex: !legal.isFinal,
      languages: { es: "/delete-account", en: LEGAL_TRANSLATIONS["/delete-account"] },
    }),
  component: EnglishPage,
});

function EnglishPage() {
  return (
    <LegalPage title="Delete your account" language="en" path="/delete-account">
      <LegalSection title="From the app">
        <p>
          Open WWOAH, go to Profile, then Settings, and tap Delete account. We ask for your password
          and the account is deleted right away.
        </p>
      </LegalSection>

      <LegalSection title="Without the app">
        <p>
          Write to <ContactEmail /> from your account's email with the subject “Delete my account”.
          We may ask you to confirm it is yours. We delete it within one month.
        </p>
      </LegalSection>

      <LegalSection title="What is deleted">
        <ul>
          <li>Your profile, email, photo and preferences.</li>
          <li>Your videos, recipes and results.</li>
          <li>Your comments, WOAHs, saves, follows and blocked accounts.</li>
        </ul>
        <p>This can't be undone.</p>
      </LegalSection>

      <LegalSection title="What is kept">
        <ul>
          <li>The results other people published from your looks, without your video.</li>
          <li>The reports you sent, without your name or your account.</li>
        </ul>
      </LegalSection>
    </LegalPage>
  );
}
