# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a pipeline chart showing the total deal value currently in each stage, recent activity, and the follow-ups that are coming up or overdue. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. The designer chooses how to present these figures.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit on each row. Organization and deal rows also have a delete action. Contacts cannot be deleted. That's how we add a new deal, a new lead or a new customer. Deleting asks first, and says what will happen to the records linked to the one being deleted.

Deleting an organization keeps its contacts and deals and removes their link to that organization. The confirmation makes this clear before deletion.

Deleting a deal also deletes its notes, calls, emails, follow-ups and stage history, including their appearances in contact timelines and on the dashboard. Its organization and contacts are kept. The confirmation explains these consequences before deletion.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done. Activities can be edited and deleted too. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself.

An activity logged on a deal also appears in the timeline of its main contact at the time it is logged, so a call logged on a deal is visible when viewing that person's history. If the deal's main contact changes, earlier activities stay in the original contact's history; new activities appear under the new main contact. All of these activities remain in the deal's own timeline.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, an optional organization, and a status (lead, qualified or customer). A contact can be saved before their organization is known and linked to it later. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization and the main contact it is with, its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, and its expected or actual close date. Every deal must have one main contact; it cannot be saved without one. Creating a deal also requires an organization. If that organization is later deleted, the deal is kept without an organization and remains editable. Each stage has a usual probability of close, and a deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Stage probabilities

The default probability of winning is fixed for each stage:

| Stage | Default probability |
| --- | --- |
| New | 10% |
| Qualified | 25% |
| Proposal | 50% |
| Negotiation | 75% |
| Won | 100% |
| Lost | 0% |

Moving a deal to another stage applies that stage's default. A manually edited probability is kept until the next stage change.

### Close dates

Keep the expected close date separately from the actual close date. When an open deal is marked Won or Lost, its actual close date defaults to today in the user's local timezone. The user can edit that date, including choosing a past date for a historical deal. A deal created directly as Won or Lost uses the same default unless an actual close date is supplied.

Reopening a Won or Lost deal by moving it to any open stage clears its actual close date and keeps its original expected close date. If it is closed again later, its actual close date defaults to that day's date and remains editable.

Changing a deal directly from Won to Lost or from Lost to Won keeps its existing actual close date, including a date edited by the user. The date remains editable.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. Darker versions of the brand colors may be used where needed to keep small text and labels readable. The MVP is light mode, designed for a laptop or desktop screen.

## Affected users and systems

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- Initial installation of tools and dependencies may need internet access. Once installed, the app starts locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to start or use. Fonts, icons and other runtime assets are available locally.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. After initial setup, someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen. Starting and using the installed app works with no internet connection.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted and edited from their tables, and every change is still there after a refresh and after a restart. Organizations and deals can also be deleted; contacts cannot be deleted. Deleting asks first. Deleting an organization keeps its contacts and deals and removes their organization link. Deleting a deal removes its activities, follow-ups and stage history from every view while keeping its organization and contacts. Confirmations explain these consequences. The reset command brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to. A contact can be added without an organization and linked to one later. Every deal requires a main contact, and saving a deal without one is rejected. Creating a deal without an organization is also rejected; a deal whose organization is later deleted stays editable and can be linked to another organization.
4. Dragging a deal to another column on the pipeline changes its stage and resets its probability of close to that stage's default from the table above, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as a card moves. A deal added in a column starts at that stage, and late deals stand out. Closing an open deal as Won or Lost defaults its actual close date to today, and that date can be edited.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. An activity logged on a deal also appears in the timeline of its main contact when logged. Changing the main contact keeps earlier activities in the original contact's history and shares only newly logged activities with the new contact; the deal timeline retains both. Follow-ups show on the dashboard as upcoming or overdue until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
