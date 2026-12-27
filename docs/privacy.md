# Privacy policy

**Last updated:** December 22, 2026

Gizmo uses Discord information to provide its features. It reads messages
relevant to commands, mentions and forum submissions, rather than storing
general chat transcripts.

## Information we use

- **Notebooks:** server and user IDs, saved URLs, titles, resource IDs and
  saving dates.
- **Project previews:** forum and server IDs, post titles, GitHub links,
  tags and dates.
- **Ricelands:** forum and server IDs, post titles, display names, tags,
  screenshots, post links and dates.
- **Operations:** relevant messages and interactions, channel and thread IDs,
  synchronization state and operational logs.

Gizmo does not use Discord data for advertising, data sales, profiling
or AI training.

## Where information is stored

[Discord](https://discord.com/privacy) provides messages, commands and forum
content. Notebook command replies are private, but mention confirmations
appear in the channel. [Cloudflare](https://www.cloudflare.com/privacypolicy/)
hosts the bot and stores notebooks, synchronization state and logs.
[GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)
stores website submissions; pull requests and published entries may be public.

These services may process information in other countries under their own
privacy policies.

## Access and deletion

Saved resources remain until you remove them. Notebooks are stored in
Cloudflare Durable Objects, or in local JSON files when running locally.
Older entries may still exist in legacy KV storage. Removing a resource or
clearing a notebook also removes its legacy copies.

Use `/resource list` to see your saved links, `/resource remove` to delete
an individual link, or `/resource clear confirm:true` to clear your notebook.
Apply **No preview** to exclude a website submission.

Synchronization state and logs may be retained for service operation.
Published submissions may remain in GitHub's version history. To request
access, correction, full deletion, or exercise other applicable privacy
rights, contact the Nira Discord moderation team privately.

[Back to README](../README.md) · [Terms and conditions](terms.md)
