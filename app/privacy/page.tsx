import Link from "next/link";
export default function Privacy() {
  return (
    <article className="panel stack formPage">
      <h1>Privacy & safety</h1>
      <p>
        SwapIt connects adults in Uganda to trade in person. We do not inspect
        goods, handle payments or guarantee an exchange.
      </p>
      <h3>What others see</h3>
      <p>
        Open listings show your display name, general area, rating, item details
        and photo. Keep your home address, contact details and identity
        documents out of public posts.
      </p>
      <h3>Your account</h3>
      <p>
        Neon manages email sign-in. Your profile stores your display name, area,
        optional phone and when you agreed to these terms. Other members cannot
        read your profile phone. Saved listings stay in this browser. Use My
        profile to change your information or remove your phone.
      </p>
      <h3>Offers and messages</h3>
      <p>
        Only the two members see proposal details and chat in the app. The
        service stores listings, proposals, messages and ratings, including
        after completion. A report sends the listing ID, your account ID and
        your reason to the service for review.
      </p>
      <h3>When you meet</h3>
      <p>
        Choose a busy public place during daylight, tell someone where you are
        going and test each item. Never share passwords, codes or deposits. You
        can decline or cancel before either person confirms. Only confirm after
        handover.
      </p>
      <Link className="btn" href="/">
        Explore listings
      </Link>
    </article>
  );
}
