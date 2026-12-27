# Frame art

Draws a "home at a glance" picture for a Samsung The Frame TV and, when you turn
it on, shows it in Art Mode. Everything runs on your Home Assistant box; nothing
goes to the cloud.

## What's on the picture
- A small landscape of the sky right now: the sun or moon where it really is,
  clouds, rain, snow or fog from your weather entity. It turns dark after sunset.
- The date, the temperature, today's high and low, and one line about what's
  coming (rain starting or stopping, or tomorrow in the evening).
- Today's calendar events (from any `calendar.*` entities) and today's games
  for Ohio State football, the Bengals, the Reds and FC Cincinnati, plus golf's
  big events (the four majors, The Players, the Tour Championship, the Ryder Cup).
  Games come from ESPN's public scoreboards; with none today, none show.
- Up to four house tiles: doors (locks or door sensors), garage, inside
  temperature, lights on. Anything open or unlocked shows in a warm accent.
- Today's whole-house network use from the eero integration, if you have it.
- A snapshot from the front door camera (Ring or any `camera.*`), as a small print
  in the painting's lower right corner.

## Options
- **send_to_tv** (off): when on, each new picture is sent to the TV and the one
  sent before is deleted, so My Photos doesn't fill up. If Art Mode is on, the
  new picture shows right away; otherwise it becomes the picture Art Mode opens on.
- **refresh_minutes** (15): how often to draw.
- **sports** (on): today's games.
- **camera** (empty): the camera to show. Empty picks the first camera whose
  name has "door" or "bell"; `off` shows none.
- **lock_sensors** (empty): door sensors that count as locks, separated by
  commas, e.g. `binary_sensor.door_sensor_door`. On means unlocked.
- **more_tvs** (empty): other Frames to send to, by address, separated by commas.
  Each shows the art it has on, on the left. Each asks once for **Allow**.
- **tv_host** (empty): the TV's address. Empty means the add-on finds the Frame
  on your network by itself.

## The first time it talks to the TV
The TV asks once, on screen, whether to allow "Frame art". Press **Allow** with
the remote. If you missed it: on the TV, **Settings → General → External Device
Manager → Device Connection Manager → Device List**, and allow Frame art.

## If the TV's slideshow is on
Art Mode's own slideshow would move away from this picture. Turn it off in the
SmartThings app or on the TV (Art Mode → My Photos → Slideshow).

## Credits
The art is sharpened with Real-ESRGAN's realesr-general-x4v3 model by Xintao Wang
(BSD 3-Clause; the licence is in `app/models/LICENSE-Real-ESRGAN.txt`).
