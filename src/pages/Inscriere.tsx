// Online registration. On real data the entry is stored privately in registrations/{uid}, owned by
// an invisible anonymous account on the captain's phone: only the admins and that phone can read
// it, and the captain can come back to see the answer. On the demo data the entry only reaches the
// demo admin pages in this same browser tab (data/demoInbox.ts).

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import type { Kit, RegEntry, RegStatus, Registration } from "../domain/types";
import { nextKit } from "../domain/kits";
import { useStore } from "../data/store";
import { sendToDemoInbox } from "../data/demoInbox";
import { useView } from "../data/view";
import { count } from "../lib/format";
import { Link } from "../lib/router";
import { Field } from "../ui/Field";
import { RisingTitle, Segmented } from "../ui/bits";
import { KitEditor } from "../ui/KitEditor";
import { Disc } from "../ui/Disc";
import { Confetti } from "../ui/Confetti";
import { IconClose, IconPlus } from "../ui/icons";
import { pop } from "../lib/motion";

const MIN_PLAYERS = 5;
const MAX_PLAYERS = 10;

type Errors = Partial<
  Record<"name" | "captain" | "phone" | "local" | "players" | "consent", string>
>;

/** "+40 722-123.456" → "0722123456" */
const cleanPhone = (s: string) =>
  s.replace(/[\s.()-]/g, "").replace(/^(\+40|0040)/, "0");

const STATUS: Record<RegStatus, { pill: string; text: string }> = {
  pending: {
    pill: "În așteptare",
    text: "Un organizator o verifică și te sună dacă e nevoie. Până la aprobare o poți corecta de aici, de pe același telefon.",
  },
  waitlist: {
    pill: "Pe lista de așteptare",
    text: "Deocamdată locurile sunt ocupate sau au prioritate echipele din comună. Te anunțăm dacă se eliberează un loc.",
  },
  approved: {
    pill: "Aprobată",
    text: "Echipa e în turneu! O vezi pe prima pagină, cu bila ei.",
  },
  rejected: {
    pill: "Respinsă",
    text: "Organizatorii nu au putut primi echipa. Pentru detalii, vorbește cu ei.",
  },
};

type Phase = "checking" | "form" | "saving" | "status";

export default function Inscriere() {
  const store = useStore();
  const live = store.source === "live";
  const v = useView();
  const others = useMemo(
    () => v.teams.map((t) => ({ name: t.name, kit: t.kit })),
    [v.teams],
  );
  const [phase, setPhase] = useState<Phase>(live ? "checking" : "form");
  const [mine, setMine] = useState<Registration | null>(null);
  const [justSent, setJustSent] = useState(false);
  const [name, setName] = useState("");
  const [captain, setCaptain] = useState("");
  const [phone, setPhone] = useState("");
  const [local, setLocal] = useState<"da" | "nu" | "">("");
  const [players, setPlayers] = useState<string[]>(() =>
    Array(MIN_PLAYERS).fill(""),
  );
  const [kit, setKit] = useState<Kit>(() => nextKit(others.map((o) => o.kit)));
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  // Real data: has this phone already sent a registration?
  useEffect(() => {
    if (!live) return;
    let alive = true;
    import("../data/registration")
      .then((m) => m.loadMine())
      .then((r) => {
        if (!alive) return;
        setMine(r);
        setPhase(r ? "status" : "form");
      })
      .catch(() => alive && setPhase("form"));
    return () => {
      alive = false;
    };
  }, [live]);

  const free = Math.max(0, v.t.capacity - v.teams.length);
  const open = v.t.registration !== "closed";

  const validate = (): Errors => {
    const e: Errors = {};
    const n = name.trim();
    if (n.length < 2) e.name = "Scrie numele echipei.";
    else if (v.teams.some((t) => t.name.toLowerCase() === n.toLowerCase()))
      e.name = "Există deja o echipă cu acest nume.";
    if (captain.trim().length < 3) e.captain = "Scrie numele căpitanului.";
    if (!/^07\d{8}$/.test(cleanPhone(phone)))
      e.phone = "Scrie un număr de mobil valid, de exemplu 0722 123 456.";
    if (!local) e.local = "Alege Da sau Nu.";
    if (players.filter((p) => p.trim()).length < MIN_PLAYERS)
      e.players = `Trece cel puțin ${MIN_PLAYERS} jucători.`;
    if (!consent) e.consent = "Bifează acordul ca să trimiți înscrierea.";
    return e;
  };

  const edit = () => {
    if (!mine) return;
    setName(mine.team);
    setCaptain(mine.captain);
    setPhone(mine.phone);
    setLocal(mine.isLocal ? "da" : "nu");
    setPlayers([
      ...mine.players,
      ...Array(Math.max(0, MIN_PLAYERS - mine.players.length)).fill(""),
    ]);
    setKit(mine.kit);
    setConsent(true);
    setJustSent(false);
    setPhase("form");
    window.scrollTo(0, 0);
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      document
        .querySelector(`[data-field="${Object.keys(e)[0]}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const entry: RegEntry = {
      team: name.trim().replace(/\s+/g, " "),
      captain: captain.trim().replace(/\s+/g, " "),
      phone: cleanPhone(phone),
      isLocal: local === "da",
      kit,
      players: players
        .map((p) => p.trim().replace(/\s+/g, " "))
        .filter(Boolean),
      consent: true,
    };
    const done = () => {
      setMine((m) => ({
        ...(m ?? {
          tournament: v.t.id,
          status: "pending",
          createdAt: Date.now(),
        }),
        ...entry,
      }));
      setJustSent(true);
      setPhase("status");
      window.scrollTo(0, 0);
    };
    if (!live) {
      const createdAt = mine?.createdAt ?? Date.now();
      sendToDemoInbox(store.scenario ?? "demo", { ...entry, id: `demo-sent-${createdAt}`, createdAt });
      return done();
    }

    setPhase("saving");
    setSaveError(null);
    let reg: typeof import("../data/registration") | null = null;
    try {
      reg = await import("../data/registration");
      await reg.saveMine(entry, v.t.id, !!mine);
      done();
    } catch (err) {
      setSaveError(
        reg
          ? reg.explainSave(err)
          : "Nu s-a putut trimite. Verifică internetul și încearcă din nou.",
      );
      setPhase("form");
    }
  };

  if (phase === "checking")
    return (
      <Field tone="teal">
        <RisingTitle lines={["Înscrie-ți", "echipa"]} />
        <p className="lead on-color">Se încarcă…</p>
      </Field>
    );

  if (phase === "status" && mine) {
    const s = STATUS[mine.status];
    return (
      <Field tone="teal">
        <div className="sent">
          <span className="sent-disc">
            <Disc
              kit={mine.kit}
              size={132}
              pop={0}
              delay={0.2}
              label="Bila echipei"
            />
            {justSent && <Confetti delay={0.5} seed={9} />}
          </span>
          <RisingTitle
            lines={
              justSent
                ? ["Am primit", "înscrierea!"]
                : ["Înscrierea", "echipei"]
            }
            delay={0.3}
          />
          <motion.p
            className="sent-name"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={pop(0, 0.6)}
          >
            {mine.team}
          </motion.p>
          <p className="status-pill">{s.pill}</p>
          <p className="lead on-color">{s.text}</p>
          {mine.status === "pending" && open && (
            <button type="button" className="btn outline" onClick={edit}>
              Modifică înscrierea
            </button>
          )}
          <Link to="/" className="btn sun big">
            Înapoi la turneu
          </Link>
          {!live && (
            <p className="fine">Demo: înscrierea nu pleacă nicăieri. O vezi doar tu, la Organizatori → Înscrieri, în același tab.</p>
          )}
        </div>
      </Field>
    );
  }

  if (!open)
    return (
      <Field tone="teal">
        <RisingTitle lines={["Înscrie-ți", "echipa"]} />
        <div className="reg-status">
          <b>Înscrierile sunt închise</b>
          <span>Revino curând sau vorbește cu organizatorii.</span>
        </div>
        <Link to="/" className="btn sun big">
          Înapoi la turneu
        </Link>
      </Field>
    );

  const err = (k: keyof Errors) =>
    errors[k] ? (
      <p className="f-err" role="alert">
        {errors[k]}
      </p>
    ) : null;

  return (
    <Field tone="teal">
      <RisingTitle
        lines={mine ? ["Modifică", "înscrierea"] : ["Înscrie-ți", "echipa"]}
      />
      <div className="reg-status">
        <b>
          {free > 0
            ? `Mai sunt ${count(free, "loc", "locuri")}`
            : "Locurile s-au ocupat: intri pe lista de așteptare"}
        </b>
        {v.t.fee && <span>Donație minimă recomandată: {v.t.fee}</span>}
      </div>

      <form className="form" onSubmit={submit} noValidate>
        <section className="f-card">
          <h2 className="f-title">Echipa</h2>
          <label className="f-field" data-field="name">
            <span>Numele echipei</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              autoComplete="off"
            />
            {err("name")}
          </label>
          <div className="f-field" data-field="local">
            <span id="lbl-local">Echipa e din comuna Cornu?</span>
            <Segmented
              label="Echipa e din comuna Cornu?"
              value={local || ("none" as "da")}
              onChange={setLocal}
              options={[
                { value: "da", label: "Da" },
                { value: "nu", label: "Nu" },
              ]}
            />
            {local === "nu" && v.t.registration === "local" && (
              <small>
                Acum au prioritate echipele din comună. Te poți înscrie: intri
                pe lista de așteptare și te anunțăm dacă rămân locuri.
              </small>
            )}
            {err("local")}
          </div>
        </section>

        <section className="f-card">
          <h2 className="f-title">Căpitanul</h2>
          <label className="f-field" data-field="captain">
            <span>Nume și prenume</span>
            <input
              value={captain}
              onChange={(e) => setCaptain(e.target.value)}
              maxLength={40}
              autoComplete="name"
            />
            {err("captain")}
          </label>
          <label className="f-field" data-field="phone">
            <span>Telefon</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              autoComplete="tel"
              placeholder="07xx xxx xxx"
            />
            <small>Îl văd doar organizatorii. Nu apare nicăieri public.</small>
            {err("phone")}
          </label>
        </section>

        <section className="f-card" data-field="players">
          <h2 className="f-title">Lotul</h2>
          <p className="f-hint">
            Prenumele și inițiala, de exemplu „Andrei P.”. Între {MIN_PLAYERS}{" "}
            și {MAX_PLAYERS} jucători.
          </p>
          <ol className="f-players">
            {players.map((p, i) => (
              <li key={i}>
                <span className="num">{i + 1}</span>
                <input
                  value={p}
                  onChange={(e) =>
                    setPlayers((ps) =>
                      ps.map((x, k) => (k === i ? e.target.value : x)),
                    )
                  }
                  maxLength={24}
                  aria-label={`Jucătorul ${i + 1}`}
                  autoComplete="off"
                />
                {players.length > MIN_PLAYERS && (
                  <button
                    type="button"
                    className="f-x"
                    aria-label={`Șterge jucătorul ${i + 1}`}
                    onClick={() =>
                      setPlayers((ps) => ps.filter((_, k) => k !== i))
                    }
                  >
                    <IconClose size={18} />
                  </button>
                )}
              </li>
            ))}
          </ol>
          {players.length < MAX_PLAYERS && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => setPlayers((ps) => [...ps, ""])}
            >
              <IconPlus size={18} />
              Adaugă jucător
            </button>
          )}
          {err("players")}
        </section>

        <section className="f-card">
          <h2 className="f-title">Bila echipei</h2>
          <p className="f-hint">
            Așa apare echipa în clasament, la meciuri și pe ecranul din sală.
          </p>
          <KitEditor value={kit} onChange={setKit} others={others} />
        </section>

        <label className="f-consent" data-field="consent">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>
            Sunt de acord ca datele de mai sus să fie folosite doar pentru
            organizarea turneului. Telefonul nu apare public și se șterge după
            turneu. Echipa acceptă regulamentul.
          </span>
        </label>
        {err("consent")}
        {saveError && (
          <p className="f-err" role="alert">
            {saveError}
          </p>
        )}

        <button
          type="submit"
          className="btn sun big"
          disabled={phase === "saving"}
        >
          {phase === "saving"
            ? "Se trimite…"
            : mine
              ? "Salvează modificările"
              : "Trimite înscrierea"}
        </button>
        {!live && <p className="fine">Demo: înscrierea apare doar la tine, la Organizatori → Înscrieri, în același tab.</p>}
      </form>
    </Field>
  );
}
