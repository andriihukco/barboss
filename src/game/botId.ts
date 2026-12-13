/** The id prefix that tells a computer guest at a company table from a person. Kept apart from the game table so the first screen does not load it. */
export const isBot = (id: string) => id.startsWith('bot:');
