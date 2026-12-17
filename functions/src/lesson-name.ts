type Named = { clientName: string; guest?: { name: string } | null };

/** Who comes to the lesson: "Maria (Stepan)" when Stepan booked it for Maria (lessons.guest). */
export const lessonName = (l: Named) => {
  const client = l.clientName?.trim() ?? '';
  const guest = l.guest?.name.trim();
  return guest ? (client ? `${guest} (${client})` : guest) : client;
};
