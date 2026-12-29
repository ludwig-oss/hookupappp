import { useMemo, useState } from 'react';
import './PartnershipSuite.css';

function money(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

export default function CoupleBlueprintPanel() {
  const [incomeA, setIncomeA] = useState(3200);
  const [incomeB, setIncomeB] = useState(2400);
  const [mode, setMode] = useState<'seventy' | 'proportional' | 'custom'>('seventy');
  const [customA, setCustomA] = useState(70);
  const [homeHours, setHomeHours] = useState(12);
  const [careHours, setCareHours] = useState(8);
  const [supportHours, setSupportHours] = useState(6);
  const [hourlyValue, setHourlyValue] = useState(18);
  const [dateNights, setDateNights] = useState(4);
  const [dateCost, setDateCost] = useState(45);
  const [travelMonthly, setTravelMonthly] = useState(120);
  const [savingsTarget, setSavingsTarget] = useState(400);
  const [breach, setBreach] = useState(false);
  const [breachShift, setBreachShift] = useState(20);
  const [monthsSaved, setMonthsSaved] = useState(12);

  const splitA = mode === 'proportional'
    ? Math.round((incomeA / Math.max(1, incomeA + incomeB)) * 100)
    : customA;
  const splitB = 100 - splitA;
  const pool = incomeA + incomeB;
  const futureFund = pool * 0.25;
  const housing = futureFund / 3;
  const health = futureFund / 3;
  const emergency = futureFund / 3;
  const nonMoney = (homeHours + careHours + supportHours) * hourlyValue;
  const lifestyle = dateNights * dateCost + travelMonthly + savingsTarget;
  const savedPool = futureFund * monthsSaved;
  const shareA = savedPool * (splitA / 100);
  const shareB = savedPool * (splitB / 100);
  const bonus = breach ? savedPool * (breachShift / 100) : 0;

  const buckets = useMemo(
    () => [
      { label: 'Housing / Home Deposit Fund', value: housing },
      { label: 'Health & Family Insurance', value: health },
      { label: 'Emergency Safety Net', value: emergency },
    ],
    [housing, health, emergency]
  );

  return (
    <section className="partnership-suite couple-blueprint">
      <h3>Couple Blueprint & Financial Split Simulator</h3>
      <p className="blueprint-note">
        Educational planning simulator to spark honest money conversations—consult a licensed legal/financial advisor for formal agreements.
      </p>
      <div className="blueprint-grid">
        <label>Partner A monthly income<input type="number" value={incomeA} onChange={(e) => setIncomeA(Number(e.target.value) || 0)} /></label>
        <label>Partner B monthly income<input type="number" value={incomeB} onChange={(e) => setIncomeB(Number(e.target.value) || 0)} /></label>
      </div>
      <div className="mode-switch">
        <button type="button" className={mode === 'seventy' ? 'is-active' : ''} onClick={() => { setMode('seventy'); setCustomA(70); }}>70 / 30 split</button>
        <button type="button" className={mode === 'proportional' ? 'is-active' : ''} onClick={() => setMode('proportional')}>Proportional income</button>
        <button type="button" className={mode === 'custom' ? 'is-active' : ''} onClick={() => setMode('custom')}>Custom</button>
      </div>
      {mode !== 'proportional' && (
        <label>Partner A contribution %
          <input type="range" min={0} max={100} value={customA} onChange={(e) => setCustomA(Number(e.target.value))} />
          {customA}% / {100 - customA}%
        </label>
      )}
      <p>Current split: Partner A {splitA}% · Partner B {splitB}%</p>
      <h4>25% Future Fund</h4>
      <p>A quarter of the pooled monthly income ({money(futureFund)}) is set aside automatically.</p>
      <div className="bucket-grid">
        {buckets.map((bucket) => (
          <div key={bucket.label} className="bucket-card">
            <strong>{bucket.label}</strong>
            <div className="meter"><span style={{ width: '33%' }} /></div>
            <span>{money(bucket.value)}</span>
          </div>
        ))}
      </div>
      <h4>Fair separation snapshot</h4>
      <label>Months of saving modeled
        <input type="number" min={1} max={120} value={monthsSaved} onChange={(e) => setMonthsSaved(Number(e.target.value) || 1)} />
      </label>
      <p>If savings were divided by contribution, Partner A would receive {money(shareA)} and Partner B {money(shareB)} from a {money(savedPool)} pool.</p>
      <label className="breach-toggle">
        <input type="checkbox" checked={breach} onChange={(e) => setBreach(e.target.checked)} />
        Infidelity / Breach-of-Trust Clause
      </label>
      {breach && (
        <>
          <p className="blueprint-note">
            Educational disclaimer: this optional clause is a conversation prompt, not a legal contract. Formal agreements need a licensed advisor and verified facts.
          </p>
          <label>Protective reallocation {breachShift}%
            <input type="range" min={15} max={25} value={breachShift} onChange={(e) => setBreachShift(Number(e.target.value))} />
          </label>
          <p>If a formal agreement and verified proof of breach were established, {money(bonus)} could shift to the faithful partner.</p>
        </>
      )}
      <h4>Non-monetary contribution estimator</h4>
      <div className="blueprint-grid">
        <label>Domestic hours / week<input type="number" value={homeHours} onChange={(e) => setHomeHours(Number(e.target.value) || 0)} /></label>
        <label>Childcare hours / week<input type="number" value={careHours} onChange={(e) => setCareHours(Number(e.target.value) || 0)} /></label>
        <label>Support hours / week<input type="number" value={supportHours} onChange={(e) => setSupportHours(Number(e.target.value) || 0)} /></label>
        <label>Hourly value<input type="number" value={hourlyValue} onChange={(e) => setHourlyValue(Number(e.target.value) || 0)} /></label>
      </div>
      <p>Unpaid weekly contribution valued at {money(nonMoney)} · monthly {money(nonMoney * 4)}.</p>
      <h4>12-month lifestyle & date budget</h4>
      <div className="blueprint-grid">
        <label>Date nights / month<input type="number" value={dateNights} onChange={(e) => setDateNights(Number(e.target.value) || 0)} /></label>
        <label>Cost per date<input type="number" value={dateCost} onChange={(e) => setDateCost(Number(e.target.value) || 0)} /></label>
        <label>Travel set-aside<input type="number" value={travelMonthly} onChange={(e) => setTravelMonthly(Number(e.target.value) || 0)} /></label>
        <label>Monthly savings target<input type="number" value={savingsTarget} onChange={(e) => setSavingsTarget(Number(e.target.value) || 0)} /></label>
      </div>
      <p>Together this plan uses {money(lifestyle)} per month · {money(lifestyle * 12)} across 12 months.</p>
    </section>
  );
}
