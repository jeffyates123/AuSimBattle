# AuSimBattle handoff

Angular app for setting up an Austerlitz play-by-email sim battle, and for replaying a results turn. The planner runs in the browser. The beta server stores a copy of each loaded turn from a production build. A loaded `.txt` setup fills the sheet header, the federation tray, and the 45×40 battlefield. The same placements are stored in a browser draft and written into a SIM sheet workbook. Setup and replay stay in memory together, so the two screens can be switched when both files are loaded.

`app/README.md` is the Angular CLI stub. This file is the handoff. Keep it as one document.

## Run

Angular CLI 22.2.2 needs Node `^22.22.3`, `^24.15.0`, or `>=26.0.0`. Node 22.19 is too old and `ng serve` stops with that version message.

```text
cd app
npm install
npm start
```

Then open `http://localhost:4200/`. The empty planner is `/planner`. `/replay` and `/admin` are the other screens.

`npm start` and `npm run build` run `app/scripts/copy-sim-sheets.mjs` first. That copies repo-root files named `SIM Sheet v0.6-*.xlsx` into `app/public/sim-sheets/`. It also copies turn files named like `136F0109.txt` or `136F0109.pdf` from `Austerlitz-Sim-Battle-Turns/battle-turns` into `app/public/battle-turns`, and the same names from the repo root into `app/public/turn-files`. Collection folders such as `Austerlitz-Sim-Battle-Turns/348_B` are copied to `app/public/collection/348_B`, with an `index.json` list. Collection SIM sheets, including names that end in `_S`, `_R`, or `_RS`, are also copied into `app/public/sim-sheets/`. `npm start` then serves the planner on port 4200 and a collection store on port 4202, proxied at `/api/collection`. That store reads and writes `Austerlitz-Sim-Battle-Turns/{game}_{letter}` through `GET /api/collection/index`, `GET /api/collection/file`, `POST /api/collection/turn`, and `POST /api/collection/sheet`. `COLLECTION_PORT` can move the store off 4202. `npx ng serve` skips the copy and the collection store. Port 4200 is often already taken; `npx ng serve --port 4201` works. Tests:

```text
cd app
npm test
```

`npx ng test` runs the same specs. Specs: `turn-parser.service.spec.ts` (reads `../124W0213.txt` and `../124D0113.txt`), `turn-archive-name.spec.ts`, `board-layout.service.spec.ts`, `replay-parser.service.spec.ts`, `rules.service.spec.ts`, `excel-export.service.spec.ts`, `sim-sheet-validation.spec.ts`, `pdf-turn.spec.ts`, `firing-sight.spec.ts`, `march-reach.spec.ts`, `order-check.spec.ts`, `order-help.spec.ts`, `commander-influence.spec.ts`, `square-outline.spec.ts`, `facing-range.spec.ts`, `hand-to-hand.spec.ts`, `pioneer-work.spec.ts`, `detachment.spec.ts`, `strategic-points.spec.ts`, `plan-warnings.spec.ts`, `app.spec.ts`.

The app is zoneless (no `zone.js`). After `await file.text()` and the other file fetches, `App` calls `ChangeDetectorRef.markForCheck()`. Any new async UI update needs the same, or a signal.

`npm start` is a development serve. It writes collection turns and SIM sheets into `Austerlitz-Sim-Battle-Turns/{game}_{letter}`. It does not copy loaded turns into the beta battle store. Those stored copies start after `npm run build` and `server` `npm start`, or from the Windows package.

## Beta server mode (stored battles)

Use this when you want the built app served locally, with a copy of each loaded turn and SIM sheet.

Every server request uses the local session. `/admin` lists the stored battles.

### Local or VPS run

```text
cd server
npm install
npm start
```

Helpful env vars:

- `PORT` (default `8080`)
- `HOST` (default `127.0.0.1`)
- `APP_DIST` (default `app/dist/ausim-battle/browser`)
- `DATA_ROOT` (default `server/data/battles`)
- `COLLECTION_ROOT` (default `Austerlitz-Sim-Battle-Turns`)

Build and serve flow for beta:

```text
cd app
npm run build
```

Then start `server`. It serves `app/dist/ausim-battle/browser` and exposes:

- `GET /api/me` (always the local admin session)
- `POST /api/battles` (stores loaded turn text, including parse failures)
- `POST /api/battles/:id/sheet` (stores the workbook copy after Save SIM)
- `GET /api/setup-terrain?game=AU-124&letter=D&sim=196` (returns the stored setup text for that nation, game, and sim)
- `GET /api/turn-file?code=136F0209&sim=196` (returns the next month's results turn when that file is on disk or already stored)
- `GET /api/admin/battles`, `GET /api/admin/battles/:id/turn`, `GET /api/admin/battles/:id/sheet`
- `GET /api/collection/index`, `GET /api/collection/file`, `POST /api/collection/turn`, `POST /api/collection/sheet`

A production load copies the turn at once. The folder and file names come from the sheet:

`{GameNo}_{StateLetter}_{MMYY}_Sim{N}`

Example: game `AU-124`, the `AU 124 D` line, `Month: January 1813`, and `Simulated battle No. 196` become `AU-124_D_0113_Sim196`. The state letter is that single letter, not the nation name. A setup is `{folder}_Setup.txt`. A results turn is `{folder}_Battle.txt`. Save SIM writes `{folder}_Setup.xlsx` in the same folder. Loading the same game, letter, month, and sim again updates that folder. A setup and a battle saved from the same month share it. A different month is a different folder. The replay lookup ignores the month and uses the newest setup file for that game, state letter, and sim.

If the `AU 124 D` line is missing, the copy stays in a timestamp folder under the original file name.

Stored data layout:

- `server/data/battles/{GameNo}_{StateLetter}_{MMYY}_Sim{N}/meta.json`
- `server/data/battles/{GameNo}_{StateLetter}_{MMYY}_Sim{N}/{folder}_Setup.txt`
- `server/data/battles/{GameNo}_{StateLetter}_{MMYY}_Sim{N}/{folder}_Battle.txt`
- `server/data/battles/{GameNo}_{StateLetter}_{MMYY}_Sim{N}/{folder}_Setup.xlsx` (after Save SIM)

### Windows package

On Windows, `npm run pack:windows` in `app` builds the app and writes `release/AuSimBattle`. The distribution zip is `release/AuSimBattle-0.7.zip`. App version `0.7` lives in `app/src/app/app-version.ts`. That folder has a portable Node runtime, the built app, the server, `Start AuSim.bat`, and `UPDATE.txt`. The launcher starts the server on `http://127.0.0.1:8080`, waits until `/api/me` answers, then opens Chrome. It stores battles under `data/battles`, keeps collection turns and SIM sheets under `Austerlitz-Sim-Battle-Turns` next to `Start AuSim.bat`, and opens Chrome. An update replaces `runtime`, `app`, `server`, `Start AuSim.bat`, and `UPDATE.txt`, and leaves `data` in place.

### VPS + domain + HTTPS (Caddy)

1. Create a small VPS (2 vCPU / 4 GB RAM is enough).
2. Point your domain A record to the VPS IP.
3. Install Node `^22.22.3`, `^24.15.0`, or `>=26.0.0`, and Caddy.
4. Clone repo, run `npm install` in `app` and `server`.
5. Build app once with `npm run build` in `app`.
6. Run `npm start` in `server` under a process manager. Leave `HOST` at `127.0.0.1` so only Caddy reaches the app.
7. Configure Caddy to proxy your domain to `http://127.0.0.1:8080`.

Caddy can issue and renew TLS certificates automatically for the domain.

## What the screen does

1. First open shows **Austerlitz Simulated Battle Planner**. A **Settings** gear sits on the right of the title. **Load Turn** sits on the empty planner and in that Settings menu. After a setup is loaded, Settings also has **Load SIM**. There is no paste box. `/admin` lists stored battles when the beta server is running. On `npm start`, `/admin` opens and the list fails with `Battle list response was invalid.`, because that serve proxies only `/api/collection`. A refresh keeps the loaded setup and replay.
2. **Load Turn** opens a `.txt` or `.pdf` file picker. A PDF is converted to text, saved as a `.txt` of the same name, and that text is what gets loaded and stored. A file with only a battle field (`The Battle field`) loads as the setup. A file with only a results replay (`Simulated battle No. N Initial Deployment`) loads as the replay. A file that holds both asks `Do you want setup SIM for this turn or Replay SIM from last turn`, then follows the same setup or replay load as before. A valid setup stays on the planner. An invalid file shows the error. The load also writes the turn into `Austerlitz-Sim-Battle-Turns/{game}_{letter}` when that collection copy is not already there, using the `_S`, `_R`, or `_RS` name. If exactly one matching SIM sheet exists in that folder and there is no draft, that sheet loads straight away. If several sheets match, or a draft exists, a dialog offers each matching SIM sheet, **Restore last draft** when a draft exists, and **Load turn only**. After the setup is loaded, **Load SIM**, **Save SIM**, and **Save SIM as** are available. Loading a new setup clears any previous replay. The app then looks for the next month’s results file. `124D0113` looks for `124D0213`. If that results file is found, it is kept in memory. The planner does not jump to the replay. When that replay is in memory, each opposing federation that is still unplaced is put on the planner from the replay initial deployment: square, troop type, order, formation when the listing has one, men, and effectiveness. The replay federation number is the battle Fed No, so the fill matches that listing to an unused setup battalion group of the same troop type, preferring the closest men and effectiveness. An opposing federation that already has a planner placement keeps that placement. If that opposing army has a stored draft, the draft is loaded first and the replay fills only the federations still unplaced. The fill runs once for that load. Removing a filled federation does not put it back on the next army switch. Those replay fills stay in memory and are not written to the draft until that army is edited. **Load SIM** looks in this country’s collection folder, then in the other country folders for the same game and sim. If neither country has a SIM sheet and a replay is in memory, it recreates both armies from that same initial deployment and shows `SIM not found, attempting to recreate setup from replay`. If no replay is in memory, or the other country already has a SIM sheet, the missing-file dialog stays.
3. A replay load looks for the previous month’s setup. `124D0213` looks for `124D0113`. That setup supplies the replay battlefield. If the previous setup is found, it is kept in memory. If the chosen file already holds the battlefield, that packed setup is used.
4. The title bar then has **Austerlitz Simulated Battle Planner**. A dropdown on the map heading shows **Header**, **Deploy**, and **Orders**. Under that dropdown sits the setup turn being worked on, such as `437 F Mar 1809`. **Orders** keeps the title bar, map, and orders, and leaves out the header fields and the deploy tray. On **Header** and **Deploy**, the eight map buttons stay where they sit on **Orders**, and the header fields or deploy tray sit to their right. **Deploy** also shows **EF**, **Type**, **Men**, and **HC%** as a third line under the eight map buttons. The header fields are smaller so they fit that row. The placed count sits in the **Deploy** panel only. A bold turn label such as `124 D Feb 1813` sits on the right of that title bar when a results file is in memory. That label is game number, state letter, three-letter month, and four-digit year, read from the file name or the turn text. A **Settings** gear sits on the right of that title bar in place of those action buttons. Pressing the gear, or **Esc**, opens a dropdown list. The menu shows **Esc - open this menu** at the top, then **Load Turn**, **Load SIM**, **Save SIM**, and **Save SIM as**. A line then separates those from **Select Army A**, **Select Army B**, **Show Orders** / **Show Header** / **Show Deploy**, **Height numbers Off** / **Height numbers On**, **Movement path On** / **Movement path Off**, **Clear All**, and **Keyboard settings**. **Version 0.7** sits at the bottom. **Replay** appears in that menu only when a results file is in memory. **Esc** closes the menu when it is open. **Show Orders** opens **Orders**. **Show Header** or **Show Deploy** opens the last **Header** or **Deploy** panel again. **Keyboard settings** opens a dialog that lists the keys and what they do. Choosing **Header** or **Deploy** from that dropdown also opens that panel. **Laptop** starts on **Orders**. **Wide** starts with the sheet open. The open or closed choice is kept after a refresh. Help sits immediately to the right of the board. **Replay** appears only when a results file is in memory. Pressing it opens the replay. **Austerlitz Simulated Battle Planner** sits at the left of the title bar. The selected federation order sentence fills the rest of that title-bar space until the Settings gear. **Select Army A** and **Select Army B** are in that Settings menu. The header sheet still has the same army choice. A window narrower than the usual 33-pixel board starts in **Laptop**. A wider window starts in **Wide**. The page sits flush with the top of the window. The left inset outside the map panel is 4 pixels. **Laptop** chrome follows the Laptop layout, not a 1280-pixel window break. Below 1100 pixels the header fields wrap to two label-and-value pairs a row. Below 800 pixels the Settings gear sits under the planner title.
5. **Hide** / **Show**, **RG**, **Tips**, **CMD**, **Zoom**, **Undo**, **Help**, and **Err** sit on the map in two rows of the same size as the chip buttons. **CMD** sits to the right of **Tips**. **Err** sits under **CMD**. **Help** sits under **Tips**. A vertical line separates those eight buttons from **Ty**. In **Laptop** those eight buttons sit on the left of the map toolbar, the same height as the order buttons, and the chip buttons sit beside them on the same two rows: every order button, including **Add**, **ACond**, and **AAdd**, on the first row, and the value boxes under those buttons on the second row. Those order buttons stretch so the row from **Hide** to **AD2** fills the map heading width. The map heading dropdown uses the same text size as the old sheet tabs, with bold text and a caret so it reads as a drop-down menu. The open menu marks the current **Header**, **Deploy**, or **Orders** item. **Use Wider Screen** or **Use Laptop screen** is a Settings menu option, and the label names the next layout. **Laptop** fits the 45 columns to the window. Laptop rows shrink to the leftover window height, from 21 pixels down to a 16-pixel floor, so the 40 map rows can stay on screen. Below 1100 pixels the Laptop toolbar buttons shrink so the views and orders stay two rows. The map heading dropdown stays visible on a narrow Laptop window. If the rows still overflow, the map scrolls inside the map panel and the toolbar stays put. In **Laptop** the title-bar panel sits 4 pixels above the map panel, and the map panel top padding is 4 pixels. Chip letters, terrain glyphs, and map coordinates stay the same size as **Wide**, even when the Laptop cell is smaller. **Wide** uses 33-pixel cells, and fills a window wider than that board. **Wide** keeps the title, 33-pixel cells, and the one-row chip buttons, and the page scrolls sideways when the window is narrower than that board. The Settings item names the next layout. Pressing it switches, and the choice is kept after a refresh. The replay still has its own **Laptop** / **Wide** button. The replay uses the same height-number setting as the planner. Help reserves space on the right so the board stays visible, and Wide shrinks the cells while Help is open. They stay available on both tabs once an army is selected. **RG** is also on the replay. **Undo** reverses the last order-row change, including place, move, remove, and a group write. A settings walk counts as one change. **Ctrl+Z** does the same. **Ctrl+Y** redoes the last undo. **Undo** stays available until there is nothing left to undo.
6. The battlefield is always under the sheet panel. Nothing sits under map row 40.
7. **Help** is on the planner, replay, and admin screens. It starts off. Pressing it opens a side panel on the same screen. Pressing it again closes the panel. With Help on, click a federation to show that federation’s order: the order name, the full rules description, the additional order, formation, and destinations. On the planner the alternative order is included when one is written, first as one sentence such as `If beginning of battle round 12, Staged Retreat, keeping 5 coordinates`. While an order or additional-order list is open, Help stays available beside the list, and hovering a row shows that choice. On the replay the panel shows the order and formation from the current round.

Turn names are game, state letter, month, and year: `136F0109` is game 136, France, January 1809. December rolls into January of the next year: `136F1209` then `136F0110`, and January looks back to December of the previous year. The same name is read from the file text when the file name does not match. Collection files may add the original name and a `_S`, `_R`, or `_RS` suffix, such as `348B0809_348B-August 1809_S.txt`. The app looks for that code as `.txt` or `.pdf`, including those collection names. A `.txt` is used when it contains the expected kind of turn. Otherwise the `.pdf` is converted and used. `npm start` and `npm run build` copy those files from `Austerlitz-Sim-Battle-Turns/battle-turns`, the collection folders, and the repo root into `app/public`. The beta server also checks stored `{folder}_Battle.txt` or `{folder}_Setup.txt` for that month and sim. A matching SIM sheet may use the usual name or the same name with `_S`, `_R`, or `_RS`.

### Sheet header

Filled from the turn, except the fields the player sets:

| Field | Source |
| --- | --- |
| State | Nation on the `Game: AU-###` line above the battlefield |
| Game | That game id, e.g. `AU-124` |
| SimNumber | `Simulated battle No. N` that introduces `The Battle field` |
| Account | First `ACCOUNT:` in the file |
| Player | First `Mr …` line, shown in capitals |
| Process Date | Today, editable |
| General Federation | Empty until typed. This is the commander’s federation. Deployment area is on the same line to its right. Main terrain is the line under that |
| Army | The side whose deployment-area name best matches State. Dropdown is `Army A : {nation}` or `Army B : {nation}` |

The opponent line is the other army and its federation maximum.

### Fortress entrenchments

Shown only for Army A, and only when the brief has a fortress. The line after `Main terrain:` is `<Nation> has a small|medium|large fortress`. It is always Army A. Denmark samples have no such line.

| Size | Slots | Wall strength |
| --- | --- | --- |
| Small | 10 | 100 |
| Medium | 5 | 350 |
| Large | 10 | 500 |

Those numbers live in `app/src/app/data/sim-battle-rules.json`. The header shows the size and wall strength. Medium is one row of five slots. Small and large are two rows of five. Each slot is a number and two coordinate boxes (x then y). They start empty.

**Add** arms click-to-place. The next click inside the selected setup zone fills the next empty slot. A full set opens “No free fortress entrenchment”. **Clear** empties every slot. **[x]** empties one slot. Coordinates can also be typed.

Label alignment, which should be kept:

- **1** and **6** sit on the Game / Player value boxes.
- **3** and **8** sit on the SimNumber / Process Date value boxes.
- **5** and **10** sit on the General Federation / Army value boxes.
- **2**, **7**, **4**, and **9** sit in the gaps between those columns.
- SimNumber and Process Date labels line up with **2** / **7** and use the shared 7px slot offset.
- **General Federation** and **Army A or Army B?** do not. Those two labels have no offset and 10px of space before the input, so the fields sit close to the words.
- Every coordinate box is 52×26px. The slot number sits outside the boxes.

### Deploy

The palette lists unplaced federations for the selected army, ordered by id. Buttons on the map heading control every own chip. **Ty** comes first, then **EF**. Loading a turn selects **Ty**, so chips show the troop code.

| Group | Buttons |
| --- | --- |
| Army table | Ty, EF |
| Order row | XY, No, BG, Start, Ord, Add, Form, D1, D2 |
| Alternative | ACond, AOrd, AAdd, AForm, AD1, AD2 |

**Ty** is the troop code. **EF** is effectiveness rounded to a whole number. Both use the same button-and-value layout and the same button size as the other chip fields. Their value boxes are read-only: the text stays white and bold, and the background is greyer.

The **Header** / **Deploy** / **Orders** dropdown is left-aligned on the map heading. The chip buttons sit on the same heading, on one line. The selected federation’s stored values fill the boxes under the order buttons. The current coordinate field is gently highlighted: **XY** at the start, then **D1**, **D2**, **AD1**, or **AD2** when that view is chosen. That highlight stays on the last coordinate field while another chip button is selected. **AD1** and **AD2** also get a soft dotted line around that field, and every federation that has that alternative destination assigned gets the same dotted line. **Ty**, **EF**, and **No** are shown only. A typed value is checked against the rules; an invalid entry is left unchanged. A typed coordinate must sit inside the selected army’s setup area, and it moves that chip to the new cell. Clearing a box removes that value. Right-click **XY**, **BG**, **Start**, **Ord**, **Add**, **Form**, **D1**, **D2**, **ACond**, **AOrd**, **AAdd**, **AForm**, **AD1**, or **AD2** to open **Clear this fed** and **Clear all feds**. **Clear this fed** clears that one value on the selected federation. **Clear all feds** clears that same value on every own federation. **Ty**, **EF**, and **No** stay shown only.

**XY**, **D1**, **D2**, **AD1**, and **AD2** are the only buttons that move chips. The map starts on **XY**. Each of those buttons shows that coordinate when the federation has it. A federation with no value for the selected coordinate stays shown on the last filled square earlier in **XY**, **D1**, **D2**, **AD1**, **AD2**, including an enemy federation. That chip is slightly faded. A blank **D1** still shows **XY**, even if **D2** is filled. If a federation is selected and it has no value for the chosen coordinate, the faded chip still shows the last filled square. The other buttons change the chip text only, and the chips stay on the last coordinate view. Enemy chips use the same chip buttons and stay read-only. A new order row starts with order `0` and formation Column (`Co`). Formation `0` stays `0`; other codes show the formation name when it is known.

Right-click a federation to open its settings menu. When one placed own federation is selected, that menu also offers **Attach General to this Federation**, which writes that federation’s SIM Fed No into General Federation. **Ctrl+C** copies orders from the focused own federation, including when several federations are selected. The copied orders stay in memory until the next **Ctrl+C**. Select one federation, or several, and press **Ctrl+V** to paste. Paste writes Start Attack, Order, Additional Order, Formation, Alternative Condition, Alternative Order, Alternative Additional Order, and Alternative Formation. Battalion Group stays on the target. A field that is empty on the copied federation is cleared on the paste target. **XY**, **D1**, **D2**, **AD1**, and **AD2** stay as they are. A field the target cannot use is left unchanged. If the copied order cannot take its additional order, that order and additional order stay as they were. The other settings choices run in this order: **Start Attack**, **Order**, **Additional Order**, **Formation**, **Alternative Condition**, **Alternative Order**, **Alternative Additional Order**, **Alternative Formation**. Choosing one of those fields opens that field, then continues through the later fields in the same order. If the current order does not need an additional order, that additional-order step is skipped. **Apply changes** appears on a field only after that walk has written a different order-row value. It keeps the choices made so far and stops. **Cancel** closes the current list without writing that field. **Start Attack**, **Order**, **Additional Order**, **Formation**, **Alternative Condition**, **Alternative Order**, **Alternative Additional Order**, and **Alternative Formation** each open a list of allowed codes with a short description, in the same style as the order list. With **Help** on, an order row also shows the full rules sentence, and cavalry on orders 11 or 12, artillery on order 13, additional order 0 or 29, and additional order 30 each show a hint on that row. With **Help** off, the list keeps the short names only. After an order is chosen, the additional-order list appears when that order needs one. Orders 11, 12, 31, and 33 list the troop-type filters. Orders 21–24 list the strategic-point sequences. Order 13 lists distances 1–10. Orders 41–48 and 51–58 use the setup **XY** positions. The additional order is the **Fed No** of the federation standing in the square that order needs: for 55, the federation directly in front, facing the enemy. If that square is empty, the next click selects the federation to follow. A federation is not offered as its own leader. A group setting fills each federation from its own square when it can; if any selected federation has no neighbour there, the list of other placed own federations by **Fed No** appears, such as `1 Follow leading federation 1 GR`. The additional order is that Fed No, not the battalion group. A group leader is not given itself as the additional order. The order row then reads like `55 - Swap and follow behind of 1`. A left click on a federation that already has a follow order still asks you to click the federation to follow, when **Ord** or **AOrd** is the selected chip button. Pioneer orders are omitted for any troop type other than `Pi`. A formation the battalion table does not allow is omitted, and artillery and pioneers see column only. Changing a value from the right-click menu leaves the chip text on the field chosen with **Ty**, **EF**, **Ord**, or the other chip buttons. The chip text switches only when one of those buttons is pressed.

Right-click a map square with no federation on it to open **Paint settings**. That menu has the same order fields as the federation menu, without **Remove federation from board**. Choose a field, then the value from the same kind of list, and the planner paints that one field. It does not continue through the later settings fields. If the chosen order needs an additional order, the additional-order popup comes first, and each painted federation receives both the order and that additional order. Click an own federation to write it. For orders 41–48 and 51–58, click the federation that receives the order. If the setup square for that follow position holds another own federation, that **Fed No** is written at once. Otherwise click the federation it follows. Repeat those pairs. A click on a square with no own federation, **Cancel**, or Escape stops painting. A federation that cannot use the chosen order or formation is left unchanged. A left click on an empty own federation asks for a value. Saving a valid code opens the same choices as a federation that already has a value, plus **Keep entered value**. **Keep entered value** stores it on that federation only. Cancel discards it. A right click clears a value. A left click on a federation that already has a value offers **Paint same value** (later clicks fill empty federations until another action), **Paint value to all** (every empty federation), **Paint value to all** of that troop type, or **Change value**. **BG** does not offer those three paint actions. It offers **Change value**, **Paint next increment** (each later click on an empty federation writes one more than the last), **Paint next increment to all**, and **Paint next increment to all** of that troop type. Those two write a unique sequence: the selected federation keeps its number, later federation numbers get the next values, then earlier ones continue the sequence. Battalion group accepts 0–110. Start attack accepts 0–25. Orders, additional orders, formations, and conditions must match the rules catalog. Formation also accepts `Co`, `Li`, `Sk`, and `Sq`.

**Ty** and **XY** are the setup views: drag a chip onto the setup zone, or select one and click the zone. The SIM sheet Fed No column is fixed at 1–110. A placement uses the lowest empty number, and never goes past the army’s federation maximum. BG is then set to that federation’s number from the turn, which is not the SIM sheet Fed No. Before a federation is placed, BG is empty. Placing writes that cell as the order-row start coordinate and fills the X/Y box for that chip. Removing it clears the whole record for that Fed No, so the number can be used again. Moving a federation that is already on the board keeps its Fed No. Drag a placed federation to move it, or to set **D1**, **D2**, **AD1**, or **AD2** while that destination button is selected. A click on a map square with no federation clears the current federation selection and does not move a placed federation. The next map click still places the next unplaced federation when one is armed. **D1**, **D2**, **AD1**, and **AD2** set that destination anywhere on the battlefield, including outside the setup zone. An unplaced federation can still be placed from the tray in any mode. A federation that is already on the board moves only while a coordinate button is selected. Several own chips may share one coordinate; they split that cell. A start placement is still one federation per cell, and only inside the setup zone.

- Drag a chip onto the setup zone, or click a tray chip and then click the map. Click a placed chip to select it. Drag that chip to move it. After a drop from the deploy box, the last placed federation keeps its red border and the next higher unplaced id is armed. After a drop of a federation that is already on the map, including a move, a swap, a destination, or a selected group, that selection stays. After a click-place, the next higher unplaced id is armed. A click on a map square with no federation clears that selection and does not move a placed federation. Ctrl-click another own federation to add it to the selection. Ctrl-click a federation that is already selected removes it. Drag a placed chip back to the palette, press **Delete**, or use **Remove federation from board**, to return it. Double-click does not remove a federation. Right-click a placed chip opens its settings menu: the editable order fields, and **Remove federation from board** or **Remove federation from current Destination x/y**. **Ctrl+C** copies orders from the focused own federation, including when several are selected. **Ctrl+V** pastes those orders onto the selected federation or federations. **Ctrl+A** selects every placed own federation. **Esc** clears the federation selection. Choosing a field edits that value, then continues through the later settings fields, and leaves the chip text on the button already selected. Right-click an empty map square opens **Paint settings**, then paints the chosen field onto each federation clicked until a click lands off a federation.
- Click an unplaced federation, then Shift-click another, to select every unplaced id between them, low id to high id. Ctrl-click adds or removes one tray federation. The first click does not need Shift. Each selected tray chip has a 2px white border and a 3px white inset. The selected tray chips keep the white range border. A click that is not a Shift-click or Ctrl-click on another unplaced federation clears the range and selects that federation.
- With a tray range selected, a click inside the setup zone places the next selected federation. Drag one selected tray chip onto the setup zone to place the group from that square, filling empty setup squares to the right and then downward. Occupied cells, enemy cells, fortress walls, and a fortress that already holds a federation are skipped. A click outside the setup zone is rejected and keeps the range. When the range is fully placed, the selection is cleared.
- Click a placed own federation to select it. Shift-click the other corner to select every own federation in that box. Drag on an empty map square to draw the same box. Ctrl-click adds another own federation to the current selection, or removes one that is already selected. Selected map chips keep the white range border. A click on a map square with no federation clears the selection. Drag a chip to move it, or to set the active destination. Drag any chip in a map selection of more than one to move the whole group by the same offset, keeping their relative squares. After a successful drop the moved federations stay selected. A rejected drop leaves the selection in place. The drag image shows the whole selected group. Right-click a chip in a map selection of more than one opens **Settings for all selected feds**. That menu has the same field order, and **Remove selected federations from board**. Each settings choice is written on every selected federation. Order and formation lists keep only codes every selected federation can use. A follow order is written on every selected federation; the chosen leader is not given itself as the additional order.
- The next federation to place, when no range is selected, has that same thick white border in the tray. After a drop from the deploy box, the federation last placed on the map has a 3px red border (`#ff1744`). A drop of a federation already on the map keeps that federation selected. A selected range keeps the white border on every selected tray chip.
- Shift-click does not select the height digits or other sheet text. The palette, the map, and the chips ignore text selection, and a Shift mousedown clears any selection.
- **Clear All** asks, then returns every own federation to the tray and clears each federation row’s order data (battalion group, primary and alternative order fields, formations, and destinations).
- The **Deploy** panel shows `Placed n/m (x available feds)`. `n` is the number placed. `m` is `Deployment area A/B, N Federations (Maximum)`. `x` is the selected army’s federation count, the total available to deploy. Header and Orders hide that line. On **Deploy**, **EF**, **Type**, **Men**, and **HC%** sit as a third line under **Hide** / **CMD**. Pressed, chips show effectiveness, troop code, headcount, or headcount as a whole-number percent of the strongest federation of that troop type. **Deploy** starts on **Type**. Leaving **Men** or **HC%** for **Orders** returns chips to **Type**.
- One federation per deployment coordinate. A drop on an occupied friendly cell swaps. An enemy cell rejects the drop. A new placement past the maximum is rejected. A closed fortress (a `$` wall that encloses an interior) may hold one federation in the courtyard. A wall square is rejected: `Drop rejected: a federation cannot be placed on a fortress wall.` A square whose terrain blocks that troop type is rejected: `Drop rejected: this federation cannot stand on that terrain.` Cavalry cannot start in a village. Artillery cannot start in woods, bushes, or a village. Cavalry without troop spec `Lc` cannot start in woods. A second federation inside is rejected: `Drop rejected: the fortress already holds a federation.`
- Chips are red or blue by army, and tinted by troop family. Family comes from `army-tables.json`: battalion numbers 41–45 artillery, 21–39 cavalry, anything else infantry. Cavalry is a lighter red or blue than infantry. Artillery is a darker red or blue.
- **Hide** hides chips on the map. The cells stay. The button then reads **Show**. **RG** starts off. Pressed, it draws the outer edge of each army’s firing range together, red for army A and blue for army B. Firing range uses the same facing squares as commander influence: range to either side and in front, not behind. Army A faces down the map. Army B faces up. A dashed orange outer border shows how far each army as a whole can march. It does not draw each federation’s own range box. Hovering a federation hides those army lines and draws only that federation’s firing range in its army colour, and brightens the squares hidden by the Strategikon line of sight: woods or a village on the path, four bush squares that are at least as high as both ends, a ridge more than one level above both ends, a fortress wall counted as five heights above its square, an enemy federation on the path, or a friendly federation whose square is at least as high as the shooter. A shot at a fortress wall ignores federations on the path. The near edge of woods, a village, or a wall can still be fired on. Hover also draws a solid gold border around how far that federation can march this bound. The **RG** tooltip lists those colours. Each clear square costs 2 movement points. Woods cost 4 for infantry and 8 for light cavalry. Bushes cost 3 for infantry and 4 for cavalry. A village costs 4 for infantry. An entrenchment costs 4 for infantry, 8 for cavalry, and 6 for artillery. A pontoon costs 4. Each height level climbed costs 1. Artillery cannot enter woods, bushes, or a village. Cavalry without troop spec `Lc` cannot enter woods. Cavalry cannot enter a village. A fortress wall is blocked. A river costs 25 and is not entered on a normal budget. A federation with movement points left can still enter one non-river square that costs more than it has left. A staged retreat (13) or a retreat from the battlefield (34) still uses the full movement points. Those orders are a controlled withdrawal, not flight after a failed morale check. A fire order (32 or 33) still uses those points, because the federation can march to a destination and then shoot. A dig or pontoon-building order (36 or 37) also uses them to reach the work square. The battlefield has no roads. The near edge of those features can still be fired on. **Tips** shows or hides the hover card. The card lists that federation’s chip fields, plus hand combat, range, speed, troop spec, setup headcount, and morale. It starts off. When **CMD** is on, a friendly federation inside the commander’s area of influence shows the raised effectiveness with a star, such as `8*`. The card stays open while the pointer is on it, and it scrolls when the list is taller than the screen.
- **Zoom** starts off. Pressed, it highlights and asks for a rectangle: click one corner, then the other. The map then shows only that rectangle, including every chosen row and column, and fits those cells to the window so a smaller rectangle enlarges. Press **Zoom** again to show the whole battle field. Pressing **Zoom** while the rectangle is still being chosen, or Escape, cancels the pick. It works on both planner tabs once an army is selected.
- The title bar writes the selected federation’s order as one sentence, such as `Federation 9 GR: Attack if in Reach, attacking all troop types, in column, marching toward 18/12.` If an alternative order is written, that sentence follows. With no selection it shows the current chip mode’s full name, such as `Type`. A click on a map square with no federation writes `Coordinate: x/y, Height: n`, adds the terrain name when the square is not open, such as `bushes`, and ends with `Right-click for settings`. An enemy chip, or an own federation with no order row, shows the id and troop code.

Switching army reloads that side’s in-memory plan. A stored draft is restored when that army has not already been filled or edited in this session.

### Battlefield

- Find the first `Simulated battle No. N` that is followed within 12 lines by `The Battle field`. Later `Simulated battle No.` lines that only continue battalion-group pages are ignored.
- Grid is always x = 1..45, y = 1..40. Blank lines between rows are skipped (Denmark extracts have them).
- Each cell is two characters: feature + height digit 0–9.
  - `.` open, `W` woods, `b` bushes, `#` village, `*` river, `/` pontoon, `$` fortress wall.
- A missing battlefield, a row that is not exactly 45 tokens, or a token that is not `[.#bW$*/][0-9]` fails the load. Parsing stops at 40 rows, a non-row line, or `Opponents:`.
- Colour is height only. A stored `0` is height 10, the top of the scale. 1 `#D7F7AE`, 2 `#6ED63A`, 3 `#1F8A3C`, 4 `#FFE14A`, 5 `#C9A04A`, 6 `#A6A6A6`, 7 `#7F7F7F`, 8 `#545454`, 9 `#2A2A2A`, 0 `#000000`. Height 6 is a lighter grey. Heights 7–9 and 0 are the previous 6–9 grey ramp, shifted up one.
- Height numbers start hidden. Settings **Height numbers Off** / **Height numbers On** toggles them, and the choice is kept after a refresh. The replay uses that same setting. With numbers on, open cells show the height digit and feature cells show the feature character plus the digit (`#8`, `b7`, `W6`). With numbers off, open cells show no glyph and feature cells show only the feature character. The digit is light on heights 8, 9, and 0, and black on the others. Height colour stays either way. **Hide** tooltip says height numbers stay off until Settings turns them on.
- Setup rectangles are fixed black outlines: Army A is x 11–35, y 1–10. Army B is x 11–35, y 31–40. The same rectangles are copied under `battlefield.setupAreas` in the rules JSON. The component does not read that copy.
- The selected setup zone is also tinted.
- Strategic points from `Strategic points A/B:` get a white 4px dashed border and a label `A1`–`A3` or `B1`–`B3` in turn order. Selecting a federation with order 21–24 numbers those points in the printed attack sequence. A placed entrenchment gets a dark gray 3px border. A cell with both uses the gray border plus a dashed white ring. Those borders sit above the unit chip (`::before`, `z-index: 4`). Selecting a leader or follower marks the follow squares: green when the follower stands there, red when the square is empty or wrong. Selecting a pioneer with order 36 or 37 outlines each work destination green or red. Settings **Movement path On** / **Movement path Off** starts off and is kept after a refresh. When it is on, a selected federation draws a line to **D1**, then to **D2**. Order 32 draws the last destination as a dashed fire line, red when line of sight is blocked. **Start** tints a chip whose start-attack round is after 1. Hovering a federation outlines an adjacent enemy square when either federation cannot stand on the other’s terrain, and the Tips card names that block.
- The General Federation is the commander’s SIM federation number. When that federation is deployed, little stars sit in the four corners of the square where it is shown, and a gold star sits on its chip. Those marks follow **XY**, **D1**, **D2**, **AD1**, and **AD2**. **CMD** starts on. When **CMD** is on and **EF** is the chip display, a friendly federation inside the commander’s area of influence shows the raised effectiveness with a star, such as `8*`. Pressed, selecting that federation draws the commander’s area of influence: `ComC/4` coordinates to either side and in front, not including the commander’s own square and not behind. While federations are shown on the field, **CMD** draws the boundary of that area. **Hide** fills the squares so the command capacity area itself is visible. `ComC` is the setup line `Command Capability of N`, such as Field Marshal NEY at 18 for France in AU-136. If that line is missing, the highest command capability on the turn’s Commander list is used. The digits on the squares are terrain heights, not command distances.
- A `$` cell draws a 3px black inset on each edge that does not touch another `$` cell. That is the fortress wall outline. A closed ring may hold one federation in the interior. The wall squares cannot hold a federation. A placed entrenchment is a 3px dark gray border.
- The header sheet shows the selected deployment area and `Main terrain`. The map heading shows the **Header** / **Deploy** / **Orders** dropdown.
- Usual cell size is 33×22px. Glyphs start at 12px. Chip letters start at 10px. Axis labels start at 9px. When the cells grow, that map text grows with the cell, unless the row height is shorter. When the cells shrink, the text stays at those usual sizes. Axis gutter stays 22px. The 45 columns always fit the browser window. On resize the rows fit the leftover window height, down to a 16-pixel floor, so the 40 map rows stay on screen. A window narrower than the usual 33-pixel board uses **Laptop** chrome. A wider window uses **Wide** chrome. Settings has no Laptop or Wide switch.

### Armies

`Battalion Groups of {nation}` is matched to the deployment-area name. Page-break lines (`Page`, `AUSTERLITZ`, `Simulated battle No.`, `Fe Type`) are skipped. Each entry is `id`, a two-letter type, four battalion pairs, and an effectiveness such as `8,5`. Each battalion pair is experience then men. Empty battalions print `- ---` and add no men. The federation headcount is the sum of those battalion men. The effectiveness is kept on the federation. **EF** rounds it to a whole number on the chip. **Ty** shows the troop code. `start` is always null, so every federation begins in the tray. Enemy chips appear when a unit has a planner placement, or when a paired replay supplies that federation’s initial-deployment square. The setup turn text itself does not supply enemy starts.

## Rules data

`RulesService` loads both JSON files.

- `app/src/app/data/army-tables.json` — nation names, aliases, and battalion stats from the army tables. Lookup is by nation or alias, then battalion number or short name. The UI uses those stats for chip colour, **EF**, allowed formations, the firing-range lines, march reach, and the hover card.
- `app/src/app/data/sim-battle-rules.json` — section 7.2 of `Austerlitz Rules.pdf`. The UI reads `fortresses`, `orders`, and `movement`. Order entry checks the catalog. Save SIM checks formations and pioneer orders. **RG** uses the terrain costs, the height-climb cost, and the fleeing percent for march reach.
- `Strategikon of Vasileios_v3.pdf` — advanced explainer used as the basis for line of sight and the light-cavalry forest rule. Sim-map marks follow the printed rule book: `W` woods, `b` bushes, `#` village, `*` river, `/` pontoon, `$` fortress wall. Results turns print those letters doubled.
- Unused blocks in that file: `longRangeCombat`, `handToHandCombat`, `morale`, `victory`, plus `battlefield.strategicPointsPerSide` (3) and `strategicPointsMinDistance` (5). The parser stores whatever strategic points the turn lists. It does not check the count or the spacing. Replay capture win uses two own points and two enemy points, not the unused `victory` block. The roads movement block is unused: the battlefield has no roads.

## Save and load

The draft stays in the browser. The SIM workbook is written to the collection folder for that game and state letter.

- Draft: `localStorage` key `ausim.setup.{gameId}.{simNumber}.{army}`. Header, placements, fortress slots, and federation order rows. Saved on edit, place, and army change.
- Workbook: `Austerlitz-Sim-Battle-Turns/{game}_{letter}/{turn}_Sim{N}_S.xlsx`, such as `136F0109_Sim19_S.xlsx`, or `_RS` when a replay is in memory or that `_RS` sheet is already in the folder. Older `SIM Sheet v0.6-{State} Sim {N}_S.xlsx` names still load. A browser copy is also kept under `localStorage` key `ausim.simsheet.{fileName}`.

**Save SIM** is enabled whenever an army is selected. It does not wait until the placed count equals the maximum. Before it writes the workbook, it lists formation and pioneer-order problems, a commander federation that is not deployed, duplicate battalion groups, unplaced allocated federations, order 32 with alternative condition 41, artillery on staged retreat, a destination the federation cannot enter, a pioneer work square that fails the dig or pontoon rule, and the same Excel right-hand fails the sheet will show, including an invalid order number. The dialog shows at most eight problems, then `And N more.` **Go back** leaves the sheet unsaved. **Save anyway** continues. When Save finds problems, **Err** turns on and **Tips** turns off. While **Err** is on, each federation with a save error has a white, black, and yellow ring, and a yellow pointer at the top of the chip. Hovering that federation shows the error. **Err** starts off. Turning **Err** on also turns **Tips** off.

Save fills `app/public/SIM Sheet v0.6-Template.xlsx` (fetched as `/SIM Sheet v0.6-Template.xlsx`) by editing `xl/worksheets/sheet1.xml`. It does not build a blank workbook, so the template’s validation formulas stay. After the order rows are written, Save also stores the right-hand Valid or Error results in those formula cells, so Excel shows the same validation block as a sheet that was opened and saved in Excel.

| Sheet cells | Contents |
| --- | --- |
| C3, F3, L3, R3 | State, Game, SimNumber, General Federation |
| C4, F4, L4, R4 | Account, Player, Process Date (Excel serial), Army A or Army B |
| Row 6 and row 8, columns F/G, I/J, L/M, O/P, R/S | Entrenchment x/y, slots 1–5 then 6–10 |
| Row `12 + federation id`, columns C and F–U | Battalion group and full primary/alternative order row |
| Row `12 + federation id`, columns D and E | Start x/y, for ids 1–110 |

The saved file is named `{turn}_Sim{N}_S.xlsx` or `_RS.xlsx`. If the other army has deployments, **Save SIM** also writes `{turn}_Sim{N}_S_Opp.xlsx` or `_RS_Opp.xlsx` in the same folder. Loading a setup looks for that opponent sheet. A replay still wins: opponent federations then come from the replay initial deployment. If no replay exists, the opponent sheet is loaded. If that name already exists in the collection folder, the dialog offers **Overwrite** or **New version** (`_S_1`, `_RS_1`, …). After a successful write, a popup shows where the file was saved. For **Save SIM** that is the full collection path, such as `C:\code\AuSimBattle\Austerlitz-Sim-Battle-Turns\124_D\124D0113_Sim196_RS.xlsx`. On the Windows package that folder sits next to `Start AuSim.bat`. **Save SIM as**, or **Ctrl+Shift+S**, opens a save dialog so the same workbook can be written to a folder and name you choose. That copy does not replace the collection file. The popup then names the chosen file. If the browser has no save dialog, **Save SIM as** downloads the workbook and the popup says to check Downloads. The copy stored on the beta server uses `{folder}_Setup.xlsx`. If the collection write fails, or the turn has no collection folder, Save downloads the workbook and shows the failure. A sheet left open in Excel is reported as open in another program.

**Load SIM** looks in that same collection folder first, through `/api/collection`, then the copied `collection/{game}_{letter}` files. It does not pick a leftover sheet from `app/public/sim-sheets/` when a collection folder is known. One match loads it. Several matches open a chooser. None shows `File "{name}" not found.` with **Find file** and **Cancel**. Loaded values replace the general, the process date, placements that belong to the selected army and sit in its setup zone, and the fortress slots. Skipped rows name the Fed No and the reason, such as a battalion group that is already placed.

## Replay

`/replay` opens with **Load Turn** on the right of the title. That button sits above **No**, **Ty**, and **EF**. The replay uses the same window-fitted layout as the planner. **Load Turn** accepts a `.txt` or `.pdf` file. A setup-only file opens the planner. A results-only file loads the replay. A file with both asks `Do you want setup SIM for this turn or Replay SIM from last turn`. A PDF is converted and saved as a same-name `.txt` before it is loaded. The previous month’s setup is looked up and used for the map. A results file with more than one simulated battle asks which battle to replay. The replay has previous, play, next, and a round slider. **Help** stays with the map controls. **Setup** appears only when a setup file is in memory, with the same bold turn label beside it, such as `124 D Jan 1813`. Pressing it opens the planner. A refresh keeps the loaded setup and replay. Play stops when you leave the screen. Play advances one round per second and stops on the last round. The round line shows the round (or **Initial deployment**), the morale letters and percents, a capture win when one army holds two own points and two enemy points, and the winner when the file has one. The **Hide** row shows the loaded army’s strategic-point count in the middle, as `Army A: Hold n/3, Taken n/3` or the same for Army B.

The setup turn supplies the battlefield. The results turn supplies the rounds. The replay keeps that battlefield: heights, main terrain, strategic points, fortress entrenchments from the planner launch, and feature marks. A woods, bush, village, river, pontoon, wall, or `ii` entrenchment mark on a results round keeps the setup height. Strategic points show `A1`–`B3`, and a holder letter when a federation stands on that square. Height numbers follow the planner setting: with numbers on, a village square on height 8 still reads `#8`; with numbers off, that square reads `#`. An `ii` square reads `ii` when height numbers are on and `i` when they are off.

Chips are red or blue by army, and tinted by troop family the same way as the planner. The replay starts on **No**. **No**, **Ty**, **EF**, **Ord**, and **Form** change the chip text. **No** is the federation id. **Ty** is the troop code. **EF** is effectiveness to one decimal, taken from the first round that prints it and kept for later rounds. **Ord** is the order number. **Form** prints Co for `k`, Li for `l`, Sk for `p`, square for `#`, and flight for `f`. Pioneers and artillery show Co.

**Hide** hides chips on the map. The button then reads **Show**. **Path** starts off and follows the planner **Movement path** setting. Pressed, click or hover a federation to draw its squares from initial deployment through the current round. The overlay uses the live cell size, so that path sits on the squares when the rows shrink. **Help** opens the same order-help panel as the planner. Click a federation to fill it. **Tips** turns the federation tooltip on and off. It starts off. Hovering a unit token shows a tooltip with the information held for that federation: federation number, type (troop code and type name when the battalion table has one), effectiveness, order, formation, troop spec, headcount, and army. Under that it lists the combat with this federation: `Firing on` the enemy federation numbers it shoots, `Fired upon by` the numbers shooting it, and `H2H with` the numbers in hand-to-hand. The hovered token has a gold ring. A federation it is firing on has a solid white ring and the tag Fired on. A federation firing on it has a dashed white ring and the tag Firing. A federation in hand-to-hand with it has a thick bright red ring when that federation is army A and a thick bright blue ring when it is army B, with the tag H2H. A federation in both keeps the hand-to-hand ring and lists every role on the tag and in the tooltip. One button toggles **Fed Combat** and **All Combat**. Fed Combat shows those rings only while the pointer is on one federation. All Combat shows the same rings and tags on every federation that is firing, being fired on, or in hand-to-hand for the current round. The tooltip also shows **Range**, the SIM firing range from the army table. **RG** starts off. Pressed, it draws the outer edge of each army’s firing range together, red for army A and blue for army B, facing the same way as the planner, taken from where they are now, and a dashed orange outer border around how far each army as a whole can march from where they are now, using the same terrain costs as the deployment map. Entrenchment squares use the entrenchment cost. It does not draw each federation’s own range box. Hovering a federation hides those army lines and draws only that federation’s current range as a solid line in its army colour, and a dashed line of the same colour from where that federation stood when the bound started. Squares hidden by the same Strategikon line of sight as the planner are brightened. The near edge of woods, a village, or a wall can still be fired on. Hover also draws a solid gold border around how far that federation could march from where the bound started. The **RG** tooltip lists those colours. A hand-to-hand ring is drawn only when both federations could stand on the other’s square. Hovering a federation outlines an illegal adjacent melee square and the Tips card names the block. The chip on later rounds shows where it actually went. A fire, dig, or pontoon order still draws the march, because those orders can move before they fire or work. A federation whose formation is flight (`f`) uses 60 percent of its movement points in each half-round, so the round budget is twice that half-round amount.

Those links are the two three-character fields printed after the men count on each round’s federation listing. Initial deployment prints effectiveness (`8.0`) in that space, so that frame has no combat links. A field of `.` is empty. A leading `-` is fire at that enemy federation, including fire into an adjacent cell. A leading `=` or `>` is hand-to-hand with that enemy federation. A leading space and a number is hand-to-hand only when that enemy federation is on an adjacent cell; any other unsigned number is ignored, because a unit in flight often prints who it is fleeing. The number is the other army’s federation id. A federation that is no longer on the map is not highlighted. The same id in both fields is one link.

Terrain comes from a setup battlefield when one is available. The previous month’s setup is used first. A setup packed in the same file is used next. A setup already in memory is used after that. Otherwise the replay asks `/api/setup-terrain` for a stored setup with the same game number, state letter, and sim number. That setup supplies heights, main terrain, and strategic points. Results-file marks such as woods, bushes, villages, rivers, pontoons, walls, and `ii` entrenchments still overlay the current round and keep the setup height. With no setup, the map is flat height 2 plus those marks, drawn as `WW`, `bb`, `##`, `**`, `//`, `$$`, and `ii`.

## Admin

`/admin` lists stored beta battles: when, name, account, game, sim, army, and whether the turn parsed. **Turn** downloads the stored text. **Sheet** downloads the workbook after Save SIM, or shows Pending. **Open planner** returns to the planner. **Refresh** reloads the list. **Help** opens the order-help panel. That list comes from `/api/admin/battles` on the beta server after `npm run build` and `server` `npm start`, or from the Windows package. `npm start` in `app` still opens the page, and **Refresh** then shows `Battle list response was invalid.`

## Not done

- There is no separate order form. Order values are entered from the chip buttons, loaded from the SIM sheet and the draft, and saved back. `app/src/app/models/battle.ts` has the row shape, and the rules JSON has the order catalog.
- Combat, morale, and victory tables are data only. **RG** draws march reach from the movement table. It does not resolve a bound.
- Setup rectangles are hardcoded in `app.ts`, not read from the rules JSON.
- Turn text does not supply federation start coordinates.

## Map files

Sample turns live in the repo root, next to the SIM workbooks. Warsaw `124W0213.txt` has compact map rows and a large fortress. Denmark `124D0113.txt` has a blank line between rows and no fortress. Collected turns and SIM sheets live in `Austerlitz-Sim-Battle-Turns/{game}_{letter}`, such as `348_B`. Older copies, including PDFs, remain in `Austerlitz-Sim-Battle-Turns/battle-turns`. Do not use the older “Initial Deployment” grid (`124W0313.txt` and similar): federation ids drawn on the map are not the setup battlefield.

## Where to edit

| Path | Role |
| --- | --- |
| `app/src/app/app.html` | Title, tabs, header, fortress slots, palette, map |
| `app/src/app/app.css` | Header grid, fortress alignment, cell size, borders |
| `app/src/app/app.ts` | File load, placement, chip modes, settings walk, copy and paste, group selection, zoom, entrenchments, height colours, march, firing sight, order help |
| `app/src/app/order-help-panel.ts` | Side panel that shows the clicked federation’s order |
| `app/src/app/replay.ts` | Replay map, round slider, setup terrain, unit hover, combat, range, march |
| `app/src/app/replay.html` | Replay header, map, unit tooltip, and the title-row buttons back to the planner |
| `app/src/app/admin.ts` | Stored beta battle list |
| `app/src/app/admin.html` | Stored beta battles |
| `app/src/app/admin.css` | Admin list layout |
| `app/src/app/replay.css` | Replay transport and hover borders |
| `app/src/app/services/replay-parser.service.ts` | Results grids, rounds, morale, terrain marks, fire and hand-to-hand fields |
| `app/src/app/services/replay-handoff.service.ts` | Setup and results kept in memory and in the browser store |
| `app/src/app/services/pdf-turn.ts` | PDF turn to text, and the same-name `.txt` download |
| `app/src/app/services/turn-archive-name.ts` | Stored folder and file names, nation and game identity |
| `app/src/app/services/turn-parser.service.ts` | Battlefield, brief, fortress line, battalion groups |
| `app/src/app/services/firing-sight.ts` | Squares hidden by woods, a village, bushes, a ridge, a fortress wall, or a federation on the path |
| `app/src/app/services/facing-range.ts` | Facing firing squares: range to either side and in front |
| `app/src/app/services/hand-to-hand.ts` | Terrain a federation can stand on, and whether two adjacent federations can melee |
| `app/src/app/services/pioneer-work.ts` | Dig and pontoon work-square checks |
| `app/src/app/services/detachment.ts` | Follow-order squares, facing the enemy |
| `app/src/app/services/strategic-points.ts` | Strategic-point labels, attack sequences, hold count, and capture win |
| `app/src/app/services/plan-warnings.ts` | Extra Save SIM warnings the sheet does not catch |
| `app/src/app/services/march-reach.ts` | Reachable squares from movement points and terrain cost |
| `app/src/app/services/commander-influence.ts` | Commanders on the turn, `ComC`, and the commander area of influence |
| `app/src/app/services/square-outline.ts` | Outer edge of firing-range, march, and command squares |
| `app/src/app/services/order-check.ts` | Formation and pioneer-order warnings before Save SIM |
| `app/src/app/services/sim-sheet-validation.ts` | Right-hand Valid or Error results written into the SIM workbook |
| `app/src/app/services/order-help.ts` | Full order, additional-order, formation, and condition descriptions |
| `app/src/app/services/help.service.ts` | Help panel on/off, shared across screens |
| `app/src/app/services/board-layout.service.ts` | Laptop and Wide board layout, shared and stored |
| `app/src/app/services/beta-data.service.ts` | Store a loaded turn, find a results file, find a setup file, look up setup terrain |
| `server/src/server.mjs` | Local session, stored turns, setup lookup, SIM sheet copy, named turn files, collection store |
| `app/src/app/models/turn.ts` | `ParsedTurn`, map, armies, fortress brief |
| `app/src/app/models/battle.ts` | SIM header and unused order types |
| `app/src/app/models/replay.ts` | Replay launch, frames, and units |
| `app/src/app/services/excel-export.service.ts` | Template fill, collection workbook lookup, workbook round-trip |
| `app/src/app/services/draft.service.ts` | localStorage draft |
| `app/src/app/services/rules.service.ts` | Nation, battalion, fortress, order, and movement lookups |
| `app/src/app/data/sim-battle-rules.json` | Section 7.2 extract |
| `app/src/app/data/army-tables.json` | Battalion tables used for chip colour |
| `app/scripts/copy-sim-sheets.mjs` | Copies root workbooks, named turn files, and collection folders before start and build |
| `app/scripts/collection-api.mjs` | Dev collection store for turn and SIM sheet files |
| `server/src/collection-store.mjs` | Reads and writes `Austerlitz-Sim-Battle-Turns/{game}_{letter}` |
| `app/public/SIM Sheet v0.6-Template.xlsx` | Workbook that Save fills |
| `scripts/pack-windows.mjs` | Windows release folder |
| `scripts/windows/Start AuSim.bat` | Windows launcher |
