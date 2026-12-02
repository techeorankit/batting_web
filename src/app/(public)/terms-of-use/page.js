import LegalLayout from '@/components/LegalLayout';
export const metadata = { title: 'Terms of Use | Dream Live' };
export default function TermsOfUsePage() {
  return <LegalLayout title="Terms of Use">
    <p>These terms apply to your use of Dream Live. If you do not agree, do not use the service.</p>
    <section><h2 className="text-xl font-semibold text-white">Accounts</h2><p>Provide accurate information, keep your login secure and use the service only if you meet applicable age requirements. You are responsible for activity on your account.</p></section>
    <section><h2 className="text-xl font-semibold text-white">Community conduct</h2><p>Respect other users. Do not harass, impersonate, scam, exploit minors, share unlawful content or interfere with the service. We may investigate reports and restrict accounts or content when necessary.</p></section>
    <section><h2 className="text-xl font-semibold text-white">Content and live features</h2><p>You are responsible for content you share and must have the rights needed to share it. Other users may see or interact with public profiles, live rooms and posts. Report inappropriate content through the app or contact support.</p></section>
    <section><h2 className="text-xl font-semibold text-white">Purchases and virtual items</h2><p>Prices and feature availability are displayed before a transaction. Virtual coins, gifts and other items are subject to the app rules and the terms of the payment provider or app store used for purchase. Do not assume virtual items can be exchanged for cash unless the service expressly offers that option.</p></section>
    <section><h2 className="text-xl font-semibold text-white">Support and privacy</h2><p>For help contact <a className="underline" href="mailto:dreamlivevoicechatroom@gmail.com">dreamlivevoicechatroom@gmail.com</a>. See our <a className="underline" href="/privacy-policy">Privacy Policy</a> for information about data and our <a className="underline" href="/delete-account">account deletion page</a> to request deletion.</p></section>
  </LegalLayout>;
}
