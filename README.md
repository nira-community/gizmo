# Gizmo

[![AI-DECLARATION: auto](https://img.shields.io/badge/䷼%20AI--DECLARATION-auto-ede9fe?labelColor=ede9fe)](https://ai-declaration.md)

Gizmo is Nira’s Discord bot for saving links and submitting projects and
desktop screenshots to the community website.

## Private notebooks

Each server has its own notebook for you. Save links from a message with
**Apps → Save Resource** or reply with `@Gizmo`. Mention confirmations
appear in the channel. Command replies are private.

| Command | Action |
| --- | --- |
| `/resource add link:<URL>` | Save a link with an optional title. |
| `/resource list` | Show five links per page with their IDs. Use `page:2` for more. |
| `/resource remove id:<ID>` | Delete one link. |
| `/resource clear confirm:true` | Delete all links in this server’s notebook. |

## Website submissions

Put the following in the first message of your forum post.

- In **Projects**, link a public GitHub repository and apply **Allow preview**.
- In **Ricelands**, attach a PNG, JPEG, WebP or GIF up to 8 MiB without a
  spoiler tag. Some servers require **Allow preview**. Submissions include
  your display name and a link to the post.

Gizmo opens a GitHub pull request for moderator review. Use **No preview**
to opt out or request removal. Posts with both preview tags are skipped.

Server owners can run `/refresh` to check for missing entries. Rejected
submissions stay closed during refresh.

---

<sub><strong>Privacy policy</strong></sub><br>
<sub>Gizmo reads commands, mentions and forum posts. It does not keep chat
transcripts, sell Discord data or use it for ads, profiling or AI training.
Cloudflare stores Discord IDs, notebooks, sync data and logs. Local installs
save notebooks on disk. You can delete links with the commands above.</sub>

<sub>Submissions, display names and screenshots may be public on GitHub and
Nira’s website. GitHub history may retain copies after removal. For privacy
requests, message Nira moderators privately on Discord.</sub>

<sub><strong>Terms of use</strong></sub><br>
<sub>Follow Discord’s age requirements, terms and community guidelines,
Nira’s rules and applicable laws. Respect others’ privacy and share only
content you have permission to use. Moderators may restrict access for
spam, harassment or harmful links.</sub>

<sub>You keep ownership of your work. Submitting it allows Gizmo and Nira
maintainers to publish it on GitHub and Nira’s website. Ricelands posts
may go to review automatically. Use <strong>No preview</strong> to opt out
or contact Nira moderators for help.</sub>

<sub>[MIT license](LICENSE) · [AI declaration](AI-DECLARATION.md)</sub>
