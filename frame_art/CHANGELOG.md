# Changelog

## 0.1.18
- "release" also works for the main TV once "send_to_tv" is off. If the TV is asleep, the release waits and runs as soon as it answers.

## 0.1.17
- "release" command: takes the dashboard off a TV that's no longer in more_tvs. It shows that TV's art again and deletes the add-on's own pictures from it.

## 0.1.16
- A Frame's network sleeps with its screen, so a picture sent then fails. Every 90 seconds the add-on looks again, and when that TV answers it gets a fresh picture right away, so a TV that just woke up doesn't show an old one for up to 15 minutes.

## 0.1.15
- Fix: a TV's own dashboard picture could be taken for the art you picked, so the dashboard showed inside itself. Pictures in My Photos (MY_F...) are never taken as your art now.
- Fix: countdowns didn't show on Home Assistant's system, which lacks the Canadian English date format the code relied on.
- The weather line under the temperature shrinks to fit instead of being cut off.
- "cleanup" command deletes old dashboard pictures from a TV.

## 0.1.14
- More than one Frame: "more_tvs" lists other TVs' addresses. Each TV gets its own picture with the art it shows on the left (followed the same way), its own pairing and its own cleanup of the picture sent before.
- "push_once" command: one picture to another TV.

## 0.1.13
- Countdowns ("Masters in 99 days · Japan in 153 days") just above the house, nearest first; past dates drop off. Edit them on the add-on's page.

## 0.1.12
- The TV's preview of an Art Store piece is tiny (320 by 180), so the sharpening runs twice when needed, then fits the result to the space. The add-on also asks the TV for its preview both ways and keeps the larger.

## 0.1.11
- The art on the left is sharpened with Real-ESRGAN (realesr-general-x4v3, BSD 3-Clause, by Xintao Wang), run with numpy on the box itself: once per artwork, in the background, a few minutes. Until it's done the smooth enlargement is used.

## 0.1.10
- The TV only gives out a small preview of its art: it's now enlarged smoothly (and lightly sharpened) to the size it's drawn at, so it looks soft rather than blocky.
- "lock_sensors": door sensors that count with the locks (a sliding door's lock sensor, on = unlocked). Doors reads "Locked" only when every lock is locked and every one of these is off; otherwise it names what's unlocked, e.g. "Sliding door unlocked".

## 0.1.9
- With your chosen art, the art takes about two thirds of the picture, full height; the label column narrows to fit.

## 0.1.8
- The chosen art fills the whole left side, top to bottom (its centre kept, the edges cropped).

## 0.1.7
- The front door photo moves to the right column, under the weather; the left side is only the art. Packages, when there are any, are one of the house tiles.

## 0.1.6
- Art on the left follows your pick: every 90 seconds the add-on looks at what the TV shows, and art that isn't one of its own pictures becomes the new left side, with a fresh picture sent right away.
- The add-on's page lists your Favorites to pick from.

## 0.1.5
- The front door photo comes from the camera's live video when it has no still picture (Ring's live view): before each drawing the add-on opens the video, keeps one frame and closes it. If that fails, the picture is drawn without it.

## 0.1.4
- The "art" and "keep_art" commands no longer wait for ever when the TV doesn't answer a request.

## 0.1.3
- The art you picked on the TV can sit on the left, in place of the painting, with the front door snapshot under it ("keep_art" command).
- Today shows games and the front door's last ring and motion; the calendar is off, and the section stays empty when there's nothing.
- Packages today (from Mail and Packages' sensors) in place of the network graph; hidden when there's nothing.
- No more lights count.

## 0.1.2
- A snapshot from the front door camera, set into the painting's lower right corner like a small print. It uses the camera named in "camera", or the first camera whose name has "door" or "bell"; "off" hides it. If the camera doesn't answer within 15 seconds, the picture is drawn without it.

## 0.1.1
- Fix: the drawing couldn't read Home Assistant because the Supervisor's token didn't reach the service.
- Home Assistant can send it commands (frames, draw, test, remove) through the hassio.app_stdin action; the answer is in the add-on's log. A test can name the TV's address.
- Remove now deletes the picture from the TV it was sent to.

## 0.1.0
- First version: draws the picture every 15 minutes from Home Assistant (weather, sun and moon, today's calendar, the house, network use) and today's games for Ohio State football, the Bengals, the Reds and FC Cincinnati, plus golf's big events.
- Sending to the TV is off until "Send to the TV" is turned on. "Send a test picture" and "Remove it" are on the add-on's page.
