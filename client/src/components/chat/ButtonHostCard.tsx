import type { IcebreakerPrompt } from '../../api/chat';

const CATEGORY_LABEL = {
  playful: 'Playful',
  deep: 'Deep',
  debate: 'Debate',
} as const;

function statusLine(prompt: IcebreakerPrompt): string {
  if (prompt.youAnswered && prompt.theyAnswered) return 'Both of you answered. Ask for a follow-up.';
  if (prompt.youAnswered) return 'You answered. Waiting on them.';
  if (prompt.theyAnswered) return 'They answered. Your turn.';
  return 'Both of you answer this one.';
}

export default function ButtonHostCard({
  prompt,
  busy,
  note,
  onSpin,
}: {
  prompt: IcebreakerPrompt | null;
  busy: boolean;
  note: string;
  onSpin: () => void;
}) {
  return (
    <div className="button-host-card">
      <div className="button-host-kicker">The Button</div>
      {prompt ? (
        <>
          <div className="button-host-category">{CATEGORY_LABEL[prompt.category]}</div>
          <p className="button-host-question">{prompt.question}</p>
          <p className="button-host-status">{statusLine(prompt)}</p>
        </>
      ) : (
        <p className="button-host-question">Tap Ask The Button for a question built from both profiles.</p>
      )}
      {note ? <p className="button-host-note">{note}</p> : null}
      <button type="button" className="button-host-spin" onClick={onSpin} disabled={busy}>
        {busy ? 'Asking…' : prompt ? 'Spin another question' : 'Ask The Button'}
      </button>
    </div>
  );
}
