// The Methods page's citations: each published source the claims register (sites/sir/CLAIMS.md) cites, by a short key,
// with the name the page prints and its address; and, for each claim id, the source its row names. A sentence of the
// Methods copy that carries claim ids prints its sources after it. A citation is a reference, not a number, so it lives
// here, outside the copy (which holds no digit). sites/sir/test/methods.test.js holds each address to its rows' source.
export const SOURCES = Object.freeze({
  sirGuide: { label: 'CDC, NHSN SIR guide', href: 'https://www.cdc.gov/nhsn/2022rebaseline/sir-guide.pdf' },
  sirChange: { label: 'CDC, How will my SIR change?', href: 'https://www.cdc.gov/nhsn/2022rebaseline/How-Will-My-SIR-Change.pdf' },
  publish: { label: 'CDC, for groups that publish SIRs', href: 'https://www.cdc.gov/nhsn/pdfs/rebaseline/Groups-Organizations-Use-Publish-SIRs.pdf' },
  faq: { label: 'CDC, rebaseline FAQs', href: 'https://www.cdc.gov/nhsn/pdfs/rebaseline/HAI-Rebaseline-FAQs.pdf' },
  topic: { label: 'CMS, Care Compare complications and deaths', href: 'https://data.cms.gov/provider-data/topics/hospitals/complications-deaths' },
  dataset: { label: 'CMS, HAI hospital dataset 77hc-ibv8', href: 'https://data.cms.gov/provider-data/dataset/77hc-ibv8' },
  footnotes: { label: 'CMS, footnote crosswalk', href: 'https://data.cms.gov/provider-data/sites/default/files/resources/f29bb7c812e242f6edfef0a4b7d0eaca_1760630713/Footnote_Crosswalk.csv' },
  qnHai: { label: 'QualityNet, HAI measures', href: 'https://qualitynet.cms.gov/inpatient/measures/hai' },
  qnHac: { label: 'QualityNet, HAC Reduction Program', href: 'https://qualitynet.cms.gov/inpatient/hac' },
  qnHacMeasures: { label: 'QualityNet, HACRP measures', href: 'https://qualitynet.cms.gov/inpatient/hac/measures' },
  qnHacParticipation: { label: 'QualityNet, HACRP participation', href: 'https://qualitynet.cms.gov/inpatient/hac/participation' },
  qnHacPayment: { label: 'QualityNet, HACRP payment', href: 'https://qualitynet.cms.gov/inpatient/hac/payment' },
  qnHacMethod: { label: 'QualityNet, HACRP methodology', href: 'https://qualitynet.cms.gov/inpatient/hac/methodology' },
  qnHvbp: { label: 'QualityNet, HVBP participation', href: 'https://qualitynet.cms.gov/inpatient/hvbp/participation' },
  qnHvbpMeasures: { label: 'QualityNet, HVBP measures', href: 'https://qualitynet.cms.gov/inpatient/hvbp/measures' },
  cfr165: { label: '42 CFR 412.165', href: 'https://www.ecfr.gov/current/title-42/section-412.165' },
  cfr160: { label: '42 CFR 412.160', href: 'https://www.ecfr.gov/current/title-42/section-412.160' },
  rule2026: { label: 'FY2026 IPPS final rule', href: 'https://www.federalregister.gov/documents/2025/08/04/2025-14681/' },
  rule2027: { label: 'FY2027 IPPS final rule', href: 'https://www.federalregister.gov/documents/2026/08/04/2026-15833/' },
});

// Each claim id the Methods copy may cite, by the source its register row names.
const BY_SOURCE = {
  sirGuide: ['SIR-01', 'SIR-06', 'SIR-09', 'SIR-13', 'SIR-42'],
  sirChange: ['SIR-11', 'SIR-31', 'SIR-32', 'SIR-33', 'SIR-54'],
  publish: ['SIR-05', 'SIR-10', 'SIR-41'],
  faq: ['SIR-43'],
  topic: ['SIR-02', 'SIR-08', 'SIR-49'],
  dataset: ['SIR-44'],
  footnotes: ['SIR-07', 'SIR-28', 'SIR-29', 'SIR-30'],
  qnHai: ['SIR-03', 'SIR-04', 'SIR-23', 'SIR-25', 'SIR-46'],
  qnHac: ['SIR-24', 'SIR-51'],
  qnHacMeasures: ['SIR-16', 'SIR-22'],
  qnHacParticipation: ['SIR-14', 'SIR-35', 'SIR-40'],
  qnHacPayment: ['SIR-15'],
  qnHacMethod: ['SIR-38'],
  qnHvbp: ['SIR-17', 'SIR-27', 'SIR-34', 'SIR-36', 'SIR-47'],
  qnHvbpMeasures: ['SIR-39'],
  cfr165: ['SIR-18'],
  cfr160: ['SIR-37'],
  rule2026: ['SIR-26', 'SIR-50'],
  rule2027: ['SIR-48'],
};
export const CLAIM_SOURCE = Object.freeze(Object.fromEntries(Object.entries(BY_SOURCE).flatMap(([key, ids]) => ids.map((id) => [id, key]))));

// The hash's name, which has a digit, so copy writes {hash}.
export const HASH_NAME = 'SHA-256';
