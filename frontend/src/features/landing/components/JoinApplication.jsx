import React, { useState } from 'react';
import { ArrowRight, Check, Mail, Phone, UserRound, X } from 'lucide-react';
import { postJson } from '../../../services/api.js';

const joinApplicationStyles = `
.join-application-shell {
  position: relative;
  width: min(100%, 780px);
  height: min(590px, calc(100vh - 32px));
  overflow: hidden;
  border: 1px solid #dce2ed;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 24px 80px #11182738, 0 0 0 1px #ffffff80;
  font-family: Manrope, sans-serif;
}
.join-application-shell > button {
  z-index: 5;
  border-color: #ffffff80;
  background: #fff;
  color: #263248;
}
.join-application-shell > div {
  position: relative;
  z-index: 1;
  height: 100%;
}
.join-application-aside {
  position: relative;
  order: 1;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  clip-path: polygon(0 0, 82% 0, 100% 100%, 0 100%);
  background: linear-gradient(135deg, rgb(62 55 82 / 94%) 0%, rgb(31 30 47 / 94%) 100%);
  padding: 18px 58px 26px 34px;
  text-align: left;
}
.join-application-aside > .join-application-brand {
  position: absolute;
  top: 2px;
  left: 4px;
  width: 148px;
  height: 98px;
  object-fit: cover;
  object-position: center;
  text-align: left;
}
.join-application-illustration {
  display: block;
  width: min(100%, 225px);
  height: 205px;
  margin: -2px auto 0;
  object-fit: contain;
}
.join-application-aside-copy {
  width: 250px;
  margin-left: 0;
  text-align: left;
}
.join-application-benefits {
  width: 250px;
  margin: 22px 0 0;
  text-align: left;
}
.join-application-benefits > p {
  justify-content: flex-start;
}
.join-application-form {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  order: 2;
  justify-content: center;
  overflow-y: auto;
  background: #fff;
  color: #1b2233;
}
.join-application-form > h1,
.join-application-form > p,
.join-application-form > div,
.join-application-form > label,
.join-application-form > button {
  max-width: 100%;
}
.join-application-form input,
.join-application-form select,
.join-application-form textarea {
  border-radius: 6px;
}
.join-application-form button[type='button'],
.join-application-form button[type='submit'] {
  border-radius: 7px;
}
@media (min-width: 768px) {
  .join-application-shell > div {
    grid-template-columns: 1.1fr .9fr;
  }
}
@media (max-width: 767px) {
  .join-application-shell {
    height: auto;
    max-height: calc(100vh - 32px);
    overflow-y: auto;
  }
  .join-application-form {
    min-height: 100%;
  }
}
`;

const applicationSteps = [
  { eyebrow: 'Start your application', title: 'Tell us a little about yourself.' },
  { eyebrow: 'Find your fit', title: 'Where are you in your career?' },
  { eyebrow: 'Your experience', title: 'What does your work look like today?' },
  { eyebrow: 'Your foundation', title: 'Tell us about your education.' },
  { eyebrow: 'Your motivation', title: 'What would you like to achieve?' },
  { eyebrow: 'Your goals', title: 'What are you expecting from this course?' },
];

const experienceOptions = ['Currently studying', '0-1 years', '1-2 years', '2-4 years', '4-8 years', '8-10 years', '10-12 years', '12+ years'];
const qualificationOptions = ['Diploma', 'Associate Degree', "Bachelor's Degree", "Master's Degree", 'Ph.D', 'Others'];
const specializationOptions = ['Architecture', 'Civil Engineering', 'Mechanical Engineering', 'Electrical Engineering'];
const expectationOptions = ['Upskilling', 'Getting a new job role', 'Growth in current job', 'Setup/improve my freelancing', 'Setup/improve my business', 'Preparing for higher education', 'Others'];

function ChoiceList({ label, options, value, onChange }) {
  return (
    <fieldset className="mt-5">
      <legend className="text-sm font-bold text-[#6048b7]">{label}<span className="text-[#e85b68]">*</span></legend>
      <div className="mt-2 grid gap-2">
        {options.map((option) => (
          <label key={option} className={`flex min-h-10 cursor-pointer items-center rounded-none border px-4 text-[13px] transition-colors ${value === option ? 'border-[#7c5cff] bg-[#e8e2ff] text-[#49358a]' : 'border-[#d7dbe6] bg-white text-[#24324b] hover:border-[#9b88ed]'}`}>
            <input className="sr-only" type="radio" name={label} value={option} checked={value === option} onChange={(event) => onChange(event.target.value)} />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function JoinApplication({ onClose, onComplete }) {
  const [submitted, setSubmitted] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    requestType: 'general',
    accountIdentifier: '',
    body: '',
    specialization: '',
    profile: 'Student',
    consent: false,
  });
  const [error, setError] = useState('');

  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const isAccountRecovery = form.requestType === 'account_recovery';
    if (!form.name.trim() || !form.phone.trim() || !form.email.trim() || (!isAccountRecovery && !form.specialization) || (isAccountRecovery && !form.body.trim()) || !form.consent) {
      setError('Please complete all required fields.');
      return;
    }
    if (!/^\d{10}$/.test(form.phone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const result = await postJson('/api/support/contact', {
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        body: form.body.trim(),
        source: 'footer_contact_form',
        consentToContact: form.consent,
      });
      const message = result.message || 'Thank you. Our course counsellor will contact you shortly.';
      setSubmittedMessage(message);
      setSubmitted(true);
      onComplete(message);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to send your details. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (submitted) {
    return (
      <div className="fixed inset-0 z-[70] grid place-items-center bg-[#10101b66] p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
        <section className="relative w-full max-w-[390px] overflow-hidden rounded-xl border border-[#dfe3ea] bg-white text-center shadow-[0_18px_55px_rgba(9,39,68,0.22)]" role="dialog" aria-modal="true" aria-labelledby="contact-success-title">
          <button className="absolute right-4 top-5 grid size-8 place-items-center rounded-full border border-[#dfe3ea] text-[#092744] transition-colors hover:bg-[#f6f7fb]" onClick={onClose} aria-label="Close contact form"><X size={16} /></button>
          <div className="px-7 pb-6 pt-8">
            <span className="mx-auto grid size-12 place-items-center rounded-full border border-[#b9eee0] bg-[#edf9f6] text-[#168d73]"><Check size={24} strokeWidth={2.2} /></span>
            <h2 id="contact-success-title" className="mt-4 font-[Manrope] text-[22px] font-bold leading-tight tracking-[-0.02em] text-[#092744]">We received your details</h2>
            <p className="mx-auto mt-2 max-w-[300px] text-sm leading-6 text-[#686674]">{submittedMessage}</p>
            <button type="button" className="mt-5 min-h-11 w-full rounded-lg bg-[#7A1F2B] text-sm font-bold text-white transition-colors hover:bg-[#641a25]" onClick={onClose}>Close</button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-[#10101b66] p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <style>{joinApplicationStyles}</style>
      <section className="relative w-full max-w-[430px] overflow-hidden rounded-2xl border border-[#dfe3ea] bg-white shadow-[0_24px_80px_rgba(9,39,68,0.28)]" role="dialog" aria-modal="true" aria-labelledby="join-application-title">
        <button className="absolute right-4 top-6 grid size-9 place-items-center rounded-full border border-[#dfe3ea] bg-white text-[#092744] transition-colors hover:bg-[#f6f7fb]" onClick={onClose} aria-label="Close contact form"><X size={17} /></button>
        <form className="p-5 sm:p-7" onSubmit={submit} aria-busy={busy}>
          <h1 id="join-application-title" className="pr-10 font-[Manrope] text-[25px] font-bold leading-tight tracking-[-0.03em] text-[#092744]">
            {form.requestType === 'account_recovery'
              ? <>Login &amp; <span className="text-[#7A1F2B]">account recovery</span></>
              : <>Talk to a <span className="text-[#7A1F2B]">BIM Expert</span></>}
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#686674]">{form.requestType === 'account_recovery' ? 'Share your contact details and we will help you regain access to your account.' : 'Get career guidance and course details for your goals.'}</p>

          <div className="mt-5 grid gap-3">
            <label className="relative block">
              <UserRound aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A1F2B]" size={18} />
              <input className="h-12 w-full rounded-xl border border-[#dfe3ea] bg-white pl-11 pr-4 text-sm text-[#092744] outline-none placeholder:text-[#8e899b] focus:border-[#7A1F2B] focus:ring-2 focus:ring-[#7A1F2B]/10" placeholder="Full name*" autoComplete="name" required maxLength={120} value={form.name} onChange={(event) => update('name', event.target.value)} />
            </label>
            <label className="relative block">
              <Mail aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A1F2B]" size={18} />
              <input className="h-12 w-full rounded-xl border border-[#dfe3ea] bg-white pl-11 pr-4 text-sm text-[#092744] outline-none placeholder:text-[#8e899b] focus:border-[#7A1F2B] focus:ring-2 focus:ring-[#7A1F2B]/10" placeholder="Email address*" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={(event) => update('email', event.target.value)} />
            </label>
            <label className="relative block">
              <Phone aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A1F2B]" size={18} />
              <input
                className="h-12 w-full rounded-xl border border-[#dfe3ea] bg-white pl-11 pr-4 text-sm text-[#092744] outline-none placeholder:text-[#8e899b] focus:border-[#7A1F2B] focus:ring-2 focus:ring-[#7A1F2B]/10"
                placeholder="Mobile number*"
                type="tel"
                inputMode="numeric"
                pattern="[0-9]{10}"
                required
                maxLength={10}
                autoComplete="tel"
                value={form.phone}
                onChange={(event) => update('phone', event.target.value.replace(/\D/g, '').slice(0, 10))}
              />
            </label>
            <label className="block text-sm font-bold text-[#092744]">
              What do you need help with?
              <select
                className="mt-2 h-12 w-full rounded-xl border border-[#dfe3ea] bg-white px-4 text-sm font-normal text-[#092744] outline-none focus:border-[#7A1F2B] focus:ring-2 focus:ring-[#7A1F2B]/10"
                value={form.requestType}
                onChange={(event) => {
                  const requestType = event.target.value;
                  setForm((current) => ({
                    ...current,
                    requestType,
                    accountIdentifier: requestType === 'account_recovery' ? current.accountIdentifier : '',
                    body: requestType === 'account_recovery' ? current.body : '',
                  }));
                }}
              >
                <option value="general">Course and career guidance</option>
                <option value="account_recovery">Login &amp; account recovery</option>
              </select>
            </label>
            {form.requestType === 'account_recovery' ? (
              <>
                <label className="block text-sm font-bold text-[#092744]">
                  Account email or phone (if remembered)
                  <input
                    autoComplete="username"
                    className="mt-2 h-12 w-full rounded-xl border border-[#dfe3ea] bg-white px-4 text-sm font-normal text-[#092744] outline-none placeholder:text-[#8e899b] focus:border-[#7A1F2B] focus:ring-2 focus:ring-[#7A1F2B]/10"
                    maxLength={254}
                    value={form.accountIdentifier}
                    onChange={(event) => update('accountIdentifier', event.target.value)}
                    placeholder="Email or phone with country code"
                  />
                </label>
                <label className="block text-sm font-bold text-[#092744]">
                  Describe your login issue*
                  <textarea
                    className="mt-2 min-h-24 w-full resize-y rounded-xl border border-[#dfe3ea] bg-white px-4 py-3 text-sm font-normal leading-6 text-[#092744] outline-none placeholder:text-[#8e899b] focus:border-[#7A1F2B] focus:ring-2 focus:ring-[#7A1F2B]/10"
                    maxLength={10000}
                    required
                    value={form.body}
                    onChange={(event) => update('body', event.target.value)}
                    placeholder="Tell us what is preventing you from signing in"
                  />
                </label>
                <p className="m-0 text-xs leading-5 text-[#686674]">The email and phone above are for contacting you. Never share your password or one-time code.</p>
              </>
            ) : (
              <select className="h-12 w-full rounded-xl border border-[#dfe3ea] bg-white px-4 text-sm text-[#092744] outline-none focus:border-[#7A1F2B] focus:ring-2 focus:ring-[#7A1F2B]/10" required value={form.specialization} onChange={(event) => update('specialization', event.target.value)}>
                <option value="">Select Specialisation*</option>
                {specializationOptions.map((option) => <option key={option}>{option}</option>)}
              </select>
            )}
          </div>

          {form.requestType !== 'account_recovery' && (
            <fieldset className="mt-4">
              <legend className="text-sm font-bold text-[#092744]">I'm a?*</legend>
              <div className="mt-2 grid grid-cols-3 gap-2 max-[420px]:grid-cols-1">
                {['Student', 'Graduate', 'Professional'].map((profile) => (
                  <label key={profile} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border text-sm font-semibold transition-colors ${form.profile === profile ? 'border-[#7A1F2B] bg-[#f8eeee] text-[#7A1F2B]' : 'border-[#dfe3ea] bg-white text-[#092744] hover:border-[#b8a5aa]'}`}>
                    <input className="sr-only" type="radio" name="profile" value={profile} checked={form.profile === profile} onChange={(event) => update('profile', event.target.value)} />
                    {profile}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <label className="mt-4 flex items-start gap-2 text-xs leading-5 text-[#686674]">
            <input className="mt-1 accent-[#7A1F2B]" type="checkbox" required checked={form.consent} onChange={(event) => update('consent', event.target.checked)} />
            I agree to be contacted by SCS Academy about {form.requestType === 'account_recovery' ? 'this account recovery request' : 'suitable programs'}.
          </label>

          {error && <p className="mt-3 text-sm font-semibold text-[#b8334a]" role="alert">{error}</p>}
          <button type="submit" disabled={busy} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#7A1F2B] text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-[#641a25] hover:shadow-[0_10px_24px_rgba(122,31,43,0.24)] disabled:cursor-not-allowed disabled:opacity-60">
            {busy ? 'Submitting…' : 'Submit'} {!busy && <ArrowRight size={17} />}
          </button>
          <p className="mt-3 text-center text-[11px] leading-5 text-[#8e899b]">
            By submitting, you agree to our <a className="font-semibold text-[#6048b7] underline" href="/terms-and-conditions">Terms</a> and <a className="font-semibold text-[#6048b7] underline" href="/privacy-policy">Privacy Policy</a>.
          </p>
        </form>
      </section>
    </div>
  );
}

export default JoinApplication;

