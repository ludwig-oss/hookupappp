import { useEffect, useState } from 'react';
import { styleDropAPI, type DropPiece, type MonthDrop } from '../../api/styleDrops';

const HAIR_GUIDES = [
  ['kayra-theodore', 'Kayra Theodore'],
  ['guido-palau', 'Guido Palau'],
  ['chris-appleton', 'Chris Appleton'],
  ['jen-atkin', 'Jen Atkin'],
];

const OUTFIT_GUIDES = [
  ['wisdom-kaye', 'Wisdom Kaye'],
  ['tom-ford', 'Tom Ford'],
  ['virgil-abloh', 'Virgil Abloh'],
  ['bella-hadid', 'Bella Hadid'],
];

export default function MonthlyDrop({
  part,
  onPreview,
}: {
  part: 'hair' | 'outfit';
  onPreview?: (piece: DropPiece) => void;
}) {
  const [drop, setDrop] = useState<MonthDrop | null>(null);
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [guideId, setGuideId] = useState(part === 'hair' ? HAIR_GUIDES[0][0] : OUTFIT_GUIDES[0][0]);
  const guides = part === 'hair' ? HAIR_GUIDES : OUTFIT_GUIDES;

  const load = () => {
    void styleDropAPI.get().then(setDrop).catch(() => setNotice('The monthly drop needs the local API.'));
  };

  useEffect(load, []);

  const pieces = (drop?.pieces || []).filter((item) => item.kind === part);

  const tryPiece = (piece: DropPiece) => {
    void styleDropAPI.tryPiece(piece.id).then((result) => {
      setDrop((prev) =>
        prev
          ? {
              ...prev,
              triesUsed: result.triesUsed,
              paid: result.paid,
              triesLeft: result.triesLeft ?? prev.triesLeft,
            }
          : prev
      );
      if (!result.allowed) {
        setNotice(`Two free tries are used. €${result.priceEur} opens the rest. Guides keep 80%. The app keeps 20%.`);
        return;
      }
      setNotice(result.paid ? 'This month is open.' : `${result.triesLeft ?? 0} free tries left.`);
      onPreview?.(piece);
    });
  };

  const pay = () => {
    void styleDropAPI.unlock().then((result) => {
      setNotice(`Paid €${result.priceEur}. Guides receive €${result.guideShareEur}. The app keeps €${result.appShareEur}.`);
      load();
    });
  };

  const filePiece = () => {
    void styleDropAPI
      .submit({ kind: part, name, guideId })
      .then(() => {
        setName('');
        setNotice('Filed for this month.');
        load();
      })
      .catch(() => setNotice('That piece was not filed.'));
  };

  return (
    <section className="ag-drop">
      <header>
        <strong>{part === 'hair' ? 'Hair drop' : 'Outfit drop'}</strong>
        <span>{drop ? `${drop.month} · ${drop.daysLeft} days left` : 'This month'}</span>
      </header>
      <p>
        Two tries are free. After that the month is €{drop?.priceEur ?? 9}. The guides who file the hair and the outfits
        keep 80%. The app keeps 20%.
      </p>
      {drop && (
        <p className="ag-drop-remind">
          {drop.reminders.hairDue.length} hair guides and {drop.reminders.outfitDue.length} outfit guides still owe a
          piece. {drop.reminders.message}
        </p>
      )}
      <ul>
        {pieces.map((piece) => (
          <li key={piece.id}>
            <button type="button" onClick={() => tryPiece(piece)}>
              <b>{piece.name}</b>
              <em>
                {piece.guideName}
                {piece.note ? ` · ${piece.note}` : ''}
              </em>
            </button>
          </li>
        ))}
      </ul>
      {drop && !drop.paid && drop.triesUsed >= drop.freeTries && (
        <button type="button" onClick={pay}>
          Pay €{drop.priceEur} for this month
        </button>
      )}
      <div className="ag-drop-file">
        <select value={guideId} onChange={(e) => setGuideId(e.target.value)}>
          {guides.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <input value={name} placeholder={part === 'hair' ? 'New hairstyle' : 'New outfit'} onChange={(e) => setName(e.target.value)} />
        <button type="button" onClick={filePiece} disabled={name.trim().length < 2}>
          File before the month ends
        </button>
      </div>
      {notice && <p>{notice}</p>}
    </section>
  );
}
