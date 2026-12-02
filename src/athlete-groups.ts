import { age, today, validDate, type Athlete } from "./domain";
export function athleteAge(a: Athlete, at = today()) {
  const years = Number(age(a.birth, at));
  const year = Number(a.legacy?.birthYear);
  const known = !!a.birth && validDate(a.birth) && a.birth <= at && (!year || a.birth.slice(0, 4) === String(year));
  const estimated = !a.birth && year >= 1900 && year <= Number(at.slice(0, 4));
  const upper = Number(at.slice(0, 4)) - year;
  return {
    key: known ? `age-${years}` : estimated ? `year-${year}` : "unknown",
    label: known ? `${years} ${years === 1 ? "ano" : "anos"}` : estimated ? `${Math.max(0, upper - 1)}–${upper} anos` : "Idade a confirmar",
    hint: known ? "Idade atual pela data de nascimento" : estimated ? `Nascidos em ${year} · data a confirmar` : "Nascimento não informado ou a conferir",
    order: known ? years : estimated ? upper - 0.5 : Infinity,
    estimated,
  };
}

export function compareAthletesByAge(
  a: Athlete,
  b: Athlete,
  direction: "youngest" | "oldest" = "youngest",
  at = today(),
) {
  const aAge = athleteAge(a, at);
  const bAge = athleteAge(b, at);
  // Dates that need confirmation remain at the end in either direction.
  if (aAge.key === "unknown" || bAge.key === "unknown") {
    if (aAge.key !== bAge.key) return aAge.key === "unknown" ? 1 : -1;
    return a.name.localeCompare(b.name, "pt-BR");
  }
  // Year-only records use the middle of that year solely for approximate sorting.
  const aBirth = aAge.estimated ? `${Number(a.legacy!.birthYear)}-07-01` : a.birth;
  const bBirth = bAge.estimated ? `${Number(b.legacy!.birthYear)}-07-01` : b.birth;
  const order = direction === "youngest"
    ? bBirth.localeCompare(aBirth)
    : aBirth.localeCompare(bBirth);
  return order || a.name.localeCompare(b.name, "pt-BR");
}

export function groupAthletesByAge(athletes: Athlete[], at = today()) {
  const groups = new Map<
    string,
    {
      key: string;
      label: string;
      hint: string;
      order: number;
      estimated: boolean;
      athletes: Athlete[];
    }
  >();
  for (const a of athletes) {
    const info = athleteAge(a, at);
    const { key } = info;
    if (!groups.has(key))
      groups.set(key, {
        ...info,
        athletes: [],
      });
    groups.get(key)!.athletes.push(a);
  }
  return [...groups.values()].sort(
    (a, b) => a.order - b.order || a.key.localeCompare(b.key),
  );
}
