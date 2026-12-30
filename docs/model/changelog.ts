/**
 * The release history of the library.
 *
 * The texts are English only and on purpose not translated: a changelog is a
 * record of what was released, and translating it would mean maintaining the
 * same history three times over.
 *
 * An entry is one or two sentences - what changed, not how it works. Two
 * markers are read by the page and turned into markup:
 *
 * - `[Keyboard]` becomes a link to the page of that control
 * - `` `displayNumbers` `` becomes code
 *
 * Anything longer than the entry belongs on the page of the control, which is
 * a link away.
 */

/** a group of entries of one kind within a release */
export interface ChangeGroup {
	/** heading of the group, e.g. "Added" or "Fixed" */
	kind: string;
	items: string[];
}

/** one released - or upcoming - version */
export interface Release {
	version: string;
	/** the day the version was tagged, empty while it is still in the making */
	date: string;
	/** one line on what the release is about */
	summary: string;
	groups: ChangeGroup[];
}

/** newest first, the order the page shows them in */
export const releases: Release[] = [
	{
		version: "1.8.2",
		date: "2026-12-30",
		summary: "The demo runs on older UI5 releases. The library itself is the same as in 1.8.1.",
		groups: [
			{
				kind: "Demo",
				items: [
					"The header has a select for the UI5 release the demo runs on: 1.108, 1.120, 1.136, 1.148 and 1.154. The older ones come from the CDN of OpenUI5.",
				],
			},
		],
	},
	{
		version: "1.8.1",
		date: "2026-12-29",
		summary: "Fixes for the ComboBox on a phone, for apps without TypeScript tooling, for the hint of a HoldButton and for read-only controls.",
		groups: [
			{
				kind: "Fixed",
				items: [
					"What is typed into a [ComboBox] on a phone is no longer lost after the first letter, and that letter is no longer reported with `change`. A tap anywhere into the field opens the picker now, as in sap.m. Text that gets into the field without a tap, from a scanner for one, stays there.",
					"An app that installs the package needs no TypeScript tooling any more. The package handed out its sources, so without `ui5-tooling-transpile` no control was shown, and `ui5 build --all` stopped with an error.",
					"A TypeScript app that has `skipLibCheck` switched off compiles with the package. Two of its declarations referred to a file that was not found.",
					"The hint to hold a [HoldButton] no longer covers the button where that is at the top of the page. The next tap went to the hint.",
					"A read-only [CheckBox], [RadioButton] or [Select] can be reached with the Tab key, as in sap.m. Without a mouse there was no way to find out what it says.",
					"A tap no longer puts the focus on a [CheckBox], [RadioButton], [Select] or [Switch] that is disabled.",
				],
			},
		],
	},
	{
		version: "1.8.0",
		date: "2026-12-29",
		summary: "The lists of Select and ComboBox make sense without seeing them.",
		groups: [
			{
				kind: "Added",
				items: [
					"The arrow keys go over the rows in the open list of a [Select] and a [ComboBox]. In a [ComboBox] the focus stays in the field, and Enter picks the row the keys have reached.",
					"Arrow down opens the list of a [Select], as it does with a [ComboBox].",
				],
			},
			{
				kind: "Fixed",
				items: [
					"The list of a [Select] and a [ComboBox] is a listbox with options for a screen reader, as in sap.m. It is named like the field and says which option is selected; the rows were plain buttons before.",
					"The list of a [Select] opens on the selected row, also where it is a long one. The first row had the focus before, so pressing Enter twice changed the value.",
					"The field of an open [Select] or [ComboBox] refers to its list with `aria-controls`. It named an element that did not exist.",
					"A screen reader hears it when what is typed into a [ComboBox] matches no entry.",
					"Escape closes the open list of a [ComboBox] on the older UI5 releases too, and on all of them a dialog around the field stays open. The same goes for the on-screen keyboard of a field.",
					"Arrow down opens the picker of a [ComboBox] on a phone on the older UI5 releases as well. It closed again at once.",
					"Tab closes the open list of a [ComboBox] and goes on. Where the field is the first or the last on the page it could lead into the list, and round in circles there.",
				],
			},
		],
	},
	{
		version: "1.7.1",
		date: "2026-12-28",
		summary: "Fixes for the iPhone: PIN fields, calendar, time picker and on-screen keyboard.",
		groups: [
			{
				kind: "Fixed",
				items: [
					"Two [PinInput] on one page, a new PIN and the same once more, made Safari on an iPhone offer a new password in place of the number keyboard.",
					"The calendar of a [DatePicker] fits on a phone. It was wider than the screen, and the weekend and the arrow to the next month were cut off.",
					"The hours of a [TimePicker] open at the hour that is picked. In Safari on an iPhone they always stood at 00. The picked hour has the focus now as well.",
					"Shift, caps lock and tab have icons of their own on a [Keyboard] and a [CustomKeyboard]. The arrows of the system font could hardly be seen on an iPhone.",
				],
			},
		],
	},
	{
		version: "1.7.0",
		date: "2026-12-28",
		summary:
			"Made for terminals: a PIN field, a button to hold, scans without a focus, and one size for the whole application.",
		groups: [
			{
				kind: "Added",
				items: [
					"[PinInput], a field for a PIN or a code with a box per digit. It fires `complete` with the last one.",
					"[HoldButton], a [Button] that has to be held down until it acts, for what cannot be undone.",
					"[ScanListener], which takes the scans of a barcode scanner whatever has the focus. It goes into the `dependents` of a page.",
					"[Label], a `sap.m.Label` in the touch sizes.",
					"[DefaultSize] sets the size of all controls that are not given one of their own, for the application or for a container.",
					"[QuickDialog] has `number`, which asks for a number with a [NumberPad] in the dialog and only lets through what is allowed.",
					"Every field has a `valueStateText`, which stands below it and is read out by a screen reader. An error is marked with `aria-invalid`.",
					"[StepInput], [BarcodeInput], [ComboBox], [DatePicker], [TimePicker] and [PinInput] take an on-screen keyboard in their `keyboard` aggregation, as [Input] and [TextArea] do.",
					"[StepInput] has `valueState`, `width` and `showKeyboard`, and its buttons repeat while they are held.",
					"[SignaturePad] has `showUndoButton` and `undo()`, which take back the last stroke.",
					"[BarcodeInput] has `showDeviceKeyboard`. Switched off, the keyboard of the device stays away.",
					"The fields and the [Button] have the association `ariaLabelledBy`, as in sap.m. It lists the controls that name them for a screen reader, where there is no `sap.m.Label` that does.",
				],
			},
			{
				kind: "Changed",
				items: [
					"An on-screen keyboard on a field types at the caret and over a selection. Before, it always wrote and deleted at the end. Its backspace repeats while it is held.",
					"A field that shows an on-screen keyboard keeps the one of the device away.",
					"The fields have an element more around them, which carries the text of the value state. Styles of an application that rely on the inner structure may have to follow.",
					"The label in the dialogs of [QuickDialog] is a [Label] that belongs to its field, and as big as it.",
					"A text that is too long for a [Button] ends in dots, as in sap.m, instead of running out of it. A long word in a [CheckBox] with `wrapping` is broken.",
					"A disabled [Input] and [TextArea] are as pale as every other disabled control.",
				],
			},
			{
				kind: "Fixed",
				items: [
					"A [StepInput] with `editable` set to `false` cannot be changed with its buttons any more.",
					"A [Button] shows where the focus is when somebody uses a keyboard. There was nothing to see before, and next to nothing on a [Link].",
					"Up to UI5 1.124 a field, the box of a [CheckBox] and the circle of a [RadioButton] had no line around them, and nothing showed which of them had the focus.",
					"In the Horizon themes a [Link] with `subtle` is underlined, as in sap.m, and a disabled one is as easy to read as there.",
					"The button of a disabled [SignaturePad] is not paler than the rest of it, and its buttons stay together in the corner in every size.",
					"[Toolbar] and [OverflowToolbar] take the `width` and the `height` they are given. Both were ignored.",
					"In the high contrast themes a [CheckBox] and a [RadioButton] tell a warning from an error by a dashed line, the check mark can be seen, an `Emphasized` [Button] has the thicker line, a `Ghost` one the full one, and a placeholder can be read on an error, all as in sap.m.",
					"The filled types of a [Button] are as bold as in sap.m, and in the older Horizon releases every type is.",
					"A read-only [Select], [ComboBox], [DatePicker] or [TimePicker] has no frame around it any more, as in sap.m.",
					"A [Button] that shows nothing but an icon has a name for a screen reader, and so do the keys of a [Keyboard] that show a sign.",
					"A read-only [RadioButton] is told to a screen reader as one that cannot be changed, as in sap.m.",
					"The icon of a [Button] is in the middle of it in every size, and a word on the key of a [CustomKeyboard] is not cut off.",
					"A [Switch] of a small size can be hit next to its edge as well, and does not slide where the system is set to reduced motion.",
					"On a tablet, a click with a mouse into the text of a field with an on-screen keyboard puts the caret where it was clicked, not to the end.",
					"A second finger or the ball of the hand on a [SignaturePad] does not draw into the signature.",
					"The label of a form line names every field in it for a screen reader, not only the first, as in sap.m. That goes for a [Select] as well, which sap.m leaves without a name there.",
					"A [SegmentedButton] tells a screen reader which segment is selected, and a segment that shows nothing but an icon is named by the `tooltip` of its item. Neither was said before.",
					"A [Button] in a form keeps its text for a screen reader. The label of the line took its place; now the text follows it, as in sap.m.",
					"A label names the [SignaturePad] it belongs to for a screen reader.",
					"A label names the [CheckBox], [Switch], [RadioButton], [RadioButtonGroup] or [SegmentedButton] it belongs to for a screen reader, in a form as well as with `labelFor`. The text of the control itself follows the label, as in sap.m.",
					"A tap on a `sap.m.Label` that names a [CheckBox] in its `labelFor` and stands above it in the view puts the focus on the check box, as in sap.m.",
					"A [Switch] of the type `AcceptReject` says accept or reject to a screen reader. It only showed the icons before.",
				],
			},
			{
				kind: "Docs",
				items: [
					"The pages of this documentation show something again: since 1.6.2 the published one was left with an empty area where the page belongs.",
					"The high contrast themes of Fiori 3 can be chosen in the theme menu.",
				],
			},
			{
				kind: "Tests",
				items: [
					"The look is measured, on a phone, a tablet and a terminal and in every theme: whether anything runs out of its box, is too small to tap, hides its focus or is too pale to read, and what axe-core has to say about it.",
					"Every page of the built documentation is opened before it is published.",
				],
			},
		],
	},
	{
		version: "1.6.2",
		date: "2026-12-22",
		summary: "A tap presses a button once on touch screens, and forms take the controls.",
		groups: [
			{
				kind: "Fixed",
				items: [
					"On a device with a touch screen, a tap on a [Button] fired `press` twice. So did everything that is built from it: a [StepInput] went two steps, a [Keyboard] or [NumberPad] typed two characters, and a file picker or the camera opened a second time. UI5 makes a click of every touch, which [Button] took for that of a key.",
					"The controls can be used in a `sap.ui.layout.form.Form` or `SimpleForm` with any layout, like their sap.m originals. A `ColumnLayout` failed with `is not a valid Form content`, the other layouts logged a warning for every field.",
					"In a form, a field is as wide as its cell. A [CheckBox] and a [RadioButton] without a text, a [Link] and a [SegmentedButton] keep their own width, as in sap.m, and so do a [StepInput] and a [Switch], which have no `width`.",
					"A tap on the label of a [StepInput] puts the caret into its field, one on the label of a [Select] the focus on it. The label also names the [Select] for a screen reader.",
				],
			},
			{
				kind: "Tests",
				items: [
					"The UI tests tap in a browser with a touch screen as well, on every supported UI5 release. Before, they only ever used a mouse.",
					"Unit tests put every control that belongs into a form into one, with a `ColumnLayout`, with a `ResponsiveGridLayout` and as a `SimpleForm`.",
				],
			},
		],
	},
	{
		version: "1.6.1",
		date: "2026-10-22",
		summary: "A dialog no longer shows an empty strip below its buttons on UI5 1.153.",
		groups: [
			{
				kind: "Fixed",
				items: [
					"A `sap.m.Dialog` with a [Toolbar] or [OverflowToolbar] in its footer - e.g. a [QuickDialog] - no longer ends with an empty strip as tall as the footer below its buttons on UI5 1.153, which showed as an extra border. UI5 1.153 keeps the footer of a dialog in the flow, so it no longer gets room reserved for it.",
				],
			},
		],
	},
	{
		version: "1.6.0",
		date: "2026-10-14",
		summary:
			"Runs on UI5 1.102 and newer, a disabled button keeps the colors of its type, in a bar as well, and a tall toolbar of a page no longer covers its content.",
		groups: [
			{
				kind: "Changed",
				items: [
					"The oldest UI5 release the library runs on is 1.102 - it was 1.108. The underline of a [Link] there is that of the base theme, as the themes of 1.102 do not set it yet.",
					"The `size` of a [Toolbar] and an [OverflowToolbar] is the least height of the bar: it is at least as tall as a button of that size. On the [OverflowToolbar] it only sized the overflow button before.",
				],
			},
			{
				kind: "Fixed",
				items: [
					"A disabled [Button] in a bar - e.g. an [OverflowToolbar] in the footer of a page - keeps the text color of its type. With `sap_fiori_3`, the text of e.g. a disabled `Success` button was grey-blue instead of white.",
					"A disabled [Button] keeps its look under the mouse; before, the hover colors were shown on it.",
					"Under the mouse, a [Button] looks like the sap.m button in the early Horizon releases as well: the shadow of 1.102 and 1.116, and the text color of `Default`, `Back` and `Up` on 1.102.",
					"A [Toolbar] or [OverflowToolbar] in the header or the footer of a `sap.m.Page` no longer covers the content of the page when it is taller than a toolbar of sap.m, e.g. with buttons of size `L` and up. The content starts below and ends above the bars as they are rendered, as in a `sap.m.Dialog`.",
					"[Toolbar] has the `size` property of the [OverflowToolbar]; `size` on a [Toolbar] failed with `unknown setting 'size'` before.",
					"[Toolbar] and [OverflowToolbar] follow the `style` they inherit from `sap.m.Toolbar`: `Clear` takes away the line below the bar. Both always drew it before.",
				],
			},
			{
				kind: "Tests",
				items: [
					"The test page shows the sap.m original next to every control that replaces one, with the same cases, so the two can be compared side by side; the UI tests check that every original is there.",
					"A unit test compares the [Button] with the sap.m button of every type, at rest and under the mouse, on every supported UI5 release.",
				],
			},
		],
	},
	{
		version: "1.5.0",
		date: "2026-10-06",
		summary: "Runs on UI5 1.108 and newer, and is built against UI5 1.153.",
		groups: [
			{
				kind: "Changed",
				items: [
					"The oldest UI5 release the library runs on is 1.108 - it was 1.116. Where a release has `sap/base/i18n/Localization` and `sap/ui/core/Lib`, the library uses them; on an older one, the Core of UI5 stands in.",
					"On UI5 before 1.110, where `sap.m.Dialog` has no `footer`, [QuickDialog] puts its actions at the end of the content of the dialog. They work the same and only scroll with the content.",
					"The library is built against UI5 1.153.0, the newest release.",
				],
			},
		],
	},
	{
		version: "1.4.0",
		date: "2026-09-28",
		summary:
			"A review of every control - leaks, keyboard use, focus, the disabled state and the language of the app - unit tests, and icons of the demo's own.",
		groups: [
			{
				kind: "Added",
				items: [
					"[Button] renders its `tooltip`, and a button that shows nothing but an icon is named by it - for the pointer and for a screen reader.",
					"The buttons that show nothing but an icon carry tooltips in the language of the application: the minus and the plus of [StepInput], the arrows of the calendar of [DatePicker], the clear button of [SignaturePad] and the overflow button of [OverflowToolbar].",
					"[Input], [TextArea], [ComboBox], [DatePicker], [TimePicker] and [BarcodeInput] hand the focus and a label to their native field: `focus()` puts the caret there, and a `sap.m.Label` with `labelFor` points at it.",
				],
			},
			{
				kind: "Changed",
				items: [
					"`sidePadding` of [Button] never had an effect and is deprecated, and so is `getButtonColor`.",
				],
			},
			{
				kind: "Fixed",
				items: [
					"A disabled [Button] could still be pressed with a mouse, a finger or a pen, and so could the buttons other controls are made of - the keys of a disabled keyboard, say, or the segments of a disabled [SegmentedButton].",
					"Every control of the library that can be disabled is disabled along with a container around it, the way the controls of sap.m are: what was in a disabled [Toolbar], [OverflowToolbar] or `sap.m.Toolbar` could still be tapped, pressed and typed into, and a disabled [OverflowToolbar] still opened its overflow area.",
					"A [Button] with an icon made a new icon control every time it rendered and never destroyed one. It makes one per icon now, can be pressed with Enter and Space like a native button, and is pressed neither by the secondary mouse button nor by a release that did not start on it.",
					"`setValue` on an [Input] or a [TextArea] the user has typed into puts the new value on the screen - the field went on showing what was typed, most visibly when it was cleared after a submit.",
					"A tap from an [Input] or a [TextArea] with an on-screen keyboard into another field leaves the focus in that field: the closing keyboard pulled it back and opened again. What the keyboard typed into an [Input] is reported as `change` when the focus leaves, as it already was for a [TextArea].",
					"A [ComboBox] and a [BarcodeInput] report a change once - Enter and the change of the browser after it came through twice.",
					"The line, the hint and the clear button of a [SignaturePad] rendered by a container of the older, string based kind stood inside its canvas, where the browser does not show them.",
					"Picking an hour or a minute of a [TimePicker] leaves the columns where they are scrolled to instead of throwing them back to the top, the picked entries are scrolled into view whatever the id of the control, and the minute nearest to the time is marked where the step skips it.",
					"The month over the calendar of a [DatePicker] is written the way the language writes it: the year first in Japanese and Chinese, the month in the nominative in Russian and Ukrainian.",
					"A [SegmentedButton] fires `selectionChange` only when the selection changes; the `press` of the item still comes on every press.",
					"Escape of a real keyboard fires `escape` on a [Keyboard], [NumberPad] or [CustomKeyboard] as documented, `emphasizedKeys` shows a change made after the first rendering, and a keyboard that writes one case only writes it for the letters of a real keyboard too.",
					"Enter on a [Link] with an `href` fires `press` before the browser follows it, the way a tap does.",
					"[QuickDialog] destroys its dialog once it has closed - every dialog it opened stayed in memory. Enter in the field of `input` chooses the emphasized action rather than an `Ok` that need not be among the actions, `select` shows the `additionalText` of its items, `details` says its message once instead of in the header as well, a second tap on an action changes nothing, and `buttonSize` is optional.",
					"The picker of a [Select] or a [ComboBox] on a phone no longer leaves its bars behind on every opening, says whether it is open after a rendering, and an item that is not enabled cannot be picked.",
					"What the controls wrote in English whatever the language - the title and the buttons of a picker on a phone, the headings of the [TimePicker], the space bar of a keyboard - comes from the bundle of the library now, in every language it is translated into. The bundle has an English file of its own, so an application no longer logs an error about its fallback language.",
					"The library declares its dependency on `sap.m`, and the npm package carries the built library in `dist/resources` - the folder the setup with `ui5-middleware-servestatic` points at held type declarations only.",
					"The examples of a layout in a view escape the braces of the special keys, `\\{bksp\\}` - written as they were, UI5 read them as a binding and the keyboard kept its default keys.",
					"A docked [Keyboard], [NumberPad] or [CustomKeyboard] no longer shares the bottom edge of the screen with the footer of the demo: the footer steps aside while one is docked, the way a phone puts its own bottom bar away when its keyboard comes up. The two were ranked against each other by a z-index before, which held on a computer and did not on a phone.",
				],
			},
			{
				kind: "Demo",
				items: [
					"The side navigation carries an icon of its own for every control and every class, drawn for the demo and shipped as an icon font of its own: a page is found by the shape of what it is about rather than by the nearest thing the standard icon font happened to have. The GitHub mark of the header comes out of the same font, in place of the stylesheet mask it was drawn with.",
					"The head of a page, the tables of the documentation, the titles of the code cards and the previous and next buttons follow a change of language - they stayed in the language the page was first opened in.",
					"The Min and Max of the [StepInput] page take effect, the sap.m original of the [SegmentedButton] page reports its selection again, the label of the extra keys of the [Keyboard] page is back, and the fields of the [Input] and [TextArea] pages offer every arrangement of the keyboard and put the footer away for a docked one.",
					"The error and information dialogs of the [QuickDialog] page keep their own state, two quick taps open one dialog rather than two, a link of the changelog keeps the theme and the language of the address, and the side navigation of a narrow window closes once a page is picked.",
				],
			},
			{
				kind: "Tests",
				items: [
					"Unit tests in `test/unit`, one QUnit module per control, run in the browser by the UI5 test starter - and in CI on every supported UI5 release, together with the UI tests.",
					"Every control is tried disabled - on its own and in a disabled [Toolbar], [OverflowToolbar] and `sap.m.Toolbar` - with a tap, its keys and the focus, and then enabled again; a control added to the library without such a try fails the tests. The UI tests click through a disabled toolbar in the browser.",
				],
			},
		],
	},
	{
		version: "1.3.1",
		date: "2026-08-16",
		summary: "Bug fixes and demo page improvements",
		groups: [
			{
				kind: "Fixed",
				items: [
					"Missing icons on the Enter and Backspace keys of a [Keyboard] in some use cases.",
				],
			},
			{
				kind: "Demo",
				items: [
					"Small improvements to the demo page, like a better layout of the options.",
				],
			},
		],
	},
	{
		version: "1.3.0",
		date: "2026-08-15",
		summary:
			"One keyboard that did everything becomes three that each do one thing.",
		groups: [
			{
				kind: "Added",
				items: [
					"[Keyboard] - an on-screen keyboard of letters. The `mode` is the arrangement of a country: English, German, French, Spanish, Italian, Portuguese, Swedish, Turkish, Romanian, Ukrainian, Russian or Hindi.",
					"`Turkish` is the Q arrangement, and its case is Turkish too: i becomes İ and I becomes ı, which the ordinary change of case gets wrong. `Swedish` is the arrangement Finland writes on as well; `Romanian` is the standard one, with the comma-below Ș and Ț rather than the cedilla ones.",
					"The letters a keyboard of keys writes with a dead key - the accented vowels of Portuguese and Italian - sit on a set of their own, reached by a key beside the space bar the way the digits are. A key that is tapped once has nowhere for a dead key to wait.",
					"`displayNumbers` decides where the digits go: in a row above the letters, behind a key of their own, or not at all. By default it is the first on a computer and the second on a phone.",
					"`showSpecialCharacters` adds a set of brackets, signs and currencies, and `showEmojis` a set of faces behind a key of its own.",
					"`letterCase` pins the keyboard to upper or lower case - for a field with a case of its own, like a material number or a licence plate.",
					"`showCapsLock`, `showEscape` and `enterText` add the keys a real keyboard has and say what the Enter key reads.",
					"`extraKeys` put keys of your own beside the space bar, on every set: an at sign for an address field, a unit for a quantity.",
					"[NumberPad] - a pad of digits in three columns. The `mode` picks the block: `Simple` like a computer, `Phone` with star and hash, `Calculator` with the four operations.",
					"`showDecimalSeparator` and `decimalSeparator` on the [NumberPad], which follows the current language unless told otherwise.",
					"[CustomKeyboard] - the keyboard whose keys are handed to it row by row. It carries what was the `layout` property and covers everything the other two do not.",
					"[KeyboardBase] - the machine behind all three, and the type the `keyboard` aggregation of a field is typed to, so any of the three fits in there.",
					"The texts the controls put on the screen themselves are translated into fourteen languages: English, German, Spanish, French, Hindi, Italian, Japanese, Dutch, Polish, Portuguese, Russian, Turkish, Ukrainian and Chinese. That is the actions of a [QuickDialog], its `Show details`, the line a [ComboBox] shows when nothing matches, the hint on an empty [SignaturePad] and the on/off of a [Switch].",
				],
			},
			{
				kind: "Changed",
				items: [
					"`VirtualKeyboard` is gone. Its `mode` mixed languages, device shapes, purposes and pads in one list of fifteen values - use [Keyboard] for letters, [NumberPad] for digits and [CustomKeyboard] for keys of your own.",
					"The aggregation of [Input] and [TextArea] is now called `keyboard` instead of `virtualKeyboard`, and `showVirtualKeyboard` is `showKeyboard`.",
					"`KeyboardMode` carries the arrangements of the countries and nothing else. `NumberKeys`, `LetterCase` and `NumberPadMode` are the new types beside it.",
					"The CSS classes are `touchKeyboard`, `touchKeyboardRow`, `touchKeyboardDocked` and `touchKeyboardDisabled` - they were named after the control that is gone.",
					"The `placeholder` of a [SignaturePad] defaults to an empty string instead of `Sign here`; a pad is built with the hint of the library in the language of the application. An empty placeholder still leaves the baseline bare.",
				],
			},
			{
				kind: "Fixed",
				items: [
					"A `Ghost` [Button] looks like its sap.m original in the two Horizon themes, which style the type differently from every other theme.",
					"The Enter and Backspace keys of a [Keyboard] always carry their icon. The library now hands the metadata of its icon font over on registration instead of leaving it to be fetched - a keyboard on the page an app opens on was drawing those two keys before the answer arrived, and they stayed empty for the rest of the session.",
				],
			},
			{
				kind: "Demo",
				items: [
					"The code examples carry a copy button, and the code blocks follow the dark theme.",
					"The demo speaks the same fourteen languages as the library, chosen in the header - the footer, the control reference and the playgrounds included.",
					"A search sits in the middle of the header. It finds a page by its name, by the sap.m control it steps in for - `sap.m.Select` leads to the touch Select - and by what the page is about, so `barcode` and `signature` arrive without knowing what the control is called.",
					"The pages of the controls that have no sap.m original - [Keyboard], [NumberPad], [CustomKeyboard], [BarcodeInput] and [SignaturePad] - carry the API under the playground, a card per kind: the properties with their type and what they start on, the events with their parameters, and the aggregations with their cardinality. The three keyboards list what they add and point at [KeyboardBase] for the rest.",
				],
			},
		],
	},
	{
		version: "1.2.0",
		date: "2026-08-10",
		summary:
			"Twelve more sap.m controls, a virtual keyboard inside the Input, and a demo application in place of the old test pages.",
		groups: [
			{
				kind: "Added",
				items: [
					"[CheckBox], with the tristate selection of the original, plus [RadioButton] and [RadioButtonGroup].",
					"[Switch], with the accept/reject and on/off text variants of sap.m.Switch.",
					"[Select], whose picker is a list of touch buttons instead of a dropdown, and [ComboBox], with the same filtering as its original.",
					"[DatePicker] with a touch calendar, and [TimePicker] with a touch clock.",
					"[Link], [SegmentedButton] and [OverflowToolbar], which moves what does not fit into an overflow area.",
					"[BarcodeInput], a field that collects the keystrokes of a barcode scanner, and [SignaturePad], a canvas to sign on.",
					"[Input] and [TextArea] show a keyboard of their own: fill the `virtualKeyboard` aggregation, switch `showVirtualKeyboard` on, and it opens in a popover while the field has the focus.",
					"[ComboBox] has `showSecondaryValues`, and [QuickDialog] `select()` builds its field from the touch [ComboBox].",
					"`VirtualKeyboard` has a `mode` property with the ready-made layouts `QWERTY`, `Numeric`, `Phone` and `Calculator`.",
				],
			},
			{
				kind: "Changed",
				items: [
					"Every measurement a `size` stands for comes from one stylesheet now. Sizes look and behave as before.",
					"The oldest UI5 release the library runs on is 1.116 - what sets the limit is `sap/base/i18n/Localization`, which does not exist before it.",
				],
			},
			{
				kind: "Fixed",
				items: [
					"[Input] and [TextArea] keep the field outline of Horizon, and the [TextArea] sits at the height of its sap.m original.",
					"Content marked `NeverOverflow` moves into the overflow area as a last resort instead of widening the toolbar.",
					"The library draws on UI5 1.116 again: theme parameters only newer releases define are used with a fallback, so the icons show up on every supported version.",
				],
			},
			{
				kind: "Demo",
				items: [
					"The separate test pages give way to one application with routing, a page per control and a side navigation.",
					"Beside it, `test/` holds one plain page showing every control, which the `start:test` scripts open on the supported UI5 versions.",
					"The interface is translated into German and Hindi, it starts in the dark theme when the system is set to dark mode, and every page works down to a phone.",
				],
			},
			{
				kind: "Tests",
				items: [
					"UI tests written with wdi5 open every control in a browser and check that it is there and reacts.",
					"A CI workflow runs them on every supported UI5 release, next to the type check, the lint run and the build.",
				],
			},
		],
	},
	{
		version: "1.1.0",
		date: "2026-08-07",
		summary: "A ready-made dialog, built from the touch controls.",
		groups: [
			{
				kind: "Added",
				items: [
					"[QuickDialog] - a dialog in the spirit of sap.m.MessageBox, with `show`, `input`, `select`, `error`, `information`, `confirm` and `details`, all returning a promise.",
				],
			},
			{
				kind: "Fixed",
				items: ["The dialog uses dimensions that fit its content."],
			},
			{
				kind: "Changed",
				items: [
					"Source maps are part of the build, so the library can be debugged from its TypeScript sources.",
					"Dependencies updated.",
				],
			},
		],
	},
	{
		version: "1.0.3",
		date: "2026-08-06",
		summary: "The Toolbar fits where sap.m expects one of its own.",
		groups: [
			{
				kind: "Changed",
				items: [
					"[Toolbar] can be used in the aggregations that sap.m types as sap.m.Toolbar - the footer of a sap.m.Page or of a sap.m.Dialog, for instance.",
				],
			},
			{
				kind: "Docs",
				items: [
					"The README describes the setup with the UI5 middleware as an alternative to the npm dependency.",
				],
			},
		],
	},
	{
		version: "1.0.2",
		date: "2026-08-02",
		summary: "One press, one event.",
		groups: [
			{
				kind: "Fixed",
				items: ["A press fired twice on a touch device."],
			},
		],
	},
	{
		version: "1.0.1",
		date: "2026-07-31",
		summary: "Installation instructions.",
		groups: [
			{
				kind: "Docs",
				items: [
					"The README explains how to install and use the library.",
				],
			},
		],
	},
	{
		version: "1.0.0",
		date: "2026-07-31",
		summary: "The first release: seven controls and one size property.",
		groups: [
			{
				kind: "Added",
				items: [
					"[Button], [Text], [TextArea], [Input], [StepInput] and [Toolbar], rebuilt on the structure of their sap.m originals so they can replace them one for one.",
					"One `size` property on every control, from `S` to `6XL`. It scales font size, icon size, padding and height together, so the controls stay proportional at every step.",
					"`ISized`, the interface behind that property - a control can be asked for it and then be sized without knowing what it is.",
					"`VirtualKeyboard` - a control sap.m has no equivalent for, with a QWERTY layout and, through `hardwareKeys`, the keys of a real keyboard.",
					"An icon font for its special keys, built from SVG as part of the build.",
				],
			},
		],
	},
];
