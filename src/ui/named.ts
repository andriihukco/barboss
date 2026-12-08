/** «{2}» in a line from the server stands for the name at seat 2. */
export const named = (text: string, names: string[]) => text.replace(/\{(\d+)\}/g, (_, i: string) => names[Number(i)] ?? 'Гість');
