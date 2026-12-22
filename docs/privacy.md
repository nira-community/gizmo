# Privacy policy

**Last updated:** December 22, 2026

Gizmo uses information from Discord to provide its features.

## What we collect

| Feature | Data used |
| --- | --- |
| Resource notebook | Discord user and server IDs, saved links, titles, IDs and saving dates. |
| Project previews | Forum and server IDs, post title, GitHub links, tags and dates. |
| Ricelands | Forum and server IDs, post title, display name, tags, screenshot, post link and date. |
| Bot operations | Relevant messages, interactions, channel and thread IDs, synchronization state and operational logs. |

Gizmo reads messages relevant to commands, mentions and forum submissions.
Private notebooks store saved links and their details. Gizmo does not store
general chat transcripts or use Discord data for advertising, data sales,
profiling or AI training.

## How we use and share data

- [Discord](https://discord.com/privacy) provides messages, commands and forum
  content. Slash-command notebook replies are private, while mention
  confirmations appear in the channel.
- [Cloudflare](https://www.cloudflare.com/privacypolicy/) hosts the bot and
  stores notebooks, synchronization state and operational logs.
- [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)
  stores project and screenshot submissions. Pull requests and approved
  website entries may be public.

These services may process information according to their own policies,
including in other countries.

## Storage and deletion

Saved resources remain until removed. Gizmo uses Cloudflare Durable Objects
for active notebooks and local JSON files when running locally. Older
records may remain in legacy KV storage. Removing a resource deletes its legacy
copy, and clearing a notebook also clears older copies. Forum synchronization
state and operational logs may be retained for service operation. Published GitHub
records may remain in version history.

| Action | How |
| --- | --- |
| View resources | `/resource list` |
| Remove a resource | `/resource remove` |
| Clear your notebook | `/resource clear confirm:true` |
| Exclude a website submission | Apply the **No preview** tag. |
| Request access, correction or full deletion | Contact the Nira Discord moderation team privately. |

You may have additional privacy rights under applicable law. For any data
request, contact the moderation team through the Nira Discord server.

[Back to README](../README.md) · [Terms and conditions](terms.md)
