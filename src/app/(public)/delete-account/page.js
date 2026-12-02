import LegalLayout from '@/components/LegalLayout';
export const metadata = { title: 'Delete Account | Dream Live', description: 'Request deletion of your Dream Live account and associated data.' };
export default function DeleteAccountPage() {
  const request = 'mailto:dreamlivevoicechatroom@gmail.com?subject=Dream%20Live%20account%20deletion%20request&body=Dream%20Live%20ID%3A%20%0AAccount%20email%20(if%20linked)%3A%20%0A';
  return <LegalLayout title="Delete your Dream Live account">
    <p>You can request deletion of your Dream Live account and associated data without signing in to this website.</p>
    <ol className="list-decimal space-y-3 pl-5"><li>Email <a className="underline" href={request}>dreamlivevoicechatroom@gmail.com</a> with the subject “Dream Live account deletion request”.</li><li>Include your Dream Live ID and, if linked, the email address used for your account. Do not send your password or a verification code.</li><li>Our support team may ask you to verify ownership before handling the request and will respond to your email.</li></ol>
    <p>You can also find the account deletion option in the app under Profile → Settings → Delete account.</p>
    <section><h2 className="text-xl font-semibold text-white">Data and retention</h2><p>The request concerns your account and associated personal data, including profile information and activity. Records may need to be retained for security, fraud prevention, disputes or legal obligations. See the <a className="underline" href="/privacy-policy">Privacy Policy</a> for details.</p></section>
    <a className="inline-block rounded-xl bg-fuchsia-600 px-5 py-3 font-semibold text-white" href={request}>Email a deletion request</a>
  </LegalLayout>;
}
