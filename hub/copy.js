// The hub's words (the front page's are hub/home/copy.js): the methods stub, the policy pages and the not-found page.
// No digit characters: numbers never live in copy files.
import { typesetCopy } from '../web/render/components.js';

// Typeset once (straight apostrophes and quotes to curly), as every page shows them.
export const COPY = typesetCopy({
  methodsDescription: 'How this site turns CMS public data into its pages, and what it calls an estimate.',
  methodsIntro: "How this site works with CMS's public data.",
  estimateHeading: 'What “estimate” means here',
  estimateWhat: "A number labeled “estimate” applies CMS's published method to CMS's public data, in a case where an input CMS used is not public.",
  estimateHow: "The result is close to CMS's but not exact, and the site says how close: for a value CMS publishes, the largest difference this site found from it; for dollars, which CMS doesn't publish hospital by hospital, how its estimates compare with hospitals' own cost reports.",
  estimateNot: "An estimate is never a made-up number, and it is never presented as CMS's own. CMS's published values are always shown as CMS published them.",
  // Where the method itself is: the family's dollar estimates on the hospital-acquired conditions Methods page (its
  // dollars section, {dollars}), and each program's own figures on its Methods page ({hacrp}, {hrrp}: links).
  methodsDollars: "The front page's and the hospital pages' dollar estimates are worked out step by step, and tested against hospitals' own cost reports, on the {dollars}.",
  dollarsLink: 'hospital-acquired conditions Methods page',
  methodsPrograms: "Each program's own figures, and how this site recomputes CMS's, are on its Methods page: {hacrp} and {hrrp}.",
  // How close the dollar estimates are (hub/pages.js closeSection, from the back-test in the dollar file's bands): the check,
  // its table (a row per figure: the net, then each program's name from web/site.js), what a likely range is, the nation,
  // and the limits. {fy}: the back-test's year; {share}: the share of misses a range spans; {above}/{below}: a miss.
  closeHeading: 'How close the dollar estimates are',
  closeCheck: "CMS doesn't publish what these programs move in dollars, hospital by hospital, so this site checked its method against a year already on the record. It ran the same estimate for FY{fy} and set each result beside what the hospital's own cost report recorded for that year, for the {hospitals} hospitals whose report covered exactly the federal year, October through September.",
  closeLead: "How far the estimates ran from the cost reports, figure by figure. Each figure counts the hospitals it could be compared for; the hospital-acquired conditions cut, only the hospitals CMS cut.",
  closeColFigure: 'Figure',
  closeColN: 'Hospitals compared',
  closeColMedian: 'The middle hospital',
  closeColMiddle: 'The middle {share} of hospitals',
  closeColBar: 'Estimate over cost report',
  closeKey: "In each bar, the box spans the middle {share} of hospitals, the solid tick is the middle hospital and the dotted line is the cost report's own figure.",
  closeNet: 'The net of the three programs',
  closeAbove: '{pct} above',
  closeBelow: '{pct} below',
  closeEven: 'even',
  closeMiddle: '{low} to {high}',
  closeLean: "Every figure's middle hospital came out above its cost report, so the estimates lean high, and each page's likely range carries that lean: it sits mostly below the estimate.",
  closeRange: "A hospital page's likely range applies its group's misses to the hospital's estimate: the middle {share} of how far the estimates for similar hospitals ran from their cost reports, with hospitals grouped by bed count and by whether they are sole community or Medicare-dependent hospitals. It shows how far off an estimate like it has run, not where the true figure must fall.",
  closeNation: "Added up, the misses largely cancel: the cost reports of the hospitals CMS cut came to {ratio} of what the method estimated for their cut.",
  // Value-based purchasing's pool (the dollar file's vbpPool): {fy}; {cms}: CMS's estimate of the pool (Table 16B);
  // {withhold}: the share withheld; {n}: the hospitals priced here that Table 16B lists; {modeled}: the same share of their
  // modeled base payments; {gap}: how much less that is than CMS's figure.
  closePool: "One more check, on value-based purchasing. CMS put the FY{fy} pool of incentive payments at about {cms}: the {withhold} withheld from the base payments of the hospitals in the program. The same {withhold} of the base payments estimated here for {n} of them comes to {modeled}, {gap} less. New-technology add-on payments, which are in CMS's base but not public hospital by hospital, explain part of the gap; the rest is not explained. A hospital's value-based purchasing dollars here, and the national figures that add them up, may run low by as much.",
  closeLimits: "The check covers one year, FY{fy}, and only hospitals whose fiscal year starts in October. It is set out in full, group by group, on the {dollars}.",
  // How the hospital-acquired conditions counts differ from page to page (hub/pages.js hacCounts fills them).
  countsHeading: 'How the counts differ',
  countsCms: "In FY{fy}, CMS cut {yes} hospitals under the hospital-acquired conditions program. CMS gave {decidedYes} of them a Total HAC Score, and the program's own pages here count those, among the {decided} scored hospitals with a payment decision.",
  countsEstimated: { text: "This site estimates dollars for {est} hospitals: every hospital in that program's file except Maryland's {maryland}, paid under the state's own all-payer model, and {noInputs} with no usable row in CMS's payment file, plus {unlistedEst} that the program's file doesn't list but CMS's Readmissions or value-based purchasing file does. So {priced} of the {decidedYes} scored hospitals CMS cut have an estimate here.", claim: 'HUB-04' },
  countsTotals: "The front page's charts and totals add up all {est} hospitals with an estimate. The hospital-acquired conditions pages add up the {headline} of them that program scored, so a program's total can differ slightly between the two.",
  // The Readmissions counts (hub/model.js hrrpCounts) and the hospitals whose Medicare agreement ended (web/render/closed.js).
  countsHrrp: "Readmissions: CMS's FY{fy} file lists {listed} hospitals and cuts {cut} of them. The front page counts the {est} of them with an estimate here, {estCut} of them cut; the other {other} have no usable row in CMS's payment file.",
  countsHrrpNewer: "The Readmissions pages show CMS's newer FY{fy} file, which lists {listed} hospitals and cuts {cut} of them.",
  countsClosed: "CMS's Provider of Services file lists the Medicare agreement of {n} hospitals with an estimate as ended by the end of FY{fy}. They stay in every total here, and each one's page carries a note saying so.",
  // Every hospital in the hospital master has a page: the dollar file's hospitals and those outside Medicare's penalty programs.
  countsPages: {
    text: 'Every hospital in CMS’s newest Care Compare hospital file, its inpatient payment impact file or the penalty program files this site uses has a page here: {all} in all, {outside} of them outside Medicare’s penalty programs. CMS lists rehabilitation hospitals and nearly all long-term care hospitals in separate files, so most of those have no page.',
    claim: ['HUB-42', 'HUB-43'],
  },
  countsClosedOne: "CMS's Provider of Services file lists the Medicare agreement of one hospital with an estimate as ended by the end of FY{fy}. It stays in every total here, and its page carries a note saying so.",
  // Which hospital a figure belongs to.
  ccnHeading: 'Hospitals as CMS listed them',
  ccnText: { text: "Every figure is for a hospital's CCN, its Medicare provider number, as CMS listed it in that year's files. A hospital that has since closed or merged keeps the figures CMS's files gave its CCN for that year.", claim: ['HACRP-68', 'HUB-16'] },

  // ---------- The policy pages (hub/policy.js, hub/corrections.js) ----------
  // Each page: a description, the "in brief" card's lines (*Brief1…), then its sections (*<Section>Heading and its
  // paragraphs); its title, and the Methods page's, is the footer's word for it (web/copy.js). {placeholders} are
  // links or values the page fills: {feedback} the feedback form, {estimate} /methods/#estimate, {corrections}
  // /corrections/, {about} /about/, {linkedin} the byline's profile, {cloudflarePolicy} and {googlePolicy} those
  // companies' privacy pages, {contentLicense} and {codeLicense} from web/site.js, {version} from hub/constants.js.
  briefTitle: 'In brief',
  indexLabel: 'On this page',
  feedbackForm: 'feedback form',
  estimateLink: 'estimate',
  // The estimate tag beside an estimated figure on the hub's pages (parts.js estimateTag): its word, and its link's name.
  estimateTag: 'Estimate',
  estimateTagLabel: 'Estimate: how this site estimates the dollars',
  linkedinLink: 'His profile is on LinkedIn',
  cloudflarePolicy: 'Cloudflare’s privacy policy',
  googlePolicy: 'Google’s privacy policy',

  // /terms/
  termsDescription: 'The plain-English terms for reading and reusing Paid & Penalized: what its numbers are, what they are not, and how to credit them.',
  termsBrief1: 'Free to read, and free to reuse with credit.',
  termsBrief2: 'Not affiliated with or endorsed by CMS, any hospital, health system or health plan.',
  termsBrief3: "CMS's values appear as CMS published them. This site's own calculations are labeled.",
  termsBrief4: 'Not medical, legal, financial or investment advice.',
  termsWhatHeading: 'What this site is',
  termsWhat: "Paid & Penalized explains Medicare's hospital payment programs with the public data CMS publishes. The penalty programs' pages show what CMS decided for each hospital, how CMS's formula got there and, as an estimate, what the decision is worth in dollars. The Infections pages show the infection ratios CMS publishes, with no dollars. The dollars on the Surgical Episodes and Medicaid work-requirement pages are scenarios, not payments.",
  termsAffiliationHeading: 'Not affiliated',
  termsAffiliation: 'Paid & Penalized is not affiliated with or endorsed by the Centers for Medicare & Medicaid Services (CMS), the Department of Health and Human Services, or any hospital, health system or health plan.',
  termsNumbersHeading: 'What the numbers are',
  termsNumbers: "Where CMS publishes a value, these pages show it as CMS published it. Where this site recomputes CMS's arithmetic, or estimates something CMS doesn't publish, the page says so, and its Methods page shows how.",
  termsEstimate: "An {estimate} applies CMS's published method to public data when an input CMS used isn't public. It comes close to CMS's figure, and the page says how close.",
  termsAdviceHeading: 'What the numbers are not',
  termsAdvice: "Nothing here is medical, legal, financial or investment advice. A hospital's result in a CMS program comes from CMS's formula applied to the data hospitals report to CMS. It is not a quality grade, and it says nothing about any one patient's care. Don't use these pages on their own to choose a hospital or a treatment.",
  termsAsOfHeading: 'How current it is',
  termsAsOf: "Each Medicare program's pages name the CMS file they use and when CMS released it; the Medicaid work-requirement pages name each data source they use and its date. CMS revises and replaces its files. This site can lag behind a new release; when it is updated, its corrections log says so. Before relying on a number for a decision, check it against CMS's own release.",
  termsReuseHeading: 'Reusing this work',
  termsReuse: { text: "This site's text, charts and derived data are licensed under {contentLicense}: reuse them, commercially or not, with credit to Paid & Penalized and a link to the page. The code is under the {codeLicense} license. CMS's data are works of the U.S. government. The typefaces are under the SIL Open Font License.", claim: 'HUB-15' },
  termsWarrantyHeading: 'No warranty',
  termsWarranty: 'The site is offered as is, without warranty of any kind. Its author is not responsible for decisions made with it.',
  termsContactHeading: 'Questions',
  termsContact: 'Send questions through the {feedback}. To report an error, see {corrections}.',

  // /privacy/
  privacyDescription: 'What Paid & Penalized, and the services it uses, can see when you read it or send feedback.',
  privacyBrief1: 'No cookies, no accounts, no ads.',
  privacyBrief2: 'The host sees IP addresses, as every web host does.',
  privacyBrief3: 'Visits are counted without cookies.',
  privacyBrief4: 'Searches stay in your browser.',
  privacyBrief5: 'Feedback goes through a Google Form. Leave out patient information.',
  privacyReadingHeading: 'When you read the site',
  privacyReading: "The site is a set of static pages. It sets no cookies, has no accounts and shows no ads. Cloudflare hosts it, and like any web host it receives your IP address, your browser's details and the addresses of the pages you open, which it keeps in its logs under {cloudflarePolicy}. Your choice between light and dark mode is remembered by the browser for your visit; it is not shared beyond that visit.",
  privacyCountingHeading: 'Counting visits',
  privacyCounting: 'This site uses Cloudflare Web Analytics to count page views. It sets no cookies. The counts show which pages are read, not who read them.',
  privacySearchHeading: 'Searching and sharing',
  privacySearch: "The hospital search downloads a list of hospitals and searches it in your browser. What you type isn't sent anywhere. A what-if you share is stored in the link after its # sign, a part of the address browsers don't send to servers.",
  privacyFeedbackHeading: 'Sending feedback',
  privacyFeedback: "The feedback link opens a Google Form owned by the project's Google account. Google receives what you submit, along with your IP address, under {googlePolicy}. The form doesn't collect email addresses and doesn't require you to sign in.",
  privacyFeedback2: "The site and page you came from are filled in for you; you can change or clear them. One optional question asks how to reach you, if you'd like a reply, and another asks which role best describes you. Answers go to a private spreadsheet.",
  privacyPhiHeading: 'Leave out patient information',
  privacyPhi: "Don't include any patient information in feedback: no names, dates of birth, record numbers or details about anyone's care.",
  privacyLinksHeading: 'Other sites',
  privacyLinks: 'Links to CMS, LinkedIn and other sites take you off Paid & Penalized. Their own privacy policies apply there.',

  // /corrections/
  correctionsDescription: 'How Paid & Penalized handles errors, and every correction made to its sites, with dates.',
  correctionsBrief1: 'Errors are fixed, and each fix is logged here with its date.',
  correctionsBrief2: "Disagreeing with CMS's method is not an error on this site.",
  correctionsBrief3: 'When CMS revises its data, the site follows and says so.',
  correctionsReportHeading: 'Reporting an error',
  correctionsReport: 'Use the {feedback} and choose “Something looks wrong.” Say which page, which number or sentence, and what you think it should be. A link to the CMS file or rule behind your point helps most.',
  correctionsCountsHeading: 'What counts as an error',
  correctionsCounts: { text: "A number that doesn't match CMS's file, a calculation done wrong, or a sentence its source doesn't support. Disagreeing with how CMS designed a program is a different matter: these pages explain CMS's method, and CMS sets it. CMS takes public comments on its payment rules each year.", claim: 'HUB-14' },
  correctionsHospitalHeading: "A hospital's own data",
  correctionsHospital: { text: "If a hospital's data in CMS's file is wrong, the fix happens at CMS. Hospitals review their data with CMS before CMS publishes it, and this site can't change CMS's values; it shows what CMS published.", claim: 'HUB-13' },
  correctionsProcessHeading: 'What happens to a report',
  correctionsProcess: 'Each report is checked against the CMS source. If the site is wrong, the page is fixed and an entry goes in the log below: what changed, when, and which pages and numbers it affects. Numbers are not changed quietly, and a mistake in an entry is fixed with a new entry.',
  correctionsCmsHeading: 'When CMS revises its data',
  correctionsCms: "When CMS revises or replaces a file a site uses, the site is updated and the log says so. Until then, each program's pages still name the CMS file they were built from and when CMS released it.",
  correctionsSitesHeading: "Each site's data",
  correctionsSite: "{site}: CMS's file dated {cms}; this site's numbers last changed {changed}.",
  correctionsSiteMany: "{site}: built from several CMS files; the newest it uses is dated {cms}; this site's numbers last changed {changed}.",
  correctionsSiteScenario: "{site}: a scenario built from many files; the newest CMS file it uses is dated {cms}; this site's numbers last changed {changed}.",
  correctionsLogHeading: 'The log',
  correctionsLogEmpty: 'No corrections yet.',

  // /about/
  aboutDescription: 'Who builds Paid & Penalized, how it is paid for, and how it uses AI tools.',
  aboutBrief1: 'Built by Dalton Haslam, MD, MBA.',
  aboutBrief2: "Paid for out of Dalton's own pocket. No ads, and no sponsors so far.",
  aboutBrief3: "Every number comes from public data, CMS's above all, and is checked against CMS's own figures wherever CMS publishes them.",
  aboutBrief4: 'AI tools help write the code and draft the text, and Dalton reviews the work.',
  aboutWhatHeading: 'What this is',
  aboutWhat: "Paid & Penalized explains how Medicare's payment programs reward, penalize and adjust what hospitals are paid, one program at a time, from the data CMS publishes. The penalty programs' pages reproduce CMS's published results, show the arithmetic and let you look up any hospital. The Infections pages show the infection ratios CMS publishes, with no dollars. The dollars on the Surgical Episodes and Medicaid work-requirement pages are scenarios, not payments, and those pages show their arithmetic too.",
  aboutWhoHeading: 'Who builds it',
  aboutWho: 'Dalton Haslam, MD, MBA, builds and maintains it in his own time. {linkedin}.',
  aboutCoiHeading: 'Conflicts of interest',
  aboutCoi: "Dalton works for a hospital system. Hospitals that employ Dalton, or once did, may appear on these sites. They go through the same formula as every other hospital, and the formula has not been told which ones they are.",
  aboutCoi2: "Despite the name, Paid & Penalized has never paid Dalton anything. Its costs come out of Dalton's own pocket, which makes Dalton the one being penalized. There are no ads and, so far, no sponsors. If a sponsor ever signs on, this section will name it.",
  aboutCoi3: "What Dalton does get: practice explaining Medicare's rules, whatever professional credit a useful site earns, and the odd satisfaction of making CMS's arithmetic and data accessible to a broader audience. Listing those here is, admittedly, a little self-promotional as well.",
  aboutAiHeading: 'How AI tools are used',
  aboutAi: "AI tools help write this site's code and draft its text. Every number comes from deterministic, published code run on public data, CMS's above all, and is checked against CMS's published values wherever CMS publishes them. Dalton reviews the work.",
  aboutContactHeading: 'Contact',
  aboutContact: 'Send questions, ideas or problems through the {feedback}.',

  // /accessibility/
  a11yDescription: 'The accessibility standard Paid & Penalized aims for, how it is tested, the gaps it knows of, and how to report a problem.',
  a11yBrief1: 'Aims for WCAG {version} at level AA.',
  a11yBrief2: 'Every chart has a text summary, and nearly every one has a table with the same numbers.',
  a11yBrief3: "Works with a keyboard alone, and follows your system's dark mode and reduced-motion settings and Windows high-contrast mode.",
  a11yBrief4: 'Checked automatically each time the site changes. Known gaps are listed below.',
  a11yTargetHeading: 'The standard',
  a11yTarget: "This site aims to meet the Web Content Accessibility Guidelines (WCAG) {version} at level AA. It doesn't claim full conformance; the gaps it knows of are listed below.",
  a11yBuiltHeading: "What's built in",
  a11yBuilt: "Every chart has a text summary, and nearly every one has a table of its numbers that you can show and sort. Pages work with a keyboard alone, and they follow your system's dark mode and reduced-motion settings and Windows high-contrast mode.",
  a11yTestedHeading: 'How it is tested',
  a11yTested: "Automated checks (axe) run on every kind of page, in light and dark themes, at desktop and phone widths, each time the site changes. Keyboard paths are tested in Chrome. Before each launch the pages are also checked in Firefox and in Safari's engine.",
  a11yGapsHeading: 'Known gaps',
  a11yGap1: "The details that appear when you point at a chart's marks need a mouse or touch. A chart's table, where it has one, holds the same numbers.",
  a11yGap2: "The automated contrast check can't reach text drawn inside the charts, so that text rests on the site's color choices rather than a test.",
  a11yGap3: 'Where a wide table scrolls sideways, its right edge fades to show there is more. Text under the fade is lighter until you scroll.',
  a11yGap4: 'On a phone, wide tables stack into cards. Their column names stay available to screen readers. That was checked in what browsers pass to screen readers, not yet with a screen reader itself.',
  a11yBrowsersHeading: 'Browsers',
  a11yBrowsers: "Current versions of Chrome, Edge, Firefox and Safari. Internet Explorer, and Edge's Internet Explorer mode, are not supported.",
  a11yReportHeading: 'Reporting a problem',
  a11yReport: "If something here doesn't work with the way you browse, say so through the {feedback}: the page, what you were doing, and what you use (browser, screen reader, zoom).",

  // /methods/: the AI paragraph moved to /about/.
  methodsAiPointer: 'How this site uses AI tools is on the {about} page.',

  notFoundTitle: 'Page not found',
  notFoundBody: 'There is no page at this address.',
  // Every hospital in the hospital master has a hub page (hub/pages.js), so a missing address is a mistyped one or a
  // hospital of a kind the master's files leave out.
  notFoundHospitals: {
    text: 'Most hospitals have a page here, but rehabilitation hospitals and most long-term care hospitals don’t. If you typed a CCN, check it, or search for the hospital by name.',
    claim: ['HUB-42', 'HUB-43'],
  },
  notFoundHome: 'Go to the home page',
});
