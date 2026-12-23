import { T } from "@/components/Language";
import Link from "next/link";
// TODO before launch: operator to confirm retention, dispute support, PDPO registration and legal review.
export default function Privacy() {
  return (
    <article className="panel stack formPage">
      <h1>
        <T>Privacy & safety</T>
      </h1>
      <p>
        SwapIt connects adults in Uganda to exchange goods in person. We do not
        inspect items, handle money or guarantee a swap. You must be at least
        18.
      </p>
      <h2>What is public</h2>
      <p>
        People can see your display name, general area, trust level, completed
        swap count, ratings, reviews and open listings. Keep contact details,
        home addresses and ID documents out of public fields and photos.
      </p>
      <h2>What stays private</h2>
      <p>
        Neon manages sign-in. We use your email and phone for your account.
        Phone sharing is off by default. If you opt in, your accepted and
        completed direct swap partners can see your number and open WhatsApp.
        Turn sharing off in My profile to stop future access. A partner may
        already have saved your number.
      </p>
      <p>
        Only participants can access their proposals, meetup details and
        conversations in the app. Messages and proposals are checked for common
        fraud patterns. A report records the accounts involved, the reason and
        the relevant listing or swap for operator review. Three distinct
        reporters can pause an account. Reports about an accepted swap pause
        confirmation.
      </p>
      <h2>Keeping and removing data</h2>
      <p>
        Your profile and trading records stay while your account is open,
        including after a swap ends. Saved item links stay on your device until
        you remove them or clear site data. Close listings in My swaps and
        change your details in My profile.
      </p>
      <p>
        Use Request account deletion in My profile to hide your profile and
        listings and request removal by an operator. Resolve active handovers
        first. Reports and records needed to resolve a dispute may be kept until
        review is finished. There is no automatic deletion deadline for account
        requests.
      </p>
      <h2>Optional services</h2>
      <p>
        Group administrators see the public names of applicants. Only approved
        members see a shared group label. Group names and descriptions are
        visible to signed-in members.
      </p>
      <p>
        Where enabled, a requested phone check sends your number to Twilio. An
        optional valuation shares the item title, category and condition with
        Anthropic. Keep personal information out of these fields.
      </p>
      <p>
        Where enabled, identity verification for a high-value listing is
        optional. An operator checks a student or work ID, or a national ID and
        selfie, to assign a trust badge. Images stay in a private bucket.
        Removal is scheduled within seven days. Never upload an ID as a listing
        photo.
      </p>
      <h2>At handover</h2>
      <p>
        Meet in daylight in a busy public place. Tell someone where you are
        going. Inspect every item and compare the shared swap code in person.
        Only confirm after receiving your item. Never send a deposit, password
        or login code. Top-ups are agreements between members.
      </p>
      <Link className="btn" href="/account">
        <T>My profile</T>
      </Link>
    </article>
  );
}
