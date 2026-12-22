# Using Gizmo

Gizmo is a Discord bot for saving useful links and sharing community projects.
You can use its commands on desktop, web, or mobile wherever the bot can read
and respond in your server.

## Save a resource

Choose whichever method is most convenient.

1. **Slash command** — Run `/resource add` and enter a link. You can also give
   the link a custom title.
2. **Reply with a mention** — Reply to a message that contains a resource and
   type `@Gizmo`. Gizmo saves the referenced links to your personal notebook.
3. **Message menu** — Right-click or long-press a message, open **Apps**, and
   choose **Save Resource**.

For example, if a member shares a GitHub tutorial, reply with `@Gizmo` to save
it for later. The resource goes into your notebook even when someone else
shared it.

## Manage your notebook

| Command | What it does |
| --- | --- |
| `/resource add link:<URL> title:<optional>` | Save a link. |
| `/resource list` | Show your saved links and their short IDs. |
| `/resource list page:2` | View another page of your notebook. |
| `/resource remove id:28b5` | Remove a saved resource using its displayed ID. |
| `/resource clear confirm:true` | Remove every resource in your notebook. |

Notebook entries belong to your Discord account within the current server.
Slash-command replies are visible only to you. Gizmo displays short, clickable
titles and prevents duplicate links. Each page contains up to five resources.

IDs typically have four characters. If two links share the same ID prefix,
Gizmo displays longer IDs so you can remove the correct one.

## Share a project

1. Open the server's projects forum and create a post.
2. Include a public GitHub repository link in the first message.
3. Apply the **Allow preview** tag.
4. Gizmo creates a pull request and shares its link in your post.
5. A moderator can review and merge the request to add the project to the
   community website.

Use **No preview** to request that a project be removed from the website or
excluded from previews. Use only one of these preview tags at a time.

## Share a Ricelands screenshot

1. Create a post in the Ricelands forum with a descriptive title.
2. Attach a screenshot of your desktop customization to the first message.
3. Add the relevant topic tags.

Gizmo supports PNG, JPEG, WebP and GIF files up to 8 MiB. It includes your
display name and post link with the image, then creates a pull request for
moderator approval. Spoiler attachments are skipped.

By default, Gizmo considers Ricelands posts automatically. A server may require
the **Allow preview** tag. You can opt out using **No preview**.

## Server owner command

Run `/refresh feature:Projects`, `/refresh feature:Ricelands`, or
`/refresh feature:Both` to check eligible forum posts for missing website
entries. The cloud-hosted bot works through the queue in small batches.
Existing entries and open requests are skipped.

Only the server owner can run `/refresh`.

[Back to README](../README.md)
