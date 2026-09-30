import React from 'react';
import { Link } from 'react-router-dom';
import { containedMetals, NORI_D_RESOURCE, USGS_2025_MINE_PRODUCTION_KT } from './seabedMath';

const ISA_AREAS = 'https://isa.org.jm/exploration-contracts/exploration-areas/';
const ISA_CODE = 'https://isa.org.jm/news/from-the-31st-to-the-32nd-session-advancing-the-mining-code-and-strengthening-the-common-heritage-of-humankind/';
const ISA_EIA = 'https://isa.org.jm/protection-of-the-marine-environment/environmental-impact-assessments/';
const NOAA_PERMITS = 'https://oceanservice.noaa.gov/deep-seabed-mineral-resources/deep-seabed-mining/';
const NOAA_SCIENCE = 'https://repository.library.noaa.gov/view/noaa/69973/noaa_69973_DS1.pdf';
const COOK_REGISTER = 'https://www.sbma.gov.ck/register-of-titles';
const COOK_REVIEW = 'https://www.sbma.gov.ck/ebmf-sea';
const IEA_BATTERIES = 'https://www.iea.org/reports/global-ev-outlook-2026/electric-vehicle-batteries';
const IEA_EV = 'https://www.iea.org/reports/global-ev-outlook-2026/outlook-for-electric-mobility-chap-9-11';

export function EvidenceBadge({ kind, date }) {
  return <span className={`evidence-badge ${kind.toLowerCase().replace(/[^a-z]+/g, '-')}`}>{kind}{date && <small> · {date}</small>}</span>;
}

function StatusLink({ href, children }) {
  return <a href={href} target="_blank" rel="noreferrer">{children} ↗</a>;
}

function timelineFor(region) {
  const exploration = { name: 'Exploration', state: 'Documented', tone: 'known', detail: region.status, source: region.source };
  if (region.id === 'ccz') return {
    context: 'NORI-D project example within this broad region',
    note: 'ISA exploration and the separate U.S. NOAA commercial application are different regulatory pathways.',
    stages: [
      { ...exploration, detail: 'NORI-D has an ISA exploration contract and completed a collector test environmental review.', source: 'https://isa.org.jm/news/isa-legal-and-technical-commission-concludes-its-review-environmental-impact-statement/' },
      { name: 'Environmental review', state: 'Application review', tone: 'review', detail: 'NOAA listed a commercial recovery application for public comment from 19 August to 19 October 2026.', source: NOAA_PERMITS },
      { name: 'Commercial permit', state: 'Not issued', tone: 'pending', detail: 'NOAA listed no issued U.S. commercial recovery permits in its 23 September 2026 update.', source: NOAA_PERMITS },
      { name: 'Commercial operation', state: 'Not established', tone: 'pending', detail: 'A proposed nameplate system is a company target, not operating mineral output.', source: NOAA_PERMITS },
    ],
  };
  if (region.id === 'cook-islands') return {
    context: 'Cook Islands licensed nodule exploration in national waters',
    note: 'The Cook Islands process is national and separate from ISA contracts beyond national jurisdiction.',
    stages: [
      exploration,
      { name: 'Environmental review', state: 'Baseline work', tone: 'review', detail: 'Strategic studies are underway; a project-level assessment is needed for a development application.', source: COOK_REVIEW },
      { name: 'Commercial permit', state: 'Not issued', tone: 'pending', detail: 'The licensing register says only exploration is currently allowed.', source: COOK_REGISTER },
      { name: 'Commercial operation', state: 'Not operating', tone: 'pending', detail: 'The authority reports no commercial harvesting permission.', source: COOK_REGISTER },
    ],
  };
  if (region.id === 'indian-basin') return {
    context: 'India’s nodule exploration contract',
    note: 'An environmental statement for a collector trial is not a commercial mining approval.',
    stages: [
      exploration,
      { name: 'Environmental review', state: 'Collector test EIS', tone: 'review', detail: 'ISA lists India’s 2020 statement for a pre-prototype collector trial.', source: ISA_EIA },
      { name: 'Commercial approval', state: 'Not established', tone: 'pending', detail: 'ISA exploitation regulations remained under negotiation in September 2026.', source: ISA_CODE },
      { name: 'Commercial operation', state: 'Not established', tone: 'pending', detail: 'The cited contract describes exploration, not producing capacity.', source: ISA_AREAS },
    ],
  };
  return {
    context: `${region.name} regional exploration summary`,
    note: 'A regional marker may cover multiple contracts. Project-specific assessments and decisions need separate records.',
    stages: [
      exploration,
      { name: 'Environmental review', state: 'Project status unknown', tone: 'unknown', detail: 'The regional contract summary does not establish a commercial project EIA status.', source: ISA_EIA },
      { name: 'Commercial approval', state: 'Not established', tone: 'pending', detail: 'ISA exploitation regulations remained under negotiation in September 2026.', source: ISA_CODE },
      { name: 'Commercial operation', state: 'Not established', tone: 'pending', detail: 'An exploration contract is not evidence of an operating mine.', source: ISA_AREAS },
    ],
  };
}

export function StatusTimeline({ region }) {
  const timeline = timelineFor(region);
  return <section className="explorer-card seabed-timeline">
    <div className="insight-heading"><div><p className="eyebrow">PROJECT STATUS</p><h2>How far has this area progressed?</h2><p>{timeline.context}</p></div><EvidenceBadge kind="Source checked" date="2026-09-30" /></div>
    <ol className="status-steps">{timeline.stages.map((stage, index) => <li key={stage.name} className={stage.tone}><span className="status-number">{index + 1}</span><div><span className="status-stage">{stage.name}</span><strong>{stage.state}</strong><p>{stage.detail}</p><StatusLink href={stage.source}>Evidence</StatusLink></div></li>)}</ol>
    <p className="insight-note">{timeline.note} Status can change; follow the linked regulator for newer decisions.</p>
  </section>;
}

function PathStep({ label, value, detail, badge, date, source, sourceLabel = 'Source' }) {
  return <div className="path-step"><span>{label}</span><strong>{value}</strong><p>{detail}</p><div><EvidenceBadge kind={badge} date={date} />{source && <StatusLink href={source}>{sourceLabel}</StatusLink>}</div></div>;
}

export function MineralPathway({ mining, output, indirectDemand, changeMining }) {
  const metals = containedMetals(output);
  const highNickel = mining.chemistry !== 'lfp';
  return <section className="explorer-card seabed-pathway">
    <div className="insight-heading"><div><p className="eyebrow">MINERALS → BATTERIES → OIL</p><h2>Trace the possible pathway</h2><p>NORI-D is the quantitative example, regardless of which region you selected on the globe.</p></div><EvidenceBadge kind="Illustration" /></div>
    <div className="path-flow">
      <PathStep label="1 · Collected nodules" value={`${output.toFixed(1)} Mt/yr wet`} detail="Your proposed output for one project. The company describes a 3.0 Mt/yr nameplate collection system, subject to approval." badge="User scenario" date="2026 proposal" source="https://investors.metals.co/news-releases/news-release-details/tmc-provides-second-quarter-2026-corporate-update" />
      <PathStep label="2 · Contained metals" value={`${metals.nickel.toFixed(1)} kt Ni · ${metals.cobalt.toFixed(1)} kt Co`} detail={`Also ${metals.copper.toFixed(1)} kt Cu and ${metals.manganese.toFixed(0)} kt Mn. Uses 28% moisture and NORI-D dry grades; before processing losses.`} badge="Company estimate" date="2025 resource" source={NORI_D_RESOURCE.source} />
      <PathStep label="3 · Battery chemistry" value={highNickel ? 'Nickel-rich NMC/NCA' : 'LFP'} detail={highNickel ? 'Nickel and some cobalt can be used in these cathodes. Metal availability alone does not establish battery or vehicle output.' : 'LFP cathodes contain no nickel or cobalt. Nodule nickel/cobalt therefore have no direct cathode pathway in this case.'} badge="IEA analysis" date="2026" source={IEA_BATTERIES} />
      <PathStep label="4 · Oil demand" value={`${indirectDemand.toFixed(1)} mb/d`} detail="An independent extra EV oil-displacement assumption entered by you. It is not calculated from mineral content or battery chemistry; LFP EVs can also displace oil." badge="User assumption" source={IEA_EV} sourceLabel="IEA context" />
    </div>
    <div className="chemistry-picker" role="group" aria-label="Battery chemistry"><span>Compare battery chemistry</span><button type="button" aria-pressed={highNickel} onClick={() => changeMining('chemistry', 'nmc')}>Nickel-rich NMC/NCA</button><button type="button" aria-pressed={!highNickel} onClick={() => changeMining('chemistry', 'lfp')}>LFP</button></div>
    <div className="scale-comparison"><span>Scale check against estimated 2025 world mine production</span><div><strong>{(metals.nickel / USGS_2025_MINE_PRODUCTION_KT.nickel * 100).toFixed(2)}%</strong><small>contained Ni vs <StatusLink href={USGS_2025_MINE_PRODUCTION_KT.nickelSource}>USGS nickel</StatusLink></small></div><div><strong>{(metals.cobalt / USGS_2025_MINE_PRODUCTION_KT.cobalt * 100).toFixed(2)}%</strong><small>contained Co vs <StatusLink href={USGS_2025_MINE_PRODUCTION_KT.cobaltSource}>USGS cobalt</StatusLink></small></div><p>This compares a hypothetical project's contained metal with USGS's estimated global mine output from a different year. It is not additional market supply.</p></div>
    <p className="insight-note"><strong>Where the calculation stops:</strong> contained metal is a theoretical upper bound, not recovered or battery-grade output. Processing yield, allocation to batteries, vehicle sales, and extra oil displacement are not established by the nodule data. For context, the IEA estimates the <em>entire</em> EV fleet displaced about 1.7 mb/d in 2025; that figure is not attributable to seabed mining. <StatusLink href={IEA_EV}>IEA EV outlook</StatusLink></p>
  </section>;
}

const environmental = {
  'Polymetallic nodules': {
    habitat: 'Collectors would disturb abyssal sediment and remove nodules that serve as hard habitat.',
    plume: 'Seabed and discharge plumes could spread particles beyond the collection track; effects remain uncertain.',
    gap: 'Long-term recovery, food-web effects, and plume transport need more site-specific evidence.',
    source: NOAA_SCIENCE,
  },
  'Polymetallic sulphides': {
    habitat: 'Sulphide deposits form at hydrothermal systems; ecological conditions differ between active and inactive sites.',
    plume: 'Disturbance and discharge could affect seabed and water-column communities.',
    gap: 'USGS calls for more ecological study of inactive sulphide deposits before environmental risks can be assessed well.',
    source: 'https://pubs.usgs.gov/publication/70215081',
  },
  'Cobalt-rich crusts': {
    habitat: 'Crusts coat seamount rock; removal would alter hard substrate and its associated habitat.',
    plume: 'Cutting crusts and handling material may release particles into surrounding waters.',
    gap: 'The extent of ecosystem effects depends on site, collection method, and monitoring evidence.',
    source: NOAA_SCIENCE,
  },
};

export function EnvironmentalEvidence({ region }) {
  const evidence = environmental[region.mineral];
  return <section className="explorer-card seabed-environment"><div className="insight-heading"><div><p className="eyebrow">ENVIRONMENTAL EVIDENCE</p><h2>What is at stake for {region.mineral.toLowerCase()}?</h2><p>Evidence topics for the selected mineral type. No single impact score is defensible.</p></div><EvidenceBadge kind="Research" date="2025–2026" /></div>
    <div className="environment-grid"><div><span>Seafloor habitat</span><p>{evidence.habitat}</p></div><div><span>Sediment and water</span><p>{evidence.plume}</p></div><div><span>What remains unknown</span><p>{evidence.gap}</p></div></div>
    <p className="insight-note">These are possible effects, not measured damage at this marker. Environmental review must use project-specific baseline data and methods. <StatusLink href={evidence.source}>Scientific source</StatusLink> · <StatusLink href={ISA_EIA}>ISA assessment guidance</StatusLink></p>
    <Link to="/demand">Explore how technology choices affect oil demand →</Link>
  </section>;
}
