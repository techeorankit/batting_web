import Link from 'next/link';

export default function LegalLayout({ title, children }) {
  return <main className="mx-auto max-w-4xl px-5 py-10 text-white sm:px-8">
    <h1 className="mb-3 text-3xl font-bold sm:text-4xl">{title}</h1>
    <p className="mb-8 text-sm text-white/65">Dream Live · Contact: <a className="text-pink-300 underline" href="mailto:dreamlivevoicechatroom@gmail.com">dreamlivevoicechatroom@gmail.com</a></p>
    <article className="space-y-6 rounded-3xl border border-white/15 bg-white/5 p-6 leading-7 text-white/85 sm:p-10">{children}</article>
    <nav aria-label="Legal links" className="mt-8 flex flex-wrap gap-5 text-sm text-pink-300">
      <Link href="/privacy-policy">Privacy policy</Link><Link href="/terms-of-use">Terms of use</Link><Link href="/delete-account">Delete account</Link>
    </nav>
  </main>;
}
