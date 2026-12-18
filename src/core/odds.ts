// Small pure rules for tools, kept here so they can be tested.

/** Chance a disarm kit defuses someone else's trap. Sneaking steadies the hand. */
export const disarmChance = (sneaking: boolean) => (sneaking ? 0.85 : 0.6);

/** Damage from a throwing knife: double from behind. */
export const knifeDamage = (fromBehind: boolean) => (fromBehind ? 10 : 5);

/** Extra damage the hidden blade adds on top of its normal hit. */
export const bladeBonus = (fromBehind: boolean, sneaking: boolean) => (fromBehind ? (sneaking ? 14 : 10) : 0);

/** Poison vial: number of hits a coat lasts. */
export const POISON_HITS = 3;
