# Changelog

## 0.1.2
- A snapshot from the front door camera, set into the painting's lower right corner like a small print. It uses the camera named in "camera", or the first camera whose name has "door" or "bell"; "off" hides it. If the camera doesn't answer within 15 seconds, the picture is drawn without it.

## 0.1.1
- Fix: the drawing couldn't read Home Assistant because the Supervisor's token didn't reach the service.
- Home Assistant can send it commands (frames, draw, test, remove) through the hassio.app_stdin action; the answer is in the add-on's log. A test can name the TV's address.
- Remove now deletes the picture from the TV it was sent to.

## 0.1.0
- First version: draws the picture every 15 minutes from Home Assistant (weather, sun and moon, today's calendar, the house, network use) and today's games for Ohio State football, the Bengals, the Reds and FC Cincinnati, plus golf's big events.
- Sending to the TV is off until "Send to the TV" is turned on. "Send a test picture" and "Remove it" are on the add-on's page.
