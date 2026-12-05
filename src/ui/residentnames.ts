// A resident's name and address in words (shared by ui/residentsui.ts and ui/momentsui.ts).
import { t } from "../i18n";
import { STREETS } from "../logic/purpose";
import { residentAddress, residentName } from "../logic/residents";
import type { Resident } from "../logic/peoplestate";

/** "Grandma Rosa", "Maya Nguyen". */
export function fullName(r: Resident): string {
  const n = residentName(r);
  return r.elder ? (n.female ? t("Grandma {name}", { name: n.first }) : t("Grandpa {name}", { name: n.first })) : `${n.first} ${n.last}`;
}
/** "Maya", "Grandma Rosa". */
export function shortName(r: Resident): string {
  return r.elder ? fullName(r) : residentName(r).first;
}
/** "Birch St 9". */
export function addressText(r: Resident): string {
  const a = residentAddress(r);
  return t("{street} St {n}", { street: t(STREETS[a.street]), n: a.n });
}
