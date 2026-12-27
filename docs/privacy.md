# Privacy policy

**Last updated:** December 22, 2026

Gizmo reads Discord messages relevant to commands, mentions and submissions.
It does not store general chat transcripts or use Discord data for advertising,
data sales, profiling or AI training.

## Information we use

- **Notebooks:** server and user IDs, saved URLs, titles, resource IDs and
  saving dates.
- **Project previews:** forum and server IDs, post titles, GitHub links,
  tags and dates.
- **Ricelands:** forum and server IDs, post titles, display names, tags,
  screenshots, post links and dates.
- **Operations:** relevant messages and interactions, channel and thread IDs,
  synchronization state and operational logs.

## Where information is stored

- [Discord](https://discord.com/privacy): provides messages and forum content.
  Notebook command replies are private; mention confirmations are public in the channel.
- [Cloudflare](https://www.cloudflare.com/privacypolicy/): hosts the bot, notebooks,
  synchronization state and logs.
- [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement):
  stores submissions; pull requests and published entries may be public.

These services may process information in other countries under their own
privacy policies.

## Access and deletion

Notebooks use Cloudflare Durable Objects or local JSON files. Resources stay
until removed, including legacy KV copies, which are deleted on removal.

- `/resource list`: view your resources.
- `/resource remove`: delete a resource.
- `/resource clear confirm:true`: clear your notebook.
- **No preview**: exclude a website submission.

Synchronization state and logs may be retained for service operation; published
submissions may remain in GitHub's history. For access, correction, full deletion
or other applicable privacy rights, contact the Nira Discord moderation team privately.

[Back to README](../README.md) · [Terms and conditions](terms.md)
