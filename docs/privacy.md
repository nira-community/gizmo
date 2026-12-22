# Privacy policy

**Last updated:** December 22, 2026

Gizmo is a Discord utility bot maintained for the Nira community. This policy
explains what information Gizmo processes, why it is needed and how you can
manage or request deletion of your data.

## Information we process

| Feature | Information used | Purpose |
| --- | --- | --- |
| Resource notebook | Discord user and server IDs, saved resource URLs, resource titles, IDs and saving dates. | Keep each member's resources separate and available. |
| Project previews | Forum post and server IDs, post title, GitHub links, preview tags and post date. | Prepare website submissions and manage their pull requests. |
| Ricelands | Forum post and server IDs, post title, display name or username, tags, screenshot attachment, post link and date. | Prepare screenshot submissions with attribution. |
| Bot operations | Discord interactions, relevant message content, thread and channel IDs, synchronization state, error and request logs. | Respond to commands and mentions, maintain forum synchronization and troubleshoot the service. |

Gizmo receives message events in channels it can access to detect mentions.
It reads the relevant message or referenced message when saving a resource,
and reads the first message of eligible forum posts for website submissions.
Gizmo's notebook storage contains saved links and their details. It does not
maintain a general transcript of Discord conversations.

## How information is used and shared

Notebook data is used to provide your personal resource list. Slash-command
responses are private to the member who runs them. A mention-based save
confirmation is sent in the Discord channel where the mention occurs.

Project and Ricelands submissions may include the details listed above in
GitHub pull requests. Moderators review those requests before merging. Merged
submissions may appear on the Nira community website, and information shared
through a public pull request may be visible to anyone who can access it.

Gizmo does not use Discord data for advertising, selling personal data,
profiling members or training AI models.

The services used to operate Gizmo include:

| Service | Purpose |
| --- | --- |
| [Discord](https://discord.com/privacy) | Receives commands and messages, and provides forum posts and attachments. |
| [Cloudflare](https://www.cloudflare.com/privacypolicy/) | Hosts the bot, stores notebooks and synchronization state, and provides operational logs. |
| [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) | Stores website submission records, screenshots and pull requests for moderator review. |

These services have their own privacy policies. Their systems may process
information in different countries as part of operating their services.

## Data storage and retention

The cloud-hosted bot stores active notebooks in Cloudflare Durable Objects.
The local version of Gizmo stores active notebooks in JSON files. Notebook
resources remain available until they are removed or cleared.

Older notebook records may still exist in the legacy Cloudflare KV storage
used before the notebook migration. You can request deletion of these records
through the moderation team.

Forum synchronization state is stored to manage website entries and pending
refresh jobs. Operational logs may be retained according to the hosting
service's settings. GitHub pull requests, commits and website records may
remain in version history after a website entry is removed.

Access to stored data and bot credentials is limited to authorized operators
and service providers. Gizmo uses authenticated APIs and verifies the
signatures of Discord interaction requests.

## Your data choices and rights

| Action | What you can do |
| --- | --- |
| View saved resources | Run `/resource list`. |
| Delete a saved resource | Run `/resource remove` with its ID. |
| Clear your active notebook | Run `/resource clear confirm:true`. |
| Exclude a forum post from website previews | Apply the **No preview** tag, or contact a moderator for help. |
| Request access, correction or deletion of other stored data | Contact the Nira Discord moderation team. |

For a full deletion request, including legacy notebook records or data stored
in website submissions, contact the moderation team privately. Include your
Discord account ID and the relevant resource or post details if you know them.
You do not need to provide your Discord password or token.

Depending on your location, you may have additional rights to access, correct,
delete or restrict the use of your personal data. Requests are handled in
accordance with applicable privacy laws and Discord's developer requirements.

## Changes and contact

This policy may be updated when Gizmo's features or data handling change. The
latest version and its updated date will remain available in this document.

For privacy questions or data requests, contact the Nira Discord moderation
team through the Nira community server. Ask a moderator for a private support
channel for requests involving personal information.

[Back to README](../README.md) · [Terms and conditions](terms.md)
