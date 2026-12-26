/** The guides, in the order that the home page and the site menu link them. */
export const GUIDES = [
  {
    label: "Where to Go Next",
    href: "/guides/where-to-go-next",
    summary: "Dungeons and bosses in order, from level 1 to Old Valorath",
  },
  {
    label: "Choosing Mercenaries",
    href: "/guides/choosing-mercenaries",
    summary: "Whom to bring for your class, and what each one adds",
  },
] as const;

/** Pages that answer players' questions. */
export const HELP_LINKS = [
  ...GUIDES,
  { label: "FAQ", href: "/faq" },
  { label: "Known Bugs", href: "/known-bugs" },
] as const;
