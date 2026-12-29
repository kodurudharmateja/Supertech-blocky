/*
 * components.js - the list of parts people can add to an app.
 *
 * To add a new part: describe it here, then write its drawing function in
 * runtime.js under `parts`. Its inspector and its blocks appear by themselves.
 *
 * prop kinds: text | long | number | color | bool | choice | image | audio | part | hidden
 * `part` chooses another part of the app, of one of the types in `of`.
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

  /* Shared by ContactPicker and PhoneNumberPicker. */
  function picker(text) {
    return [{ key: 'text', label: 'Text', kind: 'text', value: text }, { key: 'fill', label: 'Button colour', kind: 'color', value: '#6a1b9a' }, { key: 'color', label: 'Text colour', kind: 'color', value: '#ffffff' },
      read('name', 'Name', ''), read('phone', 'Phone number', ''), read('email', 'Email', ''), read('phones', 'List of phone numbers', ''), read('emails', 'List of emails', ''), read('picture', 'Picture', ''), read('problem', 'Problem', ''), width, visible];
  }
  var pickerEvents = [['before', 'is about to open'], ['pick', 'has a person chosen'], ['closed', 'is closed without choosing'], ['fail', 'has a problem']];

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
    { key: 'distanceToShape', label: 'metres to', returns: true, args: [['other', '', { shapes: 'Map' }], ['how', 'measured from the', from]] },
    { key: 'showInfo', label: 'show its title', args: [] }, { key: 'hideInfo', label: 'hide its title', args: [] }];
  var onShapes = [['featuretap', 'has a shape tapped'], ['featurehold', 'has a shape held'], ['featurestart', 'has a shape start to be dragged'], ['featuredrag', 'has a shape dragged'], ['featurestop', 'has a shape dropped']];
  var looks = [['title', 'title'], ['description', 'description'], ['visible', 'visible'], ['can be dragged', 'draggable'], ['fill colour', 'fill'], ['fill opacity', 'fillOpacity'],
    ['line colour', 'stroke'], ['line thickness', 'strokeWidth'], ['latitude', 'latitude'], ['longitude', 'longitude'], ['radius', 'radius'], ['points', 'points'], ['picture', 'image']];

  /* Shared by the Sketchpad and its sprites. */
  var drawn = { menu: [['filled', 'fill'], ['only the line', 'line']] };
  var flung = [read('flingSpeed', 'Fling speed (pixels a millisecond)'), read('flingHeading', 'Fling direction'), read('flingX', 'Fling speed x'), read('flingY', 'Fling speed y')];
  var moves = 'It goes on a Sketchpad, which is 320 wide. Direction 0 is right, 90 is up, 180 is left. Set a speed to make it move, and use “bounce” when it reaches an edge.';
  var motion = [
    { key: 'x', label: 'x', kind: 'number', value: 160 }, { key: 'y', label: 'y', kind: 'number', value: 130 },
    { key: 'speed', label: 'Speed (pixels each step)', kind: 'number', value: 0 }, { key: 'every', label: 'Seconds for a step', kind: 'number', value: 0.02 },
    { key: 'heading', label: 'Direction', kind: 'number', value: 0 }, { key: 'z', label: 'Layer (higher is in front)', kind: 'number', value: 1 },
    { key: 'on', label: 'Moves and bumps into others', kind: 'bool', value: true }, { key: 'draggable', label: 'People can drag it', kind: 'bool', value: false }];
  var spriteReads = [read('other', 'Name of the other sprite', ''), read('edge', 'Edge it reached', ''),
    read('touchX', 'Touch x'), read('touchY', 'Touch y'), read('lastX', 'Previous x'), read('lastY', 'Previous y'), read('startX', 'Start x'), read('startY', 'Start y')].concat(flung);
  var spriteEvents = [['hit', 'bumps into another sprite'], ['apart', 'moves away from another sprite'], ['edge', 'reaches an edge'],
    ['tap', 'is tapped'], ['down', 'is touched'], ['up', 'is let go'], ['drag', 'is dragged'], ['fling', 'is flung']];
  var otherSprite = [['other', '', { shapes: 'Sketchpad' }]];
  var spriteMethods = [
    { key: 'bounce', label: 'bounce off', args: [['edge', '', { menu: [['the edge it reached', 'last'], ['the top', 'top'], ['the bottom', 'bottom'], ['the left', 'left'], ['the right', 'right']] }]] },
    { key: 'moveTo', label: 'move to', args: [['x', 'x', 160], ['y', 'y', 130]] }, { key: 'moveToPoint', label: 'move to', args: [['at', 'point', '160, 130']] },
    { key: 'pointAt', label: 'point at', args: [['x', 'x', 160], ['y', 'y', 0]] }, { key: 'pointTo', label: 'point at', args: otherSprite },
    { key: 'touching', label: 'is touching', returns: true, args: otherSprite }, { key: 'into', label: 'move back onto the paper', args: [] }];

  /* Shared by List, ListPicker, Notice and Translator. */
  var row = [['text', '', 'New row'], ['detail', 'second line', ''], ['picture', 'picture', '']];
  function rowProps(name) {
    return [
      { key: 'items', label: name + ', one per line', kind: 'long', value: 'First\nSecond\nThird' },
      { key: 'details', label: 'Second lines, one per line', kind: 'long', value: '' }, { key: 'pictures', label: 'Picture links, one per line', kind: 'long', value: '' },
      { key: 'search', label: 'Show a search box', kind: 'bool', value: false },
      { key: 'rowColor', label: 'Row text colour', kind: 'color', value: '#1b1b3a' }, { key: 'rowBack', label: 'Row colour', kind: 'color', value: '#ffffff' }];
  }
  var cancels = ['cancel', '', { menu: [['can be cancelled', 'yes'], ['must answer', 'no']] }];
  var tongues = [['English', 'en'], ['Hindi', 'hi'], ['Telugu', 'te'], ['Tamil', 'ta'], ['Bengali', 'bn'], ['Marathi', 'mr'], ['Gujarati', 'gu'], ['Kannada', 'kn'], ['Malayalam', 'ml'], ['Punjabi', 'pa'], ['Urdu', 'ur'],
    ['Arabic', 'ar'], ['Chinese', 'zh-CN'], ['French', 'fr'], ['German', 'de'], ['Indonesian', 'id'], ['Italian', 'it'], ['Japanese', 'ja'], ['Korean', 'ko'], ['Portuguese', 'pt'], ['Russian', 'ru'], ['Spanish', 'es'], ['Turkish', 'tr'], ['Vietnamese', 'vi']];

  /* Shared by the charts and storage parts. */
  var tables = ['DataFile', 'Web', 'Spreadsheet', 'Store', 'CloudDB', 'FirebaseDB', 'TinyWebDB'];
  var sources = tables.concat(['AccelerometerSensor', 'GyroscopeSensor', 'OrientationSensor', 'MagneticFieldSensor', 'LightSensor', 'Pedometer', 'Location', 'BluetoothClient', 'Serial']);
  var tab = ['sheet', 'sheet (empty = first)', ''];
  function cloudPart(about, note) {
    return {
      group: 'Storage', about: about, color: '#E65100', icon: '☁', invisible: true,
      note: note + ' Anyone who opens your app can find the address and read or change the data, so keep nothing private in it.',
      steps: { title: 'How to make a free database', button: 'Copy the rules', copy: '{\n  "rules": {\n    "$app": { ".read": true, ".write": true }\n  }\n}\n', list: [
        'Go to console.firebase.google.com and sign in with a Google account. Create a project. The free Spark plan does not ask for a card.', 'Open Realtime Database and press Create Database. Choose a place near you.',
        'Open the Rules tab. Press “Copy the rules” below, paste them in and publish. Everyone who knows your project name can then read and write, but nobody can list all your projects.', 'Copy the address at the top of the Data tab. It starts with https:// and ends with firebaseio.com or firebasedatabase.app. Paste it into “Database address”.'] },
      props: [
        { key: 'url', label: 'Database address', kind: 'text', value: '', blocks: false }, { key: 'bucket', label: 'Project name (apps with the same name share data)', kind: 'text', value: '' },
        { key: 'token', label: 'Token (usually empty)', kind: 'text', value: '', blocks: false }, { key: 'listen', label: 'Hear about changes', kind: 'bool', value: true },
        read('tag', 'Name', ''), read('value', 'Value', ''), read('names', 'All names', ''), read('operation', 'What was done', ''), read('connected', 'Is connected', false), read('problem', 'Problem', '')],
      events: [['value', 'gets a value'], ['changed', 'sees a change'], ['stored', 'has saved'], ['first', 'has taken the first item'], ['tags', 'gets all names'], ['fail', 'has a problem']],
      methods: [
        { key: 'store', label: 'save', args: [['tag', 'under name', 'score'], ['value', 'value', 10]] }, { key: 'get', label: 'get', args: [['tag', 'name', 'score'], ['fallback', 'or if empty', 0]] },
        { key: 'append', label: 'add to the list', args: [['tag', 'named', 'messages'], ['item', 'the item', 'Hello']] }, { key: 'first', label: 'take the first item from the list', args: [['tag', 'named', 'messages']] },
        { key: 'remove', label: 'forget', args: [['tag', 'name', 'score']] }, { key: 'tags', label: 'get all names', args: [] }, { key: 'online', label: 'is online', returns: true, args: [] }]
    };
  }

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
    /* The Sketchpad and what moves on it are in games.js. */
    Sketchpad: {
      group: 'Drawing and games', about: 'Paper for drawings and games', color: '#00838F', icon: '✎', box: true, carries: true,
      note: 'The paper is always 320 wide inside, on every phone. x goes right and y goes down, from the top left corner.',
      props: [
        { key: 'ink', label: 'Ink colour', kind: 'color', value: '#c2185b' },
        { key: 'thickness', label: 'Line thickness', kind: 'number', value: 6 },
        { key: 'letters', label: 'Size of written words', kind: 'number', value: 18 },
        { key: 'textAlign', label: 'Words go', kind: 'choice', value: 'left', options: [['Right of the point', 'left'], ['Both sides of it', 'center'], ['Left of the point', 'right']], blocks: false },
        { key: 'fill', label: 'Paper colour', kind: 'color', value: '#ffffff' },
        { key: 'image', label: 'Background picture', kind: 'image', value: '' },
        { key: 'height', label: 'Height', kind: 'number', value: 260 }, width,
        { key: 'wiggle', label: 'Movement that is still a tap', kind: 'number', value: 4 },
        { key: 'outside', label: 'Follow drags off the paper', kind: 'bool', value: true },
        read('x', 'Touch x'), read('y', 'Touch y'), read('lastX', 'Previous x'), read('lastY', 'Previous y'), read('startX', 'Start x'), read('startY', 'Start y'),
        read('sprite', 'Name of the touched sprite', '')].concat(flung, [visible]),
      events: [['touch', 'is touched'], ['drag', 'is dragged on'], ['tap', 'is tapped'], ['up', 'is let go'], ['fling', 'is flung']],
      methods: [
        { key: 'line', label: 'draw line', args: [['x1', 'from x', 0], ['y1', 'y', 0], ['x2', 'to x', 100], ['y2', 'y', 100]] },
        { key: 'dot', label: 'draw dot', args: [['x', 'at x', 50], ['y', 'y', 50], ['r', 'size', 5]] },
        { key: 'circle', label: 'draw circle', args: [['x', 'at x', 160], ['y', 'y', 130], ['r', 'radius', 50], ['how', '', drawn]] },
        { key: 'arc', label: 'draw arc in the box', args: [['left', 'left', 60], ['top', 'top', 60], ['right', 'right', 260], ['bottom', 'bottom', 200], ['start', 'from angle', 0], ['sweep', 'turning', 90],
          ['middle', '', { menu: [['like a slice', 'yes'], ['just the curve', 'no']] }], ['how', '', drawn]] },
        { key: 'shape', label: 'draw shape', args: [['points', 'with corners', '160, 30; 260, 200; 60, 200'], ['how', '', drawn]] },
        { key: 'write', label: 'write', args: [['text', '', 'Hello'], ['x', 'at x', 20], ['y', 'y', 40], ['angle', 'tilted', 0]] },
        { key: 'paint', label: 'colour one point', args: [['x', 'x', 50], ['y', 'y', 50], ['colour', 'with', '#c2185b']] },
        { key: 'pixel', label: 'colour', returns: true, args: [['what', '', { menu: [['of the drawing', 'paper'], ['with sprites', 'all']] }], ['x', 'at x', 50], ['y', 'y', 50]] },
        { key: 'picture', label: 'as a picture', returns: true, args: [] },
        { key: 'save', label: 'save', args: [['name', 'in a file named', 'drawing.png']] },
        { key: 'clear', label: 'wipe clean', args: [] }]
    },
    Ball: {
      group: 'Drawing and games', about: 'A ball that moves and bounces', color: '#00838F', icon: '●', within: ['Sketchpad'], note: moves,
      props: [{ key: 'radius', label: 'Radius', kind: 'number', value: 12 }, { key: 'color', label: 'Colour', kind: 'color', value: '#c2185b' }].concat(motion,
        [{ key: 'origin', label: 'x and y are its', kind: 'choice', value: 'middle', options: [['Middle', 'middle'], ['Top left corner', 'corner']], blocks: false }], spriteReads, [visible]),
      events: spriteEvents, methods: spriteMethods
    },
    ImageSprite: {
      group: 'Drawing and games', about: 'A picture that moves', color: '#00838F', icon: '☻', within: ['Sketchpad'], note: moves,
      props: [
        { key: 'picture', label: 'Picture', kind: 'image', value: '' },
        { key: 'spriteWidth', label: 'Width (0 = fit)', kind: 'number', value: 60 }, { key: 'spriteHeight', label: 'Height (0 = fit)', kind: 'number', value: 0 }].concat(motion, [
        { key: 'rotates', label: 'Turns to face its direction', kind: 'bool', value: false },
        { key: 'originX', label: 'Its x is measured at (0 left, 1 right)', kind: 'number', value: 0.5 }, { key: 'originY', label: 'Its y is measured at (0 top, 1 bottom)', kind: 'number', value: 0.5 },
        { key: 'animated', label: 'Play animated GIFs', kind: 'bool', value: true }], spriteReads, [visible]),
      events: spriteEvents, methods: spriteMethods.concat({ key: 'restart', label: 'start the animation again', args: [] })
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
      note: 'The first second line and the first picture go with the first row, and so on.',
      props: rowProps('Rows').concat([
        { key: 'several', label: 'People can choose several', kind: 'bool', value: false },
        { key: 'pickColor', label: 'Chosen row colour', kind: 'color', value: '#dfe3f5' }, { key: 'rowSize', label: 'Text size', kind: 'number', value: 16 },
        read('chosen', 'Tapped row', ''), read('detail', 'Second line of the tapped row', ''), read('position', 'Tapped position'), read('all', 'All chosen rows', ''), width, visible]),
      events: [['choose', 'row is tapped']],
      methods: [
        { key: 'add', label: 'add row', args: row }, { key: 'insert', label: 'insert', args: [['at', 'at position', 1]].concat(row) },
        { key: 'remove', label: 'remove row', args: [['at', 'at position', 1]] }, { key: 'choose', label: 'choose row', args: [['at', 'at position (0 = none)', 1]] },
        { key: 'read', label: '', returns: true, args: [['what', '', { menu: [['words', 'text'], ['second line', 'detail'], ['picture', 'picture']] }], ['at', 'of row', 1]] },
        { key: 'count', label: 'number of rows', returns: true, args: [] }]
    },
    ListPicker: {
      group: 'Choices', about: 'A button that opens a full list', color: '#283593', icon: '≡',
      props: [
        { key: 'text', label: 'Text', kind: 'text', value: 'Choose' }, { key: 'title', label: 'Title of the list', kind: 'text', value: '' }].concat(rowProps('Choices'), [
        { key: 'fill', label: 'Button colour', kind: 'color', value: '#4527a0' }, { key: 'color', label: 'Button text colour', kind: 'color', value: '#ffffff' },
        read('chosen', 'Chosen', ''), read('detail', 'Second line of the chosen', ''), read('position', 'Chosen position'), width, visible]),
      events: [['before', 'is about to open'], ['choose', 'choice is made'], ['closed', 'is closed without a choice']],
      methods: [{ key: 'open', label: 'open', args: [] }, { key: 'add', label: 'add choice', args: row }]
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
    CircularProgress: {
      group: 'Basics', about: 'A circle that spins while you wait', color: '#2E7D32', icon: '◌',
      props: [{ key: 'color', label: 'Colour', kind: 'color', value: '#c2185b' }, { key: 'size', label: 'Size', kind: 'number', value: 48 }, width, visible]
    },
    WebViewer: {
      group: 'Basics', about: 'Shows a web page in the app', color: '#0277BD', icon: '◫',
      note: 'Many websites, such as Google and Facebook, do not allow other pages to show them, and then this stays empty. Some websites only work in the exported app, because Play is locked down. In your own page, AppInventor.setWebViewString("hello") sends a message to the app.',
      props: [
        { key: 'home', label: 'Link to a web page', kind: 'text', value: 'https://' },
        { key: 'html', label: 'Or write your own page (HTML)', kind: 'long', value: '' },
        { key: 'height', label: 'Height', kind: 'number', value: 300 },
        { key: 'string', label: 'Message', kind: 'text', value: '' },
        { key: 'devices', label: 'Page may use camera, microphone, location', kind: 'bool', value: false, blocks: false },
        read('url', 'Link it was sent to', ''), read('title', 'Title of my own page', ''), width, visible],
      events: [['begin', 'starts to open a page'], ['loaded', 'has opened a page'], ['message', 'gets a message from the page']],
      methods: [
        { key: 'go', label: 'open', args: [['url', 'link', 'https://']] }, { key: 'home', label: 'go to its first page', args: [] },
        { key: 'back', label: 'go back', args: [] }, { key: 'forward', label: 'go forward', args: [] },
        { key: 'can', label: '', returns: true, args: [['way', '', { menu: [['can go back', 'back'], ['can go forward', 'forward']] }]] },
        { key: 'reload', label: 'open the page again', args: [] }, { key: 'stop', label: 'close the page', args: [] },
        { key: 'run', label: 'run JavaScript in my own page', args: [['js', '', 'document.body.style.background = "gold"']] }]
    },
    Photo: {
      group: 'Media', about: 'Takes or picks a photo', color: '#6A1B9A', icon: '◉',
      props: [
        { key: 'text', label: 'Button text', kind: 'text', value: 'Add a photo' },
        { key: 'picture', label: 'Photo', kind: 'hidden', value: '' }, width, visible],
      events: [['take', 'has a new photo'], ['closed', 'is closed without a photo']],
      methods: [{ key: 'open', label: 'open', args: [['how', '', { menu: [['the camera', 'back'], ['the selfie camera', 'front'], ['saved photos', 'pick']] }]] }]
    },
    FilePicker: {
      group: 'Media', about: 'Picks any file', color: '#6A1B9A', icon: '🗀',
      note: 'Nothing is uploaded. “File” can go into a Picture, Music or Video part, or be sent with a Web part.',
      props: [
        { key: 'text', label: 'Button text', kind: 'text', value: 'Choose a file' },
        { key: 'accept', label: 'Kind of file', kind: 'choice', value: '', options: [['Any', ''], ['Pictures', 'image/*'], ['Sound', 'audio/*'], ['Video', 'video/*'], ['Text and CSV', 'text/*,.csv,.json'], ['PDF', 'application/pdf'], ['My own kinds', 'own']], blocks: false },
        { key: 'own', label: 'Kinds, such as .docx, .zip', kind: 'text', value: '', blocks: false, when: ['accept', 'own'] },
        { key: 'most', label: 'Largest size in MB', kind: 'number', value: 10 },
        { key: 'fill', label: 'Button colour', kind: 'color', value: '#4527a0' }, { key: 'color', label: 'Button text colour', kind: 'color', value: '#ffffff' },
        read('file', 'File', ''), read('name', 'Name of the file', ''), read('type', 'Type of the file', ''), read('size', 'Size in bytes'), read('content', 'Words in the file', ''), read('problem', 'Problem', ''), width, visible],
      events: [['before', 'is about to open'], ['pick', 'has a file'], ['closed', 'is closed without a file'], ['fail', 'cannot use the file']],
      methods: [{ key: 'open', label: 'open', args: [] }]
    },
    Camcorder: {
      group: 'Media', about: 'Records a video', color: '#6A1B9A', icon: '⦿', invisible: true,
      note: 'Opens the camera. People can also choose a video they already have. “Video” can go into the link of a Video part.',
      props: [
        { key: 'camera', label: 'Camera', kind: 'choice', value: 'back', options: [['Back', 'back'], ['Front (selfie)', 'front']] },
        { key: 'sound', label: 'Record sound too', kind: 'bool', value: true },
        { key: 'most', label: 'Longest video in seconds (0 = no limit)', kind: 'number', value: 60 },
        read('clip', 'Video', ''), read('seconds', 'Length in seconds'), read('problem', 'Problem', '')],
      events: [['recorded', 'has a new video'], ['closed', 'is closed without a video'], ['fail', 'cannot record']],
      methods: [{ key: 'record', label: 'record a video', args: [] }]
    },
    SoundRecorder: {
      group: 'Media', about: 'Records sound', color: '#1565C0', icon: '🎙', invisible: true,
      note: '“Recording” can go into the sound of a Music part.',
      props: [
        { key: 'most', label: 'Longest sound in seconds (0 = no limit)', kind: 'number', value: 0 },
        read('recorded', 'Recording', ''), read('seconds', 'Length in seconds'), read('recording', 'Is recording', false), read('problem', 'Problem', '')],
      events: [['started', 'starts recording'], ['stopped', 'stops recording'], ['recorded', 'has a new recording'], ['fail', 'cannot record']],
      methods: [{ key: 'start', label: 'start recording', args: [] }, { key: 'stop', label: 'stop recording', args: [] }]
    },
    SpeechRecognizer: {
      group: 'Media', about: 'Turns speech into text', color: '#8E24AA', icon: '🗣', invisible: true,
      note: 'Works in Chrome, Safari and Samsung Internet. The browser may send the sound to its maker to work out the words. Elsewhere, Play lets you type what the person says.',
      props: [
        { key: 'language', label: 'Language (empty = the phone’s own)', kind: 'text', value: 'en-IN' },
        { key: 'partial', label: 'Give words while speaking', kind: 'bool', value: false },
        read('result', 'Words', ''), read('listening', 'Is listening', false), read('problem', 'Problem', '')],
      events: [['before', 'is about to listen'], ['partial', 'hears more words'], ['text', 'has the words'], ['fail', 'cannot understand']],
      methods: [{ key: 'listen', label: 'listen', args: [] }, { key: 'stop', label: 'stop listening', args: [] }]
    },
    Translator: {
      group: 'Media', about: 'Translates between languages', color: '#8E24AA', icon: '文', invisible: true,
      note: 'Uses MyMemory, a free service, for about 5,000 letters a day on each internet connection, so a school may share them. The text is sent to mymemory.translated.net, so do not translate private things. Other languages work too: set “to” with a block to a code such as sw for Swahili.',
      props: [
        { key: 'from', label: 'From', kind: 'choice', value: 'en', options: [['Work it out', '']].concat(tongues) }, { key: 'to', label: 'To', kind: 'choice', value: 'hi', options: tongues },
        read('result', 'Translation', ''), read('status', 'Status number'), read('problem', 'Problem', '')],
      events: [['translated', 'has a translation'], ['fail', 'cannot translate']],
      methods: [{ key: 'translate', label: 'translate', args: [['text', '', 'Good morning']] }, { key: 'translateTo', label: 'translate', args: [['text', '', 'Good morning'], ['to', 'to', { menu: tongues }]] }]
    },
    Video: {
      group: 'Media', about: 'Plays a video', color: '#B71C1C', icon: '▶',
      props: [
        { key: 'source', label: 'Link to an .mp4 file', kind: 'text', value: '' },
        { key: 'volume', label: 'Volume (0 to 100)', kind: 'number', value: 100 }, { key: 'loop', label: 'Repeat', kind: 'bool', value: false },
        { key: 'controls', label: 'Show buttons', kind: 'bool', value: true },
        read('position', 'Time in seconds'), read('seconds', 'Length in seconds'), read('playing', 'Is playing', false), width, visible],
      events: [['ready', 'is ready to play'], ['finish', 'finishes']],
      methods: [{ key: 'play', label: 'play', args: [] }, { key: 'pause', label: 'pause', args: [] }, { key: 'stop', label: 'stop', args: [] },
        { key: 'seek', label: 'jump to', args: [['s', 'second', 10]] }, { key: 'full', label: 'fill the screen', args: [] }]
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
        { key: 'loop', label: 'Repeat', kind: 'bool', value: false },
        { key: 'restart', label: 'Always play from the start', kind: 'bool', value: false },
        { key: 'front', label: 'Pause when the app is hidden', kind: 'bool', value: false }, read('playing', 'Is playing', false)],
      events: [['finish', 'finishes'], ['other', 'hears another sound start']],
      methods: [{ key: 'play', label: 'play', args: [] }, { key: 'pause', label: 'pause', args: [] }, { key: 'stop', label: 'stop', args: [] },
        { key: 'vibrate', label: 'vibrate the phone', args: [['seconds', 'for seconds', 0.5]] }]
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
    /* Social. How each one works is in social.js. A web page cannot read contacts, calls or messages by itself. */
    ContactPicker: {
      group: 'Social', about: 'Picks a person from contacts', color: '#6A1B9A', icon: '☻',
      note: 'Opens the phone’s contacts in Chrome on Android. Other browsers do not allow it, so there the person types the details. The app only gets the person they choose.',
      props: picker('Choose a person'), events: pickerEvents, methods: [{ key: 'open', label: 'open', args: [] }]
    },
    PhoneNumberPicker: {
      group: 'Social', about: 'Picks a phone number from contacts', color: '#6A1B9A', icon: '☏',
      note: 'Like ContactPicker, but the person must have a phone number. If they have more than one, the app asks which.',
      props: picker('Choose a phone number'), events: pickerEvents, methods: [{ key: 'open', label: 'open', args: [] }]
    },
    EmailPicker: {
      group: 'Social', about: 'Suggests emails while typing', color: '#6A1B9A', icon: '@',
      note: 'A web page cannot search the contacts while someone types. It suggests the people you list here, and the ☺ button opens the contacts.',
      props: [{ key: 'text', label: 'Text', kind: 'text', value: '' }, { key: 'hint', label: 'Hint', kind: 'text', value: 'Type an email' },
        { key: 'people', label: 'Suggest these (one per line, such as Asha <asha@example.com>)', kind: 'long', value: '' },
        { key: 'contacts', label: 'Show the contacts button', kind: 'bool', value: true }, read('person', 'Name of the chosen person', ''), read('problem', 'Problem', ''), width, visible],
      events: [['change', 'is changed'], ['enter', 'has Enter pressed'], ['focus', 'is selected'], ['leave', 'is left'], ['fail', 'has a problem']],
      methods: [{ key: 'open', label: 'open the contacts', args: [] }, { key: 'focus', label: 'select it, ready to type', args: [] },
        { key: 'cursor', label: 'move the cursor to the', args: [['where', '', { menu: [['start', 'start'], ['end', 'end']] }]] }, { key: 'cursorAt', label: 'move the cursor before letter', args: [['n', '', 1]] }]
    },
    PhoneCall: {
      group: 'Social', about: 'Starts a phone call', color: '#6A1B9A', icon: '✆', invisible: true,
      note: 'Opens the phone’s own call screen with the number filled in. The person presses call. A web page cannot call by itself, or notice calls that come in or end.',
      props: [{ key: 'number', label: 'Phone number', kind: 'text', value: '' }, read('problem', 'Problem', '')],
      events: [['opened', 'opens the call screen'], ['back', 'sees the person come back'], ['fail', 'cannot open it']], methods: [{ key: 'call', label: 'call the number', args: [] }]
    },
    Texting: {
      group: 'Social', about: 'Writes a text message', color: '#6A1B9A', icon: '✉', invisible: true,
      note: 'Opens the phone’s own message app with the message filled in. The person presses send. A web page cannot send by itself, or receive messages. For more than one number, put commas between them.',
      props: [{ key: 'number', label: 'Phone number', kind: 'text', value: '' }, { key: 'message', label: 'Message', kind: 'long', value: '' }, read('problem', 'Problem', '')],
      events: [['opened', 'opens the message app'], ['back', 'sees the person come back'], ['fail', 'cannot open it']], methods: [{ key: 'send', label: 'write the message', args: [] }]
    },
    Sharing: {
      group: 'Social', about: 'Shares words and files with other apps', color: '#6A1B9A', icon: '⤴', invisible: true,
      note: 'Share a photo, a drawing, a recording, a file from a FilePicker, or the name of a file that a File part saved. Where a browser cannot share, the app offers copy, email, WhatsApp or save. “Copy” puts words on the clipboard.',
      props: [{ key: 'name', label: 'Name for shared files', kind: 'text', value: '' }, read('problem', 'Problem', '')],
      events: [['shared', 'has shared'], ['closed', 'is closed without sharing'], ['copied', 'has copied words'], ['fail', 'has a problem']],
      methods: [{ key: 'message', label: 'share message', args: [['text', '', 'Hello']] }, { key: 'file', label: 'share file', args: [['file', '', 'notes.txt']] },
        { key: 'both', label: 'share file', args: [['file', '', 'notes.txt'], ['text', 'with message', 'Hello']] }, { key: 'copy', label: 'copy', args: [['text', '', 'Hello']] }]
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
    /* Maps. A part with `within` can only go inside those parts, and a part with `carries` holds only such parts. How it all works is in maps.js. */
    Map: {
      group: 'Maps', about: 'Shows a map of anywhere', color: '#00695C', icon: '🗺', box: true, carries: true,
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
      methods: [shapeMethods[0], { key: 'bearingTo', label: 'direction to', returns: true, args: latLon }, { key: 'bearingToShape', label: 'direction to', returns: true, args: [['other', '', { shapes: 'Map' }]] }].concat(shapeMethods.slice(1))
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
      props: [{ key: 'language', label: 'Language', kind: 'choice', value: 'en-IN',
        options: [['English (India)', 'en-IN'], ['Hindi', 'hi-IN'], ['Tamil', 'ta-IN'], ['Telugu', 'te-IN'], ['Bengali', 'bn-IN'], ['Marathi', 'mr-IN'], ['Gujarati', 'gu-IN'], ['Kannada', 'kn-IN'], ['Malayalam', 'ml-IN'], ['English (US)', 'en-US'], ['English (UK)', 'en-GB'], ['Spanish', 'es-ES'], ['French', 'fr-FR'], ['German', 'de-DE'], ['Arabic', 'ar-SA'], ['Chinese', 'zh-CN'], ['Japanese', 'ja-JP']] },
        { key: 'pitch', label: 'Pitch (0 to 2)', kind: 'number', value: 1 }, { key: 'speed', label: 'Speed (1 = normal)', kind: 'number', value: 1 },
        read('speaking', 'Is speaking', false), read('worked', 'Last words were spoken', false)],
      events: [['before', 'starts speaking'], ['after', 'stops speaking']],
      methods: [{ key: 'say', label: 'say', args: [['text', '', 'Hello']] }, { key: 'stop', label: 'stop', args: [] }, { key: 'languages', label: 'languages on this device', returns: true, args: [] }]
    },
    Notice: {
      group: 'Helpers', about: 'Messages, questions and waiting', color: '#D84315', icon: '!', invisible: true,
      props: [{ key: 'seconds', label: 'Seconds on screen', kind: 'number', value: 3 },
        { key: 'fill', label: 'Background colour', kind: 'color', value: '#1b1b3a' }, { key: 'color', label: 'Text colour', kind: 'color', value: '#ffffff' },
        read('choice', 'Chosen button', ''), read('reply', 'Typed answer', '')],
      events: [['read', 'message is closed'], ['chosen', 'button is chosen'], ['nochoice', 'choice is cancelled'], ['reply', 'gets an answer'], ['noreply', 'question is cancelled']],
      methods: [{ key: 'show', label: 'show', args: [['text', '', 'Done!']] },
        { key: 'message', label: 'show message', args: [['text', '', 'You won!'], ['title', 'title', 'Well done'], ['button', 'button', 'OK']] },
        { key: 'choose', label: 'ask to choose', args: [['text', '', 'Play again?'], ['title', 'title', 'Game over'], ['one', 'button 1', 'Yes'], ['two', 'button 2', 'No'], cancels] },
        { key: 'ask', label: 'ask for words', args: [['text', '', 'What is your name?'], ['title', 'title', 'Hello'], cancels] },
        { key: 'password', label: 'ask for a password', args: [['text', '', 'Type the password'], ['title', 'title', 'Locked'], cancels] },
        { key: 'busy', label: 'show waiting', args: [['text', '', 'Please wait'], ['title', 'title', 'Loading']] }, { key: 'ready', label: 'stop waiting', args: [] }]
    },
    /* Charts. What draws them and does the sums is in charts.js. */
    Chart: {
      group: 'Charts', about: 'Line, bar, pie and other charts', color: '#5E35B1', icon: '📈', box: true, carries: true,
      note: 'Put a ChartData2D on it for each line, or each set of bars. x can be a number or words, such as Monday.',
      props: [
        { key: 'kind', label: 'Kind of chart', kind: 'choice', value: 'line', options: [['Line', 'line'], ['Area', 'area'], ['Scatter', 'scatter'], ['Bar', 'bar'], ['Pie', 'pie']] },
        { key: 'title', label: 'Title', kind: 'text', value: '' },
        { key: 'labels', label: 'Names under the chart, one per line', kind: 'long', value: '' },
        { key: 'height', label: 'Height', kind: 'number', value: 260 },
        { key: 'legend', label: 'Show what the colours mean', kind: 'bool', value: true }, { key: 'grid', label: 'Show grid lines', kind: 'bool', value: true },
        { key: 'xZero', label: 'x starts from 0', kind: 'bool', value: false }, { key: 'yZero', label: 'y starts from 0', kind: 'bool', value: false },
        { key: 'format', label: 'Write numbers as', kind: 'choice', value: 'auto', options: [['Work it out', 'auto'], ['Whole numbers', 'whole'], ['One decimal', 'one'], ['Two decimals', 'two'], ['Percent', 'percent']], blocks: false },
        { key: 'pieRadius', label: 'Pie filled (100 = no hole)', kind: 'number', value: 100, when: ['kind', 'pie'] },
        { key: 'axisColor', label: 'Text and axis colour', kind: 'color', value: '#52526f' }, { key: 'fill', label: 'Background colour', kind: 'color', value: '#ffffff' },
        read('series', 'Name of the tapped data', ''), read('x', 'Tapped x', ''), read('y', 'Tapped y'), width, visible],
      events: [['tap', 'has a point tapped']],
      methods: [
        { key: 'setX', label: 'show x', args: [['a', 'from', 0], ['b', 'to', 10]] }, { key: 'setY', label: 'show y', args: [['a', 'from', 0], ['b', 'to', 100]] },
        { key: 'extendX', label: 'make room for x', args: [['v', '', 10]] }, { key: 'extendY', label: 'make room for y', args: [['v', '', 100]] },
        { key: 'reset', label: 'show everything again', args: [] }]
    },
    ChartData2D: {
      group: 'Charts', about: 'The data shown in a chart', color: '#5E35B1', icon: '∷', within: ['Chart'],
      note: 'Write each point as x, then a comma, then y, such as: Monday, 12. When you choose a part to get data from, the typed points are not used, and the chart changes when that part gets new data. From a sensor it keeps the newest 100 readings.',
      props: [
        { key: 'label', label: 'Name to show', kind: 'text', value: '' },
        { key: 'points', label: 'Points, one per line', kind: 'long', value: '1, 3\n2, 5\n3, 4\n4, 8' },
        { key: 'source', label: 'Get data from', kind: 'part', of: sources, value: '', none: 'The points above', blocks: false },
        { key: 'key', label: 'Name in the Store or database, sheet name, or sensor reading (x, y, pitch…)', kind: 'text', value: '', blocks: false, when: ['source', true] },
        { key: 'xColumn', label: 'Column for x (name or number)', kind: 'text', value: '', when: ['source', true] }, { key: 'yColumn', label: 'Column for y (name or number)', kind: 'text', value: '', when: ['source', true] },
        { key: 'color', label: 'Colour', kind: 'color', value: '#257de0' }, { key: 'colors', label: 'A colour for each point, one per line', kind: 'long', value: '' },
        { key: 'line', label: 'Kind of line', kind: 'choice', value: 'straight', options: [['Straight', 'straight'], ['Curved', 'curved'], ['Steps', 'stepped']] },
        { key: 'shape', label: 'Shape of points', kind: 'choice', value: 'circle', options: [['Circle', 'circle'], ['Square', 'square'], ['Triangle', 'triangle'], ['Cross', 'cross'], ['X', 'x']] },
        { key: 'values', label: 'Write the values', kind: 'bool', value: false }, { key: 'valueColor', label: 'Colour of the values', kind: 'color', value: '#1b1b3a' },
        read('x', 'Tapped x', ''), read('y', 'Tapped y'), visible],
      events: [['tap', 'has a point tapped']],
      methods: [
        { key: 'add', label: 'add point', args: [['x', 'x', 5], ['y', 'y', 6]] }, { key: 'remove', label: 'remove point', args: [['x', 'x', 5], ['y', 'y', 6]] }, { key: 'clear', label: 'remove every point', args: [] },
        { key: 'has', label: 'has point', returns: true, args: [['x', 'x', 5], ['y', 'y', 6]] }, { key: 'all', label: 'all points', returns: true, args: [] },
        { key: 'find', label: 'points where', returns: true, args: [['which', '', { menu: [['x', 'x'], ['y', 'y']] }], ['v', 'is', 5]] },
        { key: 'fromList', label: 'add points', args: [['list', 'from list', '1, 4; 2, 6']] },
        { key: 'fromPart', label: 'add points', args: [['part', 'from', { shapes: tables }], ['key', 'name or sheet', ''], ['x', 'x column', ''], ['y', 'y column', '']] },
        { key: 'connect', label: 'follow', args: [['part', '', { shapes: sources }], ['key', 'name, sheet or reading', '']] }, { key: 'disconnect', label: 'stop following', args: [] },
        { key: 'highlight', label: 'colour the points', args: [['list', 'in list', ''], ['color', 'with', '#ec4647']] }, { key: 'plain', label: 'take the point colours away', args: [] }]
    },
    Trendline: {
      group: 'Charts', about: 'A line of best fit', color: '#5E35B1', icon: '⟋', within: ['Chart'],
      note: 'It does not show on a pie chart. When x is words, the first point counts as 1, the next as 2, and so on. Curve: y = ax² + bx + c. Logarithmic: y = a + b ln(x), only for x above 0. Exponential: y = a × b to the power x, only for y above 0.',
      props: [
        { key: 'data', label: 'Fits', kind: 'part', of: ['ChartData2D'], value: '', none: 'The first data on the chart', blocks: false },
        { key: 'model', label: 'Kind', kind: 'choice', value: 'linear', options: [['Straight line', 'linear'], ['Curve (quadratic)', 'quadratic'], ['Logarithmic', 'logarithmic'], ['Exponential', 'exponential']] },
        { key: 'color', label: 'Colour', kind: 'color', value: '#1b1b3a' }, { key: 'size', label: 'Line thickness', kind: 'number', value: 2 },
        { key: 'dash', label: 'Looks', kind: 'choice', value: 'dashed', options: [['Solid', 'solid'], ['Dashed', 'dashed'], ['Dotted', 'dotted']] },
        { key: 'extend', label: 'Go to the edges of the chart', kind: 'bool', value: true },
        read('slope', 'Slope (the number with x)'), read('yCut', 'y where x is 0'), read('xCuts', 'x where y is 0 (list)', ''), read('r', 'Correlation (-1 to 1)'), read('r2', 'Fit, r squared (0 to 1)'),
        read('square', 'Number with x²'), read('times', 'Exponential a'), read('base', 'Exponential b'), read('logPlus', 'Logarithmic a'), read('logTimes', 'Logarithmic b'),
        read('predictions', 'Predicted y values (list)', ''), read('results', 'All results (record)', ''), visible],
      events: [['updated', 'has a new line']],
      methods: [{ key: 'at', label: 'predicted y', returns: true, args: [['x', 'when x is', 10]] }, { key: 'disconnect', label: 'stop fitting the data', args: [] }]
    },
    Regression: {
      group: 'Data science', about: 'Works out the line of best fit', color: '#4E342E', icon: 'ƒ', invisible: true,
      note: 'Give it two lists of numbers with the same length. To draw the line, use a Trendline on a Chart.',
      props: [],
      methods: [
        { key: 'find', label: 'find', returns: true, args: [['what', '', { menu: [['slope', 'slope'], ['y where x is 0', 'yCut'], ['correlation', 'r'], ['predictions', 'predictions'], ['all results', 'all']] }], ['x', 'for x list', '1, 2, 3, 4'], ['y', 'y list', '2, 4, 5, 8']] },
        { key: 'predict', label: 'predict y', returns: true, args: [['v', 'when x is', 10], ['x', 'from x list', '1, 2, 3, 4'], ['y', 'y list', '2, 4, 5, 8']] }]
    },
    AnomalyDetection: {
      group: 'Data science', about: 'Finds unusual numbers', color: '#4E342E', icon: '‽', invisible: true,
      note: 'A number is unusual when it is far from the average. The limit says how far, in standard deviations: 2 is a good start, and a bigger limit finds fewer. Each answer is a pair: the position in the list, and the value.',
      props: [],
      methods: [
        { key: 'find', label: 'unusual numbers', returns: true, args: [['list', 'in list', '5, 6, 5, 7, 6, 40'], ['limit', 'limit', 2]] },
        { key: 'inChart', label: 'unusual numbers', returns: true, args: [['data', 'in', { shapes: ['ChartData2D'] }], ['limit', 'limit', 2]] },
        { key: 'clean', label: 'points without', returns: true, args: [['one', 'the unusual pair', ''], ['x', 'x list', '1, 2, 3'], ['y', 'y list', '5, 6, 40']] }]
    },
    /* Storage. Store is in runtime.js and the others are in storage.js. */
    Store: {
      group: 'Storage', about: 'Remembers things on this phone', color: '#37474F', icon: '▤', invisible: true,
      note: 'Two Stores with the same group share what they remember.',
      props: [{ key: 'space', label: 'Group', kind: 'text', value: '' }],
      methods: [
        { key: 'save', label: 'save', args: [['value', 'value', 0], ['key', 'under name', 'score']] },
        { key: 'read', label: 'read', returns: true, args: [['key', 'name', 'score'], ['fallback', 'or if empty', 0]] },
        { key: 'remove', label: 'forget', args: [['key', 'name', 'score']] }, { key: 'clear', label: 'forget everything', args: [] },
        { key: 'names', label: 'list of names', returns: true, args: [] }, { key: 'all', label: 'everything as a record', returns: true, args: [] }]
    },
    File: {
      group: 'Storage', about: 'Saves and reads text files', color: '#37474F', icon: '🗎', invisible: true,
      note: 'These files belong to the app and stay in it, for about 5 MB in all. For a folder, write its name first: notes/monday.txt. To put a file in the phone’s own downloads, use “give a copy”. To open one from the phone, use a FilePicker.',
      props: [read('text', 'Text', ''), read('name', 'Name of the last file', ''), read('problem', 'Problem', '')],
      events: [['got', 'has read a file'], ['saved', 'has saved a file'], ['fail', 'has a problem']],
      methods: [
        { key: 'save', label: 'save', args: [['text', 'text', 'Hello'], ['name', 'in file', 'notes.txt']] }, { key: 'append', label: 'add', args: [['text', 'text', 'Hello'], ['name', 'to the end of file', 'notes.txt']] },
        { key: 'read', label: 'read file', args: [['name', '', 'notes.txt']] }, { key: 'remove', label: 'delete file', args: [['name', '', 'notes.txt']] },
        { key: 'is', label: 'there is', returns: true, args: [['name', '', 'notes.txt'], ['what', 'as a', { menu: [['file', 'file'], ['folder', 'folder']] }]] },
        { key: 'list', label: 'files and folders', returns: true, args: [['folder', 'in folder (empty = all)', '']] },
        { key: 'copy', label: 'copy file', args: [['from', '', 'notes.txt'], ['to', 'to', 'copy.txt']] }, { key: 'move', label: 'move file', args: [['from', '', 'notes.txt'], ['to', 'to', 'old/notes.txt']] },
        { key: 'makeFolder', label: 'make folder', args: [['name', '', 'notes']] },
        { key: 'removeFolder', label: 'delete folder', args: [['name', '', 'notes'], ['how', '', { menu: [['only if empty', 'empty'], ['and everything in it', 'all']] }]] },
        { key: 'give', label: 'give a copy of file', args: [['name', '', 'notes.txt']] }]
    },
    DataFile: {
      group: 'Storage', about: 'Reads tables from CSV or JSON', color: '#37474F', icon: '▥', invisible: true,
      note: 'Choose a small file to put inside the app, or give a link, or the name of a file that a File part saved. A website must allow other pages to use its files (CORS). To show the table, choose this part in a ChartData2D.',
      props: [
        { key: 'text', label: 'Table (paste CSV or JSON, or choose a file)', kind: 'long', value: '', accept: '.csv,.json,.txt,.tsv' },
        { key: 'source', label: 'Or a link, or a file name', kind: 'text', value: '' },
        { key: 'header', label: 'First row has the names', kind: 'bool', value: true, blocks: false },
        read('names', 'Names of columns', ''), read('rows', 'Rows', ''), read('columns', 'Columns', ''), read('problem', 'Problem', '')],
      events: [['loaded', 'has a table'], ['fail', 'cannot read it']],
      methods: [{ key: 'read', label: 'read', args: [['source', 'link or file', 'marks.csv']] }, { key: 'column', label: 'column', returns: true, args: [['name', 'named', 'marks']] }]
    },
    Spreadsheet: {
      group: 'Storage', about: 'Reads and writes Google Sheets', color: '#2E7D32', icon: '▦', invisible: true,
      note: 'To only read a sheet, share it with “Anyone with the link” and paste its link. To write, or to list the sheets, follow the steps below. Then the sheet can stay unshared. Row 1 is the first row, with the names. A column can be a number or letters.',
      steps: { title: 'How to let the app write to a sheet', button: 'Copy the script', copy: window.SUPERTECH_SHEET_SCRIPT || '', list: [
        'Open your sheet in Google Sheets. Choose Extensions, then Apps Script.', 'Delete what is there. Press “Copy the script” below and paste it in. Save.',
        'Choose Deploy, then New deployment. For the type, choose Web app.', 'Set “Execute as” to Me, and “Who has access” to Anyone. Press Deploy and allow it.',
        'Copy the web app link and paste it into “Link of the sheet script”.', 'Anyone who opens your app can find this link and change the sheet, so keep nothing private in it.'] },
      props: [
        { key: 'link', label: 'Link of the sheet (to read)', kind: 'text', value: '' }, { key: 'script', label: 'Link of the sheet script (to read and write)', kind: 'text', value: '', blocks: false },
        read('data', 'Data', ''), read('rowNumbers', 'Row numbers it found', ''), read('names', 'Names of the sheets', ''), read('number', 'Number of the changed row or column'), read('problem', 'Problem', '')],
      events: [['got', 'gets data'], ['names', 'gets the names of the sheets'], ['done', 'has changed the sheet'], ['fail', 'has a problem']],
      methods: [
        { key: 'readCell', label: 'read cell', args: [tab, ['ref', 'at', 'B2']] }, { key: 'readRow', label: 'read row', args: [tab, ['n', 'number', 2]] }, { key: 'readColumn', label: 'read column', args: [tab, ['c', 'number or letter', 'A']] },
        { key: 'readRange', label: 'read range', args: [tab, ['ref', 'from', 'A1:B5']] }, { key: 'readSheet', label: 'read everything', args: [tab] },
        { key: 'find', label: 'find rows', args: [tab, ['c', 'where column', 'A'], ['how', '', { menu: [['is exactly', 'exact'], ['has in it', 'part']] }], ['v', '', 'Asha']] },
        { key: 'names', label: 'get the names of the sheets', args: [] },
        { key: 'addRow', label: 'add row', args: [tab, ['list', 'with list', '']] }, { key: 'addColumn', label: 'add column', args: [tab, ['list', 'with list', '']] },
        { key: 'writeCell', label: 'write cell', args: [tab, ['ref', 'at', 'B2'], ['v', 'value', 'Hello']] }, { key: 'writeRow', label: 'write row', args: [tab, ['n', 'number', 2], ['list', 'with list', '']] },
        { key: 'writeColumn', label: 'write column', args: [tab, ['c', 'number or letter', 'A'], ['list', 'with list', '']] }, { key: 'writeRange', label: 'write range', args: [tab, ['ref', 'from', 'A1:B5'], ['list', 'with list of rows', '']] },
        { key: 'removeRow', label: 'delete row', args: [tab, ['n', 'number', 2]] }, { key: 'removeColumn', label: 'delete column', args: [tab, ['c', 'number or letter', 'A']] },
        { key: 'wipe', label: 'empty range', args: [tab, ['ref', 'from', 'A2:B5']] },
        { key: 'addSheet', label: 'make a new sheet', args: [['sheet', 'named', 'Scores']] }, { key: 'removeSheet', label: 'delete the whole sheet', args: [['sheet', 'named', 'Scores']] },
        { key: 'cell', label: 'name of the cell', returns: true, args: [['r', 'in row', 1], ['c', 'column', 2]] },
        { key: 'range', label: 'name of the range', returns: true, args: [['r', 'from row', 1], ['c', 'column', 2], ['r2', 'to row', 3], ['c2', 'column', 4]] }]
    },
    CloudDB: cloudPart('Shares live data between phones', 'With no address, Play uses a practice database that only you can see. An exported app needs a real one, which is free.'),
    FirebaseDB: cloudPart('Shares data with your Firebase', 'It does the same as CloudDB. With no address, Play uses a practice database that only you can see.'),
    TinyWebDB: {
      group: 'Storage', about: 'Keeps values on a web service', color: '#37474F', icon: '☁', invisible: true,
      note: 'For a service made for App Inventor’s TinyWebDB. The service must allow other pages to use it (CORS), and many do not. With no link, Play uses a practice one. For a new app, CloudDB is easier.',
      props: [{ key: 'url', label: 'Link of the service', kind: 'text', value: '' }, read('tag', 'Name', ''), read('value', 'Value', ''), read('problem', 'Problem', '')],
      events: [['value', 'gets a value'], ['stored', 'has saved a value'], ['fail', 'has a problem']],
      methods: [{ key: 'store', label: 'save', args: [['tag', 'under name', 'score'], ['value', 'value', 10]] }, { key: 'get', label: 'get', args: [['tag', 'name', 'score']] }]
    }
  };

  /* Make a new part object with default values. */
  window.newPart = function (type, id, name, props) {
    var out = { id: id, type: type, name: name, props: {} };
    PARTS[type].props.forEach(function (p) { out.props[p.key] = p.value; });
    Object.assign(out.props, props);
    return out;
  };

  window.PART_GROUPS = ['Basics', 'Layout', 'Choices', 'Media', 'Drawing and games', 'Maps', 'Sensors', 'Social', 'Connectivity', 'Charts', 'Data science', 'Storage', 'Helpers'];
  // For new sets of data on a chart. Neighbours stay easy to tell apart for colour-blind people. charts.js has the same list.
  window.CHART_COLOURS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

  /* Can a part of this type go inside that box? No box means straight on the screen. */
  window.canHold = function (boxType, type) {
    var def = PARTS[type], box = boxType && PARTS[boxType];
    if (def.within) return !!box && def.within.indexOf(boxType) >= 0;
    return !box || (!!box.box && !def.invisible && !box.carries && !box.within);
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

  /* Settings for the whole app. An older project gets these. */
  window.APP_SETTINGS = { icon: '', version: '1.0', turn: 'any', bar: false, barColor: '#c2185b' };

  /* Older projects had one screen. Return a copy that has a list of screens. */
  window.upgradeProject = function (p) {
    var out = Object.assign({}, p);
    if (!out.screens) out.screens = [{ id: 'home', name: 'Home', fill: p.screen ? p.screen.fill : '#ffffff' }];
    delete out.screen;
    out.app = Object.assign({}, APP_SETTINGS, p.app);
    out.parts = fixParents(p.parts.map(function (part) {
      return Object.assign({}, part, { screen: part.screen || out.screens[0].id });
    }));
    return out;
  };
})();
