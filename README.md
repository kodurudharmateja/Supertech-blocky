# Supertech: a block-based app builder

A small, original starter for a "build phone apps with blocks" website. Plain HTML, CSS and
JavaScript: no build step, no server code, no accounts. "Supertech" (kite) is a placeholder name.

## Run it

Open `index.html` in Chrome, Edge or Firefox. Or, for a local web address:

    python -m http.server 8000      then visit http://localhost:8000

To put it online, upload the whole folder to any static host (GitHub Pages, Netlify and so on).

## What is where

| File | Job |
|---|---|
| `index.html`, `js/home.js` | Front page with a live example |
| `lessons.html` | Five lessons that open starter projects |
| `builder.html`, `js/builder.js` | The builder: parts, inspector, play, save, export |
| `js/components.js` | List of parts, their settings, events and actions |
| `js/runtime.js` | Draws the parts and runs an app |
| `js/sensors.js` | Reads the phone's sensors, camera, location and NFC |
| `js/links.js` | Talks to Bluetooth devices, USB boards and other apps |
| `js/media.js` | Records video and sound, and turns speech into text |
| `js/games.js` | The Sketchpad, and the balls and pictures that move on it |
| `js/maps.js` | The map, its markers and shapes, and directions |
| `js/charts.js` | Charts, trend lines, best fit and unusual numbers |
| `js/storage.js` | Files, tables, Google Sheets and web databases |
| `js/sheet-script.js` | The script an app maker puts in a Google Sheet so an app can write to it |
| `js/social.js` | Picks contacts, shares things and copies words |
| `js/blocks.js` | Makes the blocks and turns them into JavaScript |
| `js/more-blocks.js` | Many small blocks, each one line |
| `js/big-blocks.js` | Blocks that change size or hold other blocks, and matrices |
| `js/backpack.js` | The Backpack, blocks as pictures, and joining two projects |
| `js/templates.js` | The five starter projects |
| `css/base.css` | Colours and fonts for the whole site |
| `vendor/` | Blockly 13.5.1, its multiline text field 13.5.1 and ZXing 0.23.0 (Apache 2.0), MapLibre GL JS 5.24.2 (BSD), Baloo 2 and Mukta fonts (OFL), with licences |

## Learn the code in this order

1. `css/base.css`: change the colours.
2. `js/components.js`: change a default value and see it in the builder.
3. `js/runtime.js`: see how `Button` works, then add a part of your own.
4. `js/blocks.js`: see how a block becomes a line of JavaScript.
5. `js/builder.js`: how it all joins up.

### Add your own part

1. Add an entry to `PARTS` in `js/components.js` (copy `Label` to begin).
2. Add a function with the same name to `parts` in `js/runtime.js`.

The palette button, inspector and blocks appear by themselves.

## Layout boxes

- The six layout parts are `HorizontalArrangement`, `VerticalArrangement`, `HorizontalScrollArrangement`, `VerticalScrollArrangement`, `TableArrangement` and `AbsoluteArrangement`. They have `box: true` in `js/components.js`.
- `project.parts` is still one flat list. A part inside a box has `parent` set to the box's id. Boxes can go inside boxes.
- A part's place in a table is in its `row` and `column` settings. Its place in an absolute box is in `left` and `top`.
- `box()` in `js/runtime.js` draws all six. A new part that holds other parts, such as a map with markers, can use the same `box: { add, place }` idea.

## Screens and newer parts

- A project has a list of `screens`. Every part has a `screen` id. Old projects are upgraded by `upgradeProject` in `js/components.js`.
- **Web** can only use sites that allow it (CORS). `answer part named main.temp` reads inside a JSON or XML answer.
- **Location**, the camera and NFC ask before each run in the builder. Exported apps need an https address for it on most phones.
- **Photo** shrinks pictures to 800 pixels. Nothing is uploaded.

## Sensors

- `js/sensors.js` does the reading. An exported app has its own copy. In Play the app is in a locked frame, so it sends the builder a `sense` message and gets readings back.
- To add a sensor: add a kind to `kinds` in `js/sensors.js`, then a part in `js/components.js` and `js/runtime.js` that calls `host.sense(kind, options, callback)`.
- On a device without a sensor, Play shows **Pretend sensors** controls. An exported app gets the "cannot work" event instead.
- Exported apps need an https address for sensors, camera, location and NFC. iPhones ask the person first, after a tap.
- `MagneticFieldSensor` and `LightSensor` only work in Chrome on Android with a setting turned on in `chrome://flags`. `NearField` needs Chrome on Android.
- `BarcodeScanner` adds about 360 KB to an exported app, because the code reader goes inside it.
- Location's street addresses use [Geoapify](https://www.geoapify.com/) with the app maker's own key. The key is readable inside an exported app, so limit it to your web address in Geoapify's settings.

## Connectivity

- `js/links.js` does the connecting, like `sensors.js`: exported apps have their own copy, and Play sends the builder `link` and `linksend` messages. `host.link(kind, options, callback)` gives back `{ send, stop }`.
- Browsers show their own list of devices, and only after a tap. If a block connects without a tap, a "Choose a device" button appears.
- When there is no device, Play offers a **pretend** one, which shows what the app sends and can send words back.

| Part | Works in |
|---|---|
| `Web`, `ActivityStarter` | Every browser. Opening an app by its package name needs Chrome on Android |
| `BluetoothLE` | Chrome and Edge on computers, Chrome and Samsung Internet on Android |
| `BluetoothClient` | Chrome and Edge on computers, Chrome 138 or later on Android. Pair the device first |
| `Serial` | Chrome, Edge and Firefox 151 or later on computers, Chrome 148 or later on Android |

- Bluetooth and serial do not work on iPhones. Exported apps need an https address for them.
- A web page may only use the Bluetooth services it names before connecting. Common ones are listed as `common` in `js/links.js`. Others go in the part's "Services to use".
- In Web, "Send data as: Form" sends a photo the way an upload form does, in a field called `file`. Other settings send only the photo itself.
- Headers and keys can be read by anyone who opens an exported app.

## Maps

- `Marker`, `Circle`, `LineString`, `Polygon`, `Rectangle` and `FeatureCollection` have `within` in `js/components.js`, which lists the parts they can go inside. `canHold` there decides what fits in what.
- `js/maps.js` keeps every shape as a "feature" and draws them all together. The builder keeps its maps between redraws, because a map is slow to start.
- Places are latitude first. Only GeoJSON is longitude first.
- Zoom numbers match App Inventor. MapLibre's own number is one lower.
- An app with a map is about 1.2 MB, because MapLibre goes inside it. Maps need the internet and WebGL.

| Service | Used for | Terms |
|---|---|---|
| [OpenFreeMap](https://openfreemap.org) | Roads | Free, no key, commercial use allowed. The credit on the map must stay |
| [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles) | Hills on the terrain map | Open data, with credit |
| [EOX Sentinel-2 cloudless 2016](https://maps.eox.at) | Aerial | Pictures are CC BY 4.0. EOX says its free tile service is for non-commercial apps, so use "My own link" in an app that earns money |
| [openrouteservice](https://openrouteservice.org) | Directions | The app maker's own key, which can be read inside an exported app |

OpenStreetMap's own tile server is not used: it needs each app to identify itself, and Play's locked frame cannot do that.

## Media

- `js/media.js` records and listens. It uses the same `link` messages as `links.js`, so an exported app has its own copy, and Play asks the person once for each run.
- Recordings, photos and picked files are `data:` links. They can go straight into a Picture, Music or Video part, or be sent with Web. Nothing is uploaded.
- Recordings are MP4 where the browser can make it, and WebM elsewhere. Some iPhones cannot play WebM.
- `SpeechRecognizer` works in Chrome, Safari and Samsung Internet. Where there is none, Play lets you type what the person says.
- `Translator` uses [MyMemory](https://mymemory.translated.net/doc/spec.php): free, no key, about 5,000 letters a day for each internet connection, so a school shares them. The text is sent to that service.
- `WebViewer` cannot show websites that forbid it, read their titles or run JavaScript in them. All of that works in a page written in its own settings, which gets the same `window.AppInventor` as in App Inventor.

## Drawing and games

- `Ball` and `ImageSprite` go on a `Sketchpad`, with `within` and `carries` in `js/components.js`, like markers on a map.
- The paper is always 320 wide inside. x and y are the middle of a sprite. Direction 0 is right and 90 is up.
- When a sprite moves over an edge it is put back, and then "reaches an edge" runs. Use "bounce" there.
- Sprites stand still while their screen is not open.

## Charts and data science

- `ChartData2D` and `Trendline` go on a `Chart`, with `within` and `carries` in `js/components.js`, like markers on a map. `js/charts.js` draws everything as SVG, with no library.
- x can be words. Then, and in bar charts, each different x gets its own place. y must be a number, and other points are left out.
- `ChartData2D` can follow a `DataFile`, `Web`, `Spreadsheet`, `Store`, `CloudDB`, `FirebaseDB`, `TinyWebDB`, a sensor, or a Bluetooth or serial device. In the builder only a `DataFile` with a typed table shows its data. The others show it in Play.
- A setting of kind `part` chooses another part. Running parts reach each other with `host.part(id)` and hear its events with `host.watch(id, callback)`.
- For exponential and logarithmic lines, r squared is measured on the logarithms, as spreadsheets do.

## Storage

- `shelf()` in `js/runtime.js` is the app's own memory. `Store` with no group uses plain names. Files and everything else start with an invisible character so they never mix. An exported app has about 5 MB, and Play has 2 MB, which is kept with the project.
- `CloudDB` and `FirebaseDB` both use a Firebase Realtime Database that belongs to the app maker, through its web address. MIT's own CloudDB server cannot be reached from a web page. Firebase's free plan allows 100 phones at once, 1 GB stored and 10 GB of downloads a month, without a card.
- With no address, Play uses a practice database, and an exported app gets "has a problem".
- A list in the database has one child for each item, so two phones can add at the same moment. An app made in MIT App Inventor cannot read such a list, but can read other values.
- `Spreadsheet` reads a shared Google Sheet by its link. To write, the app maker puts `js/sheet-script.js` in the sheet as a web app. App Inventor puts a private Google key in the app instead, and Supertech does not, because anyone could read it.
- Google does not answer Play's locked frame, so the builder page reads shared sheets for it.
- Reading a named sheet without the script can leave cells empty when a column mixes words and numbers. The script does not have that problem.
- `TinyWebDB` needs a service that allows other pages to use it (CORS).
- Anyone who has an exported app can find its database address, sheet script and token.

## Blocks

- For a simple block, copy a line in `js/more-blocks.js`. The function is copied into the app, so it can only use `app` and its own inputs.
- Names such as `item` in "new list from" exist only inside their block. They are real JavaScript parameters, or `let` names in local variables.
- A matrix is a list of rows, so list blocks work on it. Places count from 1.
- A path is text such as `people.1.name`, or a list. `*` means every item.
- "Any part of a type" blocks take a part as a value: "the part Button1", or an item of "list of every Button".
- "Set random seed" changes only the numbers that blocks get.

## Screens

- Screens lie on top of each other. Going to a screen that is already underneath takes the others off. "Close this screen" goes back one, and closes the app on the first one.
- In an exported app, the phone's Back button closes a screen. Browsers only count steps made after a tap.
- "Start text from the web link" reads `my-app.html?start=hello`.
- `project.app` holds the settings for the whole app: icon, version, way it turns, title bar. `SupertechShell` in `js/runtime.js` uses them in an exported app.

## Social

- `ContactPicker` opens the real contacts only in Chrome on Android, at an https address. Elsewhere the person types the details.
- `PhoneCall` and `Texting` open the phone's own app with everything filled in, and the person presses the button there.
- `Sharing` uses the phone's share list. Without one, it offers copy, email, WhatsApp or save.

## Backpack, pictures and joining

- The Backpack is kept in this browser. Blocks bring the parts they use.
- A picture of blocks is a PNG with its blocks in an `iTXt` chunk. Apps that shrink pictures remove it.
- Joining copies everything with new ids, and gives a number to names that are taken.

## What it does not do yet

- Calling or sending a message without the person, noticing calls, and receiving messages: browsers do not allow these. Searching the contacts while someone types, and opening a contact's page, do not work either.
- "Close screen with plain text", which gives text back to another Android app.
- Trying an app live on a phone, and extensions made by other people.
- Keeping changes to a web database while the phone is offline.
- Accounts and cloud saving. Projects are kept in the visitor's browser; this needs a server and database.
- Android APK or iOS builds. Export makes a web page. A wrapper such as Capacitor is a common next step.
- Acting as a Bluetooth server, scanning for Bluetooth devices without asking, and getting a result back from another app: browsers do not allow these. Proximity, air pressure, temperature and humidity: browsers do not share these sensors.

## Studying MIT App Inventor

MIT App Inventor is a separate project, and none of its code, text or artwork is in this folder.
Its source is public under the Apache License 2.0:

    git clone https://github.com/mit-cml/appinventor-sources.git
    cd appinventor-sources
    git submodule update --init

It needs Java 11 or 17, Ant and PostgreSQL. Follow its README for the full setup.
  nameeeee...........