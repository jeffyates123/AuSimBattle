# Replay trade-offs

The replay is the screen that loads a results turn and steps through initial deployment and each battle round.

## Load

A results file supplies the rounds. The previous month’s setup supplies the battlefield. If that setup is missing, the replay still runs on a blank field of the same size.

**Load Setup**, **Load Replay**, and **Setup** sit on the title row, above the chip buttons, with the same names and header styling as the planner. The old bottom bar is gone. Beside **Setup**, the screen shows a bold turn label such as `124 D Jan 1813`, not the file name. **Laptop** and **Wide** use the same stored layout as the planner. Laptop fits the 45 columns. Wide keeps 33-pixel cells and fills a wider window. Help keeps its side panel, and the board shrinks beside it.

When a results file holds more than one battle, the screen asks which battle to show.

## Map and chips

Chips use the same army colours and troop tints as the planner. **No**, **Ty**, **EF**, **Ord**, and **Form** change the chip text. Flight prints as flight.

**Hide**, **Tips**, **Help**, and **RG** match the planner where the replay can support them. **Tips** starts off. Combat marks show who is firing, who is fired on, and who is in hand-to-hand, either for the hovered federation or for every federation. Height numbers follow the planner setting. With numbers off, open squares show no digit and feature squares show only the terrain letter.

## Range and march

**RG** draws current army firing range and a dashed orange army march from where the federations are now. Hover hides those army lines and shows only that federation: current range, a dashed range from the bound start, bright hidden squares, and a solid gold march from the bound start.

Army march follows the current round so it stays with the chips. Hover march stays on the bound start so the player can compare where the federation could have gone with where it went.

A federation in flight uses 60 percent of its movement points in each half-round, so the round budget is twice that half-round amount. The overlay still uses ordinary any-direction reach. It does not force flight to move only backward.

The replay map does not mark placed entrenchments, so those squares use the ordinary terrain cost.

## Help

Help starts off. With Help on, click a federation to see the order and formation from the current round. The results listing does not print additional orders or destinations, so the panel cannot show those.

## What this screen does not do

The replay does not edit orders. It does not write a SIM sheet. It does not invent additional orders that the results turn never printed.
