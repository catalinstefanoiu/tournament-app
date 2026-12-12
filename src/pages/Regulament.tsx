// The rulebook in short. The full text is the PDF (public/regulament-turneu.pdf).

import { useEffect } from 'react';
import { useView } from '../data/view';
import { dayParts } from '../lib/format';
import { Field } from '../ui/Field';
import { RisingTitle, SectionTitle } from '../ui/bits';
import { IconDownload } from '../ui/icons';

const Steps = ({ items }: { items: [string, string?][] }) => (
  <ol className="steps">
    {items.map(([title, sub], i) => (
      <li key={title}>
        <span className="step-n num">{i + 1}</span>
        <span>
          <b>{title}</b>
          {sub && <small>{sub}</small>}
        </span>
      </li>
    ))}
  </ol>
);

export default function Regulament() {
  const v = useView();
  const { day, month, year } = dayParts(v.t.date);
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <Field tone="paper">
      <RisingTitle lines={['Regulament']} />
      <p className="lead">Pe scurt. Varianta completă e în PDF.</p>
      <a className="btn ink" href="/regulament-turneu.pdf" download>
        <IconDownload size={20} />
        Descarcă regulamentul (PDF)
      </a>

      <section className="sec card">
        <ul className="facts-list">
          <li>
            <span>Data</span>
            <b>
              {day} {month} {year}
            </b>
          </li>
          <li>
            <span>Locul</span>
            <b>{v.t.venue}</b>
          </li>
          <li>
            <span>Start</span>
            <b>ora {v.t.start}</b>
          </li>
          <li>
            <span>Format</span>
            <b>
              {v.t.capacity} echipe · meciuri de {v.t.matchMin} minute
            </b>
          </li>
        </ul>
      </section>

      <section className="sec card">
        <SectionTitle>Sistemul elvețian</SectionTitle>
        <p>Ca în noua Ligă a Campionilor: fără grupe, un singur clasament. Fiecare echipă joacă 2 meciuri, cu adversari diferiți.</p>
        <Steps
          items={[
            ['Etapa 1 · tragere la sorți', 'Se trag la sorți 6 meciuri.'],
            ['Etapa 2 · aceleași puncte', 'Joacă între ele echipele cu același număr de puncte: 3 cu 3, 1 cu 1, 0 cu 0. Două echipe nu se întâlnesc de două ori.'],
            ['Clasament', 'Locurile 1–8 merg în sferturi; locurile 9–12 sunt eliminate.'],
            ['Eliminare directă', 'Sferturi, semifinale, finală.'],
          ]}
        />
      </section>

      <section className="sec card">
        <SectionTitle>Puncte</SectionTitle>
        <div className="points">
          <span>
            <i className="badge sun num">+3</i>Victorie
          </span>
          <span>
            <i className="badge white num">+1</i>Egal
          </span>
          <span>
            <i className="badge ink num">0</i>Înfrângere
          </span>
        </div>
      </section>

      <section className="sec card" id="egalitate">
        <SectionTitle>La egalitate de puncte</SectionTitle>
        <h3 className="sub">Două echipe</h3>
        <Steps items={[['Golaveraj', 'goluri marcate minus primite'], ['Goluri marcate'], ['Meciul direct', 'dacă s-au întâlnit'], ['Penalty-uri', 'câte 3, apoi „obligatea”']]} />
        <h3 className="sub">Trei sau mai multe</h3>
        <Steps
          items={[
            ['Golaveraj'],
            ['Goluri marcate'],
            ['Punctele adversarilor', 'punctele strânse de cei doi adversari întâlniți'],
            ['Golaverajul adversarilor'],
            ['Golurile marcate de adversari'],
          ]}
        />
        <p className="small">După ce o echipă e separată, celelalte reiau lista (două rămase: meciul direct, apoi penalty-uri). Dacă tot rămân la egalitate, decide tragerea la sorți.</p>
      </section>

      <section className="sec card">
        <SectionTitle>Eliminatorii</SectionTitle>
        <p>Sferturi: 1–8, 4–5, 2–7, 3–6. Locurile 1 și 2 se pot întâlni doar în finală.</p>
        <p>Nu există egal și nici prelungiri: câte 3 penalty-uri pentru fiecare echipă, apoi „obligatea”, câte o lovitură pe rând, până când o echipă înscrie și cealaltă ratează.</p>
        <p className="small">Penalty-urile le bat jucători diferiți; un jucător bate a doua oară doar după ce au bătut toți colegii din lot.</p>
      </section>

      <section className="sec card">
        <SectionTitle>Echipe și jucători</SectionTitle>
        <ul className="bullets">
          <li>Pe teren: 5 jucători (portar + 4). Schimbări nelimitate, din mers.</li>
          <li>Lotul se predă înainte de primul meci și nu se mai modifică. Un jucător joacă la o singură echipă.</li>
          <li>Doar căpitanul discută cu arbitrul și cu organizatorii.</li>
          <li>Neprezentarea sau sub 3 jucători pe teren: meci pierdut cu 0–3.</li>
          <li>Doar încălțăminte de sală.</li>
        </ul>
      </section>

      <section className="sec card">
        <SectionTitle>Disciplină</SectionTitle>
        <p>Toleranță zero: orice act de indisciplină se sancționează cu eliminarea definitivă a jucătorului din turneu și poate duce la excluderea întregii echipe.</p>
      </section>
    </Field>
  );
}
