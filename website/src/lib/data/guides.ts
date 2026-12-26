/** The guides that the home page links. `scene` is the id of the zone whose picture a guide opens with. */
export const GUIDES = [
  {
    title: "Where to Go Next",
    href: "/guides/where-to-go-next",
    summary: "Dungeons and bosses in order, from level 1 to Old Valorath",
    scene: "old_valorath",
  },
  {
    title: "Choosing Mercenaries",
    href: "/guides/choosing-mercenaries",
    summary: "Whom to bring for your class, and what each one adds",
    scene: "krom_razz",
  },
] as const;
