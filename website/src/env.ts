import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  DISCORD_USER_ID: {
    description: "Discord user ID for the contact redirect.",
    schema: (value: string | undefined) => value,
  },
});
