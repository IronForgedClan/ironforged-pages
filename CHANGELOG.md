# Changelog

High-level release notes for **ironforged-pages**. Session notes land in `CHANGELOG.pending.md` until a version ships.

**Versioning note:** Through mid‑July 2026, `package.json` stayed at `1.0.0`. Sections marked **pseudo** are retrospective era labels for that period — not tags that were ever published. From **1.1.0** onward, versions match real bumps.

---

## Website v2.35.5

- Seasonal: a scroll button at the top right of the Delve board opens your team's recent claims in a panel
  - filter by waiting, approved or rejected; rejected claims show staff's reason
  - tap a claim to open its tile
- Seasonal: the Delve board's Jump to open tiles button is gone; the claims panel takes you to any tile

## Website v2.34.0

- Delve claims send the player's timezone; the drop inbox shows the screenshot time next to when the tile opened and flags drops from before it.

## Website v2.33.0

- Drop inbox: Delve claims show the exact item Claude read, and staff can correct it.

## Website v2.32.2

- Delve board: fixed "Something went wrong" when the browser is zoomed out below 100% at some window sizes.

## Website v2.32.1

- How to play: a drop can only count for one tile.

## Website v2.32.0

- Delve board: your team's points now show at the top, between the team name and the depth.

## Website v2.31.1

- How to play: pets must be claimed within about 1 hour of dropping, and only complete a tile that was already open when the pet dropped.

## Website v2.31.0

- Staff: the Delve live page shows each team's board exactly as its members see it, with pet marks and piece options

## Website v2.30.0

- Seasonal: a Delve tile can be finished in more than one way, like all 4 zealot pieces or 25 amulets of the damned
- Staff: separate alternatives with `|` in a tile's pieces box

## Website v2.29.0

- Staff: the drop inbox can sort submissions by team

## Website v2.28.0

- Staff: the Delve live page shows each team's points and ranks teams by them

## Website v2.27.0

- Seasonal: the Delve board marks rows where your team has used its pet, and the claim panel says so

## Website v2.26.0

- Seasonal: the Delve board updates itself every 30 seconds, no page refresh needed

## Website v2.25.1

- Staff: bot API keys can be given Delve board access (`delve:read`)

## Website v2.25.0

- Seasonal: Delve tiles that need one of each piece ask which piece your screenshot shows
  - a piece a teammate already sent is marked taken and can't be sent again; a rejected piece frees up
  - the tile panel and the hover summary show each piece as approved, waiting or still needed
- Staff: Delve tiles can list their pieces (like "Skull of Vet'ion + Fangs of Venenatis + 2x Zombie axe"); the tile then needs their total

## Website v2.24.0

- Staff: Delve claims can be approved by Claude when the screenshot shows the drop and the event passphrase, with an event switch and a per-tile switch; claims it can't confirm show "Couldn't verify" and wait for staff
- Seasonal: the Delve board shows what your team has sent
  - hover a tile for a quick summary: progress, row points and who sent claims
  - open any tile to see its claims, even while they wait for review; screenshots open full size on the page
  - tiles with a claim waiting show the clock, even when they need more screenshots
  - the tile panel now opens in the middle of the screen
  - rejected claims show staff's reason under a "Rejected" button in the tile, and the tile gets a red mark
- Seasonal: paste a screenshot with Ctrl+V when submitting, and submit a claim for a teammate
- Staff: the seasonal "Plugin" tab is now "Submissions", without the old Plugin API and Seasonal Event ID settings; the staff "complete tile" override is gone

## Website v2.20.2

- Seasonal: pet list no longer limits Scurry to MVP, or Nid and Bran to one route; they count either way

## Website v2.20.1

- Seasonal: How to play now says sign-ups are closed instead of linking to them

## Website v2.20.0

- Seasonal: How to play is back, as a tab next to Teams and Sign-ups

## Website v2.19.1

- Seasonal: new Teams tab shows your team up front, with every other team beside it
- Seasonal: sign-ups are closed, so the Sign-ups tab is greyed out

## Website v2.17.3

- Seasonal: if you joined the clan after sign-ups opened, you can still sign up
- Staff Users: fixed "Not found" when changing roles; ranks and membership are shown read-only, team roles can be changed

## Website v2.17.1

- Fixed the staff pages failing to load after a site update
- Login button in the header no longer shows highlighted red when you are signed out

## Website v2.17.0

- The site feels a little more alive: embers drift behind every page, titles and gold highlights glow softly, and buttons, tabs, links and list rows warm up when you hover them
- Ingot, clan points and XP icons stay sharp at any size
- Seasonal sign-ups: your party view now shows each member's ingots and whether they cover the entry cost
  - Ingot icon next to ingot amounts on the sign-up page
  - A reminder when you're signed up but short on ingots
- Staff: the sign-ups page shows how ready the event is, with filters, a can't-pay list, entry fee commands, CSV export and a team roster import
- Staff: the drop inbox shows Claude's suggestion on each submission (staff still decide)
- Staff: the Users page flags problems (rank mismatches, people not on the roster), shows last seen and recent activity per person, and can clear out logins of people who left
- Staff: new Metrics and Health dashboards for the website, API and crons
- Staff: bot API keys for the clan bot, with expiry, holders, renew and a staging/production switch

## Website v2.2.2

- The site now runs on Iron Forged's own GitHub and Cloudflare. Everyone needs to log in with Discord once
- Profile: XP this month shows "—" when Wise Old Man doesn't answer, instead of a wrong "500K to go"
- Foldable phones get their own homepage layout on the unfolded screen
  - Landscape: two panes that scroll separately
  - Portrait: a two-by-two grid
  - Folding or unfolding keeps your place
  - Fold layout Auto / On / Off switch in the side panel's profile tab
- Seasonal sign-ups: withdrawing as a group leader now hands the group to the next member instead of disbanding it
- Seasonal: the off-season page no longer mentions War of the Titans
- Staff: the seasonal sign-ups table can be searched by RSN and sorted by any column
- Staff: Leadership, PvM Mentor and Recruitment workspaces are greyed out while they aren't in use

## 1.77.2 — 2026-11-28

- The navbar Seasonal button updates as soon as the site learns sign-ups opened or closed, instead of waiting for the next page change.

## 1.77.1 — 2026-11-28

- The navbar Seasonal button shows whenever any seasonal page is viewable to you: the board, sign-ups once the event takes them, or (for seasonal staff) the sign-up page before dates are set.

## 1.77.0 — 2026-11-28

- Seasonal visibility tightened for release: the navbar Seasonal entry only appears when the viewer can see the board or the event takes sign-ups, and seasonal team members (not only admiral+) can open the staff seasonal console pages, matching what the API already allowed.
- Homepage Seasonal tab overview: "To deepest delve" replaces "To the Doom", a "Tiles left" count joins the stats, and the animated poly Doom sits at the bottom of the panel (the shaft no longer carries a DOOM label).
- Homepage Seasonal tab fills its space: Event overview puts a details column (team, depth, tiles done, waiting review, rows to the Doom) beside a fixed-height shaft with your row framed; Sign-ups adds your party list and an ingot meter; the view scrolls inside the panel on short screens.
- Homepage Seasonal tab: Event overview now shows a live event even while sign-ups are still open (it asks for your board when you open the view instead of waiting for sign-ups to close).
- Seasonal pages sit in one framed container with Board / Sign-ups as folder tabs on its edge (replacing the two loose buttons), and the homepage Seasonal tab splits into Sign-ups and Event overview views.
- Homepage Seasonal tab: a Delve shaft that follows the season - sign-up dates and your sign-up/party/invites before the event, your team's depth and tile counts once it is live (own team only).
- Seasonal sign-ups: before opening, the page re-checks every 10 minutes (every minute in the last 15) and never from a hidden tab, instead of every minute from every open tab.
- Delve: the tile panel's debug button is now "Staff Override: Complete Tile", shown only to seasonal event staff (on prod too), and it asks before completing.
- Seasonal sign-up page redesign: your party of 5 is the centrepiece as framed slots coloured by state (leader, accepted, pending, declined, open), the event strip shows window and cost as tags, and ingots (as a meter) and invites sit side by side.
- Seasonal sign-ups staff tab: "Update ingots" jumps every applicant to the front of the Iron Forged ingot refresh, entry-fee /add_remove_ingots commands (-entry cost, 50 players each) are ready to copy, adding a player to a group suggests names like the member page, and the table columns line up again (also fixed on the Delve Live table).
- Seasonal sign-ups: the page is readable before sign-ups open (the Sign up button unlocks on the server's open time, not the device clock), invites suggest matching clan members as you type, Board / Sign-ups tabs link the two seasonal pages, the menu's Seasonal entry leads to sign-ups while the board is locked, and the forge and Doom flank the page on wide screens.
- Seasonal sign-ups on the site: members sign up at /seasonal-signup during the staff-set window, invite up to 4 friends into a group and see each member's status; staff set the window and entry cost on the config page and manage everyone from a new Sign-ups tab showing ingots against the cost.
- Staging only: Delve setup has a "Debug: Clear board history" button that clears every team board, every tile claim, and tasks in rows past the board size, so a resized board can be regenerated.
- Staging only: the Delve tile panel has a "Debug: complete tile" button for testing. It never shows on production.
- The Delve board ends at the Doom of Mokhaiotl: a flat-poly trace of the boss sits at the bottom of the shaft. Its eye pulses, its teeth and brow glow, embers rise off it, and it stirs harder the deeper your team gets.
- The old forge is back beside the Doom at the bottom of the Delve board (stacked on phones), and the Doom wears a Santa hat for the season.
- Fixed the forge drawing about three times too big on phones and tablets under 1280px wide (also affected /one).
- The forge and the Doom now flank the Delve board, one on each side, on screens 1440px and wider. On narrower screens they sit under it. The Doom no longer gives off embers.
- The Doom's Santa hat is redrawn with more shading and moved onto its real head, the small one with the golden eye. The tip and brim tuck behind both arm shields, so it reads as worn between them.
- The forge beside the Delve board is mirrored so its mouth faces the board.
- Seasonal sign-ups: group members see Leave instead of the leader's controls, Withdraw and Disband ask first, a short ingot balance says by how much, and the staff tab flags pending invites and shows each sign-up's group leader.

## 1.65.0 — 2026-11-26

- Staff → Seasonal → Teams says which event the teams belong to (the current event from the Config tab) and the event id players enter as the Seasonal Event ID in the plugin to get their team.

## 1.64.3 — 2026-11-26

- Homepage: the opening "Iron Forged" slide now has a live forge behind the welcome text (a pulsing glow, and embers that each drift up on their own path, flicker and burn out, kept clear of the words) instead of a flat dark panel. Holds still for anyone who has reduced motion turned on.

## 1.64.0 — 2026-11-26

- Staff → Web Admin → Health: one page showing whether each Iron Forged service is up (live and dev API, live and dev site with their versions, calendar worker, Iron Forged bot, score mirror) and how outside services behaved over the last 24 hours. It leads with what needs attention and refreshes every minute while open.
- Staff Attendance is decluttered: events on the left and the selected one on the right (the newest opens automatically; on phones a tap scrolls to it), with who attended, copy payout, rename/host, duplicates and delete in one place. Filters, totals, Add/Import and a More menu (record edits, renames and cleanup, WOM name sync) share one bar at the top; the add forms open in a side drawer.
- Softer surfaces across the site and staff pages: panels, the staff top bar and inputs drop the hard black edge and bevel for a faint warm outline, so moving between sections reads as one page. Pop-ups and dropdowns stay solid.
- Events console: switching sections keeps the header and rail in place (no reload or jump); the attendance line only shows for staff who can open Attendance.
- Staff Events is now one console like Seasonal: a header with the next calendar event, this week's count, when attendance was last logged and the homepage photo count; a side rail for Attendance, Calendar, Event Photos, Infographic, Mentions, Parser and Weekly Recap; each page sits under the section name. The Events overview page is gone and /staff/events opens your first section. Seasonal and Events share the same console frame.
- Homepage slider arrows and dots are small and minimal (bare chevrons, small dots) so they stay out of the photo.
- Event Photos: admirals and marshals need the Events Team too (matching the server); upload previews no longer break while typing captions; reordering waits for each move to save.
- Homepage slider opens on a landing slide with the welcome text; the event photos after it show clean with just their caption. Photos now come from the API, and if they can't load only the landing slide shows.
- Staff → Events → Event Photos (Events Team, brigadier and up): add photos (several at once, each with its own caption), edit captions, move up/down, hide/show and remove the photos in the homepage slider.
- Combat achievement lines in the clan feed use the Combat Achievements detail image, served from the site.
- Site background is darker: the forge glow behind every page is now a faint hint instead of a bright orange wash (team retints included).
- The footer is a quiet strip (thin line, dim text) instead of a stone panel, with About and Changelog links next to Discord and WOM.
- New About page (who we are, what we do, how to join) and Changelog page with the release notes.
- Delve board now matches the site theme: a stone panel with inventory-style slots, the pixel font and game colours (orange edge on open tiles, cyan for review, green check for done), and the task panel uses the same stone chrome.
- Delve Setup import: "Download CSV template" gives a ready-to-fill file with the header and example rows.
- Delve task panel: the phone bottom sheet now sits at the bottom of the screen above the site footer, and the desktop drawer stays put while scrolling.
- Delve board redesign: the board is a centred shaft with pinned row numbers, a "Depth N of R" readout and a legend; rows below the deepest reached one darken like rock; tiles are bigger and show state by shape and glyph as well as colour (padlock, glowing open tiles, dashed + clock for review, check for done). The task opens in a side drawer (bottom sheet on phones) that keeps the board visible, with a "How to prove it" box, drag-and-drop screenshot with preview, and a short pet toggle. Phones get a "Jump to open tiles" button.
- Seasonal console fixes: switching sections no longer reloads the header and rail; the header says "Loading event…" or "Event unknown" instead of a false "No seasonal event"; who-can-see-it shows the saved value right away; /staff/seasonal opens the first section you can access; the ready list states each item in words and fits on phones.
- Seasonal console: every Seasonal staff page now sits in one panel. A shared header shows the event, Live/Not started/Ended, its dates, whether members can see it, board state, pending claims and a five-step "ready to open" check; a side rail switches between Event, Teams, Board, Live, Inbox and Plugin. Event (was Configuration) is one form in the staff style, with who-can-see-it saved alongside the event; Overview is gone. Old links still work.
- Delve tile icons: tiles, the claim form and Delve Live show each task's OSRS item icon (never on locked tiles). Delve Setup has an Icon column: click it, search an item by name, pick it, or remove it. Import takes an optional item_id column. Icons are served from our own image store; the item search lists tradeable items.
- Delve board size: the seasonal Configuration event editor has Board rows (3-12) and Board columns (5-20) for Delve events. Delve Setup, the member board and Delve Live all follow the event size, and bulk import checks row numbers against it.
- Drop Catalog retired for now: removed from the Seasonal staff menu, and its old link goes to Seasonal Integration. The catalog itself and its API are unchanged (the plugin still checks it).
- Delve Setup: removed the move-to-row dropdown from each task line.
- Delve Setup fixes: Escape no longer saves and Enter no longer saves twice; a quick second edit on a task keeps the first; the lock comes from the same start rule the API uses; reordering a fixed row or turning shuffle off now marks boards out of date; an open Add box closes when you switch rows; "Needs" refuses anything but 1-50; a stray click outside the import dialog no longer throws away pasted text; titles starting with "#" paste fine into a row.
- Delve Setup redesign: a nine-row ladder (fill meter, count, fixed-order mark) beside the selected row's tasks, edited in place (title, screenshots needed, proof hint, description), with up/down order, move-to-row and delete with a confirm. A top strip shows the event dates and status, whether boards are missing or out of date, and Generate (Fill missing boards after the start); everything the API refuses after the start is visibly locked. Paste / Import takes a block copied from a sheet straight into a row, or a full CSV for all rows, with a preview before saving.
- Delve pets and fixed rows: the claim form has a "Use our pet for this row" box; an approved pet claim completes the tile, and the box disappears from every tile in that row once a pet claim is pending or approved. Delve Setup has a Shuffle switch on each row; a row with it off is laid out in upload order for every team at the next Generate boards.
- Delve multi-count tiles: a task can need several screenshots. Tiles show progress like "1/3" until done, the claim form says how many are approved and waiting, and Delve Setup has a "Screenshots needed" field plus a fifth `count` column in bulk upload.
- Delve Setup: bulk upload tasks by pasting or choosing a CSV (`row,title,description,proof_hint`). It previews the count per row, flags bad lines before sending, and can replace every existing task.
- Delve Bingo (staging): when the seasonal event is a Delve event, /seasonal-event shows your team's 9 x 15 board. Only tiles your team has opened show their task; click one to submit a screenshot, and it shows pending until staff review it. Staff get Delve Setup (row task pools, generate boards) and Delve Live (every team's progress and board), an event editor on the seasonal Configuration page (name, type, start and end, status), and a Delve filter in the Drop Inbox. Seasonal Team members see the event while it is hidden from members.
- Profile: a player outside the clan now sees "Wise Old Man stats are shown for clan members only" instead of a message saying WOM failed.
- The homepage clan photos are sharp again: they're back at full size instead of a shrunken copy. A photo that's the wrong shape for the slideshow, or too small for your screen, is shown whole over a blurred backdrop instead of cropped and stretched.

- Profile: The Fractured Archive (the new raid) has its own column in the Raids grid, next to Chambers, Theatre and Tombs. On phones the raid names and KC wrap instead of being cut off.
- Web Admin has a Metrics page: a Budget view with outbound API calls per service (WOM, Iron Forged, Google, ...) against a daily budget, the features making them, 429s and cron health; and a Traffic view with site visitors and page views, API requests, errors, response times, busiest routes and D1 queries. 24h / 7d / 30d, prod or staging.
- The profile's points breakdown has two more views: a Skills tab laid out like the in-game one with clan points in each slot, and an Activities tab in the same style for raids, bosses, waves, minigames and clues.
- The profile is redesigned around the clan rank ladder: every rank from Iron to God with you placed on it and how far the next one is. Below it, every skill, boss, raid and clue tier that earned points is ranked in one list (filter by category; show all), with this month's XP, ingots and competitions alongside.
- Pop-ups (profile, events calendar) sit above the site header and footer instead of underneath them, and fill the screen on a phone. The profile's small icon buttons and the member search are easier to tap on a phone.
- Profiles open as a pop-up over the page you're on, from the homepage, the menu, leaderboards and the seasonal event, so closing one puts you back where you were. A shared profile link still opens the full page.
- The homepage profile tab now leads with your rank progress (points to the next rank) and whether you've hit this month's XP requirement, with your avatar and combat level. A name that isn't on the roster says so instead of showing zeros, and a lookup no longer flashes the previous member while it loads.
- Fixed: clan broadcasts read properly again. Level ups said "has reached level 0 !"; XP milestones were printed as a total level; quests read "has completed a quest: Completed King's Ransom"; and combat tasks and achievement diaries were both labelled combat achievements. Drops show their value again, and a broadcast we cannot read is left out rather than printed with blanks.
- On a phone: the side panel sits at the top where you can see it, the slideshow is a wider crop with a compact arrows-and-counter switcher instead of a row of dots, the clan chat is a fixed height that scrolls with the newest line first, and the header icons are the right size again.
- Staff on a phone: the tool bar is icons only — press and hold for the name — and the tool tiles are a compact grid rather than one giant column.
- On a phone the header keeps every button — they shrink to their icon instead of vanishing into the menu, so Seasonal and Staff are always one tap away.
- Clan chat lines wrap like sentences again; "[Iron Forged]" no longer splits across two lines.
- The homepage tagline no longer runs underneath the slideshow dots on a narrow screen.
- The clan events and profile panels, and the pages behind the header, load in the background while you are reading the homepage — so clicking them is instant instead of showing a spinner.
- Forge Heat is a crucible now: the metal rises as the clan gets busier, the melt line glows at the surface, embers drift off it once the forge is working, and the stage thresholds are marked on the side.
- The Forge Heat explainer opens in the middle of the screen instead of hanging off the right edge.
- Fixed: on a phone the collapsed header had no way to reach Home, Seasonal or Staff — the menu carries them now.
- Slideshow dots, footer links and "Full standings" are all big enough to tap.
- Boss and Skill of the Week use Wise Old Man's own artwork again.
- In the menu, only your name is highlighted — "'s profile" reads as ordinary text.
- Staff attendance insights open on the last 90 days and let you switch window, instead of charting all history at once.
- Staff user list: the Discord ID column no longer shouts over the names, the Roles header no longer looks like the active sort, and the select boxes are big enough to click.
- Staff team overviews list their tools as tiles you can actually scan, instead of full-width rows captioned with their own URLs.
- Swapped the interface font: numbers are legible now — the old one's 5 read as an S and its 8 closed up, which made points and ingots hard to trust at a glance.
- The homepage loads a lot faster. It was fetching an item icon for every line in the clan feed, including the ninety or so you cannot see.
- The News and BOTW/SOTW pages are gone — both now live on the homepage. Old links to them land on the homepage.
- "John Ironforged" is archived: the pages are kept but no longer reachable, ready for the next race.
- The header drops the Profile button; the menu carries "View {your name}'s profile" instead. Staff uses the game's own moderator crown.
- Super admins can pick a rank and team to preview the site as, straight from the header.
- The whole site now shares one header and footer in the homepage's style, so every page looks like the same site. The header carries Home, the Forge, BOTW/SOTW, News, Seasonal and — for staff — a Staff button with the OSRS moderator crown.
- News, BOTW/SOTW, your profile, the clan skills pages and the staff desk all pick up the stone panels, pixel type and OSRS chat colours.
- Navigating between pages no longer reloads the whole site.
- Fixed: News, BOTW/SOTW, Suggestions and the staff pages could only be reached by typing the URL if you landed on the homepage, which had no navigation of its own.
- The staff pages have been rebuilt to look like the rest of the site: pixel type throughout, stone panels and buttons with the forge bevel, and the embers behind everything. The old ops-console look — scanlines, furnace art down the sides, shell-prompt headings and bracketed buttons — is gone.
- Look up any member's profile from the homepage profile tab, with a way back to your own.
- Open full profile moved into an icon beside the heading, matching the calendar button on clan events.
- Skill and boss icons are served from this site instead of an external CDN, and item icons come through the gateway's cache.
- The clan feed keeps itself up to date while the page is open, and catches up as soon as you come back to the tab.
- The separate Events page is gone. The clan calendar lives on the homepage now — the side panel lists what's on, and the calendar button opens the full month. Old /events links redirect home.
- Homepage menu trimmed to what it needs — Enter Forge, View Seasonal event, Join Discord, View your own profile by name, and Logout — and coloured the way the game colours its right-click menu.
- Clicking a clan event on the homepage opens its full details — when it runs, who is hosting, where, the description, and an RSVP link.
- A calendar button beside "Clan events" opens the whole month on screen, with every event on it and each one clickable.
- Homepage side panel remembers what it loaded: switching tabs paints your profile and the clan events straight away and refreshes them behind you instead of reloading each time.
- Clan log tab no longer resizes the homepage around it; the list scrolls inside its own panel and the slideshow stays put.
- Clan chat fills the whole box instead of leaving a gap above the newest lines.
- Full standings on the homepage competitions panel now opens that competition on Wise Old Man.
- Homepage side panel now shows real data in every tab: clan events read the same calendar as /events, the profile quick view shows your rank, ingots and where your points came from with icons, and the clan log lists every RuneProfile drop and achievement with a link to the clan's RuneProfile page.
- Homepage competitions panel now lists every running BOTW and SOTW competition and pages through them, instead of showing placeholders.
- Homepage top bar: Bingo replaced by Seasonal event, which says when nothing is running.
- Homepage has a footer again, with the site version.
- Forge Heat panel now shows the three components beside the orb, and the slideshow grows to fill the page.
- Clan Skills now shows a completed-race end screen when every skill hits 99 — full per-skill breakdown, total XP, contributor count, and race start/end times in your local timezone.
- Preview of a single public surface at /one: every published thing on one page, each chapter filling the screen with a real clan screenshot and the interface floating over it. Live bar pinned across the top, forge glow along the bottom. Not linked from navigation yet.
- /one now moves by a ladder of tick marks down the left edge rather than by scrolling, and the furnace behind it is sized and placed to read as a furnace instead of an unreadable crop.
- The clan mark no longer loads a 4.2 MB animated GIF. Every place it appears now uses a 415 KB WebP that looks identical, the favicon is a real 64 px icon instead of the GIF, and link previews use a proper still image. A vector of the mark and PNG exports from 16 to 512 px now live in the repo for print, merch and overlays.
- The canvas version of the mark is now traced from the real artwork rather than approximated, so it actually looks like the logo, and it still burns hotter or cooler with whatever is on screen.
- Preview at /forge: the TzHaar lava forge as a real 3D room you move the camera through, using the actual game model rather than a flattened drawing of it, with the furnace embers back to their old hard-edged look. Not linked from navigation; it falls back to the 2D furnace where WebGL is unavailable.
- Preview at /pixel: the site's whole look rebuilt in pixel art — one sixteen-colour palette, the RuneScape bitmap faces for headings and controls, hard-edged panels and buttons, and the clan rank icons finally rendered without smoothing. Not linked from navigation and nothing else has changed yet.
- Preview at /hall: the site reorganised around the Clan Hall, using the game's own names — broadcasts, the notice board, the party chest, the combat ring, the chapel, the clan coffer, the forge, the bar and your colours. It is presented as an OSRS interface window with a rail of tabs, each one its own address. Placeholder content for now; not linked from navigation.
- Preview at /home2: first pass of the new homepage theme — OSRS-client stone panels and chat feed, a screenshot slideshow, the competitions panel and a Forge Heat orb. Feed and competitions are live; heat, events and captions are placeholders. Not linked from navigation.
- /home2: the chat feed and top bar now carry OSRS icons, the side panel has a tab rail — clan events, a profile quick view, the forge, boss and skill of the week, news and the seasonal event — and headings use a lighter, more readable pixel face.
- The whole site now wears the new theme's colours and type: forge stone and smoulder instead of the old greys, square corners everywhere, pixel headings, and game sprites rendered without smoothing. The drifting embers stay.
- The homepage is the new design: clan screenshots as the viewport, a chat-style feed of drops and achievements, the week's competitions, Forge Heat and a side panel with your profile and the clan events. The old homepage is still at /classic for now.
- Homepage: signing out is now in the menu, and the button reads Login when you are signed out.
- The Forge Heat orb now opens an info box explaining what feeds it — players, effort and achievements, each with its own bar — and reads its number from the API rather than a placeholder. The side panel's profile tab uses the game's own stats icon.

## 1.13.0 — 2026-08-17

- Staff buttons no longer break their label across two lines when a page is narrow — labels stay on one line and rows of buttons wrap onto the next line instead. The remove (×) control on Seasonal Teams player chips is now a full-size touch target on phones.
- Staff → Seasonal → Teams can download a CSV template and bulk-import multiple teams plus every player on those teams. Import fills the on-page draft only; publish still replaces the live plugin roster.
- On Staff → Seasonal → Teams you can now drag a player straight onto a team card, from the member list or from another team, instead of first picking which team you are assigning to. Dragging someone between teams moves them rather than leaving a copy behind. Tapping to assign works exactly as before, so phones and keyboard users are unaffected.
- New Staff → Seasonal → Teams page for assigning clan members to the seasonal teams the RuneLite plugin shows. Pick players from the live clan roster by RSN, display name, or rank instead of typing them, set a team name and colour, and publish up to the plugin's limit of 10 teams. Players placed on two teams are flagged as a conflict but can still be saved, and the page warns that publishing replaces the whole roster.
- Seasonal Configuration is now just page visibility and developer preview: the Event sheet editor and the duplicate "Shared seasonal desk" shortcuts are gone, and the offseason notice no longer tells staff to create an event from a form that no longer exists. Stored sheet settings are untouched and still used by the API.
- When the Seasonal Event page is set to Admiral-only visibility it is now hidden from the navbar _and_ blocked by URL for everyone below admiral, instead of being merely unlinked.
- Staff can reach Seasonal Configuration again at Staff → Seasonal → Configuration; it was left unreachable when the seasonal pages were retired, and it now works with no event running so the next season can be set up from it.
- War of the Titans has ended: the Seasonal Event page now shows a simple "no seasonal event running" notice pointing back to the main site and Discord, and the event's overview, submissions, and how-to-play tabs are retired until the next season starts.
- Seasonal team panels no longer risk a stuck avatar request when a member's default portrait fails to load; rank icons and avatars now behave identically on the event page and the results side panels.

## 1.9.9 — 2026-08-15

- Drop Catalog shows OSRS item IDs, accepts an ID when adding a row, and uses that ID for icons.

## 1.9.8 — 2026-08-15

- Drop Inbox Rejected tab has a Rejected images panel to delete one drop or clear all rejected rows and their screenshots.

## 1.9.7 — 2026-08-15

- Drop Inbox cards open a detail modal with RSN, clan, screenshot, boss, item id/name, date, time, and EventPassphrase. Screenshots load through the staff API so staging images show.

## 1.9.6 — 2026-08-15

- Seasonal Integration now labels **Seasonal Event ID** (which event) and **Seasonal Event Passphrase** (overlay + submit auth) instead of plugin keyword / event passphrase.

## 1.9.5 — 2026-08-15

- Seasonal Integration Plugin auth explains the plugin keyword, and the Related tools block is gone.
- Staging plugin API URLs now point at the live gateway host.

## 1.9.4 — 2026-08-15

- Drop Catalog icons use the local seasonal pack first so they no longer die on wiki rate limits.
- Enable/Disable shown updates every visible row in one request.

## 1.9.3 — 2026-08-15

- Notable-drop catalog and plugin passphrase no longer depend on the Titans sheet. Staff set the passphrase on Seasonal Integration; the catalog is the standalone D1 list.

## 1.9.2 — 2026-08-15

- Titans Configuration is back on the War of the Titans page for that event’s sheet, visibility, and catalog.
- Seasonal team Drop Catalog to import, add, and toggle which drops the plugin and website inbox will accept.

## 1.9.1 — 2026-08-15

- New Seasonal staff team. Drop Inbox and Seasonal Integration live under `/staff/seasonal` (assign the Seasonal Team role in Users).

## 1.9.0 — 2026-08-15

- Events staff Drop Inbox (`/staff/events/drop-inbox`) to review plugin and website notable-drop screenshots — approve or reject on desktop and phone.
- Seasonal sheet, plugin, and drop-relay settings live under Web Admin → Seasonal Integration.

## 1.8.10 — 2026-08-15

- Event parser Copy Output also saves attendance again (no separate Save button).
- Clan Skills “Counted XP pooled” denominator is the full 24×99 target, not remaining XP.

## 1.8.9 — 2026-08-14

- Enabled the Events Infographic Maker staff page (file bar, tools strip, overlays, OSRS asset browser).
- Infographic maker: canvas scroll lock, layer drag/resize (including touch), Poll BG art, Controls how-to, mobile chrome cleanup.
- News page: Newsletters empty stub + RuneProfile clan activity feed (filters, load more); Home teaser links to `/news`.
- Clan activity icons: skill icons for level-up / XP milestone; Combat Achievements wiki icon for CA; Stats for maxed/unknown.
- Event parser: remove Save Attendance — Copy Output only.
- Backfilled `CHANGELOG.md` (including pseudo `0.x` eras).

## 1.8.8 — 2026-08-14

- Discord team IF Sync staff page; longer profile refresh timeout.

## 1.8.7 — 2026-08-13

- Center desktop nav links between brand and profile.

## 1.8.6 — 2026-08-13

- Keep mobile nav above page layers; portal the drawer.

## 1.8.5 — 2026-08-12

- Event parser: copy output before attendance save.

## 1.8.4 — 2026-08-12

- Clan Skills: show not-started state.
- Harden event parser further.

## 1.8.3 — 2026-08-12

- Enable Clan Skills nav for members when visibility allows.

## 1.8.2 — 2026-08-12

- Harden event parser for Discord attendance pastes.

## 1.8.1 — 2026-08-12

- Rework main navbar with overflow More menu.

## 1.8.0 — 2026-08-12

- Clan Skills: model upload UI; displayName lint fix.

## 1.7.0 — 2026-08-12

- Configurable Clan Skills displayName and generic internal naming.

## 1.6.6 — 2026-08-12

- Rename public brand Max Ironforged → John Ironforged.

## 1.6.5 — 2026-08-11

- Polish nav overlap, select/arrow spacing, and safe display text.

## 1.6.4 — 2026-08-11

- CI: coverage floor, version verify, Dependabot, Pages health probe.

## 1.6.3 — 2026-08-11

- Scope Vitest coverage to the unit-tested surface.

## 1.6.2 — 2026-08-11

- Bump GitHub Actions to v7 (Node 20 runner warnings).

## 1.6.1 — 2026-08-11

- Clear CI annotations: Node 22 / Actions v5 and ESLint cleanups.

## 1.6.0 — 2026-08-11

- Add coverage, ESLint, and Playwright route smoke suite.

## 1.5.3 — 2026-08-11

- Split CI jobs; cover Clan Skills config admiral RBAC.

## 1.5.2 — 2026-08-11

- Verbose GitHub CI; drop naming-rights how-to copy.
- Fix frozen skill checkmark rendering as literal entity text.
- Fix Clan Skills crash and navbar Home/logo overlap.

## 1.5.0 — 2026-08-11

- Ship Max Ironforged soft-launch UI and staff console refresh.

## 1.4.0 — 2026-07-30

- Members-only Clan Skills page and admin race start.
- Clan Skills subnav + Configuration, sync/progress, XP scale, warming state.

## 1.3.0 — 2026-07-29

- Event parser paste fixes (host / Duration leak).
- Explicit attendance save with local date.

## 1.2.x — 2026-07-26 … 2026-07-27

Post‑event **War of the Titans Results** era (many micro‑bumps in `package.json` / `version.json`).

- Results: team panels, pets modal, damage tug‑of‑war, Titan Trials, leaderboard tabs, mobile polish.
- Freeze Results as static site data; move seasonal Configuration into the event subnav.
- Profile: mirrored clan ingots, local OSRS icons, IF‑points‑driven skill/boss/clue panels, live BOTW/SOTW comps.
- Staff: home splash / team blurbs; User Management under Discord Team; bulk import clear action.
- Gateway cutover to the shared API hosts (production and staging).
- Profile/auth: manual clan‑ingots sync; stop spinning on slow auth or WOM.

## 1.1.0 — 2026-07-21

- Staff Seasonal Breakdown analytics tab (sortable tables, date window, compute polling).
- Site version in the footer; emit `/version.json` for health probes (follow‑on 1.1.1 / 1.1.2).

## 0.6.2 — 2026-07-14 … 2026-07-20 _(pseudo)_

- Gate drop unlocks by team damage progress; Locked tab; cache‑bust seasonal icons.
- Staff Weekly Recap (BOTW/SOTW copy, Discord @handle mapping, ingot payout copy).
- Member suggestion box + web‑admin webhook config.
- Self‑heal stale code‑split chunks after deploy; rotate asset filenames to escape poisoned caches.
- Seasonal roster/rank sorts, paste/drag screenshot submit, generic per‑team drops, starting titan HP.

## 0.6.1 — 2026-07-05 … 2026-07-13 _(pseudo)_

- Profile‑by‑RSN, roster links, default avatars / prospect badges.
- Titan Trials lock‑out (one per team) + submit flow; drop‑value search; how‑to scoring docs.
- Team‑themed Molten/Frost backdrop (behind chunk‑load safeguard).
- Repo cleanup: archive local assets, LF + Prettier, drop unused UI; expand code docs / README.

## 0.6.0 — 2026-07-02 … 2026-07-04 _(pseudo)_

- Events Calendar staff tab (sesh reparse/sync).
- Perf pass; seasonal access gating; staff nav + Web Admin rework.
- Seasonal: self‑hosted drop icons, submit form/destinations, 3D on/off, tug‑of‑war overview, How to Play guide.
- Mobile: responsive seasonal/staff pages; icon‑only sub‑nav with long‑press tooltips.
- SPA fallback so client routes resolve on direct load.
- Detect software WebGL and pause accel‑heavy home animations.

## 0.5.1 — 2026-06 _(pseudo)_

- Swap seasonal titans to Branda/Eldric; camera tuning tools.
- Sheet‑format reads, member submissions, How to Play, dev preview toggle.
- Embed full seasonal config in Events Team sub‑tab; degrade gracefully without hardware acceleration.

## 0.5.0 — 2026-05-22 _(pseudo)_

- Overhaul staff tooling and theme with unified access controls.
- BOTW/SOTW experiences; attendance refresh/bulk‑delete improvements.
- Mobile homepage / navbar responsiveness; seasonal fetch gating; skill tooltip point fixes.
- Hygiene: ignore local exports, quiet noisy console logs, extract testable domain helpers.

## 0.4.0 — 2026-03-13 … 2026-03-14 _(pseudo)_

- First Seasonal Event page (Team vs Team / Tekton demo) wired to live API state.
- Sheet‑first admin: roster, submissions, sheet health, event‑config tabs, manual damage entry.
- Seasonal HUD: collapsible team tabs, avatars, rank icons, mobile Titan framing, randomized animations.
- Admin Users tab; Discord export import (roles, RSN from nick, slag auto‑ban).

## 0.3.0 — 2026-02-27 _(pseudo)_

- Site navbar, Events page, landing updates.
- RBAC user role management, react‑query, toasts, `useResourceAccess`.

## 0.2.1 — 2026-02-26 _(pseudo)_

- Profile redesign: OSRS‑inspired UI, icons, rank badges, XP bar, competitions, hover tooltips.
- Admin UX revamp; profile load caching; detailed point breakdown.

## 0.2.0 — 2026-02-20 … 2026-02-22 _(pseudo)_

- Clan leaderboard and member profiles; Discord OAuth.
- Admin point configuration (skills/bosses/clues/raids/waves/minigames), CSV import/export, RSN self‑linking.
- Graceful WOM API unavailability handling.

## 0.1.0 — 2026-01-23 _(pseudo)_

- Initial ironforged‑pages app (shadcn/ui dark theme).
- Tile event pages, then Under Development landing with forge branding.
- StagingGate for preview URL authorization.
