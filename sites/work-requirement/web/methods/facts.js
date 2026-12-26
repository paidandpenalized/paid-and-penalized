// The counts and names the Methods page states, read from the scenario file (data: loadMedicaid()'s result). Pure.
//   scenario      hospitals in a scenario state (class 'scenario')
//   byClass       hospitals by class: the file's cls values (scenario, not_expansion, no_viii_group, all_payer,
//                 territory, no_cost_report), each a count
//   states        state and territory names by class, in name order (no_cost_report is a hospital's class, not a state's)
//   latest4       the names of the states whose expansion share reads CMS-64's latest four quarters (viii_basis 'latest4')
//   periods(code) a state's scenario hospitals' cost report periods, [{ begin, end }] (ISO dates)
//   flagged(f)    the scenario hospitals whose flags include f
//   filingErrors  the scenario hospitals screened out as filing errors: Medicaid revenue below zero, or above the
//                 hospital's patient revenue (engine: exposure.py hospital_base, `scored` false)
//   safetyNet     hospitals our safety-net flag marks (a non-empty `safety_net` list of reasons; null without a cost
//                 report): { all: every class, Maryland's included; scenario: those in a scenario state }
export function methodsFacts(data) {
  const col = Object.fromEntries(data.columns.map((name, i) => [name, i]));
  const rows = [...data.hospitals.values()];
  const byClass = {};
  for (const r of rows) byClass[r[col.cls]] = (byClass[r[col.cls]] ?? 0) + 1;
  const states = {};
  for (const st of Object.values(data.states)) (states[st.cls] ??= []).push(st.name);
  for (const list of Object.values(states)) list.sort((a, b) => a.localeCompare(b, 'en-US'));
  const scenario = rows.filter((r) => r[col.cls] === 'scenario');
  const flagged = (flag) => scenario.filter((r) => r[col.flags].includes(flag)).length;
  const isSafetyNet = (r) => Array.isArray(r[col.safety_net]) && r[col.safety_net].length > 0;
  return {
    scenario: scenario.length,
    byClass,
    states,
    latest4: Object.values(data.states).filter((st) => st.viii_basis === 'latest4').map((st) => st.name).sort((a, b) => a.localeCompare(b, 'en-US')),
    periods: (code) => scenario.filter((r) => r[col.state] === code).map((r) => ({ begin: r[col.period_begin], end: r[col.period_end] })),
    flagged,
    filingErrors: scenario.filter((r) => !r[col.scored]).length,
    safetyNet: { all: rows.filter(isSafetyNet).length, scenario: scenario.filter(isSafetyNet).length },
  };
}
