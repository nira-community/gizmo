const SUPPRESS_EMBEDS = 4;

export async function say(thread, text) {
  if (thread.archived || thread.locked) {
    return;
  }
  const recent = await thread.messages.fetch({ limit: 50 });
  const alreadySent = recent.some(
    (message) =>
      message.author.id === thread.client.user.id && message.content === text,
  );
  if (!alreadySent) {
    await thread.send({
      content: text,
      flags: SUPPRESS_EMBEDS,
      allowedMentions: { parse: [] },
    });
  }
}
