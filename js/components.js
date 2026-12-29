/*
 * components.js - the list of parts people can add to an app.
 *
 * To add a new part: describe it here, then write its drawing function in
 * runtime.js under `parts`. Its inspector and its blocks appear by themselves.
 *
 * prop kinds: text | long | number | color | bool | choice | image | audio | hidden
 * `hidden` props can be read by blocks but are not shown in the inspector.
 */
(function () {
  var width = { key: 'width', label: 'Width', kind: 'choice', value: 'full', options: [['Full row', 'full'], ['Half row', 'half'], ['Fit to content', 'auto'], ['Exact size', 'px']], blocks: false };
  var visible = { key: 'visible', label: 'Visible', kind: 'bool', value: true };

  /* Settings shared by the layout boxes. `more` is added in front. */
  function box(more, height, noAlign) {
    var align = noAlign ? [] : [
      { key: 'alignX', label: 'Line up across', kind: 'choice', value: 'start', options: [['Left', 'start'], ['Centre', 'center'], ['Right', 'end']], blocks: false },
      { key: 'alignY', label: 'Line up down', kind: 'choice', value: 'start', options: [['Top', 'start'], ['Centre', 'center'], ['Bottom', 'end']], blocks: false }];
    return more.concat(align, [
      { key: 'height', label: 'Height (0 = fit)', kind: 'number', value: height },
      { key: 'filled', label: 'Fill background', kind: 'bool', value: false },
      { key: 'back', label: 'Background colour', kind: 'color', value: '#dfe3f5' },
      { key: 'image', label: 'Background picture', kind: 'image', value: '' }, width, visible]);
  }
  var gap = { key: 'gap', label: 'Space between parts', kind: 'number', value: 10 };

  /* Shared by the sensors. */
  function read(key, label, value) { return { key: key, label: label, kind: 'hidden', value: value === undefined ? 0 : value }; }
  function sensor(more) {
    return [{ key: 'on', label: 'On', kind: 'bool', value: true }].concat(more, [read('available', 'Is working', false), read('problem', 'Problem', '')]);
  }
  var every = { key: 'every', label: 'Seconds between readings', kind: 'number', value: 0.1 };
  var cannot = ['fail', 'cannot work'];
  var rare = 'Most phones will not run this one. Browsers keep it off, except Chrome on Android after you turn on “Generic Sensor Extra Classes” in chrome://flags. Elsewhere, Play gives you pretend controls.';

  /* Shared by the connectivity parts. */
  var sending = { menu: [['send new (POST)', 'POST'], ['replace (PUT)', 'PUT'], ['change (PATCH)', 'PATCH']] };
  var ends = [['New line', '10'], ['Return', '13'], ['Zero', '0'], ['Nothing, give me all as it comes', '-1']];
  var wired = [read('message', 'Message', ''), read('connected', 'Is connected', false), read('available', 'Browser can do this', false), read('problem', 'Problem', '')];
  var wireEvents = [['connected', 'connects'], ['receive', 'gets a message'], ['lost', 'loses the connection'], ['fail', 'cannot connect']];
  var sizes = [['1 byte', 'u1'], ['2 bytes', 'u2'], ['4 bytes', 'u4']];
  var wireMethods = [
    { key: 'connect', label: 'choose a device and connect', args: [] }, { key: 'disconnect', label: 'disconnect', args: [] },
    { key: 'sendLine', label: 'send line', args: [['text', '', 'Hello']] }, { key: 'sendText', label: 'send text', args: [['text', '', 'Hello']] },
    { key: 'sendNumber', label: 'send number', args: [['number', '', 1], ['size', 'as', { menu: sizes }]] },
    { key: 'sendBytes', label: 'send bytes', args: [['list', 'from list', '']] },
    { key: 'waiting', label: 'number of bytes waiting', returns: true, args: [] },
    { key: 'getText', label: 'next text of', returns: true, args: [['count', 'bytes (0 = all, -1 = one message)', 0]] },
    { key: 'getNumber', label: 'next number of', returns: true, args: [['size', '', { menu: sizes.concat([['1 byte, can be below 0', 'i1'], ['2 bytes, can be below 0', 'i2'], ['4 bytes, can be below 0', 'i4']]) }]] },
    { key: 'getBytes', label: 'list of the next', returns: true, args: [['count', 'bytes (0 = all, -1 = one message)', 0]] }];
  var where = [['service', 'service', '180F'], ['characteristic', 'characteristic', '2A19']];
  var values = { menu: [['text', 'text'], ['number, 1 byte', 'u8'], ['number, 1 byte, can be below 0', 'i8'], ['number, 2 bytes', 'u16'], ['number, 2 bytes, can be below 0', 'i16'],
    ['number, 4 bytes', 'u32'], ['number, 4 bytes, can be below 0', 'i32'], ['decimal number', 'f32']] };
  var numbers = { menu: values.menu.slice(1).concat([values.menu[0]]) }; // most devices give numbers

  /* Shared by the parts that go on a map. */
  var onMap = ['Map', 'FeatureCollection'];
  var words = [
    { key: 'title', label: 'Title', kind: 'text', value: '' }, { key: 'description', label: 'Description', kind: 'long', value: '' },
    { key: 'infobox', label: 'Show title when tapped', kind: 'bool', value: true }, { key: 'draggable', label: 'People can drag it', kind: 'bool', value: false }];
  function ink(fill, solid, thick) {
    return (fill ? [{ key: 'fill', label: 'Fill colour', kind: 'color', value: fill }, { key: 'fillOpacity', label: 'Fill opacity (0 to 100)', kind: 'number', value: solid }] : []).concat([
      { key: 'stroke', label: 'Line colour', kind: 'color', value: '#4527a0' }, { key: 'strokeOpacity', label: 'Line opacity (0 to 100)', kind: 'number', value: 100 },
      { key: 'strokeWidth', label: 'Line thickness', kind: 'number', value: thick }]);
  }
  var middle = [read('centreLatitude', 'Latitude of the middle'), read('centreLongitude', 'Longitude of the middle')];
  var latLon = [['latitude', 'latitude', 28.6129], ['longitude', 'longitude', 77.2295]];
  var from = { menu: [['nearest edge', 'edge'], ['middle', 'centre']] };
  var shapeEvents = [['tap', 'is tapped'], ['hold', 'is held for a moment'], ['start', 'starts to be dragged'], ['drag', 'is dragged'], ['stop', 'is dropped']];
  var shapeMethods = [
    { key: 'moveTo', label: 'move to', args: latLon },
    { key: 'distanceTo', label: 'metres to', returns: true, args: latLon.concat([['how', 'from its', from]]) },
    { key: 'distanceToShape', label: 'metres to', returns: true, args: [['other', '', { shapes: true }], ['how', 'measured from the', from]] },
    { key: 'showInfo', label: 'show its title', args: [] }, { key: 'hideInfo', label: 'hide its title', args: [] }];
  var onShapes = [['featuretap', 'has a shape tapped'], ['featurehold', 'has a shape held'], ['featurestart', 'has a shape start to be dragged'], ['featuredrag', 'has a shape dragged'], ['featurestop', 'has a shape dropped']];
  var looks = [['title', 'title'], ['description', 'description'], ['visible', 'visible'], ['can be dragged', 'draggable'], ['fill colour', 'fill'], ['fill opacity', 'fillOpacity'],
    ['line colour', 'stroke'], ['line thickness', 'strokeWidth'], ['latitude', 'latitude'], ['longitude', 'longitude'], ['radius', 'radius'], ['points', 'points'], ['picture', 'image']];

  window.PARTS = {
    Button: {
      group: 'Basics', about: 'Does something when tapped', color: '#C2185B', icon: '⬭',
      props: [
        { key: 'text', label: 'Text', kind: 'text', value: 'Tap me' },
        { key: 'fill', label: 'Fill colour', kind: 'color', value: '#4527a0' },
        { key: 'color', label: 'Text colour', kind: 'color', value: '#ffffff' }, width, visible],
      events: [['tap', 'is tapped']]
    },
    Label: {
      group: 'Basics', about: 'Shows words or numbers', color: '#4527A0', icon: 'Aa',
      props: [
        { key: 'text', label: 'Text', kind: 'long', value: 'Hello!' },
        { key: 'size', label: 'Text size', kind: 'number', value: 18 },
        { key: 'color', label: 'Text colour', kind: 'color', value: '#1b1b3a' },
        { key: 'align', label: 'Align', kind: 'choice', value: 'left', options: [['Left', 'left'], ['Centre', 'center'], ['Right', 'right']], blocks: false },
        width, visible]
    },
    TextBox: {
      group: 'Basics', about: 'Lets people type', color: '#00695C', icon: 'I',
      props: [
        { key: 'text', label: 'Text', kind: 'text', value: '' },
        { key: 'hint', label: 'Hint', kind: 'text', value: 'Type here' }, width, visible],
      events: [['change', 'is typed in']]
    },
    Switch: {
      group: 'Choices', about: 'Turns something on or off', color: '#AD5A00', icon: '◐',
      props: [
        { key: 'text', label: 'Text', kind: 'text', value: 'Turn on' },
        { key: 'on', label: 'On', kind: 'bool', value: false }, width, visible],
      events: [['flip', 'is flipped']]
    },
    Slider: {
      group: 'Choices', about: 'Picks a number by sliding', color: '#1565C0', icon: '⊸',
      props: [
        { key: 'value', label: 'Value', kind: 'number', value: 50 },
        { key: 'min', label: 'Smallest', kind: 'number', value: 0 },
        { key: 'max', label: 'Largest', kind: 'number', value: 100 }, width, visible],
      events: [['move', 'is moved']]
    },
    Picture: {
      group: 'Basics', about: 'Shows an image', color: '#6D4C41', icon: '▣',
      props: [
        { key: 'source', label: 'Picture', kind: 'image', value: '' },
        { key: 'alt', label: 'Description', kind: 'text', value: '' },
        { key: 'height', label: 'Height', kind: 'number', value: 160 }, width, visible]
    },
    Sketchpad: {
      group: 'Media', about: 'A surface to draw on', color: '#00838F', icon: '✎',
      props: [
        { key: 'ink', label: 'Ink colour', kind: 'color', value: '#c2185b' },
        { key: 'thickness', label: 'Line thickness', kind: 'number', value: 6 },
        { key: 'fill', label: 'Paper colour', kind: 'color', value: '#ffffff' },
        { key: 'height', label: 'Height', kind: 'number', value: 260, blocks: false }, width,
        { key: 'x', label: 'Touch x', kind: 'hidden', value: 0 },
        { key: 'y', label: 'Touch y', kind: 'hidden', value: 0 },
        { key: 'lastX', label: 'Previous x', kind: 'hidden', value: 0 },
        { key: 'lastY', label: 'Previous y', kind: 'hidden', value: 0 }, visible],
      events: [['touch', 'is touched'], ['drag', 'is dragged on']],
      methods: [
        { key: 'line', label: 'draw line', args: [['x1', 'from x', 0], ['y1', 'y', 0], ['x2', 'to x', 100], ['y2', 'y', 100]] },
        { key: 'dot', label: 'draw dot', args: [['x', 'at x', 50], ['y', 'y', 50], ['r', 'size', 5]] },
        { key: 'clear', label: 'wipe clean', args: [] }]
    },
    Stars: {
      group: 'Choices', about: 'Lets people give a rating', color: '#F9A825', icon: '★',
      props: [
        { key: 'value', label: 'Stars filled', kind: 'number', value: 3 },
        { key: 'color', label: 'Star colour', kind: 'color', value: '#f9a825' }, width, visible],
      events: [['rate', 'is rated']]
    },
    Checkbox: {
      group: 'Choices', about: 'A box to tick', color: '#00796B', icon: '☑',
      props: [
        { key: 'text', label: 'Text', kind: 'text', value: 'I agree' },
        { key: 'on', label: 'Ticked', kind: 'bool', value: false }, width, visible],
      events: [['change', 'is ticked or unticked']]
    },
    Dropdown: {
      group: 'Choices', about: 'Pick one from a menu', color: '#5D4037', icon: '▾',
      props: [
        { key: 'items', label: 'Choices, one per line', kind: 'long', value: 'Red\nGreen\nBlue' },
        { key: 'label', label: 'Label', kind: 'text', value: 'Choose one' },
        { key: 'chosen', label: 'Chosen', kind: 'hidden', value: '' },
        { key: 'position', label: 'Chosen position', kind: 'hidden', value: 0 }, width, visible],
      events: [['choose', 'choice is made']]
    },
    List: {
      group: 'Choices', about: 'Rows people can tap', color: '#283593', icon: '☰',
      props: [
        { key: 'items', label: 'Rows, one per line', kind: 'long', value: 'First\nSecond\nThird' },
        { key: 'chosen', label: 'Tapped row', kind: 'hidden', value: '' },
        { key: 'position', label: 'Tapped position', kind: 'hidden', value: 0 }, width, visible],
      events: [['choose', 'row is tapped']]
    },
    DateBox: {
      group: 'Choices', about: 'Picks a day', color: '#AD1457', icon: '31',
      props: [
        { key: 'label', label: 'Label', kind: 'text', value: 'Date' },
        { key: 'value', label: 'Date', kind: 'date', value: '' }, width, visible],
      events: [['change', 'is changed']]
    },
    TimeBox: {
      group: 'Choices', about: 'Picks a time', color: '#00838F', icon: '⏱',
      props: [
        { key: 'label', label: 'Label', kind: 'text', value: 'Time' },
        { key: 'value', label: 'Time', kind: 'time', value: '' }, width, visible],
      events: [['change', 'is changed']]
    },
    Progress: {
      group: 'Basics', about: 'A bar that fills up', color: '#2E7D32', icon: '▰',
      props: [
        { key: 'value', label: 'Filled (0 to 100)', kind: 'number', value: 40 },
        { key: 'color', label: 'Bar colour', kind: 'color', value: '#c2185b' }, width, visible]
    },
    Photo: {
      group: 'Media', about: 'Takes or picks a photo', color: '#6A1B9A', icon: '◉',
      props: [
        { key: 'text', label: 'Button text', kind: 'text', value: 'Add a photo' },
        { key: 'picture', label: 'Photo', kind: 'hidden', value: '' }, width, visible],
      events: [['take', 'has a new photo']]
    },
    Video: {
      group: 'Media', about: 'Plays a video link', color: '#B71C1C', icon: '▶',
      props: [
        { key: 'source', label: 'Link to an .mp4 file', kind: 'text', value: '' }, width, visible],
      events: [['finish', 'finishes']],
      methods: [{ key: 'play', label: 'play', args: [] }, { key: 'pause', label: 'pause', args: [] }]
    },
    /* Layout boxes hold other parts. A part inside a box has `parent` set to the box's id. */
    HorizontalArrangement: {
      group: 'Layout', about: 'Puts parts side by side', color: '#3949AB', icon: '▥', box: true,
      props: box([gap], 0)
    },
    VerticalArrangement: {
      group: 'Layout', about: 'Stacks parts in a box', color: '#3949AB', icon: '▤', box: true,
      props: box([gap], 0)
    },
    HorizontalScrollArrangement: {
      group: 'Layout', about: 'Side by side, scrolls sideways', color: '#3949AB', icon: '↔', box: true,
      props: box([gap], 0)
    },
    VerticalScrollArrangement: {
      group: 'Layout', about: 'A stack that scrolls', color: '#3949AB', icon: '↕', box: true,
      props: box([gap], 200)
    },
    TableArrangement: {
      group: 'Layout', about: 'A grid of rows and columns', color: '#3949AB', icon: '▦', box: true,
      props: box([
        { key: 'columns', label: 'Columns', kind: 'number', value: 2 },
        { key: 'rows', label: 'Rows', kind: 'number', value: 2 }, gap], 0, true)
    },
    AbsoluteArrangement: {
      group: 'Layout', about: 'Puts parts at exact places', color: '#3949AB', icon: '⌗', box: true,
      props: box([], 240, true)
    },
    Music: {
      group: 'Media', about: 'Plays a sound file', color: '#1565C0', icon: '♫', invisible: true,
      props: [
        { key: 'source', label: 'Sound', kind: 'audio', value: '' },
        { key: 'volume', label: 'Volume (0 to 100)', kind: 'number', value: 80 },
        { key: 'loop', label: 'Repeat', kind: 'bool', value: false }],
      events: [['finish', 'finishes']],
      methods: [{ key: 'play', label: 'play', args: [] }, { key: 'pause', label: 'pause', args: [] }, { key: 'stop', label: 'stop', args: [] }]
    },
    Beeper: {
      group: 'Media', about: 'Plays musical notes', color: '#EF6C00', icon: '♩', invisible: true, extraBlocks: ['pick_note'],
      props: [],
      methods: [{ key: 'play', label: 'play', args: [['pitch', 'pitch', 440], ['seconds', 'for seconds', 0.4]] }]
    },
    /* Connectivity. Web runs in runtime.js. The others use links.js. */
    Web: {
      group: 'Connectivity', about: 'Gets and sends data on the internet', color: '#0277BD', icon: '⇄', invisible: true,
      note: 'Write each header like this: Accept: application/json. The website must allow other pages to use it (this is called CORS). Anyone can read a key you put in the headers of an exported app, so do not use a secret one.',
      props: [
        read('answer', 'Answer', ''), read('status', 'Status number'), read('type', 'Type of answer', ''), read('link', 'Link of the answer', ''), read('problem', 'Problem', ''),
        { key: 'headers', label: 'Headers, one per line', kind: 'long', value: '' },
        { key: 'format', label: 'Send data as', kind: 'choice', value: 'auto', options: [['Work it out', 'auto'], ['Plain text', 'text/plain'], ['JSON', 'application/json'], ['Form', 'form'], ['XML', 'application/xml']], blocks: false },
        { key: 'timeout', label: 'Give up after seconds', kind: 'number', value: 15 },
        { key: 'saving', label: 'Save answers as files', kind: 'bool', value: false },
        { key: 'fileName', label: 'Name for saved files', kind: 'text', value: '' },
        { key: 'cookies', label: 'Use cookies', kind: 'bool', value: false },
        { key: 'encoding', label: 'Letters in answers (empty = work it out)', kind: 'text', value: '' }],
      events: [['answer', 'gets an answer'], ['fail', 'cannot connect'], ['late', 'waits too long'], ['saved', 'has saved a file']],
      methods: [
        { key: 'ask', label: 'ask', args: [['url', 'link', 'https://']] },
        { key: 'send', label: '', args: [['how', '', sending], ['data', 'data', 'Hello'], ['url', 'to link', 'https://']] },
        { key: 'sendFile', label: '', args: [['how', '', sending], ['file', 'photo or file', ''], ['url', 'to link', 'https://']] },
        { key: 'remove', label: 'delete', args: [['url', 'link', 'https://']] },
        { key: 'header', label: 'set header', args: [['name', '', 'Authorization'], ['value', 'to', '']] },
        { key: 'pick', label: 'answer', returns: true, args: [['path', 'part named', 'name']] },
        { key: 'every', label: 'answer', returns: true, args: [['tag', 'list of every tag', 'h1']] },
        { key: 'readXml', label: 'record from XML', returns: true, args: [['text', '', '<name>Asha</name>']] },
        { key: 'readHtml', label: 'plain words from HTML', returns: true, args: [['text', '', 'Tea &amp; cake']] },
        { key: 'form', label: 'form data from record', returns: true, args: [['record', '', '']] },
        { key: 'code', label: '', returns: true, args: [['how', '', { menu: [['make safe for a link', 'on'], ['undo safe for a link', 'off']] }], ['text', '', 'tea & cake']] }]
    },
    BluetoothClient: {
      group: 'Connectivity', about: 'Talks to paired Bluetooth devices', color: '#0D47A1', icon: 'ᛒ', invisible: true,
      note: 'For classic Bluetooth, such as an HC-05 module. Pair the device in the phone or computer settings first. Works in Chrome on Android and in Chrome or Edge on a computer, not on iPhones. Connect from a button tap.',
      props: wired.concat([
        { key: 'ends', label: 'Messages end with', kind: 'choice', value: '10', options: ends, blocks: false },
        { key: 'highFirst', label: 'Big part of a number first', kind: 'bool', value: false },
        { key: 'uuid', label: 'Service id (empty = usual one)', kind: 'text', value: '' }]),
      events: wireEvents, methods: wireMethods
    },
    BluetoothLE: {
      group: 'Connectivity', about: 'Talks to micro:bit, ESP32 and more', color: '#0D47A1', icon: 'ᛒ', invisible: true,
      note: 'For Bluetooth low energy. Works in Chrome on Android and in Chrome or Edge on a computer, not on iPhones. Connect from a button tap. If a device uses its own services, list their ids in “Services to use”.',
      props: [
        read('value', 'Value', ''), read('service', 'Service of the value', ''), read('characteristic', 'Characteristic of the value', ''),
        read('connected', 'Is connected', false), read('device', 'Name of the device', ''), read('found', 'Services of the device', ''),
        read('available', 'Browser can do this', false), read('problem', 'Problem', ''),
        { key: 'name', label: 'Only names that start with', kind: 'text', value: '' },
        { key: 'services', label: 'Services to use (one id per line)', kind: 'long', value: '' },
        { key: 'timeout', label: 'Give up after seconds', kind: 'number', value: 10 },
        { key: 'again', label: 'Connect again if lost', kind: 'bool', value: false }],
      events: [['connected', 'connects'], ['value', 'gets a value'], ['written', 'has written a value'], ['lost', 'loses the connection'], ['fail', 'has a problem']],
      methods: [
        { key: 'connect', label: 'choose a device and connect', args: [] }, { key: 'disconnect', label: 'disconnect', args: [] },
        { key: 'read', label: 'read', args: where.concat([['format', 'as', numbers]]) },
        { key: 'write', label: 'write', args: [['value', '', 'Hello'], ['format', 'as', values]].concat(where) },
        { key: 'listen', label: 'get every new value of', args: where.concat([['format', 'as', numbers]]) },
        { key: 'unlisten', label: 'stop getting values of', args: where },
        { key: 'can', label: '', returns: true, args: [['what', '', { menu: [['can read', 'read'], ['can write', 'write'], ['can get new values of', 'listen']] }]].concat(where) },
        { key: 'inside', label: 'characteristics of', returns: true, args: [['service', 'service', '180F']] }]
    },
    Serial: {
      group: 'Connectivity', about: 'Talks to Arduino over a USB cable', color: '#0D47A1', icon: '⎓', invisible: true,
      note: 'Works in Chrome, Edge or Firefox on a computer, and in Chrome on Android with a USB adapter. Not on iPhones. The speed must match Serial.begin in the Arduino program. Many boards restart when you connect, so wait two seconds before sending.',
      props: wired.concat([
        { key: 'speed', label: 'Speed (baud)', kind: 'number', value: 9600 },
        { key: 'ends', label: 'Messages end with', kind: 'choice', value: '10', options: ends, blocks: false },
        { key: 'highFirst', label: 'Big part of a number first', kind: 'bool', value: false }]),
      events: wireEvents, methods: wireMethods
    },
    ActivityStarter: {
      group: 'Connectivity', about: 'Opens other apps and links', color: '#0277BD', icon: '↗', invisible: true,
      note: 'The link can be a web page, or start with tel:, mailto:, sms: or geo:. Every phone and computer can open those. The other settings are for Android phones only. A web page cannot get a result back from the other app.',
      props: [
        { key: 'uri', label: 'Link', kind: 'text', value: '' },
        { key: 'package', label: 'Android app package', kind: 'text', value: '' }, { key: 'activity', label: 'Android class', kind: 'text', value: '' },
        { key: 'action', label: 'Android action', kind: 'text', value: '' }, { key: 'type', label: 'Android data type', kind: 'text', value: '' },
        { key: 'extras', label: 'Android extras (one per line, name = value)', kind: 'long', value: '' }, read('problem', 'Problem', '')],
      events: [['opened', 'opens the other app'], ['back', 'sees the person come back'], ['fail', 'cannot open it']],
      methods: [{ key: 'start', label: 'start', args: [] }, { key: 'open', label: 'open', args: [['url', 'link', 'https://']] }]
    },
    /* Sensors. `note` is shown under the settings. How each one is read is in sensors.js. */
    AccelerometerSensor: {
      group: 'Sensors', about: 'Feels shaking and movement', color: '#33691E', icon: '≋', invisible: true,
      note: 'Needs a phone or tablet. On a computer, Play gives you pretend controls.',
      props: sensor([
        { key: 'force', label: 'Counts as a shake', kind: 'choice', value: 'normal', options: [['Gentle', 'gentle'], ['Normal', 'normal'], ['Hard', 'hard']], blocks: false },
        { key: 'rest', label: 'Seconds between shakes', kind: 'number', value: 0.4 }, every,
        read('x', 'Force x (sideways)'), read('y', 'Force y (up and down)'), read('z', 'Force z (through the screen)')]),
      events: [['shake', 'is shaken'], ['change', 'feels movement'], cannot]
    },
    GyroscopeSensor: {
      group: 'Sensors', about: 'Measures how fast the phone turns', color: '#33691E', icon: '↻', invisible: true,
      note: 'Needs a phone or tablet. Speeds are in degrees a second. On a computer, Play gives you pretend controls.',
      props: sensor([every, read('x', 'Turning speed x'), read('y', 'Turning speed y'), read('z', 'Turning speed z')]),
      events: [['change', 'feels turning'], cannot]
    },
    OrientationSensor: {
      group: 'Sensors', about: 'Tilt and compass direction', color: '#33691E', icon: '◭', invisible: true,
      note: 'Needs a phone or tablet. Compass: 0 is north, 90 is east. Tilt direction is where a ball would roll: 0 is right, 90 is up. On a computer, Play gives you pretend controls.',
      props: sensor([every, read('compass', 'Compass direction'), read('hasCompass', 'Has a compass', false),
        read('pitch', 'Tilt front to back'), read('roll', 'Tilt side to side'),
        read('angle', 'Tilt direction'), read('amount', 'Tilt amount (0 to 1)')]),
      events: [['change', 'is tilted or turned'], cannot]
    },
    Pedometer: {
      group: 'Sensors', about: 'Counts steps and distance', color: '#33691E', icon: '⇡', invisible: true,
      note: 'Steps are worked out from movement, so they are close but not exact. Counting stops when the screen is off.',
      props: [
        { key: 'on', label: 'Count from the start', kind: 'bool', value: true, blocks: false },
        { key: 'stride', label: 'Length of a step in metres', kind: 'number', value: 0.73 },
        { key: 'timeout', label: 'Seconds still before it is a stop', kind: 'number', value: 2 },
        read('steps', 'Steps'), read('walkSteps', 'Steps while walking steadily'), read('distance', 'Distance in metres'), read('seconds', 'Seconds spent moving'),
        read('available', 'Is working', false), read('problem', 'Problem', '')],
      events: [['step', 'counts a step'], ['walk', 'counts a steady walking step'], cannot],
      methods: [{ key: 'start', label: 'start counting', args: [] }, { key: 'stop', label: 'stop counting', args: [] },
        { key: 'reset', label: 'set back to zero', args: [] }, { key: 'save', label: 'remember the steps for next time', args: [] }]
    },
    BarcodeScanner: {
      group: 'Sensors', about: 'Reads QR codes and barcodes', color: '#33691E', icon: '▩', invisible: true,
      note: 'Opens the camera. People can also choose a picture of a code.',
      props: [read('result', 'Result', ''), read('kind', 'Kind of code', '')],
      events: [['scanned', 'reads a code'], ['closed', 'is closed without a code']],
      methods: [{ key: 'scan', label: 'scan a code', args: [] }]
    },
    Location: {
      group: 'Sensors', about: 'Finds where you are', color: '#33691E', icon: '⌖', invisible: true,
      note: 'Street addresses need a free key from geoapify.com. Anyone who has your app can see the key. Geoapify asks free users to show “Powered by Geoapify” and “© OpenStreetMap contributors” in the app.',
      props: [
        { key: 'follow', label: 'Keep following', kind: 'bool', value: false },
        { key: 'metres', label: 'Metres between moves', kind: 'number', value: 5 },
        { key: 'every', label: 'Seconds between moves', kind: 'number', value: 1 },
        { key: 'key', label: 'Key for addresses', kind: 'text', value: '', blocks: false },
        read('latitude', 'Latitude'), read('longitude', 'Longitude'),
        read('altitude', 'Altitude in metres'), read('hasAltitude', 'Knows the altitude', false), read('accuracy', 'Accuracy in metres'), read('speed', 'Speed in metres a second'),
        read('address', 'Address', ''), read('foundLatitude', 'Latitude of the address'), read('foundLongitude', 'Longitude of the address'), read('problem', 'Problem', '')],
      events: [['found', 'finds the place'], ['move', 'moves'], ['address', 'gets an address'], ['spot', 'finds an address on the map'], ['fail', 'cannot find the place']],
      methods: [{ key: 'find', label: 'find me', args: [] }, { key: 'here', label: 'get the address of this place', args: [] },
        { key: 'addressOf', label: 'get the address of', args: [['latitude', 'latitude', 28.6129], ['longitude', 'longitude', 77.2295]] },
        { key: 'spot', label: 'find the position of', args: [['text', 'address', 'India Gate, New Delhi']] }]
    },
    NearField: {
      group: 'Sensors', about: 'Reads and writes NFC tags', color: '#33691E', icon: '⊚', invisible: true,
      note: 'Works in Chrome on Android phones that have NFC. Start it from a button tap. Elsewhere, Play gives you pretend tags.',
      props: [read('text', 'Text on the tag', ''), read('problem', 'Problem', '')],
      events: [['tag', 'reads a tag'], ['written', 'has written a tag'], cannot],
      methods: [{ key: 'start', label: 'start reading tags', args: [] }, { key: 'stop', label: 'stop', args: [] },
        { key: 'write', label: 'write on the next tag', args: [['text', '', 'Hello']] }]
    },
    MagneticFieldSensor: {
      group: 'Sensors', about: 'Measures magnets nearby', color: '#33691E', icon: '∩', invisible: true, note: rare,
      props: sensor([every, read('strength', 'Strength in microtesla'), read('x', 'Strength x'), read('y', 'Strength y'), read('z', 'Strength z')]),
      events: [['change', 'has a new reading'], cannot]
    },
    LightSensor: {
      group: 'Sensors', about: 'Measures brightness', color: '#33691E', icon: '☼', invisible: true, note: rare,
      props: sensor([every, read('lux', 'Brightness in lux'), read('average', 'Average of the last 10')]),
      events: [['change', 'has a new reading'], cannot]
    },
    /* Maps. A part with `within` can only go inside those parts. How it all works is in maps.js. */
    Map: {
      group: 'Maps', about: 'Shows a map of anywhere', color: '#00695C', icon: '🗺', box: true,
      note: 'Needs the internet. Select the map, then drag or zoom it here to choose what people see first. The aerial picture shows fields and rivers but not houses, and is free only for apps that do not earn money.',
      props: [
        { key: 'latitude', label: 'Latitude of the middle', kind: 'number', value: 28.6129 },
        { key: 'longitude', label: 'Longitude of the middle', kind: 'number', value: 77.2295 },
        { key: 'zoom', label: 'Zoom (1 to 20)', kind: 'number', value: 13 },
        { key: 'turn', label: 'Direction at the top (0 = north)', kind: 'number', value: 0 },
        { key: 'kind', label: 'Kind of map', kind: 'choice', value: 'roads', options: [['Roads', 'roads'], ['Aerial', 'aerial'], ['Terrain', 'terrain'], ['My own link', 'custom']] },
        { key: 'link', label: 'Link for my own map, with {z} {x} {y}', kind: 'text', value: '', blocks: false, when: ['kind', 'custom'] },
        { key: 'credit', label: 'Who made that map', kind: 'text', value: '', blocks: false, when: ['kind', 'custom'] },
        { key: 'height', label: 'Height', kind: 'number', value: 300 },
        { key: 'pan', label: 'People can move it', kind: 'bool', value: true },
        { key: 'pinch', label: 'People can zoom it', kind: 'bool', value: true },
        { key: 'spin', label: 'People can turn it', kind: 'bool', value: false },
        { key: 'user', label: 'Show where the person is', kind: 'bool', value: false },
        { key: 'zoomButtons', label: 'Show zoom buttons', kind: 'bool', value: false },
        { key: 'compass', label: 'Show compass', kind: 'bool', value: false },
        { key: 'scale', label: 'Show scale', kind: 'bool', value: false },
        { key: 'units', label: 'Scale in', kind: 'choice', value: 'metric', options: [['Metres', 'metric'], ['Feet and miles', 'imperial']], blocks: false },
        read('tapLatitude', 'Tapped latitude'), read('tapLongitude', 'Tapped longitude'),
        read('userLatitude', 'Latitude of the person'), read('userLongitude', 'Longitude of the person'),
        read('north', 'North edge'), read('south', 'South edge'), read('east', 'East edge'), read('west', 'West edge'),
        read('feature', 'Name of the last shape', ''), read('featureTitle', 'Title of the last shape', ''), read('featureKind', 'Kind of the last shape', ''),
        read('names', 'Names of all shapes', ''), read('loaded', 'Number of shapes loaded'), read('problem', 'Problem', ''), width, visible],
      events: [['ready', 'is ready'], ['tap', 'is tapped'], ['doubletap', 'is double tapped'], ['longtap', 'is held for a moment'], ['move', 'shows a new area'], ['zoom', 'is zoomed']].concat(onShapes,
        [['loaded', 'has loaded shapes'], ['invalid', 'is given a place that does not exist'], ['fail', 'has a problem']]),
      methods: [
        { key: 'panTo', label: 'move to', args: [['latitude', 'latitude', 28.6129], ['longitude', 'longitude', 77.2295], ['zoom', 'zoom', 15]] },
        { key: 'fit', label: 'show every shape', args: [] },
        { key: 'addMarker', label: 'add a marker at', args: [['latitude', 'latitude', 28.6129], ['longitude', 'longitude', 77.2295], ['name', 'named', 'India Gate']] },
        { key: 'change', label: 'for the shape', args: [['name', 'named', 'India Gate'], ['key', 'set', { menu: looks }], ['value', 'to', 'Hello']] },
        { key: 'read', label: 'for the shape', returns: true, args: [['name', 'named', 'India Gate'], ['key', 'get', { menu: looks }]] },
        { key: 'forget', label: 'remove the shape', args: [['name', 'named', 'India Gate']] },
        { key: 'load', label: 'load shapes from', args: [['url', 'GeoJSON link', 'https://']] },
        { key: 'fromText', label: 'add shapes from', args: [['text', 'GeoJSON text', '']] },
        { key: 'text', label: 'all shapes as GeoJSON text', returns: true, args: [] },
        { key: 'save', label: 'save all shapes', args: [['name', 'in a file named', 'my map']] }]
    },
    Marker: {
      group: 'Maps', about: 'A pin on a map', color: '#00695C', icon: '📍', within: onMap,
      props: [
        { key: 'latitude', label: 'Latitude', kind: 'number', value: 28.6129 }, { key: 'longitude', label: 'Longitude', kind: 'number', value: 77.2295 }].concat(words, [
        { key: 'image', label: 'Picture instead of a pin', kind: 'image', value: '' },
        { key: 'pinWidth', label: 'Width', kind: 'number', value: 30 }, { key: 'pinHeight', label: 'Height', kind: 'number', value: 40 },
        { key: 'across', label: 'Its place is at the', kind: 'choice', value: 'center', options: [['Left', 'left'], ['Centre', 'center'], ['Right', 'right']], blocks: false },
        { key: 'down', label: 'and at the', kind: 'choice', value: 'bottom', options: [['Top', 'top'], ['Middle', 'center'], ['Bottom', 'bottom']], blocks: false }], ink('#c2185b', 100, 2), [visible]),
      events: shapeEvents,
      methods: [shapeMethods[0], { key: 'bearingTo', label: 'direction to', returns: true, args: latLon }, { key: 'bearingToShape', label: 'direction to', returns: true, args: [['other', '', { shapes: true }]] }].concat(shapeMethods.slice(1))
    },
    Circle: {
      group: 'Maps', about: 'A circle measured in metres', color: '#00695C', icon: '◯', within: onMap,
      props: [
        { key: 'latitude', label: 'Latitude of the middle', kind: 'number', value: 28.6129 }, { key: 'longitude', label: 'Longitude of the middle', kind: 'number', value: 77.2295 },
        { key: 'radius', label: 'Radius in metres', kind: 'number', value: 500 }].concat(words, ink('#c2185b', 30, 3), [visible]),
      events: shapeEvents, methods: shapeMethods
    },
    LineString: {
      group: 'Maps', about: 'A route or path', color: '#00695C', icon: '〰', within: onMap,
      note: 'Points are latitude, then longitude. To draw a route, set the points to the points of a Navigation part.',
      props: [{ key: 'points', label: 'Points, one per line', kind: 'long', value: '' }].concat(words, ink(null, 0, 5), middle, [visible]),
      events: shapeEvents, methods: shapeMethods
    },
    Polygon: {
      group: 'Maps', about: 'An area with any corners', color: '#00695C', icon: '⬠', within: onMap,
      note: 'Corners are latitude, then longitude. For a second hole, leave an empty line.',
      props: [{ key: 'points', label: 'Corners, one per line', kind: 'long', value: '' }, { key: 'holes', label: 'Corners of holes', kind: 'long', value: '' }].concat(words, ink('#c2185b', 30, 3), middle, [visible]),
      events: shapeEvents, methods: shapeMethods
    },
    Rectangle: {
      group: 'Maps', about: 'An area between four edges', color: '#00695C', icon: '▭', within: onMap,
      props: [
        { key: 'north', label: 'North edge (latitude)', kind: 'number', value: 28.62 }, { key: 'south', label: 'South edge (latitude)', kind: 'number', value: 28.6 },
        { key: 'east', label: 'East edge (longitude)', kind: 'number', value: 77.24 }, { key: 'west', label: 'West edge (longitude)', kind: 'number', value: 77.22 }].concat(words, ink('#c2185b', 30, 3), middle, [visible]),
      events: shapeEvents, methods: shapeMethods
    },
    FeatureCollection: {
      group: 'Maps', about: 'Many shapes from a GeoJSON file', color: '#00695C', icon: '⁂', box: true, within: ['Map'],
      note: 'GeoJSON is the usual file for map shapes. The website with the file must allow other sites to read it (CORS).',
      props: [
        { key: 'source', label: 'Link to a GeoJSON file', kind: 'text', value: '' },
        { key: 'geojson', label: 'Or paste GeoJSON here', kind: 'long', value: '' },
        read('feature', 'Name of the last shape', ''), read('featureTitle', 'Title of the last shape', ''), read('featureKind', 'Kind of the last shape', ''),
        read('loaded', 'Number of shapes loaded'), read('problem', 'Problem', ''), visible],
      events: onShapes.concat([['loaded', 'has loaded shapes'], ['fail', 'cannot load']]),
      methods: [{ key: 'load', label: 'load', args: [['url', 'GeoJSON link', 'https://']] }]
    },
    Navigation: {
      group: 'Maps', about: 'Finds a route between two places', color: '#00695C', icon: '➤', invisible: true,
      note: 'Needs a free key from openrouteservice (account.heigit.org). Anyone who has your app can see the key. Show “© openrouteservice.org by HeiGIT, © OpenStreetMap contributors” in the app.',
      props: [
        { key: 'key', label: 'Key', kind: 'text', value: '', blocks: false },
        { key: 'way', label: 'Travel by', kind: 'choice', value: 'walk', options: [['Walking', 'walk'], ['Car', 'drive'], ['Bicycle', 'cycle'], ['Wheelchair', 'wheelchair']] },
        { key: 'startLatitude', label: 'Start latitude', kind: 'number', value: 28.6129 }, { key: 'startLongitude', label: 'Start longitude', kind: 'number', value: 77.2295 },
        { key: 'endLatitude', label: 'End latitude', kind: 'number', value: 28.6315 }, { key: 'endLongitude', label: 'End longitude', kind: 'number', value: 77.2167 },
        { key: 'language', label: 'Language', kind: 'choice', value: 'en', options: [['English', 'en'], ['Spanish', 'es'], ['French', 'fr'], ['German', 'de'], ['Italian', 'it'], ['Portuguese', 'pt']] },
        read('steps', 'Directions', ''), read('points', 'Points of the route', ''), read('distance', 'Distance in metres'), read('seconds', 'Seconds it takes'),
        read('answer', 'Whole answer', ''), read('problem', 'Problem', '')],
      events: [['found', 'finds a route'], ['fail', 'cannot find a route']],
      methods: [{ key: 'go', label: 'get directions', args: [] },
        { key: 'route', label: 'get directions', args: [['a', 'from latitude', 28.6129], ['b', 'longitude', 77.2295], ['c', 'to latitude', 28.6315], ['d', 'longitude', 77.2167]] }]
    },
    Timer: {
      group: 'Helpers', about: 'Repeats on a beat', color: '#558B2F', icon: '◷', invisible: true,
      props: [
        { key: 'every', label: 'Seconds between ticks', kind: 'number', value: 1 },
        { key: 'running', label: 'Running', kind: 'bool', value: true }],
      events: [['tick', 'ticks']]
    },
    Speaker: {
      group: 'Media', about: 'Reads text aloud', color: '#8E24AA', icon: '♪', invisible: true,
      props: [{ key: 'language', label: 'Language', kind: 'choice', value: 'en-IN', blocks: false,
        options: [['English (India)', 'en-IN'], ['Hindi', 'hi-IN'], ['Tamil', 'ta-IN'], ['Bengali', 'bn-IN'], ['English (US)', 'en-US'], ['Spanish', 'es-ES'], ['French', 'fr-FR']] }],
      methods: [{ key: 'say', label: 'say', args: [['text', '', 'Hello']] }]
    },
    Notice: {
      group: 'Helpers', about: 'Pops up a short message', color: '#D84315', icon: '!', invisible: true,
      props: [{ key: 'seconds', label: 'Seconds on screen', kind: 'number', value: 3 }],
      methods: [{ key: 'show', label: 'show', args: [['text', '', 'Done!']] }]
    },
    Store: {
      group: 'Helpers', about: 'Remembers things', color: '#37474F', icon: '▤', invisible: true,
      props: [],
      methods: [
        { key: 'save', label: 'save', args: [['value', 'value', 0], ['key', 'under name', 'score']] },
        { key: 'read', label: 'read', returns: true, args: [['key', 'name', 'score'], ['fallback', 'or if empty', 0]] }]
    }
  };

  /* Make a new part object with default values. */
  window.newPart = function (type, id, name, props) {
    var out = { id: id, type: type, name: name, props: {} };
    PARTS[type].props.forEach(function (p) { out.props[p.key] = p.value; });
    Object.assign(out.props, props);
    return out;
  };

  window.PART_GROUPS = ['Basics', 'Layout', 'Choices', 'Media', 'Maps', 'Sensors', 'Connectivity', 'Helpers'];

  /* Can a part of this type go inside that box? No box means straight on the screen. */
  window.canHold = function (boxType, type) {
    var def = PARTS[type], box = boxType && PARTS[boxType];
    if (def.within) return !!box && def.within.indexOf(boxType) >= 0;
    return !box || (!!box.box && !def.invisible && boxType !== 'Map' && !box.within);
  };

  /* Where a new marker or shape goes: around a place, at a size that suits the zoom. */
  window.newShape = function (type, lat, lon, zoom) {
    var r = function (n) { return Math.round(n * 1e6) / 1e6; };
    var x = 60 * 360 / 256 / Math.pow(2, zoom), y = x * Math.cos(lat * Math.PI / 180); // 60 pixels
    var at = function (list) { return list.map(function (a) { return r(lat + a[1] * y) + ', ' + r(lon + a[0] * x); }).join('\n'); };
    if (type === 'Marker') return { latitude: r(lat), longitude: r(lon) };
    if (type === 'Circle') return { latitude: r(lat), longitude: r(lon), radius: Math.max(1, Math.round(y * 111195)) };
    if (type === 'LineString') return { points: at([[-1, -0.6], [-0.2, 0.5], [0.3, -0.2], [1, 0.6]]) };
    if (type === 'Polygon') return { points: at([[0, 1], [1, 0.2], [0.6, -0.9], [-0.6, -0.9], [-1, 0.2]]) };
    if (type === 'Rectangle') return { north: r(lat + y * 0.7), south: r(lat - y * 0.7), east: r(lon + x), west: r(lon - x) };
    return {};
  };

  /* Forget any `parent` that is not a box on the same screen, or that makes a loop. */
  window.fixParents = function (parts) {
    var byId = {};
    parts.forEach(function (p) { byId[p.id] = p; });
    parts.forEach(function (p) {
      var up = byId[p.parent];
      if (!p.parent) { delete p.parent; return; }
      if (!up || !PARTS[up.type] || !PARTS[p.type] || up.screen !== p.screen || !canHold(up.type, p.type)) { delete p.parent; return; }
      for (var n = 0; up; up = byId[up.parent]) if (up === p || ++n > parts.length) { delete p.parent; return; }
    });
    return parts;
  };

  /* Older projects had one screen. Return a copy that has a list of screens. */
  window.upgradeProject = function (p) {
    var out = Object.assign({}, p);
    if (!out.screens) out.screens = [{ id: 'home', name: 'Home', fill: p.screen ? p.screen.fill : '#ffffff' }];
    delete out.screen;
    out.parts = fixParents(p.parts.map(function (part) {
      return Object.assign({}, part, { screen: part.screen || out.screens[0].id });
    }));
    return out;
  };
})();
