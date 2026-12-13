import type { ReactNode } from 'react';
import type { SafetyNotice } from '../../core/energy';

const linkClass = 'font-semibold underline';

const MESSAGES: Record<SafetyNotice, ReactNode> = {
  'underweight-no-deficit': (
    <>Your BMI is below 18.5, so we haven't set a calorie deficit. We're showing maintenance targets instead. Please speak to a GP or registered dietitian before trying to lose weight.</>
  ),
  'pregnancy-no-deficit': (
    <>
      Because you're pregnant or breastfeeding, we're showing maintenance targets only. See the{' '}
      <a className={linkClass} href="https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/" target="_blank" rel="noreferrer">
        NHS guidance on healthy eating in pregnancy
      </a>{' '}
      and speak to your midwife, GP or health visitor.
    </>
  ),
  'calorie-floor-applied': (
    <>Your goal would have put your target below your BMR (the energy your body uses at rest). We've raised it to your BMR, because going lower isn't recommended without professional support.</>
  ),
};

export function SafetyNotices({ notices }: { notices: SafetyNotice[] }) {
  if (notices.length === 0) return null;
  return (
    <div className="space-y-3">
      {notices.map((n) => (
        <p key={n} className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950">{MESSAGES[n]}</p>
      ))}
    </div>
  );
}

export function EatingDisorderNote() {
  return (
    <p className="text-sm text-slate-600 dark:text-slate-400">
      If you're worried about your relationship with food, confidential support is available from{' '}
      <a className={linkClass} href="https://www.beateatingdisorders.org.uk/" target="_blank" rel="noreferrer">Beat, the UK eating disorder charity</a>.
    </p>
  );
}
